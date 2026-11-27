"use client";
// Electricity Lab: the inspector — the selected part's name, settings, actions and readings; with nothing selected, the
// readings of every part.

import { CopyPlus, Focus, Hand, Lightbulb, RotateCcw, RotateCw, ScanSearch, Sparkles, Trash2 } from "lucide-react";
import type { HouseReadings } from "../catalog/house";
import { calorimeterReading, heatOf, hoistEnergies, hoistReading } from "../catalog/energy";
import { laplaceForce } from "../catalog/magnets";
import { frameTorque } from "../catalog/extras";
import { clockStore, useSim } from "../core/clock";
import type { V3 } from "../core/field";
import { defOf, propOf, symbolFor } from "../catalog/parts";
import type { BenchDoc, Part } from "../core/doc";
import { resolveTerminal } from "../core/geometry";
import { L } from "../i18n/lang";
import { type Solution, canonical, elementKey, reader } from "../core/solver";
import { benchStore, edit } from "../core/store";
import { S } from "../strings";
import { STUDIED } from "../study/StudyScreen";
import type { Selection } from "../view3d/Bench3D";
import { Action, Button, Caption, Group, Popup, Row, Segmented, Switch, Value } from "./kit";

export const fmtV = (v: number) => `${Math.abs(v) < 0.005 ? "0.00" : v.toFixed(2)} V`;
export function fmtA(a: number) {
  const x = Math.abs(a);
  if (x < 1e-5) return "0 mA";
  return x < 1 ? `${(x * 1000).toFixed(x < 0.01 ? 1 : 0)} mA` : `${x.toFixed(2)} A`;
}
export const fmtW = (p: number) => (Math.abs(p) < 1 ? `${(Math.abs(p) * 1000).toFixed(0)} mW` : `${Math.abs(p).toFixed(2)} W`);

/** Words for a part's switch-like state (null: it has none). */
export function stateWord(p: Part): string | null {
  if (p.kind === "switch") return p.state.closed ? S.inspector.closed : S.inspector.open;
  if (p.kind === "twoway") return p.state.closed ? S.inspector.pos2 : S.inspector.pos1;
  if (p.kind === "breaker") return p.state.closed ? S.inspector.on : S.inspector.off;
  if (p.kind === "button" || p.kind === "bbButton") return p.state.closed ? S.inspector.pressed : S.inspector.released;
  return null;
}

/** The word for the "on" side of a part with a switch-like state, shown next to an on/off switch (two-way switches have
 * two positions instead). */
function onWord(p: Part): string | null {
  if (p.kind === "switch") return S.inspector.closed;
  if (p.kind === "breaker") return S.inspector.on;
  if (p.kind === "button" || p.kind === "bbButton") return S.inspector.pressed;
  return null;
}

