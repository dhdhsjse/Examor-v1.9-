"use client";
// Electricity Lab: the inspector — the selected part's name, settings, actions and readings; with nothing selected, the
// readings of every part.

import { Eye, Hand, Lightbulb, RotateCcw, RotateCw, Sparkles, ToggleLeft, Trash2 } from "lucide-react";
import type { HouseReadings } from "../catalog/house";
import { calorimeterReading, heatOf, hoistEnergies, hoistReading } from "../catalog/energy";
import { laplaceForce } from "../catalog/magnets";
import { clockStore, useSim } from "../core/clock";
import type { V3 } from "../core/field";
import { defOf, propOf, symbolFor } from "../catalog/parts";
import type { BenchDoc, Part } from "../core/doc";
import { resolveTerminal } from "../core/geometry";
import { L } from "../i18n/lang";
import { type Solution, canonical, elementKey, reader } from "../core/solver";
import { benchStore, edit } from "../core/store";
import { S } from "../strings";
import type { Selection } from "../view3d/Bench3D";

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
      return [{ label: "θ", value: `${calorimeterReading(p).text} °C` }, ...base, { label: S.inspector.heat, value: `${heatOf(s, p.id).toFixed(0)} J` }];
    const en = hoistEnergies(p, s);
    return [
      { label: "h", value: `${hoistReading(p).text} cm` },
      ...base,
      { label: S.inspector.we, value: `${en.we.toFixed(2)} J` },
      { label: S.inspector.ep, value: `${en.ep.toFixed(2)} J` },
    ];
  }
  if (p.kind === "rod" || p.kind === "electroscope") {
    const q = Number(p.props.charge ?? 0);
    return [{ label: "q", value: q > 0.005 ? `+${q.toFixed(2)}` : q < -0.005 ? q.toFixed(2) : S.inspector.neutral }];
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
  house,
  field,
  rms,
}: {
  doc: BenchDoc;
  sol: Solution;
  selected: Selection;
  onFocus: (id: string) => void;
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
        <div className="flex flex-wrap gap-2">
          <Chip
            danger
            onClick={() => benchStore.change((d) => edit.removeWire(d, selected.id))}
            icon={<Trash2 size={14} />}
            label={S.inspector.remove}
          />
        </div>
      </Card>
    );

  if (!part || !def) {
    const rows = doc.parts.filter((p) => defOf(p.kind)?.symbol || defOf(p.kind)?.reading || ["laplace", "rod", "electroscope"].includes(p.kind));
    if (!rows.length) return null;
    return (
      <Card>
        <Title>{S.inspector.readings}</Title>
        <div className="flex flex-col gap-1 text-[13px]" data-testid="readings">
          {rows.map((p) => (
            <div key={p.id} className="flex items-baseline justify-between gap-3">
              <span className="font-bold">{p.label}</span>
              <span className="tabular-nums text-(--e-ink-2)">
                {readingsOf(p, sol, field, rms)
                  .map((r) => (["AC", "CB", "F", "h", "θ"].includes(r.label) ? `${r.label} ${r.value}` : r.value))
                  .join(" · ")}
              </span>
            </div>
          ))}
        </div>
      </Card>
    );
  }

  if (part.kind === "house" && house) return <HousePanel part={part} def={def} house={house} />;
  const readings = readingsOf(part, sol, field, rms);
  return (
    <Card>
      <div className="flex items-center gap-2">
        <input
          key={`${part.id}:${part.label}`}
          aria-label={S.inspector.label}
          className="w-20 rounded-md bg-transparent px-1 text-[15px] font-extrabold outline-none focus:bg-(--e-field)"
          defaultValue={part.label}
          onBlur={(e) => {
            const v = e.target.value.trim();
            if (v && v !== part.label) benchStore.change((d) => edit.rename(d, part.id, v));
          }}
          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        />
        <span className="ml-auto text-[12px] font-bold text-(--e-soft)">{L(def.name)}</span>
      </div>

      {def.props.map((pd) =>
        pd.range ? (
          <RangeProp key={pd.key} part={part} pd={pd} />
        ) : (
          <label key={pd.key} className="flex items-center justify-between gap-3 text-[13px]">
            <span className="font-bold text-(--e-ink-2)">{L(pd.label)}</span>
            <select
              className="rounded-lg bg-(--e-field) px-2 py-1 text-[13px] font-bold outline-none"
              value={String(propOf(part, pd.key))}
              onChange={(e) => {
                const opt = pd.options.find((o) => String(o.value) === e.target.value);
                if (opt) benchStore.change((d) => edit.setProp(d, part.id, pd.key, opt.value));
              }}
            >
              {pd.options.map((o) => (
                <option key={String(o.value)} value={String(o.value)}>
                  {L(o.label)}
                </option>
              ))}
            </select>
          </label>
        ),
      )}

      <div className="flex flex-wrap gap-2">
        {stateWord(part) && (
          <Chip
            on={!!part.state.closed}
            onClick={() => benchStore.change((d) => edit.setState(d, part.id, { closed: !part.state.closed }))}
            icon={<ToggleLeft size={14} />}
            label={stateWord(part)!}
          />
        )}
        {part.state.blown && (
          <Chip
            onClick={() => benchStore.change((d) => edit.setState(d, part.id, { blown: false }))}
            icon={<Lightbulb size={14} />}
            label={part.kind === "multimeter" ? S.inspector.replaceFuse : S.inspector.replace}
          />
        )}
        {(def.reading || def.kind === "supply" || def.kind === "oscilloscope") && <Chip onClick={() => onFocus(part.id)} icon={<Eye size={14} />} label={S.inspector.lookCloser} />}
        {part.kind === "rod" && (
          <Chip
            onClick={() => benchStore.change((d) => edit.setProps(d, part.id, { charge: propOf(part, "material") === "glass" ? 1 : -1 }))}
            icon={<Sparkles size={14} />}
            label={S.inspector.rub}
          />
        )}
        {(part.kind === "rod" || part.kind === "electroscope") && (
          <Chip onClick={() => benchStore.change((d) => edit.setProps(d, part.id, { charge: 0 }))} icon={<Hand size={14} />} label={S.inspector.touchHand} />
        )}
        <Chip
          onClick={() => benchStore.change((d) => edit.rotate(d, part.id))}
          icon={<RotateCw size={14} />}
          label={def.mount === "board" ? S.inspector.turnRound : S.inspector.rotate}
        />
        <Chip
          danger
          onClick={() => benchStore.change((d) => edit.removeParts(d, [part.id]))}
          icon={<Trash2 size={14} />}
          label={S.inspector.remove}
        />
      </div>

      {readings.length > 0 && (
        <div className="flex flex-col gap-1 text-[13px]" data-testid="part-readings">
          {readings.map((r, i) => (
            <div key={i} className="flex items-baseline justify-between">
              <span className="font-bold text-(--e-ink-2)">{L(r.label)}</span>
              <span className="tabular-nums font-bold">{r.value}</span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="pointer-events-auto flex w-60 flex-col gap-3 rounded-2xl bg-(--e-glass) p-4 shadow-(--e-shadow) backdrop-blur"
      data-testid="inspector"
    >
      {children}
    </div>
  );
}

function Title({ children }: { children: React.ReactNode }) {
  return <div className="text-[11px] font-extrabold uppercase tracking-wide text-(--e-soft)">{children}</div>;
}

export function Chip({
  on,
  onClick,
  icon,
  label,
  danger,
}: {
  on?: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-bold transition ${
        danger ? "bg-(--e-red-soft) text-(--e-red-ink) hover:bg-(--e-red-soft-hover)" : on ? "bg-(--e-accent) text-(--e-on-accent)" : "bg-(--e-field) text-(--e-ink) hover:bg-(--e-field-hover)"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

/** a setting moved with a slider: one undo step per drag */
function RangeProp({ part, pd }: { part: Part; pd: NonNullable<ReturnType<typeof defOf>>["props"][number] }) {
  const r = pd.range!;
  const value = Number(propOf(part, pd.key));
  const shown = r.unit ? `${value.toFixed(r.step < 1 ? 1 : 0)} ${r.unit}` : `${Math.round(value * 100)} %`;
  return (
    <label className="flex flex-col gap-1 text-[13px]">
      <span className="flex justify-between font-bold text-(--e-ink-2)">
        {L(pd.label)}
        <span className="tabular-nums text-(--e-ink)">{shown}</span>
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
        className="accent-(--e-accent)"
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
      <div className="flex max-h-[38vh] flex-col gap-2 overflow-y-auto pr-1">
        {def.props.map((pd) => (
          <label key={pd.key} className="flex flex-col gap-1 text-[12px]">
            <span className="font-bold text-(--e-ink-2)">{L(pd.label)}</span>
            <select
              className="rounded-lg bg-(--e-field) px-2 py-1 text-[12px] font-bold outline-none"
              value={String(propOf(part, pd.key))}
              onChange={(e) => {
                const opt = pd.options.find((o) => String(o.value) === e.target.value);
                if (opt) benchStore.change((d) => edit.setProps(d, part.id, { [pd.key]: opt.value }));
              }}
            >
              {pd.options.map((o) => (
                <option key={String(o.value)} value={String(o.value)}>
                  {L(o.label)}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {danger && (
        <div
          className={`rounded-xl px-3 py-2 text-[13px] font-bold ${r.danger === "felt" ? "bg-(--e-orange-soft) text-(--e-orange-ink)" : "bg-(--e-red-soft) text-(--e-red-ink)"}`}
        >
          {danger}
        </div>
      )}
      <div className="flex flex-col gap-1 text-[12px]" data-testid="house-readings">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-baseline justify-between gap-3">
            <span className="font-bold text-(--e-ink-2)">{k}</span>
            <span className="tabular-nums font-bold">{v}</span>
          </div>
        ))}
      </div>
      <Chip onClick={house.onResetEnergy} icon={<RotateCcw size={14} />} label={S.house.resetMeter} />
    </Card>
  );
}
