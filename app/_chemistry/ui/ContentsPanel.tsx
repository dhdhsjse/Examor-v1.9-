"use client";

import { Droplets, RefreshCw, ShowerHead, Vibrate, Waves, Wind } from "lucide-react";
import { useState, type ReactNode } from "react";
import { hasStopcock, specOf } from "../catalog/glass";
import type { Item } from "../core/bench";
import { isInverted } from "../core/bench";
import { closed, pressureOf } from "../core/gas";
import { concentration, liquidAmount, volumeOf } from "../core/contents";
import { fmtC } from "../core/labels";
import { canPourFrom } from "../core/pour";
import { bottleC, recipeOf } from "../core/reagents";
import { EQUATIONS } from "../core/reactions";
import { SOLIDS } from "../core/solids";
import { SPECIES } from "../core/species";
import { actions, useLab } from "../core/useLab";
import { isMixing } from "../core/mixing";
import { unextracted } from "../core/layers";
import { holdsLiquid, readingOf, volumeAt } from "../core/vessel";
import { useI18n } from "../i18n";
import { Equation, Formula } from "./format";
import { readingText } from "./PourPanel";
import { ui, useUi } from "./uiState";

// Properties of what holds liquid: what the glassware reads (always: that is what a student can see), and, when "Show what's
// inside" is on, exactly what is in it. Pouring from it, emptying it into the sink; a bottle's label; a pipette's filling and
// emptying; a burette's stopcock.

/** a number with 3 significant figures (no more decimals than 4) */
export const sig = (v: number) => (v === 0 ? "0" : Math.abs(v) >= 1000 ? v.toFixed(0) : v.toPrecision(3).replace(/(\.\d*?)0+e/, "$1e"));

export function ContentsSections({ item, items, inside }: { item: Item; items: Item[]; inside: boolean }) {
  const s = specOf(item.kind);
  if (isInverted(items, item)) return null; // full of the trough's water: what it collects is in its gas section
  return (
    <>
      {s.family === "bottle" && <BottleSection item={item} inside={inside} />}
      {holdsLiquid(item.kind) && <ContentsSection item={item} inside={inside} />}
      {inside && item.gas && holdsLiquid(item.kind) && closed(items, item) && <GasInsideSection item={item} items={items} />}
      {(s.family === "pipetteVol" || s.family === "pipetteGrad") && <PipetteSection item={item} items={items} />}
      {hasStopcock(item.kind) && <BuretteSection item={item} />}
      {(s.source || holdsLiquid(item.kind)) && s.family !== "burette" && s.family !== "pipetteVol" && s.family !== "pipetteGrad" && (
        <PourButtons item={item} items={items} />
      )}
    </>
  );
}

export function Section({ title, children, testid }: { title: string; children: ReactNode; testid?: string }) {
  return (
    <section className="border-b border-(--c-edge) p-4" data-testid={testid}>
      <h3 className="label-caps mb-2.5">{title}</h3>
      {children}
    </section>
  );
}

const Row = ({ label, value, sub }: { label: ReactNode; value: ReactNode; sub?: ReactNode }) => (
  <div className="flex items-center gap-3 rounded-2xl border border-(--c-edge) bg-(--c-paper) px-3 py-2">
    <div className="min-w-0 flex-1">
      <div className="text-[13.5px] font-bold">{label}</div>
      {sub && <div className="truncate text-[11.5px] text-(--c-soft)">{sub}</div>}
    </div>
    <div className="text-end text-[13px] font-bold" dir="ltr">
      {value}
    </div>
  </div>
);

