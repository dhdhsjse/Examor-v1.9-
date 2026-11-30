// Electricity Lab: a circuit drawn in 2D (the Circuit Studio of the exam app, /circuits) turned into a bench. Each symbol
// becomes the school module that matches it (its value picks the nearest setting), the parts stand on the table where the
// symbols are on the paper, and each node of the drawing becomes banana cables between the sockets it joins. The lab's
// schematic keeps the symbols where they were drawn. Meters are plugged the right way round (current into +).

import { endsOf, onPath, terminalsOf, type P } from "@/app/_lib/circuit/geometry";
import type { CircuitComponent, CircuitConfig, ComponentType } from "@/app/_lib/circuit/types";
import { CAPACITANCES, INDUCTOR_L } from "../catalog/rlc";
import { RESISTOR_MODULE_VALUES } from "../catalog/instruments";
import { LAMP_RATINGS, defOf } from "../catalog/parts";
import { type BenchDoc, CABLE_COLORS, type Part, type PropValue, type Rot, type SymbolPlace, type Wire, emptyDoc, newId } from "./doc";
import { reader, solve } from "./solver";

const SI: Record<string, number> = { p: 1e-12, n: 1e-9, µ: 1e-6, μ: 1e-6, u: 1e-6, m: 1e-3, k: 1e3, K: 1e3, M: 1e6 };

/** "10 kΩ" → 10000, "4,7 μF" → 4.7e-6, "6 V" → 6 (a prefix counts only when a unit follows it). Null: no number. */
export function parseValue(value: string): number | null {
  const m = value.trim().match(/^([-+]?\d+(?:[.,]\d+)?)\s*(?:([pnµμukKmM])(?=\S))?/);
  if (!m) return null;
  const n = Number(m[1].replace(",", "."));
  return Number.isFinite(n) ? n * (m[2] ? SI[m[2]] : 1) : null;
}

/** The option nearest a value, on a log scale (10 kΩ asked, 4.7 kΩ or 10 kΩ offered…). */
const nearest = (options: number[], v: number) => options.reduce((best, o) => (Math.abs(Math.log(o / v)) < Math.abs(Math.log(best / v)) ? o : best), options[0]);

interface Made {
  kind: string;
  props: Record<string, PropValue>;
  /** the part's terminal for the drawing's first and second terminal */
  terms: [string, string];
  closed?: boolean;
}

const VOLT_LIKE = /V\s*$/;

/** The module for a symbol. `emf`: the voltage of the circuit's only source, when there is one (a lamp with no value gets the
 *  rating that suits it). */
function moduleFor(c: CircuitComponent, emf: number | null): Made {
  const v = c.value ? parseValue(c.value) : null;
  const sym = (kind: string): [string, string] => (defOf(kind)?.symbol?.terms.slice(0, 2) as [string, string]) ?? ["a", "b"];
  switch (c.type as ComponentType) {
    case "battery": {
      // the long plate (+) is the drawing's second terminal
      if (v === null || v === 4.5) return { kind: "battery", props: {}, terms: ["-", "+"] };
      if (v === 9) return { kind: "battery9", props: {}, terms: ["-", "+"] };
      if (v === 1.5) return { kind: "cell", props: {}, terms: ["-", "+"] };
      return { kind: "supply", props: { volts: Math.round(Math.min(12, Math.max(0, v)) * 10) / 10 }, terms: ["-", "+"] };
    }
    case "resistor":
      return { kind: "resistorModule", props: v && v > 0 ? { ohms: nearest(RESISTOR_MODULE_VALUES, v) } : {}, terms: sym("resistorModule") };
    case "capacitor":
      return { kind: "capacitor", props: v && v > 0 ? { farads: nearest(CAPACITANCES, v) } : {}, terms: sym("capacitor") };
    case "inductor":
      return { kind: "inductor", props: v && v > 0 ? { henry: nearest(INDUCTOR_L, v) } : {}, terms: sym("inductor") };
    case "switch":
      return { kind: "switch", props: {}, terms: sym("switch"), closed: !!c.closed };
    case "lamp": {
      const ratings = Object.entries(LAMP_RATINGS);
      const volts = v && v > 0 && VOLT_LIKE.test(c.value) ? v : null;
      let rating = "4.5V";
      if (volts !== null) rating = ratings.reduce((b, [k, r]) => (Math.abs(r.u - volts) < Math.abs(LAMP_RATINGS[b].u - volts) ? k : b), "4.5V");
      else if (emf !== null) rating = ratings.find(([, r]) => r.u >= emf - 0.01)?.[0] ?? "12V";
      return { kind: "lamp", props: { rating }, terms: sym("lamp") };
    }
    case "diode":
      // the triangle's base (anode) is the first terminal
      return { kind: "diode", props: {}, terms: ["+", "-"] };
    case "ammeter":
      return { kind: "ammeter", props: {}, terms: ["-", "+"] };
    case "voltmeter":
      return { kind: "voltmeter", props: {}, terms: ["-", "+"] };
  }
}

