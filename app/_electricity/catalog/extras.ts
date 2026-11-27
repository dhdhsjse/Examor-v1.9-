// Electricity Lab: parts added to close the plan's gaps — the 1.5 V cell, push button, buzzer and diode modules, the
// microphone and the coil turning in a magnet (2AS induction), the pith ball (4AM), and the breadboard's diode,
// capacitor, push button and potentiometer.

import type { Part } from "../core/doc";
import type { PartDef } from "./parts";

const BLACK = "#2b2d31";
const RED = "#e5484d";
const MODULE = { w: 9, d: 8, h: 1 };
const sides = (left: string, right: string) => [
  { name: "a", x: -2.6, z: 2.6, color: left },
  { name: "b", x: 2.6, z: 2.6, color: right },
];
const num = (p: Part, def: PartDef, key: string) => Number(p.props[key] ?? def.defaults[key]);
const str = (p: Part, def: PartDef, key: string) => String(p.props[key] ?? def.defaults[key]);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

// ---- 1.5 V cell -----------------------------------------------------------------------------------------------------
export const CELL = { emf: 1.5, r: 0.4 };
export const cell: PartDef = {
  kind: "cell",
  name: "Cell 1.5 V",
  category: "power",
  mount: "bench",
  labelPrefix: "G",
  plate: { w: 10, d: 7, h: 1 },
  sockets: [
    { name: "+", x: 2.8, z: 2.2, color: RED },
    { name: "-", x: -2.8, z: 2.2, color: BLACK },
  ],
  props: [],
  defaults: {},
  symbol: { kind: "battery", terms: ["-", "+"] },
  elements: () => [{ type: "V", key: "", a: "+", b: "-", emf: CELL.emf, r: CELL.r }],
};

// ---- Push button: closed only while it is held down -----------------------------------------------------------------
export const button: PartDef = {
  kind: "button",
  name: "Push button",
  category: "switching",
  mount: "bench",
  labelPrefix: "K",
  plate: MODULE,
  sockets: sides(BLACK, RED),
  props: [],
  defaults: {},
  initial: { closed: false },
  symbol: { kind: "button", terms: ["a", "b"] },
  elements: (p) => [{ type: "SW", key: "", a: "a", b: "b", closed: !!p.state.closed }],
};

// ---- Buzzer: sounds when the current goes in at its + ---------------------------------------------------------------
export const BUZZER = { vf: 1.6, rs: 120, iOn: 0.004, iFull: 0.02, iMax: 0.15 };
export const buzzer: PartDef = {
  kind: "buzzer",
  name: "Buzzer",
  category: "receivers",
  mount: "bench",
  labelPrefix: "B",
  plate: MODULE,
  sockets: [
    { name: "+", x: -2.6, z: 2.6, color: RED },
    { name: "-", x: 2.6, z: 2.6, color: BLACK },
  ],
  props: [],
  defaults: {},
  symbol: { kind: "buzzer", terms: ["+", "-"] },
  elements: (p) => (p.state.blown ? [] : [{ type: "D", key: "", a: "+", b: "-", vf: BUZZER.vf, rs: BUZZER.rs }]),
  overload: (_p, el) => ((el("")?.i ?? 0) > BUZZER.iMax ? 500 : null),
  // how loud (shown as sound waves)
  glow: (_p, el) => {
    const i = el("")?.i ?? 0;
    return i < BUZZER.iOn ? 0 : clamp01(i / BUZZER.iFull);
  },
};

// ---- Diode module ----------------------------------------------------------------------------------------------------
export const DIODE = { vf: 0.7, rs: 0.5, iMax: 1.5 };
export const diode: PartDef = {
  kind: "diode",
  name: "Diode",
  category: "receivers",
  mount: "bench",
  labelPrefix: "D",
  plate: MODULE,
  sockets: [
    { name: "+", x: -2.6, z: 2.6, color: RED },
    { name: "-", x: 2.6, z: 2.6, color: BLACK },
  ],
  props: [],
  defaults: {},
  symbol: { kind: "diode", terms: ["+", "-"] },
  elements: (p) => (p.state.blown ? [] : [{ type: "D", key: "", a: "+", b: "-", vf: DIODE.vf, rs: DIODE.rs }]),
  overload: (_p, el) => ((el("")?.i ?? 0) > DIODE.iMax ? 400 : null),
};

