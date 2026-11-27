// Electricity Lab: magnetism parts (2AM, 2AS) — magnets, compass, iron filings, small objects, the Oersted wire, the coil
// (electromagnet with an iron core), the teslameter, the Laplace rails and the loudspeaker.
// Parts that make a field give their sources (core/field.ts) in world coordinates.

import { type Part, type Rot, rotXZ } from "../core/doc";
import { type V3, magnitude } from "../core/field";
import type { ElementResult, MeterReadingLike, PartDef } from "./parts";

type Reader = (key: string) => ElementResult | undefined;
const BLACK = "#2b2d31";
const RED = "#e5484d";
const num = (p: Part, def: PartDef, key: string) => Number(p.props[key] ?? def.defaults[key]);
const str = (p: Part, def: PartDef, key: string) => String(p.props[key] ?? def.defaults[key]);

/** a point of a part, from its own coordinates to the bench's */
export function toWorld(p: Pick<Part, "x" | "z" | "rot">, lx: number, ly: number, lz: number): V3 {
  const [wx, wz] = rotXZ(lx, lz, p.rot);
  return [p.x + wx, ly, p.z + wz];
}
/** a direction of a part in the bench's coordinates */
export const dirWorld = (rot: Rot, lx: number, ly: number, lz: number): V3 => {
  const [wx, wz] = rotXZ(lx, lz, rot);
  return [wx, ly, wz];
};

/** pole strength of the lab magnets (A·m): about 60 mT a centimetre from a pole */
export const MAGNET_Q = 60;

// ---- Magnets -------------------------------------------------------------------------------------------------------
export const barMagnet: PartDef = {
  kind: "barMagnet",
  name: "Bar magnet",
  category: "magnetism",
  mount: "bench",
  bare: true,
  labelPrefix: "Mg",
  plate: { w: 10, d: 2.4, h: 1.6 },
  props: [],
  defaults: {},
  elements: () => [],
  // north at +x, south at −x
  field: (p) => [
    { kind: "pole", at: toWorld(p, 4.4, 0.8, 0), q: MAGNET_Q },
    { kind: "pole", at: toWorld(p, -4.4, 0.8, 0), q: -MAGNET_Q },
  ],
};

export const uMagnet: PartDef = {
  kind: "uMagnet",
  name: "U magnet",
  category: "magnetism",
  mount: "bench",
  bare: true,
  labelPrefix: "Mg",
  plate: { w: 7, d: 9, h: 1.6 },
  props: [],
  defaults: {},
  elements: () => [],
  // the arms point to −z; north at the +x arm's tip, south at the −x arm's
  field: (p) => [
    { kind: "pole", at: toWorld(p, 1.8, 0.8, -3.8), q: MAGNET_Q },
    { kind: "pole", at: toWorld(p, -1.8, 0.8, -3.8), q: -MAGNET_Q },
  ],
};

// ---- Compass, filings, objects --------------------------------------------------------------------------------------
export const compass: PartDef = {
  kind: "compass",
  name: "Compass",
  category: "magnetism",
  mount: "bench",
  bare: true,
  labelPrefix: "C",
  plate: { w: 4.4, d: 4.4, h: 0.9 },
  props: [],
  defaults: {},
  elements: () => [],
};

export const filings: PartDef = {
  kind: "filings",
  name: "Iron filings sheet",
  category: "magnetism",
  mount: "bench",
  bare: true,
  labelPrefix: "S",
  plate: { w: 30, d: 20, h: 0.1 },
  props: [],
  defaults: {},
  elements: () => [],
};

export const OBJECTS: Record<string, { label: string; magnetic: boolean; color: string }> = {
  iron: { label: "Iron nail", magnetic: true, color: "#8d939b" },
  steel: { label: "Steel paper clips", magnetic: true, color: "#c7ccd4" },
  nickel: { label: "Nickel coin", magnetic: true, color: "#d5d0c4" },
  aluminium: { label: "Aluminium foil", magnetic: false, color: "#d7dbe0" },
  copper: { label: "Copper wire", magnetic: false, color: "#c8743c" },
  plastic: { label: "Plastic counter", magnetic: false, color: "#e86a6a" },
  wood: { label: "Wooden stick", magnetic: false, color: "#c49a63" },
  glass: { label: "Glass marble", magnetic: false, color: "#bfe3ea" },
};
/** a magnetic object is pulled where the field is stronger than this (T) */
export const PULL_FROM = 0.004;

