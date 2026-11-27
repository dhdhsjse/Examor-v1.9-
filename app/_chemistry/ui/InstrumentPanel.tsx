"use client";

import { Unplug } from "lucide-react";
import { specOf } from "../catalog/glass";
import type { Item } from "../core/bench";
import { balanceReading, DEFAULT_CELL, formatReading, PORTS, QUANTITY, readSensor, sensorOnPort, type Cable } from "../core/instruments";
import { actions } from "../core/useLab";
import { DEFAULT_T } from "../core/heat";
import { FLAME_IONS, inFlame, ionName } from "../core/flame";
import { electrodeMass, solve } from "../core/circuit";
import { meterText } from "./Scene";
import { useLab } from "../core/useLab";
import { isInverted } from "../core/bench";
import { collected } from "../core/gas";
import { readingOf } from "../core/vessel";
import { useI18n } from "../i18n";
import { NumberRow, Section } from "./ContentsPanel";
import { labelOf } from "./Scene";

// Properties of instruments: a sensor (its cable and what it reads), a conductance cell's plates, a balance, a data logger.

export function InstrumentSections({ item, items, cables }: { item: Item; items: Item[]; cables: Cable[] }) {
  const s = specOf(item.kind);
  return (
    <>
      {s.sensor && <SensorSection item={item} items={items} cables={cables} />}
      {s.family === "cell" && <CellSection item={item} />}
      {s.family === "balance" && <BalanceSection item={item} items={items} />}
      {s.family === "logger" && <LoggerSection item={item} items={items} cables={cables} />}
      {(s.family === "hotPlate" ||
        s.family === "stirrer" ||
        s.family === "bath" ||
        s.family === "mantle" ||
        s.family === "supply" ||
        s.family === "burner") && <DeviceSection item={item} />}
      {s.family === "meter" && <MeterSection item={item} items={items} />}
      {s.family === "burner" && <SpectrumSection item={item} items={items} />}
      {s.family === "electrode" && <ElectrodeSection item={item} />}
      {s.family === "strip" && <PaperSection item={item} />}
      {s.family === "splint" && <SplintSection item={item} />}
      {s.family === "stopper" && <TubesSection item={item} items={items} />}
      {(s.family === "syringe" || isInverted(items, item)) && <CollectedSection item={item} items={items} />}
    </>
  );
}

function SensorSection({ item, items, cables }: { item: Item; items: Item[]; cables: Cable[] }) {
  const { t } = useI18n();
  const sensor = specOf(item.kind).sensor!;
  const cable = cables.find((c) => c.probe === item.id);
  const v = readSensor(items, item.id);
  // a thermometer is read on its own scale; the others through a data logger
  const shown = sensor === "T" || cable;
  return (
    <Section title={t("props.sensor")} testid="sensor">
      <div className="mb-2.5 flex items-baseline justify-between gap-2">
        <span className="text-xs font-semibold text-(--c-soft)">{t("props.reading")}</span>
        <span className="text-lg font-extrabold" dir="ltr" data-testid="sensor-reading">
          {shown ? `${QUANTITY[sensor].symbol} = ${formatReading(sensor, v)}` : "---"}
        </span>
      </div>
      {(sensor !== "T" || cable || specOf(item.kind).family === "distill") && (
        <div className="flex items-center gap-2">
          <span className="flex-1 text-[13px] font-bold" data-testid="sensor-cable">
            {cable ? t("sensor.connected", { n: cable.port }) : t("sensor.notConnected")}
          </span>
          {cable && (
            <button
              type="button"
              onClick={() => actions.disconnect(item.id)}
              data-testid="unplug"
              className="flex h-8 items-center gap-1.5 rounded-full border border-(--c-edge) px-3 text-xs font-bold hover:bg-(--c-hover)"
            >
              <Unplug size={14} />
              {t("sensor.unplug")}
            </button>
          )}
        </div>
      )}
    </Section>
  );
}

