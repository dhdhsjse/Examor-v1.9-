// Electricity Lab: the parts catalogue. One definition per kind of part: its plate or legs, its sockets, its settings,
// how it behaves in the circuit, when it fails, how it glows or turns, and its schematic symbol. (Its 3D drawing is in
// view3d/, its symbol drawing in schematic/, so this file stays free of React and three.js and the solver can be tested.)

import type { Part, PropValue } from "../core/doc";
import type { SymbolKind } from "../schematic/symbolDefs";
import {
  type MeterReading,
  ammeter,
  ammeterReading,
  multimeter,
  multimeterReading,
  resistorModule,
  rheostat,
  supply,
  voltmeter,
  voltmeterReading,
} from "./instruments";
import { house, houseTrips } from "./house";
import { acSupply, alternator, electroscope, oscilloscope, paperBits, rod } from "./alternating";
import { calorimeter, calorimeterReading, hoist, hoistReading } from "./energy";
import { capacitor, gbf, inductor, negResistance } from "./rlc";
import { barMagnet, coil, compass, filings, laplace, objects, oersted, speaker, teslameter, teslameterReading, uMagnet } from "./magnets";
import type { FieldSource, V3 } from "../core/field";
import { bbButton, bbCapacitor, bbDiode, button, buzzer, cell, diode, frame, microphone, pithBall, potentiometer } from "./extras";

export type MeterReadingLike = MeterReading;

export type { SymbolKind };
export type Category =
  | "power"
  | "receivers"
  | "switching"
  | "protection"
  | "instruments"
  | "testing"
  | "magnetism"
  | "electrostatics"
  | "rlc"
  | "boards"
  | "house";

export interface PropDef {
  key: string;
  label: string;
  options: { value: PropValue; label: string }[];
  /** a number set with a slider instead of a list */
  range?: { min: number; max: number; step: number; unit: string };
  /** shown only when this is true (the oscilloscope's cursors when they are on) */
  when?: (p: Part) => boolean;
}

export interface SocketDef {
  name: string;
  x: number;
  z: number;
  color: string;
}

/** A leg of a board part: `dc` holes to the right of the part's anchor hole, same row. */
export interface LegDef {
  name: string;
  dc: number;
}

/** Electrical elements between terminal names of the part (sockets, legs, or inner points starting with "_"). Keys are
 *  unique within the part ("" = the part itself). */
export type ElementSpec =
  /** a resistor; `rOf`: its resistance depends on the current through it (r: the value to start from) */
  | { type: "R"; key: string; a: string; b: string; r: number; rOf?: (i: number) => number }
  /** a lab supply: holds `v` (internal r) until the current reaches `ilim`, then holds the current */
  | { type: "PS"; key: string; a: string; b: string; v: number; r: number; ilim: number }
  /** an alternating source: amp·sin(2π·f·t + phase) from b to a, internal resistance r */
  | { type: "VAC"; key: string; a: string; b: string; amp: number; f: number; phase: number; r: number; wave?: Wave; offset?: number }
  /** a capacitor (farads) */
  | { type: "C"; key: string; a: string; b: string; c: number }
  /** an inductance (henries; its wire's resistance is a separate R) */
  | { type: "L"; key: string; a: string; b: string; l: number }
  /** a source: emf from b to a (a is +), internal resistance r */
  | { type: "V"; key: string; a: string; b: string; emf: number; r: number }
  /** a diode or LED: a is the anode */
  | { type: "D"; key: string; a: string; b: string; vf: number; rs: number }
  | { type: "SW"; key: string; a: string; b: string; closed: boolean };

export type Wave = "sine" | "square" | "triangle";

/** a periodic waveform's value at time t: −1..1 (sine phase in radians) */
export function waveAt(wave: Wave | undefined, f: number, t: number, phase = 0): number {
  const x = f * t + phase / (2 * Math.PI);
  const frac = x - Math.floor(x);
  if (wave === "square") return frac < 0.5 ? 1 : -1;
  if (wave === "triangle") return frac < 0.5 ? 4 * frac - 1 : 3 - 4 * frac;
  return Math.sin(2 * Math.PI * x);
}

