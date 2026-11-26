// Electricity Lab: DC circuit solver (nodal analysis). Each part gives its elements (catalog/parts.ts); every element is a
// conductance, maybe with a source in series and/or a current source beside it, written as its Norton equivalent, so the
// unknowns are the node voltages only. A tiny conductance from each node to ground keeps floating pieces solvable; voltage
// differences inside each piece are unaffected.
// Some elements change with what flows through them; they are guessed, the circuit solved, the guesses fixed, and so on
// until nothing changes: diodes (on / off), the lab supply (fixed voltage / fixed current at its limit) and resistances
// that depend on their current (a lamp's filament is cold, so low, at small currents).

import { type ElementResult, defOf, waveAt } from "../catalog/parts";
import { type Part, type TerminalId, type Wire, isHole, splitTerminal, stripOf } from "./doc";
import { type V3, fieldAt } from "./field";
import { resolveTerminal } from "./geometry";

const R_WIRE = 0.01;
const R_CLOSED = 0.01;
const G_MIN = 1e-9;
const G_OFF = 1e-9;
export const SHORT_CIRCUIT_A = 1.5;

interface Stamp {
  key: string;
  a: number;
  b: number;
  g: number;
  /** source in series, from a to b */
  e: number;
  /** current source pushing current from b to a (out of a, the + end) */
  j: number;
  // current a→b through the element = g·(Va − Vb − e) − j
  diode?: { vf: number; rs: number; on: boolean };
  supply?: { v: number; r: number; ilim: number; cc: boolean };
  nl?: { r: (i: number) => number; now: number };
}

export interface Solution {
  /** voltage of each conductor, by its canonical terminal */
  v: Map<string, number>;
  /** "<partId>" or "<partId>:<key>", and "wire:<id>" */
  el: Map<string, ElementResult>;
  /** batteries delivering a short-circuit current */
  shortCircuit: string[];
  /** lab supplies holding their current limit (element keys) */
  limited: string[];
}

/** One conductor per breadboard strip: holes read their strip. */
export function canonical(t: TerminalId): string {
  if (!isHole(t)) return t;
  const { partId, name } = splitTerminal(t);
  return `${partId}:${stripOf(name)}`;
}

export const elementKey = (partId: string, key: string) => (key ? `${partId}:${key}` : partId);

/** the element as it is under its present guess */
function live(s: Stamp): Stamp {
  if (s.diode) return s.diode.on ? { ...s, g: 1 / s.diode.rs, e: s.diode.vf, j: 0 } : { ...s, g: G_OFF, e: 0, j: 0 };
  if (s.supply) return s.supply.cc ? { ...s, g: G_OFF, e: 0, j: s.supply.ilim } : { ...s, g: 1 / s.supply.r, e: s.supply.v, j: 0 };
  if (s.nl) return { ...s, g: 1 / Math.max(s.nl.now, 1e-6), e: 0, j: 0 };
  return s;
}

const through = (s: Stamp, volts: Float64Array) => {
  const l = live(s);
  return l.g * (volts[s.a] - volts[s.b] - l.e) - l.j;
};

/** The circuit at time t (s): alternating sources take their value at that instant. */
/** what capacitors and coils hold now, by element key: a capacitor's voltage, a coil's current (and the other one) */
export type ReactiveState = Record<string, { v: number; i: number }>;

export interface SolveOptions {
  /** capacitors' voltages and coils' currents now (none: uncharged, no current) */
  state?: ReactiveState;
  /** a time step: solve the instant dt after `state` (trapezoidal rule); without it, the circuit as it is in `state` */
  dt?: number;
}

