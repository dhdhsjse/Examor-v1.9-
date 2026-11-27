// Electricity Lab: the bench document (what is saved) and the geometry every part shares.
// Units: 1 scene unit = 1 cm. The table top is the plane y = 0; +z points towards the viewer.

export type Rot = 0 | 1 | 2 | 3; // quarter turns about the vertical axis
export type PropValue = number | string | boolean;

export interface Part {
  id: string;
  kind: string;
  label: string;
  /** bench parts: where it stands on the table */
  x: number;
  z: number;
  rot: Rot;
  /** settings chosen in the inspector (lamp rating, resistor value…) */
  props: Record<string, PropValue>;
  /** what happened to it on the bench */
  state: { closed?: boolean; blown?: boolean };
  /** board parts (plugged into a breadboard): the board, and the hole of its first leg */
  host?: string;
  col?: number;
  row?: string;
}

/** A terminal is "<partId>:<name>": a socket ("+", "a"…) or a breadboard hole ("h<col>.<row>"). */
export type TerminalId = string;

export interface Wire {
  id: string;
  a: TerminalId;
  b: TerminalId;
  color: string;
}

/** Where a part's symbol sits in the schematic when the user moved it (schematic units). */
export interface SymbolPlace {
  x: number;
  y: number;
  rot: Rot;
}

/** The schematic a student draws by hand. */
export interface DrawnSymbol {
  id: string;
  kind: string; // a symbol kind: "battery", "lamp"…
  x: number;
  y: number;
  rot: Rot;
}
export interface DrawnEnd {
  sym: string;
  term: number;
}
export interface DrawnLine {
  id: string;
  a: DrawnEnd;
  b: DrawnEnd;
}
export interface Drawing {
  symbols: DrawnSymbol[];
  lines: DrawnLine[];
}

/** one recorded row: each instrument's value (SI units; null: off or over its range) */
export interface DataRow {
  id: string;
  /** bench time when it was recorded (s) */
  t?: number;
  v: Record<string, { value: number | null; unit: string }>;
}
export interface BenchData {
  rows: DataRow[];
  /** the graph's axes (instrument ids) */
  x: string | null;
  y: string | null;
  /** the curve fitted to the points: a straight line, or an exponential rise / fall (gives τ) */
  model?: FitModel;
}
export type FitModel = "line" | "rise" | "fall";

export interface BenchDoc {
  benchId: string;
  title: string;
  level: string;
  parts: Part[];
  wires: Wire[];
  schematic: Record<string, SymbolPlace>;
  drawing: Drawing;
  data: BenchData;
}

export const CABLE_COLORS = ["#e5484d", "#2b2d31", "#3b82f6", "#f5b301", "#22a06b"];
export const TABLE = { w: 110, d: 64 };
export const SOCKET_H = 0.9;

let seq = 0;
export const newId = (prefix: string) => `${prefix}${Date.now().toString(36)}${(seq++).toString(36)}`;

export function splitTerminal(t: TerminalId): { partId: string; name: string } {
  const i = t.indexOf(":");
  return { partId: t.slice(0, i), name: t.slice(i + 1) };
}

/** Rotate a local (x, z) offset by quarter turns (the same turn as the 3D group's rotation about y). */
export function rotXZ(x: number, z: number, rot: Rot): [number, number] {
  switch (rot) {
    case 1:
      return [z, -x];
    case 2:
      return [-x, -z];
    case 3:
      return [-z, x];
    default:
      return [x, z];
  }
}

// ---- Breadboard grid ---------------------------------------------------------------------------------------------
export const BB_COLS = 16;
export const BB_PITCH = 0.55;
/** Row names, away from the viewer to towards. "tp"/"tn" and "bp"/"bn" are the power rails. */
export const BB_ROWS: { name: string; z: number }[] = [
  { name: "tp", z: -4.15 },
  { name: "tn", z: -3.6 },
  { name: "a", z: -2.7 },
  { name: "b", z: -2.15 },
  { name: "c", z: -1.6 },
  { name: "d", z: -1.05 },
  { name: "e", z: -0.5 },
  { name: "f", z: 0.5 },
  { name: "g", z: 1.05 },
  { name: "h", z: 1.6 },
  { name: "i", z: 2.15 },
  { name: "j", z: 2.7 },
  { name: "bp", z: 3.6 },
  { name: "bn", z: 4.15 },
];
export const BB_MAIN_ROWS = "abcdefghij";
export const bbColX = (col: number) => (col - (BB_COLS - 1) / 2) * BB_PITCH;
export const rowZ = (row: string) => BB_ROWS.find((r) => r.name === row)?.z ?? 0;
export const holeName = (col: number, row: string) => `h${col}.${row}`;
export const isHole = (t: TerminalId) => /:h\d+\.[a-z]+$/.test(t);

export function parseHole(name: string): { col: number; row: string } | null {
  const m = /^h(\d+)\.([a-z]+)$/.exec(name);
  return m ? { col: Number(m[1]), row: m[2] } : null;
}

/** The breadboard's internal metal strips: holes of one strip are the same conductor. */
export function stripOf(name: string): string {
  const h = parseHole(name);
  if (!h) return name;
  if (!BB_MAIN_ROWS.includes(h.row)) return `rail-${h.row}`;
  return "abcde".includes(h.row) ? `top${h.col}` : `bot${h.col}`;
}

export function emptyDoc(benchId = newId("bench")): BenchDoc {
  return { benchId, title: "", level: "", parts: [], wires: [], schematic: {}, drawing: { symbols: [], lines: [] }, data: { rows: [], x: null, y: null } };
}