export interface ElementResult {
  /** voltage a − b */
  u: number;
  /** current from a to b through the element */
  i: number;
  p: number;
}

type Reader = (key: string) => ElementResult | undefined;

export interface PartDef {
  kind: string;
  name: string;
  category: Category;
  mount: "bench" | "board";
  labelPrefix: string;
  /** bench parts: the plate (width along x, depth along z, thickness) and its banana sockets */
  plate?: { w: number; d: number; h: number };
  sockets?: SocketDef[];
  /** board parts: its legs */
  legs?: LegDef[];
  props: PropDef[];
  defaults: Record<string, PropValue>;
  /** state it starts with */
  initial?: Part["state"];
  /** schematic: the symbol and which terminal of the part is each terminal of the symbol */
  symbol?: { kind: SymbolKind; terms: string[] };
  /** a symbol that depends on the part's settings (a multimeter: voltmeter, ammeter or ohmmeter) */
  symbolOf?(p: Part): { kind: SymbolKind; terms: string[] } | undefined;
  /** the library's icon when there is no fixed symbol */
  icon?: SymbolKind;
  /** instruments: what they show (`field`: the magnetic field at a point of the bench, for those that measure it;
   *  `rms`: effective values, for those that measure alternating current) */
  reading?(p: Part, el: Reader, field?: (at: V3) => V3, rms?: Reader): MeterReading;
  /** no plate of its own: it lies on the table (magnets, compass, filings…) */
  bare?: boolean;
  /** a plain conductor between its terminals (the schematic draws it as a wire) */
  conductor?: boolean;
  /** it changes with the bench clock (heats, moves…) */
  timed?: boolean;
  /** the magnetic field it makes, in the bench's coordinates */
  field?(p: Part, el: Reader): FieldSource[];
  elements(p: Part): ElementSpec[];
  /** what flows now makes it fail after this many ms (null: it holds) */
  overload?(p: Part, el: Reader): number | null;
  /** how it fails: burns out (blown) or opens (a breaker trips) */
  fails?: "blow" | "open";
  /** settings the present currents change after a while (breakers of an installation tripping) */
  trips?(p: Part, el: Reader): { ms: number; props: Record<string, PropValue> }[];
  /** 0..1, how bright it glows */
  glow?(p: Part, el: Reader): number;
  /** −1..1, how fast it turns (sign: direction) */
  speed?(p: Part, el: Reader): number;
}

const prop = (p: Part, def: PartDef, key: string) => p.props[key] ?? def.defaults[key];
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

// ---- Values -------------------------------------------------------------------------------------------------------
export const LAMP_RATINGS: Record<string, { u: number; i: number }> = {
  "2V": { u: 2, i: 0.25 },
  "3.5V": { u: 3.5, i: 0.2 },
  "4.5V": { u: 4.5, i: 0.3 },
  "6V": { u: 6, i: 0.2 },
  "12V": { u: 12, i: 0.1 },
};
export const LAMP_BLOW = 2.2; // burns out above 2.2 × its rated power
/** a filament's resistance grows as it heats: cold it is about a tenth of its hot value (rated current: the rated value) */
export const filament = (rHot: number, iRated: number) => (i: number) => rHot * (0.12 + 0.88 * Math.min(1.6, Math.abs(i) / iRated) ** 0.85);

export const LED_COLORS: Record<string, { vf: number; color: string; glow: string }> = {
  red: { vf: 1.9, color: "#ff4d4d", glow: "#ff3030" },
  green: { vf: 2.1, color: "#3ddc6b", glow: "#2bff6a" },
  yellow: { vf: 2.0, color: "#ffd23d", glow: "#ffd000" },
  blue: { vf: 3.0, color: "#4d8dff", glow: "#3d7bff" },
};
export const LED = { rs: 15, iNominal: 0.02, iMax: 0.06 };
/** the LED module has its protective resistor inside */
export const LED_MODULE_R = 150;

export const RESISTOR_VALUES = [10, 47, 100, 220, 330, 470, 1000, 2200, 4700, 10000];
export const RESISTOR_MAX_P = 0.25 * 4; // a 1/4 W resistor burns well above its rating

export const BATTERY = { emf: 4.5, r: 1.2 };
export const BATTERY9 = { emf: 9, r: 2 };
export const MOTOR = { r: 10, iStart: 0.05, iFull: 0.35 };

