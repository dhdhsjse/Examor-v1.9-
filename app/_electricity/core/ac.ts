// Electricity Lab: alternating current (4AM). With resistive circuits the circuit at each instant is the circuit with its
// sources at their present value, so a period is followed by solving it at many instants:
//   avg — the average over a period (what a moving-coil needle or a DC meter shows: 0 on pure AC);
//   rms — the effective value of each voltage and current, and the average power (AC meters, heating, glowing);
//   traces — what an oscilloscope draws over its time window.
// Without alternating sources all three are just the DC solution.

import type { ElementResult } from "../catalog/parts";
import { defOf } from "../catalog/parts";
import type { Part, Wire } from "./doc";
import { type Solution, solve } from "./solver";

/** below this frequency the bench is shown live (lamps flicker, needles swing) */
export const SLOW_HZ = 5;
const SAMPLES = 48;

/** the frequencies of the alternating sources on the bench */
export function acFrequencies(parts: Part[]): number[] {
  const out: number[] = [];
  for (const p of parts) for (const e of defOf(p.kind)?.elements(p) ?? []) if (e.type === "VAC" && e.f > 0 && e.amp !== 0) out.push(e.f);
  return out;
}

export interface Analysis {
  /** alternating sources present */
  ac: boolean;
  /** the slowest of them is slow enough to watch live */
  slow: boolean;
  /** the period followed (s) */
  period: number;
  avg: Solution;
  rms: Solution;
}

export function analyze(parts: Part[], wires: Wire[]): Analysis {
  const fs = acFrequencies(parts);
  const dc = () => {
    const s = solve(parts, wires, 0);
    return { ac: false, slow: false, period: 0, avg: s, rms: s };
  };
  if (!fs.length) return dc();
  const period = 1 / Math.min(...fs);
  const sums = new Map<string, { u: number; i: number; p: number; u2: number; i2: number }>();
  const vs = new Map<string, number>();
  const shorts = new Set<string>();
  const limited = new Set<string>();
  for (let k = 0; k < SAMPLES; k++) {
    const s = solve(parts, wires, ((k + 0.5) / SAMPLES) * period);
    for (const [key, e] of s.el) {
      const acc = sums.get(key) ?? { u: 0, i: 0, p: 0, u2: 0, i2: 0 };
      acc.u += e.u;
      acc.i += e.i;
      acc.p += e.p;
      acc.u2 += e.u * e.u;
      acc.i2 += e.i * e.i;
      sums.set(key, acc);
    }
    for (const [c, v] of s.v) vs.set(c, (vs.get(c) ?? 0) + v);
    s.shortCircuit.forEach((x) => shorts.add(x));
    s.limited.forEach((x) => limited.add(x));
  }
  const avgEl = new Map<string, ElementResult>();
  const rmsEl = new Map<string, ElementResult>();
  for (const [key, a] of sums) {
    avgEl.set(key, { u: a.u / SAMPLES, i: a.i / SAMPLES, p: a.p / SAMPLES });
    rmsEl.set(key, { u: Math.sqrt(a.u2 / SAMPLES), i: Math.sqrt(a.i2 / SAMPLES), p: a.p / SAMPLES });
  }
  const v = new Map([...vs].map(([c, x]) => [c, x / SAMPLES]));
  const common = { v, shortCircuit: [...shorts], limited: [...limited] };
  return { ac: true, slow: period > 1 / SLOW_HZ, period, avg: { ...common, el: avgEl }, rms: { ...common, el: rmsEl } };
}

/** An oscilloscope's traces: the voltage of each input to its ground, sampled over the window (10 divisions). */
export function scopeTraces(parts: Part[], wires: Wire[], scope: Part, timePerDiv: number, inputs: string[], points = 240): number[][] {
  const window = 10 * timePerDiv;
  const out = inputs.map(() => new Array<number>(points).fill(0));
  const fs = acFrequencies(parts);
  // nothing alternating: every sample is the same
  const steady = fs.length ? null : solve(parts, wires, 0);
  for (let k = 0; k < points; k++) {
    const s = steady ?? solve(parts, wires, (k / (points - 1)) * window);
    inputs.forEach((name, j) => {
      const e = s.el.get(`${scope.id}:${name}`);
      out[j][k] = e?.u ?? 0;
    });
  }
  return out;
}