function CellSection({ item }: { item: Item }) {
  const { t } = useI18n();
  const c = item.cell ?? DEFAULT_CELL;
  return (
    <Section title={t("props.cell")} testid="cell">
      <div className="space-y-2">
        <NumberRow
          label={t("cell.S")}
          unit="cm²"
          value={c.S}
          step={0.1}
          disabled={item.locked}
          onChange={(S) => actions.setCell(item.id, { S })}
          testid="cell-s"
        />
        <NumberRow
          label={t("cell.L")}
          unit="cm"
          value={c.L}
          step={0.1}
          disabled={item.locked}
          onChange={(L) => actions.setCell(item.id, { L })}
          testid="cell-l"
        />
      </div>
    </Section>
  );
}

function BalanceSection({ item, items }: { item: Item; items: Item[] }) {
  const { t } = useI18n();
  const m = balanceReading(items, item.id);
  return (
    <Section title={t("props.balance")} testid="balance">
      <div className="flex items-center justify-between gap-2">
        <span className="text-2xl font-extrabold" dir="ltr" data-testid="balance-reading">
          {m.toFixed(2)} g
        </span>
        <button
          type="button"
          onClick={() => actions.tare(item.id, m)}
          data-testid="tare"
          className="sticker h-9 rounded-full border-[1.5px] border-(--c-line) bg-(--c-yellow) px-4 text-xs font-extrabold"
        >
          {t("balance.tare")}
        </button>
      </div>
    </Section>
  );
}