const same = (a: P, b: P) => Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5;

/** The drawing's nodes: for each, the component terminals it joins ("<componentId>:0|1"), in the drawing's coordinates. */
export function circuitNodes(config: Pick<CircuitConfig, "components" | "wires">): { term: string; at: P }[][] {
  const parent = new Map<string, string>();
  const find = (k: string): string => {
    let r = k;
    while (parent.get(r) !== r) r = parent.get(r)!;
    parent.set(k, r);
    return r;
  };
  const add = (k: string) => parent.has(k) || parent.set(k, k);
  const union = (a: string, b: string) => parent.set(find(a), find(b));

  const terms = config.components.flatMap((c) => terminalsOf(c).map((at, i) => ({ term: `${c.id}:${i}`, at })));
  terms.forEach((t) => add(t.term));
  config.wires.forEach((w) => add(`w:${w.id}`));
  // terminals on the same point (two symbols end to end)
  for (let i = 0; i < terms.length; i++) for (let j = i + 1; j < terms.length; j++) if (same(terms[i].at, terms[j].at)) union(terms[i].term, terms[j].term);
  for (const w of config.wires) {
    if (w.points.length < 4) continue;
    for (const e of endsOf(w)) {
      // a wire is joined to a terminal its end is on, to a wire that ends there too, and to a wire it ends on (a T)
      for (const t of terms) if (same(t.at, e)) union(`w:${w.id}`, t.term);
      for (const o of config.wires) if (o !== w && o.points.length >= 4 && onPath(o.points, e)) union(`w:${w.id}`, `w:${o.id}`);
    }
  }
  const groups = new Map<string, { term: string; at: P }[]>();
  for (const t of terms) {
    const r = find(t.term);
    groups.set(r, [...(groups.get(r) ?? []), t]);
  }
  return [...groups.values()].filter((g) => g.length >= 2);
}

/** Cables for one node: the shortest tree over its terminals (as they are on the paper), so the bench reads like the drawing. */
function tree(points: P[]): [number, number][] {
  const inTree = [0];
  const out: [number, number][] = [];
  while (inTree.length < points.length) {
    let best: [number, number] | null = null;
    let bestD = Infinity;
    for (const i of inTree)
      for (let j = 0; j < points.length; j++) {
        if (inTree.includes(j)) continue;
        const d = Math.abs(points[i].x - points[j].x) + Math.abs(points[i].y - points[j].y);
        if (d < bestD) {
          bestD = d;
          best = [i, j];
        }
      }
    out.push(best!);
    inTree.push(best![1]);
  }
  return out;
}

/** how far from the middle the parts may stand: what the bench shows at its first view */
const TABLE_HALF = { x: 26, z: 16 };
const GAP = { x: 4, z: 6 };

