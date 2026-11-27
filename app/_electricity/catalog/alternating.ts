// Electricity Lab: 4AM parts — the low-voltage AC supply, the alternator (a magnet turning in front of a coil), the
// oscilloscope, and static electricity (rods, electroscope, paper bits).

import type { Part } from "../core/doc";
import type { PartDef } from "./parts";

const BLACK = "#2b2d31";
const num = (p: Part, def: PartDef, key: string) => Number(p.props[key] ?? def.defaults[key]);

// ---- AC supply ------------------------------------------------------------------------------------------------------
export const acSupply: PartDef = {
  kind: "acSupply",
  name: "AC supply",
  category: "power",
  mount: "bench",
  labelPrefix: "G",
  plate: { w: 12, d: 8, h: 1 },
  sockets: [
    { name: "a", x: -3.4, z: 2.6, color: BLACK },
    { name: "b", x: 3.4, z: 2.6, color: BLACK },
  ],
  props: [
    { key: "volts", label: "Voltage (effective)", options: [3, 6, 12].map((v) => ({ value: v, label: `${v} V~` })) },
    { key: "freq", label: "Frequency", options: [1, 2, 5, 50, 100].map((f) => ({ value: f, label: `${f} Hz` })) },
  ],
  defaults: { volts: 6, freq: 50 },
  symbol: { kind: "acsource", terms: ["a", "b"] },
  elements: (p) => [{ type: "VAC", key: "", a: "b", b: "a", amp: num(p, acSupply, "volts") * Math.SQRT2, f: num(p, acSupply, "freq"), phase: 0, r: 0.5 }],
};

// ---- Alternator ---------------------------------------------------------------------------------------------------------
/** peak voltage per turn per second: 6 V peak at 10 turns a second */
export const ALTERNATOR = { kPeak: 0.6, r: 15 };
export const alternator: PartDef = {
  kind: "alternator",
  name: "Alternator",
  category: "power",
  mount: "bench",
  labelPrefix: "G",
  plate: { w: 12, d: 9, h: 1 },
  sockets: [
    { name: "a", x: -4, z: 3, color: BLACK },
    { name: "b", x: 4, z: 3, color: BLACK },
  ],
  props: [{ key: "speed", label: "Turns per second", options: [0, 0.5, 1, 2, 5, 10].map((f) => ({ value: f, label: f === 0 ? "Stopped" : `${f}` })) }],
  defaults: { speed: 1 },
  symbol: { kind: "acsource", terms: ["a", "b"] },
  // the faster the magnet turns, the bigger and the more frequent the voltage
  elements: (p) => {
    const f = num(p, alternator, "speed");
    return [{ type: "VAC", key: "", a: "b", b: "a", amp: ALTERNATOR.kPeak * f, f, phase: 0, r: ALTERNATOR.r }];
  },
};

// ---- Oscilloscope ----------------------------------------------------------------------------------------------------------
export const TIME_DIV = [0.0005, 0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5];
export const VOLT_DIV = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10];
const fmtVolts = (v: number) => (v < 1 ? `${+(v * 1000).toPrecision(3)} mV` : `${v} V`);
export type Coupling = "DC" | "AC" | "GND";
const COUPLING = [
  { value: "DC", label: "DC" },
  { value: "AC", label: "AC" },
  { value: "GND", label: "GND" },
];
/** where the screen's cursors are: two times (divisions from the left) or two voltages (divisions from the middle) */
export type CursorMode = "off" | "time" | "volt";
const fmtTime = (s: number) => (s < 1e-3 ? `${s * 1e6} µs` : s < 1 ? `${+(s * 1000).toPrecision(3)} ms` : `${s} s`);
export const oscilloscope: PartDef = {
  kind: "oscilloscope",
  name: "Oscilloscope",
  category: "instruments",
  mount: "bench",
  labelPrefix: "Osc",
  plate: { w: 16, d: 10, h: 1 },
  sockets: [
    { name: "Y1", x: -4.5, z: 3.6, color: "#f5b301" },
    { name: "Y2", x: 0, z: 3.6, color: "#3bc4d6" },
    { name: "GND", x: 4.5, z: 3.6, color: BLACK },
  ],
  props: [
    { key: "tdiv", label: "Time / div", options: TIME_DIV.map((t) => ({ value: t, label: fmtTime(t) })) },
    { key: "v1", label: "Y1 volts / div", options: VOLT_DIV.map((v) => ({ value: v, label: fmtVolts(v) })) },
    { key: "c1", label: "Y1 coupling", options: COUPLING },
    { key: "v2", label: "Y2 volts / div", options: VOLT_DIV.map((v) => ({ value: v, label: fmtVolts(v) })) },
    { key: "c2", label: "Y2 coupling", options: COUPLING },
    {
      key: "cursors",
      label: "Cursors",
      options: [
        { value: "off", label: "Off" },
        { value: "time", label: "Time" },
        { value: "volt", label: "Voltage" },
      ],
    },
    { key: "tA", label: "Cursor 1", options: [], range: { min: 0, max: 10, step: 0.1, unit: "div" }, when: (p) => p.props.cursors === "time" },
    { key: "tB", label: "Cursor 2", options: [], range: { min: 0, max: 10, step: 0.1, unit: "div" }, when: (p) => p.props.cursors === "time" },
    { key: "yA", label: "Cursor 1", options: [], range: { min: -4, max: 4, step: 0.1, unit: "div" }, when: (p) => p.props.cursors === "volt" },
    { key: "yB", label: "Cursor 2", options: [], range: { min: -4, max: 4, step: 0.1, unit: "div" }, when: (p) => p.props.cursors === "volt" },
  ],
  defaults: { tdiv: 0.005, v1: 2, v2: 2, c1: "DC", c2: "DC", cursors: "off", tA: 2, tB: 6, yA: 2, yB: -2 },
  // its inputs: 1 MΩ each to the ground
  elements: () => [
    { type: "R", key: "y1", a: "Y1", b: "GND", r: 1e6 },
    { type: "R", key: "y2", a: "Y2", b: "GND", r: 1e6 },
  ],
};

