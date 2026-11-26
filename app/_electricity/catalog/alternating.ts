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
export const VOLT_DIV = [0.5, 1, 2, 5, 10];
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
    { key: "v1", label: "Y1 volts / div", options: VOLT_DIV.map((v) => ({ value: v, label: `${v} V` })) },
    { key: "v2", label: "Y2 volts / div", options: VOLT_DIV.map((v) => ({ value: v, label: `${v} V` })) },
  ],
  defaults: { tdiv: 0.005, v1: 2, v2: 2 },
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
