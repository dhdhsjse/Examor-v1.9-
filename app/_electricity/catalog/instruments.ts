// Electricity Lab: 3AM parts — the lab supply, the measuring instruments, resistor modules and the rheostat.
// Instruments are circuit elements like any other (an ammeter is a small resistance, a voltmeter a large one), so using
// them the wrong way does what it does in a real lab.

import type { Part } from "../core/doc";
import type { ElementResult, PartDef } from "./parts";

type Reader = (key: string) => ElementResult | undefined;
const BLACK = "#2b2d31";
const RED = "#e5484d";
const MODULE = { w: 9, d: 8, h: 1 };
const num = (p: Part, def: PartDef, key: string) => Number(p.props[key] ?? def.defaults[key]);
const str = (p: Part, def: PartDef, key: string) => String(p.props[key] ?? def.defaults[key]);

/** What an instrument shows: `text` as on its face, `value` in V, A or Ω (null when off or over its range). */
export interface MeterReading {
  value: number | null;
  unit: string;
  text: string;
  /** small text beside the number (mV, mA, kΩ…) */
  suffix: string;
  /** analog meters: needle position, 0 = left end, 1 = right end (can go a little past both) */
  needle?: number;
}

// ---- Lab supply ----------------------------------------------------------------------------------------------------
export const SUPPLY = { r: 0.05, maxV: 12 };
export const supply: PartDef = {
  kind: "supply",
  name: "DC supply 0–12 V",
  category: "power",
  mount: "bench",
  labelPrefix: "G",
  plate: { w: 12, d: 8, h: 1 },
  sockets: [
    { name: "+", x: 3.4, z: 2.6, color: RED },
    { name: "-", x: -3.4, z: 2.6, color: BLACK },
  ],
  props: [
    { key: "volts", label: "Voltage", options: [], range: { min: 0, max: SUPPLY.maxV, step: 0.1, unit: "V" } },
    { key: "ilim", label: "Current limit", options: [0.2, 0.5, 1, 2].map((a) => ({ value: a, label: `${a} A` })) },
  ],
  defaults: { volts: 6, ilim: 1 },
  symbol: { kind: "battery", terms: ["-", "+"] },
  elements: (p) => [{ type: "PS", key: "", a: "+", b: "-", v: num(p, supply, "volts"), r: SUPPLY.r, ilim: num(p, supply, "ilim") }],
};

// ---- Digital multimeter ----------------------------------------------------------------------------------------------
/** dial positions: function and range (the full scale is 1999 counts of the last digit) */
export const DIAL: { value: string; label: string; fn: "off" | "V" | "A" | "O" | "VAC" | "AAC"; max: number; digits: number; scale: number; suffix: string }[] = [
  { value: "off", label: "OFF", fn: "off", max: 0, digits: 0, scale: 1, suffix: "" },
  { value: "V200m", label: "V⎓ 200 mV", fn: "V", max: 0.2, digits: 1, scale: 1000, suffix: "mV" },
  { value: "V2", label: "V⎓ 2 V", fn: "V", max: 2, digits: 3, scale: 1, suffix: "V" },
  { value: "V20", label: "V⎓ 20 V", fn: "V", max: 20, digits: 2, scale: 1, suffix: "V" },
  { value: "V200", label: "V⎓ 200 V", fn: "V", max: 200, digits: 1, scale: 1, suffix: "V" },
  { value: "A2m", label: "A⎓ 2 mA", fn: "A", max: 0.002, digits: 3, scale: 1000, suffix: "mA" },
  { value: "A20m", label: "A⎓ 20 mA", fn: "A", max: 0.02, digits: 2, scale: 1000, suffix: "mA" },
  { value: "A200m", label: "A⎓ 200 mA", fn: "A", max: 0.2, digits: 1, scale: 1000, suffix: "mA" },
  { value: "A10", label: "A⎓ 10 A", fn: "A", max: 10, digits: 2, scale: 1, suffix: "A" },
  { value: "VAC20", label: "V~ 20 V", fn: "VAC", max: 20, digits: 2, scale: 1, suffix: "V~" },
  { value: "VAC200", label: "V~ 200 V", fn: "VAC", max: 200, digits: 1, scale: 1, suffix: "V~" },
  { value: "AAC200m", label: "A~ 200 mA", fn: "AAC", max: 0.2, digits: 1, scale: 1000, suffix: "mA~" },
  { value: "AAC10", label: "A~ 10 A", fn: "AAC", max: 10, digits: 2, scale: 1, suffix: "A~" },
  { value: "O200", label: "Ω 200", fn: "O", max: 200, digits: 1, scale: 1, suffix: "Ω" },
  { value: "O2k", label: "Ω 2 k", fn: "O", max: 2000, digits: 3, scale: 0.001, suffix: "kΩ" },
  { value: "O20k", label: "Ω 20 k", fn: "O", max: 20000, digits: 2, scale: 0.001, suffix: "kΩ" },
  { value: "O200k", label: "Ω 200 k", fn: "O", max: 200000, digits: 1, scale: 0.001, suffix: "kΩ" },
];
export const MULTIMETER = { rV: 10e6, fuseA: 0.25, ohmEmf: 3 };
/** the mA socket's shunt for each range (the burden of a real meter) */
const SHUNT: Record<string, number> = { A2m: 100, A20m: 10, A200m: 1, AAC200m: 1 };
/** the ohmmeter's reference resistance for each range */
const OHM_REF: Record<string, number> = { O200: 100, O2k: 1000, O20k: 10000, O200k: 100000 };