/** A part's readings: voltage between its ends, current through it (and power for what heats or turns). */
export function readingsOf(p: Part, sol: Solution, field?: (at: V3) => V3, rms?: Solution): { label: string; value: string }[] {
  const def = defOf(p.kind);
  if (p.kind === "capacitor" || p.kind === "inductor") {
    const e = sol.el.get(elementKey(p.id, ""));
    const all = p.kind === "inductor" ? { u: (e?.u ?? 0) + (sol.el.get(elementKey(p.id, "r"))?.u ?? 0) } : { u: e?.u ?? 0 };
    const value = Number(propOf(p, p.kind === "capacitor" ? "farads" : "henry"));
    const energy = p.kind === "capacitor" ? 0.5 * value * (e?.u ?? 0) ** 2 : 0.5 * value * (e?.i ?? 0) ** 2;
    const out = [
      { label: "U", value: fmtV(all.u) },
      { label: "I", value: fmtA(e?.i ?? 0) },
    ];
    if (p.kind === "capacitor") out.push({ label: "q", value: `${((e?.u ?? 0) * value * 1000).toFixed(2)} mC` });
    out.push({ label: "E", value: energy < 1 ? `${(energy * 1000).toFixed(2)} mJ` : `${energy.toFixed(3)} J` });
    return out;
  }
  if (p.kind === "calorimeter" || p.kind === "hoist") {
    const e = (rms ?? sol).el.get(elementKey(p.id, ""));
    const s = clockStore.sim();
    const base = [
      { label: "U", value: fmtV(Math.abs(e?.u ?? 0)) },
      { label: "I", value: fmtA(e?.i ?? 0) },
    ];
    if (p.kind === "calorimeter")
      return [
        { label: "θ", value: `${calorimeterReading(p).text} °C` },
        ...base,
        { label: S.inspector.heat, value: `${heatOf(s, p.id).toFixed(0)} J` },
      ];
    const en = hoistEnergies(p, s);
    return [
      { label: "h", value: `${hoistReading(p).text} cm` },
      ...base,
      { label: S.inspector.we, value: `${en.we.toFixed(2)} J` },
      { label: S.inspector.ep, value: `${en.ep.toFixed(2)} J` },
    ];
  }
  if (p.kind === "rod" || p.kind === "electroscope" || p.kind === "pithBall") {
    const q = Number(p.props.charge ?? 0);
    return [{ label: "q", value: q > 0.005 ? `+${q.toFixed(2)}` : q < -0.005 ? q.toFixed(2) : S.inspector.neutral }];
  }
  if (p.kind === "frame" && !Number(propOf(p, "hand"))) {
    const i = sol.el.get(elementKey(p.id, ""))?.i ?? 0;
    return [
      { label: "I", value: fmtA(i) },
      { label: "Γ", value: `${(Math.abs(frameTorque(i)) * 1000).toFixed(2)} mN·m` },
    ];
  }
  if (p.kind === "laplace") {
    const i = sol.el.get(elementKey(p.id, ""))?.i ?? 0;
    return [
      { label: "I", value: fmtA(i) },
      { label: "F", value: `${(Math.abs(laplaceForce(p, reader(sol, p.id))) * 1000).toFixed(1)} mN` },
    ];
  }
  if (def?.reading) {
    const r = def.reading(p, reader(sol, p.id), field, rms ? reader(rms, p.id) : undefined);
    const shown = r.text ? `${r.text} ${r.suffix}` : "—";
    return p.state.blown ? [{ label: "", value: `${shown} · ${S.inspector.blown}` }] : [{ label: "", value: shown }];
  }
  const sym = symbolFor(p);
  if (!def || !sym) return [];
  if (p.state.blown) return [{ label: "", value: S.inspector.blown }];
  // alternating current: effective values
  if (rms && !stateWord(p)) {
    const e = rms.el.get(elementKey(p.id, ""));
    const out = [
      { label: "U~", value: fmtV(Math.abs(e?.u ?? 0)) },
      { label: "I~", value: fmtA(e?.i ?? 0) },
    ];
    if (["lamp", "resistor", "resistorModule", "motor"].includes(def.kind)) out.push({ label: "P", value: fmtW(e?.p ?? 0) });
    return out;
  }
  const volt = (name: string) => sol.v.get(canonical(resolveTerminal(p, name))) ?? 0;
  const e = sol.el.get(elementKey(p.id, ""));
  if (def.category === "power")
    return [
      { label: "U", value: fmtV(volt("+") - volt("-")) },
      { label: "I", value: `${fmtA(-(e?.i ?? 0))}${sol.limited.includes(p.id) ? ` · ${S.inspector.limited}` : ""}` },
    ];
  const word = stateWord(p);
  if (p.kind === "twoway") return [{ label: "", value: word! }];
  if (p.kind === "rheostat") {
    const ac = sol.el.get(elementKey(p.id, "ac"));
    const cb = sol.el.get(elementKey(p.id, "cb"));
    return [
      { label: "AC", value: `${fmtV(Math.abs(ac?.u ?? 0))} · ${fmtA(ac?.i ?? 0)}` },
      { label: "CB", value: `${fmtV(Math.abs(cb?.u ?? 0))} · ${fmtA(cb?.i ?? 0)}` },
    ];
  }
  const [t0, t1] = sym.terms;
  const u = Math.abs(volt(t0) - volt(t1));
  if (word) return [{ label: "U", value: fmtV(u) }];
  const out = [
    { label: "U", value: fmtV(u) },
    { label: "I", value: fmtA(e?.i ?? 0) },
  ];
  if (["lamp", "resistor", "resistorModule", "motor"].includes(def.kind)) out.push({ label: "P", value: fmtW(e?.p ?? 0) });
  return out;
}