/** Where the parts stand: the drawing's places scaled onto the table, then pushed apart until no two plates touch. */
function placeOnTable(items: { x: number; y: number; w: number; d: number }[]): { x: number; z: number }[] {
  if (!items.length) return [];
  const xs = items.map((i) => i.x);
  const ys = items.map((i) => i.y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const w = Math.max(...xs) - Math.min(...xs);
  const h = Math.max(...ys) - Math.min(...ys);
  const s = Math.min(w ? (2 * TABLE_HALF.x - 12) / w : Infinity, h ? (2 * TABLE_HALF.z - 8) / h : Infinity, 0.15);
  const at = items.map((i) => ({ x: (i.x - cx) * s, z: (i.y - cy) * s, w: i.w, d: i.d }));
  for (let iter = 0; iter < 120; iter++) {
    let moved = false;
    for (let i = 0; i < at.length; i++)
      for (let j = i + 1; j < at.length; j++) {
        const a = at[i];
        const b = at[j];
        const ox = (a.w + b.w) / 2 + GAP.x - Math.abs(a.x - b.x);
        const oz = (a.d + b.d) / 2 + GAP.z - Math.abs(a.z - b.z);
        if (ox <= 0 || oz <= 0) continue;
        moved = true;
        // apart along the way they are already most apart (left/right first when they are level)
        if (ox / (a.w + b.w) < oz / (a.d + b.d) || Math.abs(a.z - b.z) < 0.01) {
          const sgn = a.x < b.x || (a.x === b.x && i < j) ? -1 : 1;
          a.x += (sgn * (ox + 0.2)) / 2;
          b.x -= (sgn * (ox + 0.2)) / 2;
        } else {
          const sgn = a.z < b.z ? -1 : 1;
          a.z += (sgn * (oz + 0.2)) / 2;
          b.z -= (sgn * (oz + 0.2)) / 2;
        }
      }
    if (!moved) break;
  }
  // still wider than the view: bring everything in (centred)
  const mx = Math.max(...at.map((a) => Math.abs(a.x) + a.w / 2));
  const mz = Math.max(...at.map((a) => Math.abs(a.z) + a.d / 2));
  const k = Math.min(1, TABLE_HALF.x / mx, TABLE_HALF.z / mz);
  return at.map((a) => ({ x: Math.round(a.x * k * 2) / 2, z: Math.round(a.z * k * 2) / 2 }));
}

/** 2D rotation (degrees clockwise) → the schematic's quarter turns (rotXZ: a quarter turn takes the first terminal down). */
const rotOf = (deg: number): Rot => ((4 - ((((Math.round(deg / 90) % 4) + 4) % 4) as number)) % 4) as Rot;
/** The lab's symbols have their terminals 30 apart from the middle, the Circuit Studio's 40. */
const SCH_SCALE = 0.75;

/** parts that work the same either way round (their two sockets can be swapped) */
const EITHER_WAY = new Set(["lamp", "resistorModule", "switch", "capacitor", "inductor"]);

const METER_RANGES: Record<string, number[]> = { ammeter: [0.1, 1, 5], voltmeter: [3, 15, 30] };

/** The bench for a drawing (a new bench: its own id). */
export function benchFromCircuit(config: Pick<CircuitConfig, "components" | "wires">): BenchDoc {
  const sources = config.components.filter((c) => c.type === "battery");
  const emf = sources.length === 1 ? (sources[0].value ? parseValue(sources[0].value) : 4.5) : null;
  const made = config.components.map((c) => ({ c, m: moduleFor(c, emf) }));

  // labels: the drawing's own when it is short and used once, else the kind's next free one ("R", "R" → R1, R2)
  const own = (c: CircuitComponent) => c.label.trim();
  const uses = new Map<string, number>();
  made.forEach(({ c }) => uses.set(own(c), (uses.get(own(c)) ?? 0) + 1));
  const keeps = (c: CircuitComponent) => !!own(c) && own(c).length <= 4 && uses.get(own(c)) === 1;
  const taken = new Set(made.filter(({ c }) => keeps(c)).map(({ c }) => own(c)));
  const labelOf = (c: CircuitComponent, kind: string) => {
    if (keeps(c)) return own(c);
    const prefix = defOf(kind)?.labelPrefix ?? "P";
    for (let n = 1; ; n++)
      if (!taken.has(`${prefix}${n}`)) {
        taken.add(`${prefix}${n}`);
        return `${prefix}${n}`;
      }
  };

  const places = placeOnTable(
    made.map(({ c, m }) => {
      const plate = defOf(m.kind)?.plate ?? { w: 9, d: 8 };
      return { x: c.x, y: c.y, w: plate.w, d: plate.d };
    }),
  );

  const parts: Part[] = made.map(({ c, m }, i) => {
    const def = defOf(m.kind)!;
    const label = labelOf(c, m.kind);
    return {
      id: newId(m.kind.slice(0, 3)),
      kind: m.kind,
      label,
      x: places[i].x,
      z: places[i].z,
      rot: 0,
      props: m.props,
      state: { ...def.initial, ...(m.closed !== undefined ? { closed: m.closed } : {}) },
    };
  });

  // a part that works either way round is plugged so that each socket faces the side its cables go to (no crossed cables)
  const nodes = circuitNodes(config);
  const index = new Map(made.map(({ c }, i) => [c.id, i]));
  const nodeOf = new Map(nodes.flatMap((node) => node.map((n) => [n.term, node] as const)));
  const flipped = new Set<number>();
  made.forEach(({ c, m }, i) => {
    if (!EITHER_WAY.has(m.kind)) return;
    const side = (t: number) => {
      const others = (nodeOf.get(`${c.id}:${t}`) ?? []).filter((n) => !n.term.startsWith(`${c.id}:`));
      return others.length ? others.reduce((sum, n) => sum + places[index.get(n.term.slice(0, n.term.lastIndexOf(":")))!].x, 0) / others.length : null;
    };
    const [x0, x1] = [side(0), side(1)];
    if (x0 !== null && x1 !== null && x0 > x1 + 0.5) {
      m.terms = [m.terms[1], m.terms[0]];
      flipped.add(i);
    }
  });

  const termId = (t: string) => {
    const k = index.get(t.slice(0, t.lastIndexOf(":")))!;
    return `${parts[k].id}:${made[k].m.terms[Number(t.slice(t.lastIndexOf(":") + 1))]}`;
  };

  // cables: red on the source's +, black on its −, the other colours in turn for the other nodes
  const wires: Wire[] = [];
  const sourceIds = new Set(parts.filter((p) => ["battery", "battery9", "cell", "supply"].includes(p.kind)).map((p) => p.id));
  let other = 0;
  for (const node of nodes) {
    const ids = node.map((n) => termId(n.term));
    const plus = ids.some((t) => sourceIds.has(t.slice(0, t.indexOf(":"))) && t.endsWith(":+"));
    const minus = ids.some((t) => sourceIds.has(t.slice(0, t.indexOf(":"))) && t.endsWith(":-"));
    const color = plus ? CABLE_COLORS[0] : minus ? CABLE_COLORS[1] : CABLE_COLORS[2 + (other++ % 3)];
    for (const [i, j] of tree(node.map((n) => n.at))) wires.push({ id: newId("w"), a: ids[i], b: ids[j], color });
  }

  // the lab's schematic: each symbol where it was drawn, turned as it was
  const schematic: Record<string, SymbolPlace> = {};
  made.forEach(({ c }, i) => {
    // (a part plugged the other way round has its symbol turned round too, so the symbol's ends stay where they were drawn)
    schematic[parts[i].id] = { x: Math.round(c.x * SCH_SCALE), y: Math.round(c.y * SCH_SCALE), rot: rotOf(c.rotation + (flipped.has(i) ? 180 : 0)) };
  });

  orientMeters(parts, wires, schematic);
  return { ...emptyDoc(), parts, wires, schematic };
}

/** Meters the right way round (current into +, + at the higher potential) and on the smallest range that holds the value.
 *  Switches count as closed for this; a capacitor or a coil is taken at the start and, when that shows nothing, at the end. */
function orientMeters(parts: Part[], wires: Wire[], schematic: Record<string, SymbolPlace>) {
  const meters = parts.filter((p) => p.kind === "ammeter" || p.kind === "voltmeter");
  if (!meters.length) return;
  const closed = parts.map((p) => (p.kind === "switch" ? { ...p, state: { ...p.state, closed: true } } : p));
  const value = (p: Part, s: ReturnType<typeof solve>) => {
    const r = reader(s, p.id)("");
    return p.kind === "ammeter" ? (r?.i ?? 0) : (r?.u ?? 0);
  };
  let sol = solve(closed, wires);
  if (meters.every((m) => Math.abs(value(m, sol)) < 1e-6)) sol = solve(closed, wires, 0, { state: {}, dt: 1e6 });
  for (const m of meters) {
    const v = value(m, sol);
    if (v < -1e-6) {
      for (const w of wires) {
        w.a = swapEnd(w.a, m.id);
        w.b = swapEnd(w.b, m.id);
      }
      const sp = schematic[m.id];
      if (sp) sp.rot = ((sp.rot + 2) % 4) as Rot;
    }
    const range = METER_RANGES[m.kind].find((r) => r >= Math.abs(v) * 1.1);
    if (Math.abs(v) > 1e-6 && range !== undefined) m.props = { ...m.props, range };
  }
}

const swapEnd = (t: string, partId: string) => (t === `${partId}:+` ? `${partId}:-` : t === `${partId}:-` ? `${partId}:+` : t);
