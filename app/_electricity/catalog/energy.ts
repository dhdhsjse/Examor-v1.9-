// Electricity Lab: energy with time (2AS) — the calorimeter (Joule effect: a resistor heats water, Q = R·I²·Δt) and the
// hoist (a motor lifts a load: electrical energy U·I·Δt in, potential energy m·g·h out). Their state changes with the
// bench clock (core/clock.ts).

import { type SimState, clockStore } from "../core/clock";
import type { Part } from "../core/doc";
import type { ElementResult, MeterReadingLike, PartDef } from "./parts";

type Reader = (key: string) => ElementResult | undefined;
const BLACK = "#2b2d31";
const RED = "#e5484d";
const num = (p: Part, def: PartDef, key: string) => Number(p.props[key] ?? def.defaults[key]);

export const ROOM = 20;
export const WATER_C = 4185;
/** the calorimeter's own heat capacity (J/K) and its small losses to the room (W/K) */
export const CALORIMETER = { capacity: 60, loss: 0.15 };
/** a small toy motor: about 15 % of the electrical energy reaches the load */
export const HOIST = { efficiency: 0.15, top: 0.4, g: 9.8, r: 20 };

export const calorimeter: PartDef = {
  kind: "calorimeter",
  name: "Calorimeter",
  category: "receivers",
  mount: "bench",
  labelPrefix: "Cal",
  plate: { w: 10, d: 9, h: 1 },
  sockets: [
    { name: "a", x: -3.4, z: 3, color: BLACK },
    { name: "b", x: 3.4, z: 3, color: RED },
  ],
  props: [
    { key: "ohms", label: "Resistor", options: [5, 10, 22].map((v) => ({ value: v, label: `${v} Ω` })) },
    { key: "water", label: "Water", options: [100, 200, 400].map((g) => ({ value: g, label: `${g} g` })) },
  ],
  defaults: { ohms: 10, water: 200 },
  symbol: { kind: "resistor", terms: ["a", "b"] },
  elements: (p) => [{ type: "R", key: "", a: "a", b: "b", r: num(p, calorimeter, "ohms") }],
};

export const hoist: PartDef = {
  kind: "hoist",
  name: "Motor lifting a load",
  category: "receivers",
  mount: "bench",
  labelPrefix: "M",
  plate: { w: 12, d: 9, h: 1 },
  sockets: [
    { name: "a", x: -4, z: 3, color: BLACK },
    { name: "b", x: 4, z: 3, color: RED },
  ],
  props: [{ key: "mass", label: "Load", options: [100, 200, 500].map((g) => ({ value: g, label: `${g} g` })) }],
  defaults: { mass: 200 },
  symbol: { kind: "motor", terms: ["a", "b"] },
  elements: () => [{ type: "R", key: "", a: "a", b: "b", r: HOIST.r }],
};

export const temperatureOf = (s: SimState, id: string) => s[id]?.temp ?? ROOM;
export const heightOf = (s: SimState, id: string) => s[id]?.h ?? 0;

/** one step of dt bench seconds: water warms, loads rise, energies add up */
export function stepEnergy(parts: Part[], power: (id: string) => number, prev: SimState, dt: number): SimState {
  const next: SimState = { ...prev };
  for (const p of parts) {
    if (p.kind === "calorimeter") {
      const T = temperatureOf(prev, p.id);
      const P = Math.abs(power(p.id));
      const heatCap = (num(p, calorimeter, "water") / 1000) * WATER_C + CALORIMETER.capacity;
      next[p.id] = { temp: T + ((P - CALORIMETER.loss * (T - ROOM)) * dt) / heatCap, q: (prev[p.id]?.q ?? 0) + P * dt };
    } else if (p.kind === "hoist") {
      const m = num(p, hoist, "mass") / 1000;
      const P = Math.abs(power(p.id));
      const h = heightOf(prev, p.id);
      const v = h >= HOIST.top ? 0 : (HOIST.efficiency * P) / (m * HOIST.g);
      next[p.id] = { h: Math.min(HOIST.top, h + v * dt), we: (prev[p.id]?.we ?? 0) + P * dt };
    }
  }
  return next;
}

export function calorimeterReading(p: Part): MeterReadingLike {
  const T = temperatureOf(clockStore.sim(), p.id);
  return { value: T, unit: "°C", text: T.toFixed(1), suffix: "°C" };
}

export function hoistReading(p: Part): MeterReadingLike {
  const h = heightOf(clockStore.sim(), p.id);
  return { value: h, unit: "m", text: (h * 100).toFixed(1), suffix: "cm" };
}

/** the hoist's energies so far: electrical received, potential given to the load (J) */
export function hoistEnergies(p: Part, s: SimState) {
  const m = num(p, hoist, "mass") / 1000;
  return { we: s[p.id]?.we ?? 0, ep: m * HOIST.g * heightOf(s, p.id) };
}

/** the heat given to the calorimeter so far (J) */
export const heatOf = (s: SimState, id: string) => s[id]?.q ?? 0;

export type { Reader };