function LoggerSection({ item, items, cables }: { item: Item; items: Item[]; cables: Cable[] }) {
  const { t, lang } = useI18n();
  return (
    <Section title={t("props.logger")} testid="logger">
      <div className="space-y-2">
        {PORTS.map((port) => {
          const probe = sensorOnPort(cables, item.id, port);
          const it = probe ? items.find((i) => i.id === probe) : undefined;
          const sensor = it ? specOf(it.kind).sensor : undefined;
          return (
            <div key={port} className="flex items-center gap-3 rounded-2xl border border-(--c-edge) bg-(--c-paper) px-3 py-2">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-(--c-orange) text-xs font-extrabold text-(--c-orange-ink)">
                {port}
              </span>
              <span className="min-w-0 flex-1 truncate text-[13px] font-bold">{it ? labelOf(it.kind, lang, t) : "—"}</span>
              {it && sensor && (
                <span className="text-[13px] font-extrabold" dir="ltr">
                  {formatReading(sensor, readSensor(items, it.id))}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </Section>
  );
}

/** a hot plate, a water bath or a stirrer: on or off, and what it heats to (the ice bath is always at 0 °C) */
function DeviceSection({ item }: { item: Item }) {
  const { t } = useI18n();
  const fam = specOf(item.kind).family;
  const on = !!item.device?.on;
  if (item.kind === "ice-bath")
    return (
      <Section title={t("props.device")} testid="device">
        <div className="text-lg font-extrabold" dir="ltr">
          0 °C
        </div>
      </Section>
    );
  return (
    <Section title={t("props.device")} testid="device">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-bold">{on ? t("device.on") : t("device.off")}</span>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label={on ? t("device.off") : t("device.on")}
          disabled={item.locked}
          onClick={() => actions.setDevice(item.id, { on: !on })}
          data-testid="device-switch"
          className={`relative h-6 w-10 rounded-full border-[1.5px] border-(--c-line) transition-colors disabled:opacity-50 ${on ? "bg-(--c-run)" : "bg-(--c-grey)"}`}
        >
          <span
            className={`absolute start-0.5 top-0.5 h-4 w-4 rounded-full border border-(--c-line) bg-(--c-panel) transition-transform ${on ? "translate-x-4 rtl:-translate-x-4" : ""}`}
          />
        </button>
      </div>
      {fam === "supply" && (
        <div className="mt-3">
          <NumberRow
            label={t("device.V")}
            unit="V"
            step={0.1}
            value={item.device?.V ?? 6}
            disabled={item.locked}
            onChange={(V) => actions.setDevice(item.id, { V })}
            testid="device-v"
          />
        </div>
      )}
      {fam === "burner" && (
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="text-[13px] font-bold">{t("device.air")}</span>
          <button
            type="button"
            role="switch"
            aria-checked={!!item.device?.air}
            aria-label={t("device.air")}
            disabled={item.locked}
            onClick={() => actions.setDevice(item.id, { air: !item.device?.air })}
            data-testid="device-air"
            className={`relative h-6 w-10 rounded-full border-[1.5px] border-(--c-line) transition-colors disabled:opacity-50 ${item.device?.air ? "bg-(--c-blue)" : "bg-(--c-grey)"}`}
          >
            <span
              className={`absolute start-0.5 top-0.5 h-4 w-4 rounded-full border border-(--c-line) bg-(--c-panel) transition-transform ${item.device?.air ? "translate-x-4 rtl:-translate-x-4" : ""}`}
            />
          </button>
        </div>
      )}
      {fam !== "stirrer" && fam !== "supply" && fam !== "burner" && (
        <div className="mt-3">
          <NumberRow
            label={t("device.T")}
            unit="°C"
            step={1}
            value={item.device?.T ?? (fam === "hotPlate" ? DEFAULT_T.hotPlate : fam === "mantle" ? DEFAULT_T.mantle : DEFAULT_T.bath)}
            disabled={item.locked}
            onChange={(T) => actions.setDevice(item.id, { T })}
            testid="device-t"
          />
        </div>
      )}
    </Section>
  );
}

/** a burner's flame: its emission spectrum (the lines of what is held in it; none: nothing shows) */
function SpectrumSection({ item, items }: { item: Item; items: Item[] }) {
  const { t } = useI18n();
  const ions = inFlame(items, item.id);
  const x = (nm: number) => ((nm - 380) / (780 - 380)) * 100;
  return (
    <Section title={t("spectrum.title")} testid="spectrum">
      <svg viewBox="0 0 100 14" className="h-10 w-full rounded-lg bg-black" role="img" aria-label={t("spectrum.title")}>
        {ions.flatMap((id) =>
          FLAME_IONS[id].lines.map((nm) => (
            <rect key={`${id}-${nm}`} x={x(nm) - 0.35} y={0} width={0.7} height={14} style={{ fill: wavelengthColor(nm) }} />
          )),
        )}
      </svg>
      <div className="mt-1 flex justify-between text-[10px] font-semibold text-(--c-soft)" dir="ltr">
        <span>380 nm</span>
        <span>580 nm</span>
        <span>780 nm</span>
      </div>
      {ions.length > 0 && (
        <div className="mt-2 text-[13px] font-bold" dir="ltr" data-testid="spectrum-ions">
          {ions.map((id) => ionName(id)).join(" · ")}
        </div>
      )}
    </Section>
  );
}

/** the colour of light of a wavelength (nm), roughly */
function wavelengthColor(nm: number): string {
  const stops: [number, number[]][] = [
    [380, [120, 0, 160]],
    [440, [60, 0, 255]],
    [490, [0, 200, 255]],
    [510, [0, 255, 80]],
    [580, [255, 240, 0]],
    [645, [255, 40, 0]],
    [780, [160, 0, 0]],
  ];
  for (let k = 1; k < stops.length; k++) {
    const [a, ca] = stops[k - 1];
    const [b, cb] = stops[k];
    if (nm <= b) {
      const f = (nm - a) / (b - a);
      const c = ca.map((v, i) => Math.round(v + (cb[i] - v) * f));
      return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
    }
  }
  return "rgb(160, 0, 0)";
}

/** a stopper: where its delivery tubes lead (each one can be taken away) */
function TubesSection({ item, items }: { item: Item; items: Item[] }) {
  const { t, lang } = useI18n();
  const tubes = (item.tubes ?? []).flatMap((id) => {
    const to = items.find((i) => i.id === id);
    return to ? [to] : [];
  });
  return (
    <Section title={t("gas.tubes")} testid="tubes">
      {!tubes.length && <div className="text-[13px] font-bold text-(--c-soft)">{t("gas.none")}</div>}
      <div className="space-y-2">
        {tubes.map((to) => (
          <div key={to.id} className="flex items-center gap-2">
            <span className="flex-1 truncate text-[13px] font-bold">{labelOf(to.kind, lang, t)}</span>
            <button
              type="button"
              disabled={item.locked}
              onClick={() => actions.unpipe(item.id, to.id)}
              data-testid="unpipe"
              className="flex h-8 items-center gap-1.5 rounded-full border border-(--c-edge) px-3 text-xs font-bold hover:bg-(--c-hover) disabled:opacity-40"
            >
              <Unplug size={14} />
              {t("gas.remove")}
            </button>
          </div>
        ))}
      </div>
    </Section>
  );
}

/** the gas syringe or a tube upside down over water: the gas it holds, read on its graduations; emptied */
function CollectedSection({ item, items }: { item: Item; items: Item[] }) {
  const { t } = useI18n();
  const V = collected(item);
  const syringe = specOf(item.kind).family === "syringe";
  // a graduated cylinder is read to its graduations; the syringe to 1 mL; a test tube has none
  const r = syringe ? null : readingOf(item.kind, Math.min(V, specOf(item.kind).capacity ?? V));
  const shown = syringe
    ? `${Math.round(V)} mL`
    : r?.type === "value"
      ? `${r.mL.toFixed(r.decimals)} mL`
      : r?.type === "approx"
        ? `≈ ${Math.round(r.mL * 10) / 10} mL`
        : "—";
  return (
    <Section title={t("gas.volume")} testid="collected">
      <div className="mb-2.5 flex items-baseline justify-between gap-2">
        <span className="text-xs font-semibold text-(--c-soft)">{t("props.reading")}</span>
        <span className="text-lg font-extrabold" dir="ltr" data-testid="collected-reading">
          {shown}
        </span>
      </div>
      <button
        type="button"
        disabled={item.locked || !item.gas || items.length === 0}
        onClick={() => actions.emptyGas(item.id)}
        data-testid="empty-gas"
        className="flex h-8 items-center rounded-full border border-(--c-edge) px-3 text-xs font-bold hover:bg-(--c-hover) disabled:opacity-40"
      >
        {t("gas.empty")}
      </button>
    </Section>
  );
}

/** a strip of pH paper: the pH its colour gives (to the unit, as a scale is read) */
function PaperSection({ item }: { item: Item }) {
  const { t } = useI18n();
  return (
    <Section title={t("paper.title")} testid="paper">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-semibold text-(--c-soft)">{t("props.reading")}</span>
        <span className="text-lg font-extrabold" dir="ltr" data-testid="paper-reading">
          {item.paper === undefined ? "—" : `pH ≈ ${Math.round(item.paper)}`}
        </span>
      </div>
    </Section>
  );
}

/** a wooden splint: lit, glowing (blown out a moment ago) or out */
function SplintSection({ item }: { item: Item }) {
  const { t } = useI18n();
  const state = item.splint ?? "lit";
  return (
    <Section title={t("splint.title")} testid="splint">
      <div className="flex gap-1.5">
        {(["lit", "glowing", "out"] as const).map((k) => (
          <button
            key={k}
            type="button"
            disabled={item.locked}
            aria-pressed={state === k}
            onClick={() => actions.setSplint(item.id, k)}
            data-testid={`splint-${k}`}
            className={`h-8 flex-1 rounded-full border text-xs font-bold disabled:opacity-40 ${state === k ? "border-(--c-line) bg-(--c-orange)" : "border-(--c-edge) hover:bg-(--c-hover)"}`}
          >
            {t(`splint.${k}`)}
          </button>
        ))}
      </div>
    </Section>
  );
}

/** a voltmeter or an ammeter: what it reads */
function MeterSection({ item, items }: { item: Item; items: Item[] }) {
  const { t } = useI18n();
  const wires = useLab().bench.wires;
  const v = solve(items, wires).meters[item.id] ?? 0;
  return (
    <Section title={t("props.meter")} testid="meter">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-semibold text-(--c-soft)">{t("props.reading")}</span>
        <span className="text-lg font-extrabold" dir="ltr" data-testid="meter-reading">
          {item.kind === "voltmeter" ? "U" : "I"} = {meterText(item.kind, v)}
        </span>
      </div>
    </Section>
  );
}

/** an electrode: its mass now (its metal, and what has deposited on it) */
function ElectrodeSection({ item }: { item: Item }) {
  const { t } = useI18n();
  return (
    <Section title={t("props.electrode")} testid="electrode">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-semibold text-(--c-soft)">{t("electrode.mass")}</span>
        <span className="text-lg font-extrabold" dir="ltr" data-testid="electrode-mass">
          m = {electrodeMass(item).toFixed(4)} g
        </span>
      </div>
    </Section>
  );
}