/** materials for the tester: resistance between the clips (null: an insulator) */
export const MATERIALS: Record<string, { label: string; r: number | null }> = {
  copper: { label: "Copper wire", r: 0.01 },
  aluminium: { label: "Aluminium foil", r: 0.02 },
  iron: { label: "Iron nail", r: 0.05 },
  coin: { label: "Coin", r: 0.05 },
  graphite: { label: "Pencil lead", r: 3 },
  plastic: { label: "Plastic", r: null },
  wood: { label: "Wood", r: null },
  glass: { label: "Glass", r: null },
  rubber: { label: "Eraser", r: null },
  paper: { label: "Paper", r: null },
  saltwater: { label: "Salt water", r: 60 },
  water: { label: "Pure water", r: null },
};

export const STEEL_WOOL = { r: 0.8, glowFrom: 0.6, burnAt: 1.5, burnMs: 1800 };
export const FUSE_RATINGS = [0.5, 1, 2];
export const BREAKER_RATINGS = [0.5, 1, 2];

export const fmtOhms = (r: number) => (r >= 1000 ? `${r / 1000} kΩ` : `${r} Ω`);

const sides = (left: string, right: string): SocketDef[] => [
  { name: "a", x: -2.6, z: 2.6, color: left },
  { name: "b", x: 2.6, z: 2.6, color: right },
];
const BLACK = "#2b2d31";
const RED = "#e5484d";
const MODULE = { w: 9, d: 8, h: 1 };

// ---- Power --------------------------------------------------------------------------------------------------------
const battery: PartDef = {
  kind: "battery",
  name: "Battery 4.5 V",
  category: "power",
  mount: "bench",
  labelPrefix: "G",
  plate: { w: 12, d: 8, h: 1 },
  sockets: [
    { name: "+", x: 3.2, z: 2.6, color: RED },
    { name: "-", x: -3.2, z: 2.6, color: BLACK },
  ],
  props: [],
  defaults: {},
  symbol: { kind: "battery", terms: ["-", "+"] },
  elements: () => [{ type: "V", key: "", a: "+", b: "-", emf: BATTERY.emf, r: BATTERY.r }],
};

const battery9: PartDef = {
  ...battery,
  kind: "battery9",
  name: "Battery 9 V",
  plate: { w: 10, d: 8, h: 1 },
  sockets: [
    { name: "+", x: 2.6, z: 2.6, color: RED },
    { name: "-", x: -2.6, z: 2.6, color: BLACK },
  ],
  elements: () => [{ type: "V", key: "", a: "+", b: "-", emf: BATTERY9.emf, r: BATTERY9.r }],
};

// ---- Receivers ----------------------------------------------------------------------------------------------------
const lampRating = (p: Part) => LAMP_RATINGS[String(prop(p, lamp, "rating"))] ?? LAMP_RATINGS["4.5V"];
const lamp: PartDef = {
  kind: "lamp",
  name: "Lamp",
  category: "receivers",
  mount: "bench",
  labelPrefix: "L",
  plate: MODULE,
  sockets: sides(BLACK, RED),
  props: [
    {
      key: "rating",
      label: "Rating",
      options: Object.entries(LAMP_RATINGS).map(([k, v]) => ({ value: k, label: `${v.u} V · ${v.i} A` })),
    },
  ],
  defaults: { rating: "4.5V" },
  symbol: { kind: "lamp", terms: ["a", "b"] },
  elements(p) {
    const r = lampRating(p);
    return p.state.blown ? [] : [{ type: "R", key: "", a: "a", b: "b", r: r.u / r.i, rOf: filament(r.u / r.i, r.i) }];
  },
  overload(p, el) {
    const r = lampRating(p);
    return (el("")?.p ?? 0) > r.u * r.i * LAMP_BLOW ? 350 : null;
  },
  glow(p, el) {
    const r = lampRating(p);
    return clamp01((el("")?.p ?? 0) / (r.u * r.i));
  },
};