export interface HouseInfo {
  r: HouseReadings;
  kwh: number;
  cost: number;
  onResetEnergy: () => void;
}

export function Inspector({
  doc,
  sol,
  selected,
  onFocus,
  focused,
  onDuplicate,
  onStudy,
  house,
  field,
  rms,
}: {
  doc: BenchDoc;
  sol: Solution;
  selected: Selection;
  onFocus: (id: string) => void;
  /** the part looked at closely now */
  focused: string | null;
  onDuplicate: (id: string) => void;
  /** opens the study of a part (for the parts that can be studied) */
  onStudy: (part: Part) => void;
  house?: HouseInfo;
  field?: (at: V3) => V3;
  rms?: Solution;
}) {
  // re-read the timed values as the clock runs
  useSim();
  const part = selected?.kind === "part" ? doc.parts.find((p) => p.id === selected.id) : undefined;
  const def = part && defOf(part.kind);

  if (selected?.kind === "wire")
    return (
      <Card>
        <Title>{S.inspector.cable}</Title>
        <Button
          variant="destructive"
          className="bg-(--e-red-soft)"
          icon={<Trash2 size={14} />}
          onClick={() => benchStore.change((d) => edit.removeWire(d, selected.id))}
        >
          {S.inspector.remove}
        </Button>
      </Card>
    );

  if (!part || !def) {
    const rows = doc.parts.filter(
      (p) => defOf(p.kind)?.symbol || defOf(p.kind)?.reading || ["laplace", "rod", "electroscope", "pithBall"].includes(p.kind),
    );
    if (!rows.length) return null;
    return (
      <Card>
        <Title>{S.inspector.readings}</Title>
        <div className="max-h-[52vh] overflow-y-auto">
          <Group testid="readings">
            {rows.map((p) => (
              <Row key={p.id} label={p.label} strong>
                <Value>
                  {readingsOf(p, sol, field, rms)
                    .map((r) => (["AC", "CB", "F", "h", "θ"].includes(r.label) ? `${r.label} ${r.value}` : r.value))
                    .join(" · ")}
                </Value>
              </Row>
            ))}
          </Group>
        </div>
      </Card>
    );
  }

  if (part.kind === "house" && house) return <HousePanel part={part} def={def} house={house} />;
  const readings = readingsOf(part, sol, field, rms);
  const props = def.props.filter((pd) => !pd.when || pd.when(part));
  const toggle = () => benchStore.change((d) => edit.setState(d, part.id, { closed: !part.state.closed }));
  const word = onWord(part);
  const duplicate = S.inspector.duplicate.replace(/\s*\(.*\)\s*$/, "");
  return (
    <Card>
      <div className="flex items-baseline gap-2 px-1">
        <input
          key={`${part.id}:${part.label}`}
          aria-label={S.inspector.label}
          className="-ms-1 w-24 rounded-md bg-transparent px-1 text-[17px] font-semibold tracking-[-0.02em] outline-none hover:bg-(--e-hover) focus:bg-(--e-field)"
          defaultValue={part.label}
          onBlur={(e) => {
            const v = e.target.value.trim();
            if (v && v !== part.label) benchStore.change((d) => edit.rename(d, part.id, v));
          }}
          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        />
        <span className="ms-auto truncate text-[12px] text-(--e-soft)">{L(def.name)}</span>
      </div>

      {(props.length > 0 || word || part.kind === "twoway") && (
        <Group>
          {word && (
            <Row label={word}>
              <Switch checked={!!part.state.closed} onChange={toggle} label={word} />
            </Row>
          )}
          {part.kind === "twoway" && (
            <div className="p-1.5">
              <Segmented
                label={stateWord(part)!}
                stretch
                value={part.state.closed ? 2 : 1}
                onChange={(v) => v !== (part.state.closed ? 2 : 1) && toggle()}
                options={[
                  { value: 1, label: S.inspector.pos1 },
                  { value: 2, label: S.inspector.pos2 },
                ]}
              />
            </div>
          )}
          {props.map((pd) =>
            pd.range ? (
              <RangeProp key={pd.key} part={part} pd={pd} />
            ) : (
              <Row key={pd.key} label={L(pd.label)}>
                <Popup
                  label={L(pd.label)}
                  value={String(propOf(part, pd.key))}
                  options={pd.options.map((o) => ({ value: String(o.value), label: L(o.label) }))}
                  onChange={(v) => {
                    const opt = pd.options.find((o) => String(o.value) === v);
                    if (opt) benchStore.change((d) => edit.setProp(d, part.id, pd.key, opt.value));
                  }}
                />
              </Row>
            ),
          )}
        </Group>
      )}

      <div className="grid grid-cols-4 gap-x-1 gap-y-1.5">
        <Action on={focused === part.id} onClick={() => onFocus(part.id)} icon={<Focus size={17} />} label={S.focus.focus} />
        {part.kind in STUDIED && <Action onClick={() => onStudy(part)} icon={<ScanSearch size={17} />} label={S.study.study} />}
        {part.state.blown && (
          <Action
            onClick={() => benchStore.change((d) => edit.setState(d, part.id, { blown: false }))}
            icon={<Lightbulb size={17} />}
            label={part.kind === "multimeter" ? S.inspector.replaceFuse : S.inspector.replace}
          />
        )}
        {part.kind === "rod" && (
          <Action
            onClick={() => benchStore.change((d) => edit.setProps(d, part.id, { charge: propOf(part, "material") === "glass" ? 1 : -1 }))}
            icon={<Sparkles size={17} />}
            label={S.inspector.rub}
          />
        )}
        {(part.kind === "rod" || part.kind === "electroscope" || part.kind === "pithBall") && (
          <Action
            onClick={() => benchStore.change((d) => edit.setProps(d, part.id, { charge: 0 }))}
            icon={<Hand size={17} />}
            label={S.inspector.touchHand}
          />
        )}
        <Action
          onClick={() => benchStore.change((d) => edit.rotate(d, part.id))}
          icon={<RotateCw size={17} />}
          label={def.mount === "board" ? S.inspector.turnRound : S.inspector.rotate}
        />
        {part.kind !== "house" && (
          <Action onClick={() => onDuplicate(part.id)} icon={<CopyPlus size={17} />} label={duplicate} title={S.inspector.duplicate} />
        )}
        <Action
          danger
          onClick={() => benchStore.change((d) => edit.removeParts(d, [part.id]))}
          icon={<Trash2 size={17} />}
          label={S.inspector.remove}
        />
      </div>

      {readings.length > 0 && (
        <Group testid="part-readings">
          {readings.map((r, i) => (
            <Row key={i} label={L(r.label) || S.inspector.readings}>
              <span className="text-[13px] font-semibold tabular-nums text-(--e-ink)">{r.value}</span>
            </Row>
          ))}
        </Group>
      )}
    </Card>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div className="e-glass pointer-events-auto flex w-[264px] flex-col gap-2.5 rounded-[22px] p-3" data-testid="inspector">
      {children}
    </div>
  );
}