export const objects: PartDef = {
  kind: "objects",
  name: "Small object",
  category: "magnetism",
  mount: "bench",
  bare: true,
  labelPrefix: "O",
  plate: { w: 4, d: 4, h: 0.3 },
  props: [{ key: "material", label: "Material", options: Object.entries(OBJECTS).map(([value, o]) => ({ value, label: o.label })) }],
  defaults: { material: "iron" },
  elements: () => [],
};

// ---- Oersted wire, coil ----------------------------------------------------------------------------------------------
export const OERSTED = { span: 5, height: 4 };
export const oersted: PartDef = {
  kind: "oersted",
  name: "Straight wire",
  category: "magnetism",
  mount: "bench",
  bare: true,
  conductor: true,
  labelPrefix: "W",
  plate: { w: 15, d: 3, h: 0.6 },
  sockets: [
    { name: "a", x: -6.4, z: 0, color: BLACK },
    { name: "b", x: 6.4, z: 0, color: RED },
  ],
  props: [],
  defaults: {},
  elements: () => [{ type: "R", key: "", a: "a", b: "b", r: 0.02 }],
  // current from a to b runs along +x
  field: (p, el) => [{ kind: "segment", a: toWorld(p, -OERSTED.span, OERSTED.height, 0), b: toWorld(p, OERSTED.span, OERSTED.height, 0), i: el("")?.i ?? 0 }],
};

export const COIL = { length: 8, radius: 2, height: 3, coreFactor: 40 };
const COIL_R: Record<string, number> = { "200": 2, "500": 5, "1000": 10 };
export const coil: PartDef = {
  kind: "coil",
  name: "Coil",
  category: "magnetism",
  mount: "bench",
  bare: true,
  labelPrefix: "B",
  plate: { w: 13, d: 6, h: 0.6 },
  sockets: [
    { name: "a", x: -5.8, z: 2.2, color: BLACK },
    { name: "b", x: 5.8, z: 2.2, color: RED },
  ],
  props: [
    { key: "turns", label: "Turns", options: [200, 500, 1000].map((n) => ({ value: n, label: String(n) })) },
    {
      key: "core",
      label: "Core",
      options: [
        { value: "none", label: "None (air)" },
        { value: "iron", label: "Iron nail" },
        { value: "steel", label: "Steel rod" },
      ],
    },
  ],
  // mag: the steel core's lasting magnetisation (−1, 0, 1: which end it made north)
  defaults: { turns: 500, core: "none", mag: 0 },
  symbol: { kind: "coil", terms: ["a", "b"] },
  elements: (p) => [{ type: "R", key: "", a: "a", b: "b", r: COIL_R[str(p, coil, "turns")] ?? 5 }],
  // current from a to b makes north at the +x end
  field: (p, el) => [
    {
      kind: "coil",
      center: toWorld(p, 0, COIL.height, 0),
      axis: dirWorld(p.rot, 1, 0, 0),
      length: COIL.length,
      radius: COIL.radius,
      ni: coilNI(p, el("")?.i ?? 0),
    },
  ],
  // a steel core stays magnetised once a strong enough current has gone through the coil (a permanent magnet); soft
  // iron loses it when the current stops (a temporary one)
  trips(p, el) {
    if (str(p, coil, "core") !== "steel") return [];
    const ni = num(p, coil, "turns") * (el("")?.i ?? 0);
    if (Math.abs(ni) < STEEL.magnetiseFrom) return [];
    const sign = Math.sign(ni);
    return num(p, coil, "mag") === sign ? [] : [{ ms: 150, props: { mag: sign } }];
  },
};