const motor: PartDef = {
  kind: "motor",
  name: "Motor",
  category: "receivers",
  mount: "bench",
  labelPrefix: "M",
  plate: MODULE,
  sockets: sides(BLACK, RED),
  props: [],
  defaults: {},
  symbol: { kind: "motor", terms: ["a", "b"] },
  elements: () => [{ type: "R", key: "", a: "a", b: "b", r: MOTOR.r }],
  speed(_p, el) {
    const i = el("")?.i ?? 0;
    if (Math.abs(i) < MOTOR.iStart) return 0;
    // current entering the red socket (b) turns it forwards
    return -Math.sign(i) * clamp01(Math.abs(i) / MOTOR.iFull);
  },
};

const ledColor = (p: Part, def: PartDef) => LED_COLORS[String(prop(p, def, "color"))] ?? LED_COLORS.red;
const ledProps: PropDef[] = [
  {
    key: "color",
    label: "Colour",
    options: Object.keys(LED_COLORS).map((k) => ({ value: k, label: k[0].toUpperCase() + k.slice(1) })),
  },
];

const ledModule: PartDef = {
  kind: "ledModule",
  name: "LED module",
  category: "receivers",
  mount: "bench",
  labelPrefix: "D",
  plate: MODULE,
  sockets: [
    { name: "+", x: -2.6, z: 2.6, color: RED },
    { name: "-", x: 2.6, z: 2.6, color: BLACK },
  ],
  props: ledProps,
  defaults: { color: "red" },
  symbol: { kind: "led", terms: ["+", "-"] },
  elements(p) {
    if (p.state.blown) return [];
    return [
      { type: "R", key: "r", a: "+", b: "_m", r: LED_MODULE_R },
      { type: "D", key: "", a: "_m", b: "-", vf: ledColor(p, ledModule).vf, rs: LED.rs },
    ];
  },
  overload: (_p, el) => ((el("")?.i ?? 0) > LED.iMax ? 350 : null),
  glow: (_p, el) => clamp01((el("")?.i ?? 0) / LED.iNominal),
};

// ---- Switching ----------------------------------------------------------------------------------------------------
const knifeSwitch: PartDef = {
  kind: "switch",
  name: "Switch",
  category: "switching",
  mount: "bench",
  labelPrefix: "K",
  plate: MODULE,
  sockets: sides(BLACK, RED),
  props: [],
  defaults: {},
  initial: { closed: false },
  symbol: { kind: "switch", terms: ["a", "b"] },
  elements: (p) => [{ type: "SW", key: "", a: "a", b: "b", closed: !!p.state.closed }],
};

/** two-way switch: the common socket "c" goes to "1" (state.closed false) or to "2" (state.closed true) */
const twoWay: PartDef = {
  kind: "twoway",
  name: "Two-way switch",
  category: "switching",
  mount: "bench",
  labelPrefix: "K",
  plate: MODULE,
  sockets: [
    { name: "c", x: -2.8, z: 2.6, color: BLACK },
    { name: "1", x: 1.2, z: 2.6, color: RED },
    { name: "2", x: 3.4, z: 2.6, color: RED },
  ],
  props: [],
  defaults: {},
  initial: { closed: false },
  symbol: { kind: "twoway", terms: ["c", "1", "2"] },
  elements: (p) => [
    { type: "SW", key: "1", a: "c", b: "1", closed: !p.state.closed },
    { type: "SW", key: "2", a: "c", b: "2", closed: !!p.state.closed },
  ],
};

// ---- Protection ---------------------------------------------------------------------------------------------------
const fuseRating = (p: Part) => Number(prop(p, fuse, "amps"));
const fuse: PartDef = {
  kind: "fuse",
  name: "Fuse",
  category: "protection",
  mount: "bench",
  labelPrefix: "F",
  plate: MODULE,
  sockets: sides(BLACK, RED),
  props: [{ key: "amps", label: "Rating", options: FUSE_RATINGS.map((a) => ({ value: a, label: `${a} A` })) }],
  defaults: { amps: 1 },
  symbol: { kind: "fuse", terms: ["a", "b"] },
  elements: (p) => (p.state.blown ? [] : [{ type: "R", key: "", a: "a", b: "b", r: 0.05 }]),
  // well above its rating it melts at once; a little above, after a while
  overload(p, el) {
    const i = Math.abs(el("")?.i ?? 0);
    const r = fuseRating(p);
    return i > 2 * r ? 250 : i > r ? 2000 : null;
  },
};