function Title({ children }: { children: React.ReactNode }) {
  return <div className="px-1 text-[15px] font-semibold tracking-[-0.01em]">{children}</div>;
}

/** a setting moved with a slider: one undo step per drag */
function RangeProp({ part, pd }: { part: Part; pd: NonNullable<ReturnType<typeof defOf>>["props"][number] }) {
  const r = pd.range!;
  const value = Number(propOf(part, pd.key));
  const shown = r.unit ? `${value.toFixed(r.step < 1 ? 1 : 0)} ${r.unit}` : `${Math.round(value * 100)} %`;
  const pct = `${((value - r.min) / (r.max - r.min || 1)) * 100}%`;
  return (
    <label className="flex flex-col gap-0.5 px-3 pb-1.5 pt-2.5 text-[13px]">
      <span className="flex justify-between">
        {L(pd.label)}
        <span className="font-medium tabular-nums text-(--e-soft)">{shown}</span>
      </span>
      <input
        type="range"
        min={r.min}
        max={r.max}
        step={r.step}
        value={value}
        aria-label={L(pd.label)}
        onPointerDown={() => benchStore.begin()}
        onPointerUp={() => benchStore.end()}
        onKeyDown={() => benchStore.begin()}
        onKeyUp={() => benchStore.end()}
        onChange={(e) => benchStore.live((d) => edit.setProp(d, part.id, pd.key, Number(e.target.value)))}
        className="e-range w-full"
        style={{ "--p": pct } as React.CSSProperties}
      />
    </label>
  );
}