/** a steel core: weaker than soft iron while the current flows, but it keeps part of it (amp-turns it stays worth) */
export const STEEL = { factor: 10, remanentNI: 16000, magnetiseFrom: 50 };
/** the coil's amp-turns as seen from outside, its core included */
export function coilNI(p: Part, i: number): number {
  const ni = num(p, coil, "turns") * i;
  const core = str(p, coil, "core");
  if (core === "iron") return ni * COIL.coreFactor;
  if (core === "steel") return ni * STEEL.factor + num(p, coil, "mag") * STEEL.remanentNI;
  return ni;
}

// ---- Teslameter --------------------------------------------------------------------------------------------------------
/** where the probe's tip is, in the teslameter's own coordinates */
export const PROBE_TIP: V3 = [0, 1.4, -9.5];
export const teslameter: PartDef = {
  kind: "teslameter",
  name: "Teslameter",
  category: "magnetism",
  mount: "bench",
  labelPrefix: "T",
  plate: { w: 8, d: 7, h: 1 },
  props: [],
  defaults: {},
  elements: () => [],
};
export function teslameterReading(p: Part, field: (at: V3) => V3): MeterReadingLike {
  // the probe measures the lab's fields (the Earth's is far below its last digit)
  const b = magnitude(field(toWorld(p, ...PROBE_TIP))) - 2.5e-5;
  const mT = Math.max(0, b) * 1000;
  return { value: Math.max(0, b), unit: "T", text: mT.toFixed(mT < 100 ? 1 : 0), suffix: "mT" };
}

// ---- Laplace rails ---------------------------------------------------------------------------------------------------------
export const LAPLACE = { b: 0.06, rodLength: 6, gap: 3.5, travel: 8 };
export const laplace: PartDef = {
  kind: "laplace",
  name: "Laplace rails",
  category: "magnetism",
  mount: "bench",
  conductor: true,
  labelPrefix: "LR",
  plate: { w: 24, d: 13, h: 1.2 },
  sockets: [
    { name: "a", x: -10.8, z: -3, color: BLACK },
    { name: "b", x: -10.8, z: 3, color: RED },
  ],
  props: [
    {
      key: "north",
      label: "North pole",
      options: [
        { value: "top", label: "Above the rails" },
        { value: "bottom", label: "Below the rails" },
      ],
    },
  ],
  defaults: { north: "top" },
  // through the first rail, the rod, and back along the second
  elements: () => [{ type: "R", key: "", a: "a", b: "b", r: 0.05 }],
  field: (p) => {
    const bY = str(p, laplace, "north") === "top" ? -LAPLACE.b : LAPLACE.b;
    const c1 = toWorld(p, -LAPLACE.gap, 0, -4.5);
    const c2 = toWorld(p, LAPLACE.gap, 8, 4.5);
    return [{ kind: "box", min: [Math.min(c1[0], c2[0]), 0, Math.min(c1[2], c2[2])], max: [Math.max(c1[0], c2[0]), 8, Math.max(c1[2], c2[2])], b: [0, bY, 0] }];
  },
};
/** force on the rod along the rails' x (N): current from a (rail at −z) to b (rail at +z) crosses the rod along +z */
export function laplaceForce(p: Part, el: Reader): number {
  const i = el("")?.i ?? 0;
  const bY = str(p, laplace, "north") === "top" ? -LAPLACE.b : LAPLACE.b;
  // F = I·L × B with L along +z, B along y: (ẑ × ŷ) = −x̂
  return -i * (LAPLACE.rodLength / 100) * bY;
}

// ---- Loudspeaker ---------------------------------------------------------------------------------------------------------------
export const speaker: PartDef = {
  kind: "speaker",
  name: "Loudspeaker",
  category: "magnetism",
  mount: "bench",
  labelPrefix: "HP",
  plate: { w: 10, d: 8, h: 1 },
  sockets: [
    { name: "a", x: -3.4, z: 2.8, color: BLACK },
    { name: "b", x: 3.4, z: 2.8, color: RED },
  ],
  props: [],
  defaults: {},
  symbol: { kind: "speaker", terms: ["a", "b"] },
  elements: () => [{ type: "R", key: "", a: "a", b: "b", r: 8 }],
};