// ---- Static electricity ---------------------------------------------------------------------------------------------------------
/** how high the rod's axis is: lying on the table, on its pivot, or held in the hand (at the electroscope's knob) */
export const ROD = { length: 16, heights: { table: 1.2, pivot: 7, hand: 13 } as Record<string, number> };
export const rod: PartDef = {
  kind: "rod",
  name: "Rod",
  category: "electrostatics",
  mount: "bench",
  bare: true,
  labelPrefix: "Rd",
  plate: { w: 17, d: 3, h: 0.4 },
  props: [
    {
      key: "material",
      label: "Material",
      options: [
        { value: "glass", label: "Glass" },
        { value: "plastic", label: "Plastic" },
      ],
    },
    {
      key: "hold",
      label: "Where it is",
      options: [
        { value: "table", label: "Lying on the table" },
        { value: "pivot", label: "On a pivot" },
        { value: "hand", label: "Held in the hand" },
      ],
    },
  ],
  defaults: { material: "glass", hold: "table", charge: 0 },
  elements: () => [],
};

export const electroscope: PartDef = {
  kind: "electroscope",
  name: "Electroscope",
  category: "electrostatics",
  mount: "bench",
  bare: true,
  labelPrefix: "E",
  plate: { w: 8, d: 8, h: 0.8 },
  props: [],
  defaults: { charge: 0 },
  elements: () => [],
};

export const paperBits: PartDef = {
  kind: "paperBits",
  name: "Paper bits",
  category: "electrostatics",
  mount: "bench",
  bare: true,
  labelPrefix: "P",
  plate: { w: 6, d: 6, h: 0.2 },
  props: [],
  defaults: {},
  elements: () => [],
};

/** what an input shows with its coupling: AC takes the signal's average (its DC part) away, GND shows the zero line.
 *  `dc`: the signal's true average over its period; without it, the average of the window (exact over whole periods) */
export function coupled(trace: number[], coupling: Coupling, dc?: number): number[] {
  if (coupling === "GND") return trace.map(() => 0);
  if (coupling !== "AC" || !trace.length) return trace;
  const mean = dc ?? trace.reduce((a, b) => a + b, 0) / trace.length;
  return trace.map((v) => v - mean);
}

/** the cursors' readings: Δt (and 1/Δt) or ΔU on each channel */
export function cursorReading(p: Part): { mode: CursorMode; text: string[] } {
  const mode = String(p.props.cursors ?? oscilloscope.defaults.cursors) as CursorMode;
  const n = (k: string) => num(p, oscilloscope, k);
  if (mode === "time") {
    const dt = Math.abs(n("tB") - n("tA")) * n("tdiv");
    const ms = dt * 1000;
    return { mode, text: [`Δt = ${ms < 10 ? ms.toFixed(2) : ms.toFixed(1)} ms`, dt > 0 ? `1/Δt = ${+(1 / dt).toPrecision(3)} Hz` : ""] };
  }
  if (mode === "volt") {
    const div = Math.abs(n("yB") - n("yA"));
    const u = (v: number) => (div * v < 1 ? `${+(div * v * 1000).toPrecision(3)} mV` : `${+(div * v).toPrecision(3)} V`);
    return { mode, text: [`ΔY1 = ${u(n("v1"))}`, `ΔY2 = ${u(n("v2"))}`] };
  }
  return { mode, text: [] };
}