/** The circuit at time t (s): alternating sources take their value at that instant; capacitors and coils follow `opts`. */
export function solve(parts: Part[], wires: Wire[], time = 0, opts: SolveOptions = {}): Solution {
  const nodeOf = new Map<string, number>();
  const node = (t: TerminalId) => {
    const c = canonical(t);
    let n = nodeOf.get(c);
    if (n === undefined) {
      n = nodeOf.size;
      nodeOf.set(c, n);
    }
    return n;
  };

  const stamps: Stamp[] = [];
  for (const p of parts) {
    const def = defOf(p.kind);
    if (!def) continue;
    const t = (name: string) => node(resolveTerminal(p, name));
    for (const e of def.elements(p)) {
      const base = { key: elementKey(p.id, e.key), a: t(e.a), b: t(e.b), e: 0, j: 0 };
      if (e.type === "R") {
        if (e.rOf) stamps.push({ ...base, g: 1 / e.r, nl: { r: e.rOf, now: e.r } });
        // (a negative resistance keeps its sign: a maintaining device)
        else stamps.push({ ...base, g: 1 / (Math.abs(e.r) < 1e-6 ? 1e-6 : e.r) });
      } else if (e.type === "V") stamps.push({ ...base, g: 1 / e.r, e: e.emf });
      else if (e.type === "VAC") stamps.push({ ...base, g: 1 / e.r, e: (e.offset ?? 0) + e.amp * waveAt(e.wave, e.f, time, e.phase) });
      else if (e.type === "C" || e.type === "L") {
        const prev = opts.state?.[base.key] ?? { v: 0, i: 0 };
        if (opts.dt) {
          // trapezoidal companions: i = g·v − j
          if (e.type === "C") {
            const g = (2 * e.c) / opts.dt;
            stamps.push({ ...base, g, j: g * prev.v + prev.i });
          } else {
            const g = opts.dt / (2 * e.l);
            stamps.push({ ...base, g, j: -(prev.i + g * prev.v) });
          }
        } else if (e.type === "C") stamps.push({ ...base, g: 1e4, e: prev.v });
        else stamps.push({ ...base, g: G_OFF, j: -prev.i });
      }
      else if (e.type === "SW") stamps.push({ ...base, g: e.closed ? 1 / R_CLOSED : G_OFF });
      else if (e.type === "PS") stamps.push({ ...base, g: 1 / e.r, supply: { v: e.v, r: e.r, ilim: e.ilim, cc: false } });
      else stamps.push({ ...base, g: G_OFF, diode: { vf: e.vf, rs: e.rs, on: false } });
    }
  }
  for (const w of wires) stamps.push({ key: `wire:${w.id}`, a: node(w.a), b: node(w.b), g: 1 / R_WIRE, e: 0, j: 0 });

  const n = nodeOf.size;
  const moving = stamps.filter((s) => s.diode || s.supply || s.nl);
  let volts: Float64Array = new Float64Array(n);
  for (let iter = 0; iter < 150; iter++) {
    volts = solveNodes(n, stamps.map(live));
    let changed = false;
    for (const s of moving) {
      const u = volts[s.a] - volts[s.b];
      if (s.diode) {
        const want = s.diode.on ? u >= s.diode.vf - 1e-9 : u > s.diode.vf + 1e-9;
        if (want !== s.diode.on) {
          s.diode.on = want;
          changed = true;
        }
      } else if (s.supply) {
        // delivered current flows out of a (+): −(current a→b)
        const out = -through(s, volts);
        const want = s.supply.cc ? u < s.supply.v - 1e-9 : out > s.supply.ilim + 1e-9;
        if (want !== s.supply.cc) {
          s.supply.cc = want;
          changed = true;
        }
      } else if (s.nl) {
        const i = through(s, volts);
        const next = 0.5 * s.nl.now + 0.5 * s.nl.r(i);
        if (Math.abs(next - s.nl.now) > 1e-7 * Math.max(1, s.nl.now)) changed = true;
        s.nl.now = next;
      }
    }
    if (!changed) break;
  }

  const el = new Map<string, ElementResult>();
  for (const s of stamps) {
    const u = volts[s.a] - volts[s.b];
    const i = through(s, volts);
    el.set(s.key, { u, i, p: u * i });
  }
  const v = new Map<string, number>();
  for (const [c, k] of nodeOf) v.set(c, volts[k]);
  const shortCircuit = parts.filter((p) => p.kind.startsWith("battery") && -(el.get(p.id)?.i ?? 0) > SHORT_CIRCUIT_A).map((p) => p.id);
  const limited = stamps.filter((s) => s.supply?.cc).map((s) => s.key);
  return { v, el, shortCircuit, limited };
}