// ---- Microphone (a loudspeaker the other way round: sound moves the coil in the magnet) ----------------------------
export const SOUNDS: Record<string, { label: string; amp: number; f: number }> = {
  none: { label: "Nothing", amp: 0, f: 0 },
  soft: { label: "Speak softly", amp: 0.012, f: 220 },
  loud: { label: "Speak loudly", amp: 0.045, f: 220 },
  whistle: { label: "Whistle", amp: 0.03, f: 1000 },
};
export const microphone: PartDef = {
  kind: "microphone",
  name: "Microphone",
  category: "magnetism",
  mount: "bench",
  labelPrefix: "Mic",
  plate: { w: 10, d: 8, h: 1 },
  sockets: [
    { name: "a", x: -3.4, z: 2.8, color: BLACK },
    { name: "b", x: 3.4, z: 2.8, color: RED },
  ],
  props: [{ key: "sound", label: "In front of it", options: Object.entries(SOUNDS).map(([value, s]) => ({ value, label: s.label })) }],
  defaults: { sound: "none" },
  symbol: { kind: "microphone", terms: ["a", "b"] },
  elements(p) {
    const s = SOUNDS[str(p, microphone, "sound")] ?? SOUNDS.none;
    return s.amp ? [{ type: "VAC", key: "", a: "b", b: "a", amp: s.amp, f: s.f, phase: 0, r: 300 }] : [{ type: "R", key: "", a: "a", b: "b", r: 300 }];
  },
  // the cone moves with the sound
  speed: (p) => (SOUNDS[str(p, microphone, "sound")]?.amp ?? 0) / 0.045,
};

// ---- A coil turning in a magnet (2AS): a motor's principle with a current, a generator turned by hand ------------
/** N turns of area S between the poles of a magnet giving B; its wire's resistance r */
export const FRAME = { n: 100, b: 0.1, area: 0.0016, r: 4 };
/** the peak voltage it gives turned at f turns a second: N·B·S·ω */
export const framePeak = (f: number) => FRAME.n * FRAME.b * FRAME.area * 2 * Math.PI * f;
/** the turning force's moment on it (N·m) at its start (its plane along the field): N·I·B·S */
export const frameTorque = (i: number) => FRAME.n * i * FRAME.b * FRAME.area;
export const frame: PartDef = {
  kind: "frame",
  name: "Coil in a magnet",
  category: "magnetism",
  mount: "bench",
  labelPrefix: "C",
  plate: { w: 16, d: 12, h: 1 },
  sockets: [
    { name: "a", x: -3, z: 4.6, color: BLACK },
    { name: "b", x: 3, z: 4.6, color: RED },
  ],
  props: [
    {
      key: "hand",
      label: "Turned by hand",
      options: [0, 0.5, 1, 2, 5].map((f) => ({ value: f, label: f === 0 ? "No" : `${f}` })),
    },
  ],
  defaults: { hand: 0 },
  symbolOf: (p) => (num(p, frame, "hand") > 0 ? { kind: "acsource", terms: ["a", "b"] } : { kind: "coil", terms: ["a", "b"] }),
  icon: "coil",
  elements(p) {
    const f = num(p, frame, "hand");
    return f > 0
      ? [{ type: "VAC", key: "", a: "b", b: "a", amp: framePeak(f), f, phase: 0, r: FRAME.r }]
      : [{ type: "R", key: "", a: "a", b: "b", r: FRAME.r }];
  },
  // turned by hand: how fast it spins (−1..1 of 5 turns a second)
  speed: (p) => num(p, frame, "hand") / 5,
};