const dialOf = (p: Part) => DIAL.find((d) => d.value === str(p, multimeter, "dial")) ?? DIAL[0];

/** "1." when over the range, else the value with the range's digits */
function lcd(value: number, d: (typeof DIAL)[number]): { text: string; over: boolean } {
  const shown = value * d.scale;
  const limit = (d.max * d.scale * 1999) / 2000;
  if (Math.abs(shown) > limit + 0.5 * 10 ** -d.digits) return { text: value < 0 ? "-1." : "1.", over: true };
  const t = shown.toFixed(d.digits);
  return { text: t === (-0).toFixed(d.digits) ? (0).toFixed(d.digits) : t, over: false };
}

export const multimeter: PartDef = {
  kind: "multimeter",
  name: "Multimeter",
  category: "instruments",
  mount: "bench",
  labelPrefix: "X",
  plate: { w: 10, d: 9, h: 1 },
  sockets: [
    { name: "10A", x: -3.6, z: 3.1, color: RED },
    { name: "mA", x: -1.2, z: 3.1, color: RED },
    { name: "COM", x: 1.2, z: 3.1, color: BLACK },
    { name: "V", x: 3.6, z: 3.1, color: RED },
  ],
  props: [{ key: "dial", label: "Dial", options: DIAL.map((d) => ({ value: d.value, label: d.label })) }],
  defaults: { dial: "V20" },
  elements(p) {
    const d = dialOf(p);
    const out: ReturnType<PartDef["elements"]> = [{ type: "R", key: "a10", a: "10A", b: "COM", r: 0.01 }];
    // the mA socket goes to COM through the fuse and a shunt, whatever the dial shows
    if (!p.state.blown) out.push({ type: "R", key: "ma", a: "mA", b: "COM", r: SHUNT[d.value] ?? 1 });
    if (d.fn === "V" || d.fn === "VAC") out.push({ type: "R", key: "v", a: "V", b: "COM", r: MULTIMETER.rV });
    if (d.fn === "O") out.push({ type: "V", key: "ohm", a: "V", b: "COM", emf: MULTIMETER.ohmEmf, r: OHM_REF[d.value] });
    return out;
  },
  overload: (p, el) => (!p.state.blown && Math.abs(el("ma")?.i ?? 0) > MULTIMETER.fuseA ? 150 : null),
};

export function multimeterReading(p: Part, el: Reader, rms: Reader = el): MeterReading {
  const d = dialOf(p);
  if (d.fn === "off") return { value: null, unit: "V", text: "", suffix: "" };
  let value: number | null;
  // on V~ and A~ it shows effective values; on V⎓ and A⎓ the average (0 on pure AC)
  if (d.fn === "VAC") value = Math.abs(rms("v")?.u ?? 0);
  else if (d.fn === "AAC") value = d.value === "AAC10" ? Math.abs(rms("a10")?.i ?? 0) : p.state.blown ? 0 : Math.abs(rms("ma")?.i ?? 0);
  else if (d.fn === "V") value = el("v")?.u ?? 0;
  else if (d.fn === "A") value = d.value === "A10" ? (el("a10")?.i ?? 0) : p.state.blown ? 0 : (el("ma")?.i ?? 0);
  else {
    // ohmmeter: its own source drives a current; the reading is voltage over current
    const e = el("ohm");
    const delivered = -(e?.i ?? 0);
    value = delivered > 1e-12 ? (e?.u ?? 0) / delivered : Infinity;
  }
  const unit = d.fn === "V" || d.fn === "VAC" ? "V" : d.fn === "A" || d.fn === "AAC" ? "A" : "Ω";
  const { text, over } = lcd(Number.isFinite(value) ? value : 1e12, d);
  return { value: over ? null : value, unit, text, suffix: d.suffix };
}

