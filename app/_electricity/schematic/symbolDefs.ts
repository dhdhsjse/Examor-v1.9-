// Electricity Lab: the schematic symbols' data (no drawing here, so the netlist and tests can use it).
// Each symbol has terminals at fixed places before rotation (rot 0), and the ways its terminals may be swapped without
// changing the circuit (a lamp works either way round; a battery or an LED does not).

import { type Rot, rotXZ } from "../core/doc";

export type SymbolKind =
  | "battery"
  | "lamp"
  | "switch"
  | "twoway"
  | "resistor"
  | "rheostat"
  | "led"
  | "motor"
  | "fuse"
  | "breaker"
  | "sample"
  | "ammeter"
  | "voltmeter"
  | "ohmmeter"
  | "coil"
  | "speaker"
  | "acsource"
  | "capacitor"
  | "microphone"
  | "diode"
  | "button"
  | "buzzer";

export interface SymbolDef {
  label: string;
  /** terminal places, rot 0 */
  terms: { x: number; y: number }[];
  /** terminal orders that are the same circuit (identity first) */
  perms: number[][];
}

const TWO = [
  { x: -30, y: 0 },
  { x: 30, y: 0 },
];
const EITHER = [
  [0, 1],
  [1, 0],
];
const ONE_WAY = [[0, 1]];

export const SYMBOLS: Record<SymbolKind, SymbolDef> = {
  battery: { label: "Battery", terms: TWO, perms: ONE_WAY },
  lamp: { label: "Lamp", terms: TWO, perms: EITHER },
  switch: { label: "Switch", terms: TWO, perms: EITHER },
  twoway: {
    label: "Two-way switch",
    terms: [
      { x: -30, y: 0 },
      { x: 30, y: -10 },
      { x: 30, y: 10 },
    ],
    perms: [
      [0, 1, 2],
      [0, 2, 1],
    ],
  },
  resistor: { label: "Resistor", terms: TWO, perms: EITHER },
  led: { label: "LED", terms: TWO, perms: ONE_WAY },
  motor: { label: "Motor", terms: TWO, perms: EITHER },
  fuse: { label: "Fuse", terms: TWO, perms: EITHER },
  breaker: { label: "Circuit breaker", terms: TWO, perms: EITHER },
  sample: { label: "Material", terms: TWO, perms: EITHER },
  rheostat: {
    label: "Rheostat",
    terms: [
      { x: -30, y: 0 },
      { x: 30, y: 0 },
      { x: 0, y: -20 },
    ],
    perms: [
      [0, 1, 2],
      [1, 0, 2],
    ],
  },
  // meters: terminal 0 is the − (COM) side, terminal 1 the + side
  ammeter: { label: "Ammeter", terms: TWO, perms: ONE_WAY },
  voltmeter: { label: "Voltmeter", terms: TWO, perms: ONE_WAY },
  ohmmeter: { label: "Ohmmeter", terms: TWO, perms: EITHER },
  coil: { label: "Coil", terms: TWO, perms: EITHER },
  speaker: { label: "Loudspeaker", terms: TWO, perms: EITHER },
  acsource: { label: "AC source", terms: TWO, perms: EITHER },
  capacitor: { label: "Capacitor", terms: TWO, perms: EITHER },
  microphone: { label: "Microphone", terms: TWO, perms: EITHER },
  diode: { label: "Diode", terms: TWO, perms: ONE_WAY },
  button: { label: "Push button", terms: TWO, perms: EITHER },
  buzzer: { label: "Buzzer", terms: TWO, perms: ONE_WAY },
};

export const SYMBOL_ORDER: SymbolKind[] = [
  "battery",
  "lamp",
  "switch",
  "twoway",
  "resistor",
  "rheostat",
  "led",
  "motor",
  "fuse",
  "breaker",
  "sample",
  "ammeter",
  "voltmeter",
  "coil",
  "speaker",
  "acsource",
  "capacitor",
  "microphone",
  "diode",
  "button",
  "buzzer",
];

/** Where terminal `term` of a placed symbol is, and which way it faces (outwards). */
export function symbolTerminal(kind: SymbolKind, x: number, y: number, rot: Rot, term: number): { x: number; y: number; dx: number; dy: number } {
  const t = SYMBOLS[kind]?.terms[term] ?? { x: 0, y: 0 };
  const [ox, oy] = rotXZ(t.x, t.y, rot);
  // facing: along the axis the terminal sticks out on
  const [fx, fy] = Math.abs(t.x) >= Math.abs(t.y) ? rotXZ(Math.sign(t.x), 0, rot) : rotXZ(0, Math.sign(t.y), rot);
  return { x: x + ox, y: y + oy, dx: fx, dy: fy };
}