const breakerRating = (p: Part) => Number(prop(p, breaker, "amps"));
/** circuit breaker: state.closed = on; it trips (opens) above its rating and is switched on again by hand */
const breaker: PartDef = {
  kind: "breaker",
  name: "Circuit breaker",
  category: "protection",
  mount: "bench",
  labelPrefix: "Q",
  plate: MODULE,
  sockets: sides(BLACK, RED),
  props: [{ key: "amps", label: "Rating", options: BREAKER_RATINGS.map((a) => ({ value: a, label: `${a} A` })) }],
  defaults: { amps: 1 },
  initial: { closed: true },
  symbol: { kind: "breaker", terms: ["a", "b"] },
  elements: (p) => [{ type: "SW", key: "", a: "a", b: "b", closed: !!p.state.closed }],
  overload: (p, el) => (p.state.closed && Math.abs(el("")?.i ?? 0) > breakerRating(p) ? 150 : null),
  fails: "open",
};

// ---- Testing ------------------------------------------------------------------------------------------------------
const tester: PartDef = {
  kind: "tester",
  name: "Material tester",
  category: "testing",
  mount: "bench",
  labelPrefix: "T",
  plate: MODULE,
  sockets: sides(BLACK, BLACK),
  props: [{ key: "material", label: "Material", options: Object.entries(MATERIALS).map(([k, v]) => ({ value: k, label: v.label })) }],
  defaults: { material: "copper" },
  symbol: { kind: "sample", terms: ["a", "b"] },
  elements(p) {
    const m = MATERIALS[String(prop(p, tester, "material"))];
    return m?.r == null ? [] : [{ type: "R", key: "", a: "a", b: "b", r: m.r }];
  },
};

const steelWool: PartDef = {
  kind: "steelwool",
  name: "Steel wool",
  category: "testing",
  mount: "bench",
  labelPrefix: "W",
  plate: MODULE,
  sockets: sides(BLACK, BLACK),
  props: [],
  defaults: {},
  symbol: { kind: "sample", terms: ["a", "b"] },
  elements: (p) => (p.state.blown ? [] : [{ type: "R", key: "", a: "a", b: "b", r: STEEL_WOOL.r }]),
  overload: (_p, el) => (Math.abs(el("")?.i ?? 0) > STEEL_WOOL.burnAt ? STEEL_WOOL.burnMs : null),
  glow: (_p, el) => clamp01((Math.abs(el("")?.i ?? 0) - STEEL_WOOL.glowFrom) / (STEEL_WOOL.burnAt - STEEL_WOOL.glowFrom)),
};

// ---- Boards -------------------------------------------------------------------------------------------------------
const breadboard: PartDef = {
  kind: "breadboard",
  name: "Breadboard",
  category: "boards",
  mount: "bench",
  labelPrefix: "BB",
  plate: { w: 10.8, d: 10, h: 1.2 },
  props: [],
  defaults: {},
  elements: () => [],
};

const resistor: PartDef = {
  kind: "resistor",
  name: "Resistor",
  category: "boards",
  mount: "board",
  labelPrefix: "R",
  legs: [
    { name: "a", dc: 0 },
    { name: "b", dc: 4 },
  ],
  props: [{ key: "ohms", label: "Value", options: RESISTOR_VALUES.map((v) => ({ value: v, label: fmtOhms(v) })) }],
  defaults: { ohms: 220 },
  symbol: { kind: "resistor", terms: ["a", "b"] },
  elements: (p) => (p.state.blown ? [] : [{ type: "R", key: "", a: "a", b: "b", r: Number(prop(p, resistor, "ohms")) }]),
  overload: (_p, el) => ((el("")?.p ?? 0) > RESISTOR_MAX_P ? 600 : null),
};