function ContentsSection({ item, inside }: { item: Item; inside: boolean }) {
  const { t, lang } = useI18n();
  const c = item.content;
  const v = volumeOf(c);
  const film = specOf(item.kind).film ?? 0;
  const reading = readingOf(item.kind, v);
  return (
    <Section title={t("props.contents")} testid="contents">
      {reading.type !== "none" && (
        <div className="mb-2.5 flex items-baseline justify-between gap-2">
          <span className="text-xs font-semibold text-(--c-soft)">{t("props.reading")}</span>
          <span className="text-lg font-extrabold" data-testid="reading" dir="auto">
            {v > 0 ? readingText(reading, t) : t("contents.empty")}
          </span>
        </div>
      )}
      {v <= 0 && !c?.solids && reading.type === "none" && <div className="text-sm font-bold text-(--c-soft)">{t("contents.empty")}</div>}
      {v > 0 && v <= film + 1e-6 && <div className="mb-2 text-xs font-semibold text-(--c-soft)">{t("contents.wet")}</div>}
      {inside && c && (v > 0 || c.solids) && (
        <div className="space-y-2" data-testid="inside">
          {v > 0 && <Row label={t("contents.volume")} value={`${v.toFixed(2)} mL`} />}
          {Object.entries(c.liquids)
            .filter(([id]) => id !== "H2O" || Object.keys(c.liquids).length > 1)
            .map(([id, mL]) => (
              <Row
                key={id}
                label={<Formula f={SPECIES[id]?.formula ?? id} />}
                sub={SPECIES[id]?.name[lang]}
                value={`${sig(mL)} mL · ${sig(liquidAmount(c, id) * 1000)} mmol`}
              />
            ))}
          {Object.entries(c.solutes)
            // traces below 1 µmol/L (the hydroxide ions of an acid…) are left out
            .filter(([id]) => concentration(c, id) >= 1e-6)
            .map(([id, mol]) => (
              <Row
                key={id}
                label={SPECIES[id]?.formula ? <Formula f={SPECIES[id].formula} /> : (SPECIES[id]?.name[lang] ?? id)}
                sub={SPECIES[id]?.formula ? SPECIES[id]?.name[lang] : undefined}
                value={
                  <>
                    {`${sig(mol * 1000)} mmol`}
                    <div className="text-[11px] font-semibold text-(--c-soft)">{`${sig(concentration(c, id))} mol/L`}</div>
                  </>
                }
              />
            ))}
          {Object.entries(c.solids ?? {}).map(([id, g]) => (
            <Row key={id} label={<Formula f={SOLIDS[id]?.formula ?? id} />} sub={t("contents.solid")} value={`${sig(g)} g`} />
          ))}
          <Row label={t("contents.temp")} value={`${c.T.toFixed(1)} °C`} />
          {!!c.reactions?.length && (
            <div className="rounded-2xl border border-(--c-green) bg-(--c-green)/40 px-3 py-2.5" data-testid="reactions">
              <div className="label-caps mb-1.5">{t("props.reactions")}</div>
              {c.reactions
                .filter((id) => EQUATIONS[id])
                .map((id) => (
                  <div key={id} className="py-0.5 text-center text-[13px] font-bold" dir="ltr">
                    <Equation eq={EQUATIONS[id]} />
                  </div>
                ))}
            </div>
          )}
        </div>
      )}
    </Section>
  );
}

function PourButtons({ item, items }: { item: Item; items: Item[] }) {
  const { t } = useI18n();
  const realistic = useLab().bench.mixing === "realistic";
  const s = specOf(item.kind);
  const rodIn = items.some((i) => i.kind === "glass-rod" && i.rel.t === "in" && i.rel.target === item.id);
  return (
    <div className="flex gap-2 border-b border-(--c-edge) p-4">
      <button
        type="button"
        disabled={!canPourFrom(item, items)}
        onClick={() => ui.startPour(item.id)}
        data-testid="pour-from"
        className="sticker flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full border-[1.5px] border-(--c-line) bg-(--c-blue) text-xs font-extrabold disabled:opacity-40"
      >
        <Droplets size={16} />
        {t("action.pourInto")}
      </button>
      {!s.source && realistic && (
        <button
          type="button"
          disabled={!isMixing(item.content) && !unextracted(item.content)}
          onClick={() => {
            actions.swirl([item.id]);
            // (with a glass rod in it: stirred with the rod, the rod drawn sweeping round)
            if (rodIn) ui.set({ stirFx: { id: item.id, at: Date.now() } });
          }}
          aria-label={t(rodIn ? "mix.stir" : "mix.swirl")}
          title={`${t(rodIn ? "mix.stir" : "mix.swirl")} (S)`}
          data-testid="swirl"
          className="flex h-9 items-center justify-center gap-1.5 rounded-full border border-(--c-edge) px-3 text-xs font-bold enabled:hover:bg-(--c-hover) disabled:opacity-40"
        >
          <RefreshCw size={15} />
          {t(rodIn ? "mix.stir" : "mix.swirl")}
        </button>
      )}
      {!s.source && holdsLiquid(item.kind) && closed(items, item) && <ShakeButtons item={item} />}
      {!s.source && (
        <button
          type="button"
          disabled={item.locked || volumeOf(item.content) <= (s.film ?? 0) + 1e-6}
          onClick={() => actions.emptyToSink(item.id)}
          aria-label={t("action.empty")}
          title={t("action.empty")}
          data-testid="empty"
          className="flex h-9 items-center justify-center gap-1.5 rounded-full border border-(--c-edge) px-3 text-xs font-bold enabled:hover:bg-(--c-hover) disabled:opacity-40"
        >
          <ShowerHead size={16} />
        </button>
      )}
    </div>
  );
}