const fmtWatts = (w: number) => (w >= 1000 ? `${(w / 1000).toFixed(2)} kW` : `${w.toFixed(0)} W`);
const fmtMilli = (a: number) => (a >= 1 ? `${a.toFixed(2)} A` : `${(a * 1000).toFixed(a < 0.01 ? 1 : 0)} mA`);

/** the house: its settings, then what the meter and the protections see */
function HousePanel({ part, def, house }: { part: Part; def: NonNullable<ReturnType<typeof defOf>>; house: HouseInfo }) {
  const { r } = house;
  const danger = { none: "", felt: S.house.felt, hold: S.house.hold, danger: S.house.danger }[r.danger];
  const rows: [string, string][] = [
    [S.house.lamp, fmtWatts(r.lamp)],
    [S.house.socket1, fmtWatts(r.app1)],
    [S.house.socket2, fmtWatts(r.app2)],
    [S.house.total, fmtWatts(r.total)],
    [S.house.leak, fmtMilli(r.leak)],
    [S.house.body, r.body > 1e-6 ? fmtMilli(r.body) : "0"],
    [S.house.tester, r.testerLit ? S.house.lit : S.house.notLit],
    [S.house.energy, `${house.kwh.toFixed(2)} kWh`],
    [S.house.cost, `${house.cost.toFixed(2)} DA`],
  ];
  return (
    <Card>
      <Title>{S.house.title}</Title>
      <div className="max-h-[34vh] overflow-y-auto">
        <Group>
          {def.props.map((pd) => (
            <Row key={pd.key} label={L(pd.label)}>
              <Popup
                small
                label={L(pd.label)}
                value={String(propOf(part, pd.key))}
                options={pd.options.map((o) => ({ value: String(o.value), label: L(o.label) }))}
                onChange={(v) => {
                  const opt = pd.options.find((o) => String(o.value) === v);
                  if (opt) benchStore.change((d) => edit.setProps(d, part.id, { [pd.key]: opt.value }));
                }}
              />
            </Row>
          ))}
        </Group>
      </div>
      {danger && (
        <div
          className={`rounded-xl px-3 py-2 text-[13px] font-semibold ${r.danger === "felt" ? "bg-(--e-orange-soft) text-(--e-orange-ink)" : "bg-(--e-red-soft) text-(--e-red-ink)"}`}
        >
          {danger}
        </div>
      )}
      <Caption>{S.inspector.readings}</Caption>
      <Group testid="house-readings" className="-mt-1.5">
        {rows.map(([k, v]) => (
          <Row key={k} label={k}>
            <span className="text-[13px] font-semibold tabular-nums">{v}</span>
          </Row>
        ))}
      </Group>
      <Button onClick={house.onResetEnergy} icon={<RotateCcw size={14} />}>
        {S.house.resetMeter}
      </Button>
    </Card>
  );
}