// ---- Pith ball on a thread (4AM) -------------------------------------------------------------------------------------
/** where the ball hangs (cm above the table) and how long its thread is */
export const PITH = { y: 13, thread: 7, reach: 3.5 };
export const pithBall: PartDef = {
  kind: "pithBall",
  name: "Pith ball",
  category: "electrostatics",
  mount: "bench",
  bare: true,
  labelPrefix: "P",
  plate: { w: 8, d: 6, h: 0.8 },
  props: [],
  defaults: { charge: 0 },
  elements: () => [],
};

// ---- Breadboard parts -------------------------------------------------------------------------------------------------
export const bbDiode: PartDef = {
  kind: "bbDiode",
  name: "Diode (breadboard)",
  category: "boards",
  mount: "board",
  labelPrefix: "D",
  legs: [
    { name: "anode", dc: 0 },
    { name: "cathode", dc: 3 },
  ],
  props: [],
  defaults: {},
  symbol: { kind: "diode", terms: ["anode", "cathode"] },
  elements: (p) => (p.state.blown ? [] : [{ type: "D", key: "", a: "anode", b: "cathode", vf: DIODE.vf, rs: DIODE.rs }]),
  overload: (_p, el) => ((el("")?.i ?? 0) > DIODE.iMax ? 400 : null),
};

export const BB_CAPS = [10e-6, 47e-6, 100e-6, 470e-6, 1000e-6];
export const bbCapacitor: PartDef = {
  kind: "bbCapacitor",
  name: "Capacitor (breadboard)",
  category: "boards",
  mount: "board",
  labelPrefix: "C",
  legs: [
    { name: "+", dc: 0 },
    { name: "-", dc: 1 },
  ],
  props: [{ key: "farads", label: "Capacitance", options: BB_CAPS.map((c) => ({ value: c, label: `${Math.round(c * 1e6)} µF` })) }],
  defaults: { farads: 100e-6 },
  symbol: { kind: "capacitor", terms: ["+", "-"] },
  elements: (p) => [{ type: "C", key: "", a: "+", b: "-", c: num(p, bbCapacitor, "farads") }],
};

export const bbButton: PartDef = {
  kind: "bbButton",
  name: "Push button (breadboard)",
  category: "boards",
  mount: "board",
  labelPrefix: "K",
  legs: [
    { name: "a", dc: 0 },
    { name: "b", dc: 2 },
  ],
  props: [],
  defaults: {},
  initial: { closed: false },
  symbol: { kind: "button", terms: ["a", "b"] },
  elements: (p) => [{ type: "SW", key: "", a: "a", b: "b", closed: !!p.state.closed }],
};

export const POT_VALUES = [1000, 4700, 10000];
export const potentiometer: PartDef = {
  kind: "potentiometer",
  name: "Potentiometer",
  category: "boards",
  mount: "board",
  labelPrefix: "P",
  legs: [
    { name: "a", dc: 0 },
    { name: "w", dc: 1 },
    { name: "b", dc: 2 },
  ],
  props: [
    { key: "ohms", label: "Value", options: POT_VALUES.map((v) => ({ value: v, label: v >= 1000 ? `${v / 1000} kΩ` : `${v} Ω` })) },
    { key: "pos", label: "Slider", options: [], range: { min: 0, max: 1, step: 0.01, unit: "" } },
  ],
  defaults: { ohms: 10000, pos: 0.5 },
  symbol: { kind: "rheostat", terms: ["a", "b", "w"] },
  elements(p) {
    const r = num(p, potentiometer, "ohms");
    const pos = Math.max(0.005, Math.min(0.995, num(p, potentiometer, "pos")));
    return [
      { type: "R", key: "aw", a: "a", b: "w", r: r * pos },
      { type: "R", key: "wb", a: "w", b: "b", r: r * (1 - pos) },
    ];
  },
};