function BottleSection({ item, inside }: { item: Item; inside: boolean }) {
  const { t } = useI18n();
  const r = recipeOf(item.kind);
  if (!r) return null;
  return (
    <Section title={t("props.bottle")} testid="bottle">
      {r.type === "solution" && (
        <>
          {(inside || !item.bottle?.unknown) &&
            (r.fixed ? (
              <Row label={t("bottle.C")} value={`${fmtC(r.C)} mol/L`} />
            ) : (
              <NumberRow
                label={t("bottle.C")}
                unit="mol/L"
                value={bottleC(r, item.bottle?.C)!}
                disabled={item.locked}
                onChange={(C) => actions.setBottle(item.id, { C })}
                testid="bottle-c"
              />
            ))}
          {!r.fixed && (
            <label className="mt-2.5 flex items-center gap-2 text-[13px] font-bold">
              <input
                type="checkbox"
                checked={!!item.bottle?.unknown}
                disabled={item.locked}
                onChange={(e) => actions.setBottle(item.id, { unknown: e.target.checked })}
                data-testid="bottle-unknown"
                className="h-4 w-4 accent-(--c-accent)"
              />
              {t("bottle.unknown")}
            </label>
          )}
        </>
      )}
      {r.type === "commercial" && <div className="text-sm font-bold">{t("bottle.commercial", { P: r.P, d: r.d })}</div>}
      {r.type === "pure" && <div className="text-sm font-bold">{t("bottle.pure")}</div>}
      {r.type === "mixture" && <div className="text-sm font-bold">{t("bottle.stock")}</div>}
    </Section>
  );
}

/** a number typed, sent once it is a positive number */
export function NumberRow({
  label,
  unit,
  value,
  onChange,
  disabled,
  testid,
  step = 0.01,
}: {
  label: string;
  unit: string;
  value: number;
  onChange: (v: number) => void;
  disabled?: boolean;
  testid: string;
  step?: number;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[13px] font-bold">{label}</span>
      <span className="flex items-center gap-1.5" dir="ltr">
        <input
          type="number"
          min={0}
          step={step}
          value={draft ?? String(value)}
          disabled={disabled}
          aria-label={label}
          data-testid={testid}
          onChange={(e) => {
            setDraft(e.target.value);
            const v = Number(e.target.value);
            if (e.target.value.trim() !== "" && Number.isFinite(v) && v > 0) onChange(v);
          }}
          onBlur={() => setDraft(null)}
          className="h-9 w-24 rounded-full border border-(--c-edge) bg-(--c-paper) px-3 text-end text-sm font-bold text-(--c-ink) outline-none select-text disabled:opacity-50"
        />
        <span className="text-xs font-semibold text-(--c-soft)">{unit}</span>
      </span>
    </div>
  );
}