function solveNodes(n: number, stamps: Stamp[]): Float64Array {
  const A = Array.from({ length: n }, () => new Float64Array(n));
  const rhs = new Float64Array(n);
  for (let k = 0; k < n; k++) A[k][k] += G_MIN;
  for (const { a, b, g, e, j } of stamps) {
    if (a === b) continue;
    A[a][a] += g;
    A[b][b] += g;
    A[a][b] -= g;
    A[b][a] -= g;
    rhs[a] += g * e + j;
    rhs[b] -= g * e + j;
  }
  // Gaussian elimination with partial pivoting
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
    if (piv !== c) {
      [A[c], A[piv]] = [A[piv], A[c]];
      [rhs[c], rhs[piv]] = [rhs[piv], rhs[c]];
    }
    const d = A[c][c];
    if (Math.abs(d) < 1e-300) continue;
    for (let r = c + 1; r < n; r++) {
      const f = A[r][c] / d;
      if (f === 0) continue;
      for (let k = c; k < n; k++) A[r][k] -= f * A[c][k];
      rhs[r] -= f * rhs[c];
    }
  }
  const x = new Float64Array(n);
  for (let r = n - 1; r >= 0; r--) {
    let s = rhs[r];
    for (let k = r + 1; k < n; k++) s -= A[r][k] * x[k];
    x[r] = Math.abs(A[r][r]) < 1e-300 ? 0 : s / A[r][r];
  }
  return x;
}

/** A part's element result reader, for the catalogue's overload / glow functions. */
export const reader = (s: Solution, partId: string) => (key: string) => s.el.get(elementKey(partId, key));

export interface Overload {
  id: string;
  /** how long it holds (ms) */
  ms: number;
  fails: "blow" | "open";
}

/** Parts that the present currents make fail, and when. */
export function overloads(parts: Part[], s: Solution): Overload[] {
  return parts.flatMap((p) => {
    const def = defOf(p.kind);
    if (!def?.overload || p.state.blown) return [];
    const ms = def.overload(p, reader(s, p.id));
    return ms === null ? [] : [{ id: p.id, ms, fails: def.fails ?? "blow" }];
  });
}

export interface Trip {
  id: string;
  ms: number;
  props: Record<string, Part["props"][string]>;
}

/** Settings the present currents change after a while (an installation's breakers). */
export function trips(parts: Part[], s: Solution): Trip[] {
  return parts.flatMap((p) => (defOf(p.kind)?.trips?.(p, reader(s, p.id)) ?? []).map((t) => ({ id: p.id, ...t })));
}

/** Parts the present currents make fail at once or soon (tests). */
export const overloaded = (parts: Part[], s: Solution) => overloads(parts, s).map((o) => o.id);

/** The magnetic field of the whole bench now (magnets, and coils and wires with their present currents). */
export function benchFieldOf(parts: Part[], s: Solution): (at: V3) => V3 {
  const sources = parts.flatMap((p) => defOf(p.kind)?.field?.(p, reader(s, p.id)) ?? []);
  return (at: V3) => fieldAt(sources, at);
}

/** the capacitors and coils on the bench: element key and kind */
export function reactiveElements(parts: Part[]): { key: string; type: "C" | "L" }[] {
  const out: { key: string; type: "C" | "L" }[] = [];
  for (const p of parts) for (const e of defOf(p.kind)?.elements(p) ?? []) if (e.type === "C" || e.type === "L") out.push({ key: elementKey(p.id, e.key), type: e.type });
  return out;
}
export const reactiveKeys = (parts: Part[]) => reactiveElements(parts).map((r) => r.key);

/** One time step: the circuit dt later, and what its capacitors and coils hold then. */
export function stepCircuit(parts: Part[], wires: Wire[], t: number, dt: number, state: ReactiveState): { sol: Solution; state: ReactiveState } {
  // start from the circuit as it really is now (a switch just flipped changes a capacitor's current at once)
  const reactive = reactiveElements(parts);
  const keys = reactive.map((r) => r.key);
  const now = solve(parts, wires, t, { state });
  const start: ReactiveState = {};
  for (const { key, type } of reactive) {
    const held = state[key] ?? { v: 0, i: 0 };
    const e = now.el.get(key);
    // a capacitor keeps its voltage, a coil its current; the other quantity is what the circuit makes now
    start[key] = type === "C" ? { v: held.v, i: e?.i ?? 0 } : { v: e?.u ?? 0, i: held.i };
  }
  const sol = solve(parts, wires, t + dt, { state: start, dt });
  const next: ReactiveState = {};
  for (const key of keys) {
    const e = sol.el.get(key);
    next[key] = { v: e?.u ?? 0, i: e?.i ?? 0 };
  }
  return { sol, state: next };
}
