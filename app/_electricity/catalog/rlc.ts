// Electricity Lab: 3AS parts — the capacitor, the inductor (L with its winding's resistance r), the signal generator and
// the maintaining device (a "negative resistance" that gives back the energy the circuit loses).

import type { Part } from "../core/doc";
import type { PartDef, Wave } from "./parts";

const BLACK = "#2b2d31";
const RED = "#e5484d";
const MODULE = { w: 9, d: 8, h: 1 };
const num = (p: Part, def: PartDef, key: string) => Number(p.props[key] ?? def.defaults[key]);
const str = (p: Part, def: PartDef, key: string) => String(p.props[key] ?? def.defaults[key]);

export const CAPACITANCES = [1e-5, 1e-4, 4.7e-4, 1e-3, 2.2e-3, 4.7e-3];
export const fmtFarad = (c: number) => (c >= 1e-3 ? `${+(c * 1000).toPrecision(3)} mF` : `${+(c * 1e6).toPrecision(3)} µF`);

export const capacitor: PartDef = {
  kind: "capacitor",
  name: "Capacitor",
  category: "rlc",
  mount: "bench",
  labelPrefix: "C",
  plate: MODULE,
  sockets: [
    { name: "a", x: -2.6, z: 2.6, color: RED },
    { name: "b", x: 2.6, z: 2.6, color: BLACK },
  ],
  props: [{ key: "farads", label: "Capacitance", options: CAPACITANCES.map((c) => ({ value: c, label: fmtFarad(c) })) }],
  defaults: { farads: 1e-3 },
  symbol: { kind: "capacitor", terms: ["a", "b"] },
  timed: true,
  elements: (p) => [{ type: "C", key: "", a: "a", b: "b", c: num(p, capacitor, "farads") }],
};

export const INDUCTOR_L = [0.1, 0.5, 1];
export const inductor: PartDef = {
  kind: "inductor",
  name: "Inductor (L, r)",
  category: "rlc",
  mount: "bench",
  labelPrefix: "B",
  plate: { w: 11, d: 8, h: 1 },
  sockets: [
    { name: "a", x: -3.6, z: 2.6, color: BLACK },
    { name: "b", x: 3.6, z: 2.6, color: RED },
  ],
  props: [
    { key: "henry", label: "Inductance", options: INDUCTOR_L.map((l) => ({ value: l, label: `${l} H` })) },
    { key: "r", label: "Resistance of the wire", options: [2, 10, 20].map((r) => ({ value: r, label: `${r} Ω` })) },
  ],
  defaults: { henry: 1, r: 10 },
  symbol: { kind: "coil", terms: ["a", "b"] },
  timed: true,
  elements: (p) => [
    { type: "R", key: "r", a: "a", b: "_m", r: num(p, inductor, "r") },
    { type: "L", key: "", a: "_m", b: "b", l: num(p, inductor, "henry") },
  ],
};

export const GBF_FREQS = [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];
export const gbf: PartDef = {
  kind: "gbf",
  name: "Signal generator",
  category: "power",
  mount: "bench",
  labelPrefix: "G",
  plate: { w: 13, d: 8, h: 1 },
  sockets: [
    { name: "out", x: 3.8, z: 2.6, color: RED },
    { name: "gnd", x: -3.8, z: 2.6, color: BLACK },
  ],
  props: [
    {
      key: "wave",
      label: "Signal",
      options: [
        { value: "square01", label: "Square 0 / E" },
        { value: "square", label: "Square ±E" },
        { value: "sine", label: "Sine" },
        { value: "triangle", label: "Triangle" },
      ],
    },
    { key: "freq", label: "Frequency", options: GBF_FREQS.map((f) => ({ value: f, label: `${f} Hz` })) },
    { key: "amp", label: "E (peak)", options: [1, 2, 4, 5, 6, 8, 10].map((v) => ({ value: v, label: `${v} V` })) },
  ],
  defaults: { wave: "square01", freq: 1, amp: 5 },
  symbol: { kind: "acsource", terms: ["gnd", "out"] },
  elements: (p) => {
    const w = str(p, gbf, "wave");
    const amp = num(p, gbf, "amp");
    // "square 0 / E": a square of half the height, lifted by half: E then 0
    const half = w === "square01";
    return [
      {
        type: "VAC",
        key: "",
        a: "out",
        b: "gnd",
        amp: half ? amp / 2 : amp,
        offset: half ? amp / 2 : 0,
        f: num(p, gbf, "freq"),
        phase: 0,
        r: 50,
        wave: (half ? "square" : w) as Wave,
      },
    ];
  },
};

export const negResistance: PartDef = {
  kind: "negR",
  name: "Maintaining device (−R)",
  category: "rlc",
  mount: "bench",
  labelPrefix: "N",
  plate: MODULE,
  sockets: [
    { name: "a", x: -2.6, z: 2.6, color: BLACK },
    { name: "b", x: 2.6, z: 2.6, color: RED },
  ],
  props: [{ key: "ohms", label: "−R", options: [0, 5, 10, 15, 20, 25].map((r) => ({ value: r, label: r ? `−${r} Ω` : "Off" })) }],
  defaults: { ohms: 10 },
  symbol: { kind: "resistor", terms: ["a", "b"] },
  // it gives back energy: a negative resistance (off: a plain wire)
  elements: (p) => [{ type: "R", key: "", a: "a", b: "b", r: num(p, negResistance, "ohms") ? -num(p, negResistance, "ohms") : 0.01 }],
};
