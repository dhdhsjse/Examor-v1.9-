// Electricity Lab: the bench clock and the quantities that change with time (2AS Joule effect, energy chain; 3AS later).
// The clock runs at a chosen speed; each step the client advances what heats or moves, from the circuit's present
// powers. These values are not saved with the bench: Reset puts everything back to its start.

import { useSyncExternalStore } from "react";

export interface ClockState {
  running: boolean;
  /** bench seconds per real second */
  speed: number;
  /** bench time (s) */
  t: number;
}

/** what each timed part holds now (temperature, height, energies…) */
export type SimState = Record<string, Record<string, number>>;

let clock: ClockState = { running: false, speed: 1, t: 0 };
let sim: SimState = {};
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const clockStore = {
  get: () => clock,
  sim: () => sim,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
  set(patch: Partial<ClockState>) {
    clock = { ...clock, ...patch };
    emit();
  },
  /** advance the clock and replace the timed state */
  advance(dt: number, next: SimState) {
    clock = { ...clock, t: clock.t + dt };
    sim = next;
    emit();
  },
  reset() {
    clock = { ...clock, running: false, t: 0 };
    sim = {};
    history.clear();
    emit();
  },
};

export const useClock = () => useSyncExternalStore(clockStore.subscribe, clockStore.get, clockStore.get);
export const useSim = () => useSyncExternalStore(clockStore.subscribe, clockStore.sim, clockStore.sim);

export const fmtClock = (t: number) => {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s < 10 ? "0" : ""}${s.toFixed(1)}`;
};

// ---- Circuits with capacitors and coils: what they hold, and what each oscilloscope input saw ----------------------

const RC_PREFIX = "rc:";
/** capacitors' voltages and coils' currents, kept in the timed state */
export function circuitState(s: SimState): Record<string, { v: number; i: number }> {
  const out: Record<string, { v: number; i: number }> = {};
  for (const [k, x] of Object.entries(s)) if (k.startsWith(RC_PREFIX)) out[k.slice(RC_PREFIX.length)] = { v: x.v ?? 0, i: x.i ?? 0 };
  return out;
}
export function withCircuitState(s: SimState, state: Record<string, { v: number; i: number }>): SimState {
  const next: SimState = {};
  for (const [k, x] of Object.entries(s)) if (!k.startsWith(RC_PREFIX)) next[k] = x;
  for (const [k, x] of Object.entries(state)) next[RC_PREFIX + k] = { v: x.v, i: x.i };
  return next;
}

/** samples of each oscilloscope input over bench time (key "<scope id>:<input>") */
const history = new Map<string, { t: number[]; v: number[] }>();
const MAX_SAMPLES = 6000;
export const scopeHistory = {
  add(key: string, t: number, v: number, every: number) {
    let h = history.get(key);
    if (!h) history.set(key, (h = { t: [], v: [] }));
    if (h.t.length && t - h.t[h.t.length - 1] < every) return;
    h.t.push(t);
    h.v.push(v);
    if (h.t.length > MAX_SAMPLES) {
      h.t.splice(0, h.t.length - MAX_SAMPLES);
      h.v.splice(0, h.v.length - MAX_SAMPLES);
    }
  },
  /** the window [from, to] as `points` values (0 where nothing was recorded yet) */
  window(key: string, from: number, to: number, points: number): number[] {
    const h = history.get(key);
    const out = new Array<number>(points).fill(0);
    if (!h || !h.t.length) return out;
    let j = 0;
    for (let k = 0; k < points; k++) {
      const t = from + ((to - from) * k) / (points - 1);
      while (j < h.t.length - 1 && h.t[j + 1] <= t) j++;
      if (t < h.t[0] || t > h.t[h.t.length - 1] + (to - from) / points) continue;
      out[k] = h.v[j];
    }
    return out;
  },
  clear: () => history.clear(),
};