function PipetteSection({ item, items }: { item: Item; items: Item[] }) {
  const { t } = useI18n();
  const s = specOf(item.kind);
  const grad = s.family === "pipetteGrad";
  const inId = item.rel.t === "in" ? item.rel.target : null;
  const from = inId ? items.find((i) => i.id === inId) : null;
  const tipLevel = (from && (specOf(from.kind).opening?.floor ?? 3) + 5) ?? 0;
  const canFill = !!from && volumeOf(from.content) > volumeAt(from.kind, tipLevel) + 0.01;
  const v = volumeOf(item.content);
  const canDeliver = v > (s.film ?? 0) + 1e-6;
  const [amount, setAmount] = useState(1);
  return (
    <Section title={t("pipette.deliver")} testid="pipette">
      <div className="flex flex-col gap-2">
        <button
          type="button"
          disabled={!canFill || item.locked}
          title={from ? undefined : t("pipette.notIn")}
          onClick={() => actions.pipetteFill(item.id)}
          data-testid="pipette-fill"
          className="sticker flex h-9 items-center justify-center gap-1.5 rounded-full border-[1.5px] border-(--c-line) bg-(--c-blue) text-xs font-extrabold disabled:opacity-40"
        >
          <Waves size={16} />
          {grad ? t("pipette.fillZero") : t("pipette.fill")}
        </button>
        {grad ? (
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={0.1}
              max={10}
              step={0.1}
              value={amount}
              onChange={(e) => setAmount(Math.max(0, Number(e.target.value) || 0))}
              aria-label={t("pipette.deliverV")}
              data-testid="pipette-amount"
              dir="ltr"
              className="h-9 w-20 rounded-full border border-(--c-edge) bg-(--c-paper) px-3 text-end text-sm font-bold outline-none select-text"
            />
            <span className="text-xs font-semibold text-(--c-soft)" dir="ltr">
              mL
            </span>
            <button
              type="button"
              disabled={!canDeliver || item.locked || amount <= 0}
              onClick={() => actions.pipetteDeliver(item.id, amount)}
              data-testid="pipette-deliver"
              className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full border border-(--c-edge) text-xs font-bold enabled:hover:bg-(--c-hover) disabled:opacity-40"
            >
              <Droplets size={16} />
              {t("pipette.deliverV")}
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={!canDeliver || item.locked}
            onClick={() => actions.pipetteDeliver(item.id)}
            data-testid="pipette-deliver"
            className="flex h-9 items-center justify-center gap-1.5 rounded-full border border-(--c-edge) text-xs font-bold enabled:hover:bg-(--c-hover) disabled:opacity-40"
          >
            <Droplets size={16} />
            {t("pipette.deliver")}
          </button>
        )}
      </div>
    </Section>
  );
}

/** a stoppered container: shaken (its layers an emulsion that settles; its head filling with the vapour of an organic
 *  liquid), and vented (the stopper eased: the gas over the liquid let out) */
export function ShakeButtons({ item, compact }: { item: Item; compact?: boolean }) {
  const { t } = useI18n();
  const cls = compact
    ? "flex h-8 items-center gap-1 rounded-full border border-(--c-edge) px-2.5 text-xs font-bold enabled:hover:bg-(--c-hover) disabled:opacity-40"
    : "flex h-9 items-center justify-center gap-1.5 rounded-full border border-(--c-edge) px-3 text-xs font-bold enabled:hover:bg-(--c-hover) disabled:opacity-40";
  return (
    <>
      <button
        type="button"
        disabled={item.locked || volumeOf(item.content) <= 0}
        onClick={() => actions.shake(item.id)}
        aria-label={t("mix.shake")}
        title={t("mix.shake")}
        data-testid="shake"
        className={cls}
      >
        <Vibrate size={15} />
        {t("mix.shake")}
      </button>
      <button
        type="button"
        disabled={item.locked || !item.gas}
        onClick={() => actions.emptyGas(item.id)}
        aria-label={t("gas.vent")}
        title={t("gas.vent")}
        data-testid="vent"
        className={cls}
      >
        <Wind size={15} />
        {compact ? null : t("gas.vent")}
      </button>
    </>
  );
}

/** the stopcock (a burette's, a separating funnel's): in its floating bar on the bench (StopcockBar); this opens it */
function BuretteSection({ item }: { item: Item }) {
  const { t } = useI18n();
  const open = useUi().stopcock === item.id;
  return (
    <Section title={t("burette.stopcock")} testid="burette">
      <button
        type="button"
        disabled={open}
        onClick={() => ui.set({ stopcock: item.id })}
        data-testid="stopcock-open"
        className="sticker flex h-9 w-full items-center justify-center gap-1.5 rounded-full border-[1.5px] border-(--c-line) bg-(--c-blue) text-xs font-extrabold disabled:opacity-40"
      >
        <Droplets size={15} />
        {t("burette.stopcock")}
      </button>
    </Section>
  );
}

/** the gas a closed container holds over its liquid (with "Show what's inside"), and its pressure */
function GasInsideSection({ item, items }: { item: Item; items: Item[] }) {
  const { t, lang } = useI18n();
  return (
    <Section title={t("gas.inside")} testid="gas-inside">
      <div className="space-y-2">
        {Object.entries(item.gas ?? {}).map(([id, mol]) => (
          <Row key={id} label={<Formula f={SPECIES[id]?.formula ?? id} />} sub={SPECIES[id]?.name[lang]} value={`${sig(mol * 1000)} mmol`} />
        ))}
        <Row label={t("gas.pressure")} value={`${(pressureOf(items, item.id) / 100).toFixed(1)} hPa`} />
      </div>
    </Section>
  );
}