// ---- Analog meters -------------------------------------------------------------------------------------------------
const AMMETER_R: Record<string, number> = { "0.1": 0.5, "1": 0.05, "5": 0.01 };
export const ammeter: PartDef = {
  kind: "ammeter",
  name: "Ammeter",
  category: "instruments",
  mount: "bench",
  labelPrefix: "A",
  plate: MODULE,
  sockets: [
    { name: "-", x: -2.6, z: 2.6, color: BLACK },
    { name: "+", x: 2.6, z: 2.6, color: RED },
  ],
  props: [{ key: "range", label: "Range", options: [0.1, 1, 5].map((a) => ({ value: a, label: a < 1 ? `${a * 1000} mA` : `${a} A` })) }],
  defaults: { range: 1 },
  elements: (p) => [{ type: "R", key: "", a: "+", b: "-", r: AMMETER_R[String(num(p, ammeter, "range"))] ?? 0.05 }],
};

export const voltmeter: PartDef = {
  kind: "voltmeter",
  name: "Voltmeter",
  category: "instruments",
  mount: "bench",
  labelPrefix: "V",
  plate: MODULE,
  sockets: [
    { name: "-", x: -2.6, z: 2.6, color: BLACK },
    { name: "+", x: 2.6, z: 2.6, color: RED },
  ],
  props: [{ key: "range", label: "Range", options: [3, 15, 30].map((v) => ({ value: v, label: `${v} V` })) }],
  defaults: { range: 15 },
  // 20 kΩ per volt of range, as an analog meter of the lab
  elements: (p) => [{ type: "R", key: "", a: "+", b: "-", r: 20000 * num(p, voltmeter, "range") }],
};

function analogReading(value: number, range: number, unit: "V" | "A"): MeterReading {
  const needle = Math.max(-0.04, Math.min(1.06, value / range));
  const small = unit === "A" && range < 1;
  const shown = small ? value * 1000 : value;
  return {
    value: Math.abs(value) > range * 1.02 || value < -range * 0.02 ? null : value,
    unit,
    text: shown.toFixed(small ? 0 : range >= 10 ? 1 : 2),
    suffix: small ? "mA" : unit,
    needle,
  };
}
export const ammeterReading = (p: Part, el: Reader) => analogReading(el("")?.i ?? 0, num(p, ammeter, "range"), "A");
export const voltmeterReading = (p: Part, el: Reader) => analogReading(el("")?.u ?? 0, num(p, voltmeter, "range"), "V");

// ---- Resistor module and rheostat ------------------------------------------------------------------------------------
export const RESISTOR_MODULE_VALUES = [10, 22, 33, 47, 68, 100, 220, 470, 1000, 2200, 4700, 10000];
export const resistorModule: PartDef = {
  kind: "resistorModule",
  name: "Resistor",
  category: "receivers",
  mount: "bench",
  labelPrefix: "R",
  plate: MODULE,
  sockets: [
    { name: "a", x: -2.6, z: 2.6, color: BLACK },
    { name: "b", x: 2.6, z: 2.6, color: BLACK },
  ],
  props: [{ key: "ohms", label: "Value", options: RESISTOR_MODULE_VALUES.map((v) => ({ value: v, label: v >= 1000 ? `${v / 1000} kΩ` : `${v} Ω` })) }],
  defaults: { ohms: 100 },
  symbol: { kind: "resistor", terms: ["a", "b"] },
  elements: (p) => (p.state.blown ? [] : [{ type: "R", key: "", a: "a", b: "b", r: num(p, resistorModule, "ohms") }]),
  // a 5 W ceramic resistor
  overload: (_p, el) => ((el("")?.p ?? 0) > 10 ? 2500 : null),
};

export const rheostat: PartDef = {
  kind: "rheostat",
  name: "Rheostat",
  category: "receivers",
  mount: "bench",
  labelPrefix: "Rh",
  plate: { w: 15, d: 8, h: 1 },
  sockets: [
    { name: "a", x: -5.8, z: 2.6, color: BLACK },
    { name: "c", x: 0, z: 2.6, color: RED },
    { name: "b", x: 5.8, z: 2.6, color: BLACK },
  ],
  props: [
    { key: "ohms", label: "Total", options: [10, 33, 100].map((v) => ({ value: v, label: `${v} Ω` })) },
    { key: "pos", label: "Slider", options: [], range: { min: 0, max: 1, step: 0.01, unit: "" } },
  ],
  defaults: { ohms: 33, pos: 0.5 },
  symbol: { kind: "rheostat", terms: ["a", "b", "c"] },
  elements(p) {
    const total = num(p, rheostat, "ohms");
    const pos = Math.max(0, Math.min(1, num(p, rheostat, "pos")));
    return [
      { type: "R", key: "ac", a: "a", b: "c", r: Math.max(0.02, pos * total) },
      { type: "R", key: "cb", a: "c", b: "b", r: Math.max(0.02, (1 - pos) * total) },
    ];
  },
};
