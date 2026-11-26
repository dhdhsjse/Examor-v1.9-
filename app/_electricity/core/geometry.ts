// Electricity Lab: where terminals are. A bench part's terminal is one of its sockets; a board part's terminal is the
// breadboard hole its leg is plugged into.

import { defOf } from "../catalog/parts";
import {
  BB_COLS,
  BB_MAIN_ROWS,
  BB_ROWS,
  type Part,
  SOCKET_H,
  type TerminalId,
  type Wire,
  bbColX,
  holeName,
  isHole,
  parseHole,
  rotXZ,
  rowZ,
  splitTerminal,
} from "./doc";

/** The holes a board part's legs use, in leg order (rot 2 = turned round: the legs swap ends). */
export function legHoles(p: Part): { leg: string; col: number; row: string }[] {
  const def = defOf(p.kind);
  if (!def?.legs || p.col === undefined || !p.row) return [];
  const span = Math.max(...def.legs.map((l) => l.dc));
  return def.legs.map((l) => ({ leg: l.name, col: p.rot === 2 ? p.col! + span - l.dc : p.col! + l.dc, row: p.row! }));
}

/** The terminal a part's own terminal name stands for ("lamp1" + "a" → "lamp1:a"; a resistor leg → its hole). */
export function resolveTerminal(p: Part, name: string): TerminalId {
  // "@<terminal>": a point shared by every part (the ground under a house)
  if (name.startsWith("@")) return name.slice(1);
  const def = defOf(p.kind);
  if (def?.mount === "board" && p.host) {
    const h = legHoles(p).find((l) => l.leg === name);
    if (h) return `${p.host}:${holeName(h.col, h.row)}`;
  }
  return `${p.id}:${name}`;
}

/** Every terminal name of a part, in order. */
export function terminalNames(p: Part): string[] {
  const def = defOf(p.kind);
  if (!def) return [];
  if (def.mount === "board") return (def.legs ?? []).map((l) => l.name);
  return (def.sockets ?? []).map((s) => s.name);
}

/** World position where a cable plugs into a terminal (top of the socket, or the hole's mouth). */
export function terminalWorld(parts: Part[], t: TerminalId): [number, number, number] | null {
  const { partId, name } = splitTerminal(t);
  const p = parts.find((q) => q.id === partId);
  const def = p && defOf(p.kind);
  if (!p || !def?.plate) return null;
  let lx: number;
  let lz: number;
  let y: number;
  if (isHole(t)) {
    const h = parseHole(name);
    if (!h || !BB_ROWS.some((r) => r.name === h.row)) return null;
    lx = bbColX(h.col);
    lz = rowZ(h.row);
    y = def.plate.h;
  } else {
    const s = def.sockets?.find((q) => q.name === name);
    if (!s) return null;
    lx = s.x;
    lz = s.z;
    y = def.plate.h + SOCKET_H;
  }
  const [wx, wz] = rotXZ(lx, lz, p.rot);
  return [p.x + wx, y, p.z + wz];
}

/** Holes already used on a board: board parts' legs and cable ends (one thing per hole). */
export function usedHoles(parts: Part[], wires: Wire[], boardId: string, except?: string): Set<string> {
  const used = new Set<string>();
  for (const p of parts) {
    if (p.host !== boardId || p.id === except) continue;
    for (const h of legHoles(p)) used.add(holeName(h.col, h.row));
  }
  for (const w of wires)
    for (const t of [w.a, w.b]) {
      const { partId, name } = splitTerminal(t);
      if (partId === boardId && isHole(t)) used.add(name);
    }
  return used;
}

/** Can a board part sit with its first leg at (col, row)? Legs must be on the board, in a main row, in free holes. */
export function canPlace(parts: Part[], wires: Wire[], p: Part, host: string, col: number, row: string): boolean {
  if (!BB_MAIN_ROWS.includes(row)) return false;
  const moved = { ...p, host, col, row };
  const holes = legHoles(moved);
  if (!holes.length || holes.some((h) => h.col < 0 || h.col >= BB_COLS)) return false;
  const used = usedHoles(parts, wires, host, p.id);
  return holes.every((h) => !used.has(holeName(h.col, h.row)));
}

/** The first free place on a board for a board part (scanning rows then columns), or null. */
export function freePlace(parts: Part[], wires: Wire[], p: Part, host: string): { col: number; row: string } | null {
  for (const row of BB_MAIN_ROWS)
    for (let col = 0; col < BB_COLS; col++) if (canPlace(parts, wires, p, host, col, row)) return { col, row };
  return null;
}