const led: PartDef = {
  kind: "led",
  name: "LED",
  category: "boards",
  mount: "board",
  labelPrefix: "D",
  legs: [
    { name: "anode", dc: 0 },
    { name: "cathode", dc: 1 },
  ],
  props: ledProps,
  defaults: { color: "red" },
  symbol: { kind: "led", terms: ["anode", "cathode"] },
  elements: (p) => (p.state.blown ? [] : [{ type: "D", key: "", a: "anode", b: "cathode", vf: ledColor(p, led).vf, rs: LED.rs }]),
  overload: (_p, el) => ((el("")?.i ?? 0) > LED.iMax ? 350 : null),
  glow: (_p, el) => clamp01((el("")?.i ?? 0) / LED.iNominal),
};

// instruments: their symbols and readings
voltmeter.symbol = { kind: "voltmeter", terms: ["-", "+"] };
voltmeter.reading = voltmeterReading;
voltmeter.icon = "voltmeter";
ammeter.symbol = { kind: "ammeter", terms: ["-", "+"] };
ammeter.reading = ammeterReading;
multimeter.reading = (p, el, _field, rms) => multimeterReading(p, el, rms);
multimeter.icon = "voltmeter";
house.trips = houseTrips;
calorimeter.reading = (p) => calorimeterReading(p);
calorimeter.timed = true;
hoist.reading = (p) => hoistReading(p);
hoist.timed = true;
teslameter.reading = (p, _el, field) => teslameterReading(p, field ?? (() => [0, 0, 0]));
/** the compass's needle: degrees from north, east positive */
compass.reading = (p, _el, field) => {
  const b = field ? field([p.x, 0.9, p.z]) : [0, 0, -1];
  const deg = (Math.atan2(b[0], -b[2]) * 180) / Math.PI;
  const shown = Math.round(deg);
  return { value: deg, unit: "°", text: String(shown === 0 ? 0 : shown), suffix: "°" };
};
multimeter.symbolOf = (p) => {
  const dial = String(p.props.dial ?? multimeter.defaults.dial);
  if (dial.startsWith("V")) return { kind: "voltmeter", terms: ["COM", "V"] };
  if (dial === "A10" || dial === "AAC10") return { kind: "ammeter", terms: ["COM", "10A"] };
  if (dial.startsWith("A")) return { kind: "ammeter", terms: ["COM", "mA"] };
  if (dial.startsWith("O")) return { kind: "ohmmeter", terms: ["COM", "V"] };
  return undefined;
};

export const PARTS: Record<string, PartDef> = Object.fromEntries(
  [
    battery,
    battery9,
    cell,
    supply,
    lamp,
    motor,
    ledModule,
    diode,
    buzzer,
    resistorModule,
    rheostat,
    knifeSwitch,
    twoWay,
    button,
    fuse,
    breaker,
    multimeter,
    ammeter,
    voltmeter,
    tester,
    steelWool,
    breadboard,
    resistor,
    led,
    bbDiode,
    bbCapacitor,
    bbButton,
    potentiometer,
    barMagnet,
    uMagnet,
    compass,
    filings,
    objects,
    oersted,
    coil,
    teslameter,
    laplace,
    speaker,
    microphone,
    frame,
    calorimeter,
    hoist,
    gbf,
    capacitor,
    inductor,
    negResistance,
    acSupply,
    alternator,
    oscilloscope,
    rod,
    electroscope,
    paperBits,
    pithBall,
    house,
  ].map((d) => [d.kind, d]),
);

/** a part's schematic symbol as it is now (none: not drawn) */
export function symbolFor(p: Part): { kind: SymbolKind; terms: string[] } | undefined {
  const def = PARTS[p.kind];
  return def?.symbolOf ? def.symbolOf(p) : def?.symbol;
}

export const defOf = (kind: string): PartDef | undefined => PARTS[kind];
export const propOf = (p: Part, key: string): PropValue | undefined => p.props[key] ?? PARTS[p.kind]?.defaults[key];

export const CATEGORIES: { key: Category; label: string }[] = [
  { key: "power", label: "Power" },
  { key: "receivers", label: "Receivers" },
  { key: "switching", label: "Switching" },
  { key: "protection", label: "Protection" },
  { key: "instruments", label: "Instruments" },
  { key: "magnetism", label: "Magnetism" },
  { key: "rlc", label: "Capacitor and coil" },
  { key: "electrostatics", label: "Static electricity" },
  { key: "testing", label: "Testing" },
  { key: "boards", label: "Breadboard" },
];
