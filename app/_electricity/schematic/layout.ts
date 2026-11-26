// Electricity Lab: the automatic schematic. Each symbol starts where its part stands on the bench (so the drawing looks
// like the bench), symbols are pushed apart until none overlap, then snapped to the grid; a place the user dragged a
// symbol to wins. Each net is drawn as right-angled lines joining its terminals (shortest tree).

import { symbolFor } from "../catalog/parts";
import { BB_COLS, BB_PITCH, type BenchDoc, type Rot, rotXZ, rowZ } from "../core/doc";
import { legHoles } from "../core/geometry";
import { benchComponents } from "../core/netlist";
import { type SymbolKind, symbolTerminal } from "./symbolDefs";

export const GRID = 10;
const K_BENCH = 12; // schematic units per cm of bench
const K_BOARD = 40; // per cm inside a breadboard (its parts are close together)
const BOX = { w: 90, h: 60 };

export interface PlacedPart {
  id: string;
  kind: SymbolKind;
  label: string;
  x: number;
  y: number;
  rot: Rot;
  closed?: boolean;
}

export interface Pt {
  x: number;
  y: number;
}

export interface Net {
  id: string;
  /** right-angled polylines */
  paths: Pt[][];
  /** junction dots */
  dots: Pt[];
}

const snap = (v: number) => Math.round(v / GRID) * GRID;

/** Where each symbol goes. With the cables known, a symbol may also be turned round when that shortens its lines. */
export function placeSymbols(doc: Pick<BenchDoc, "parts" | "schematic"> & { wires?: BenchDoc["wires"] }): PlacedPart[] {
  const out: PlacedPart[] = [];
  for (const p of doc.parts) {
    const sym = symbolFor(p);
    if (!sym) continue;
    let x = p.x * K_BENCH;
    let y = p.z * K_BENCH;
    let rot = p.rot;
    const host = p.host ? doc.parts.find((q) => q.id === p.host) : undefined;
    if (host) {
      const legs = legHoles(p);
      const mid = legs.reduce((s, l) => s + l.col, 0) / Math.max(1, legs.length);
      const [dx, dz] = rotXZ((mid - (BB_COLS - 1) / 2) * BB_PITCH * K_BOARD, rowZ(p.row!) * K_BOARD, host.rot);
      x = host.x * K_BENCH + dx;
      y = host.z * K_BENCH + dz;
      rot = ((host.rot + (p.rot === 2 ? 2 : 0)) % 4) as Rot;
    }
    out.push({ id: p.id, kind: sym.kind, label: p.label, x, y, rot, closed: !!p.state.closed });
  }
  // push apart (symbols the user placed stay where they are)
  const fixed = (id: string) => !!doc.schematic[id];
  for (let iter = 0; iter < 80; iter++) {
    let moved = false;
    for (let i = 0; i < out.length; i++)
      for (let j = i + 1; j < out.length; j++) {
        const a = out[i];
        const b = out[j];
        const box = (s: PlacedPart) => (s.rot % 2 ? { w: BOX.h, h: BOX.w } : BOX);
        const ox = (box(a).w + box(b).w) / 2 - Math.abs(a.x - b.x);
        const oy = (box(a).h + box(b).h) / 2 - Math.abs(a.y - b.y);
        if (ox <= 0 || oy <= 0) continue;
        moved = true;
        const fa = fixed(a.id) ? 0 : fixed(b.id) ? 1 : 0.5;
        const fb = 1 - fa;
        if (ox < oy) {
          const s = (a.x <= b.x ? -1 : 1) * (ox + 1);
          a.x += s * fa;
          b.x -= s * fb;
        } else {
          const s = (a.y <= b.y ? -1 : 1) * (oy + 1);
          a.y += s * fa;
          b.y -= s * fb;
        }
      }
    if (!moved) break;
  }
  const placed = out.map((s) => {
    const user = doc.schematic[s.id];
    return user ? { ...s, x: user.x, y: user.y, rot: user.rot } : { ...s, x: snap(s.x), y: snap(s.y) };
  });
  if (doc.wires) turnRound(placed, benchComponents({ parts: doc.parts, wires: doc.wires }), (id) => fixed(id));
  return placed;
}

/** Turn symbols round (half a turn) when that brings their terminals closer to the terminals they are joined to. */
function turnRound(placed: PlacedPart[], comps: ReturnType<typeof benchComponents>, fixed: (id: string) => boolean) {
  const at = new Map(placed.map((s) => [s.id, s]));
  const terms = (s: PlacedPart, rot: Rot) => (comps.find((c) => c.id === s.id)?.nets ?? []).map((n, i) => ({ n, ...symbolTerminal(s.kind, s.x, s.y, rot, i) }));
  for (let pass = 0; pass < 2; pass++)
    for (const s of placed) {
      if (fixed(s.id)) continue;
      const others = new Map<string, Pt[]>();
      for (const c of comps) {
        if (c.id === s.id) continue;
        const o = at.get(c.id);
        if (!o) continue;
        c.nets.forEach((n, i) => {
          const list = others.get(n) ?? [];
          list.push(symbolTerminal(o.kind, o.x, o.y, o.rot, i));
          others.set(n, list);
        });
      }
      const cost = (rot: Rot) =>
        terms(s, rot).reduce((sum, t) => sum + Math.min(1e6, ...(others.get(t.n) ?? []).map((q) => Math.abs(q.x - t.x) + Math.abs(q.y - t.y))), 0);
      const flipped = ((s.rot + 2) % 4) as Rot;
      if (cost(flipped) + 1 < cost(s.rot)) s.rot = flipped;
    }
}

interface TermPt extends Pt {
  dx: number;
  dy: number;
}

/** A right-angled path from one terminal to another, leaving and entering each along its own direction when it can. */
export function elbow(p: TermPt, q: TermPt): Pt[] {
  if (p.x === q.x || p.y === q.y) return [p, q];
  const options: Pt[] = [
    { x: q.x, y: p.y },
    { x: p.x, y: q.y },
  ];
  const score = (m: Pt) => {
    let s = 0;
    const out1 = { x: Math.sign(m.x - p.x), y: Math.sign(m.y - p.y) };
    if (out1.x === p.dx && out1.y === p.dy) s++;
    const in2 = { x: Math.sign(m.x - q.x), y: Math.sign(m.y - q.y) };
    if (in2.x === q.dx && in2.y === q.dy) s++;
    return s;
  };
  const best = score(options[0]) >= score(options[1]) ? options[0] : options[1];
  return [p, best, q];
}

/** The lines of every net joining the placed symbols. */
export function routeNets(doc: Pick<BenchDoc, "parts" | "wires">, placed: PlacedPart[]): Net[] {
  const at = new Map(placed.map((s) => [s.id, s]));
  const byNet = new Map<string, TermPt[]>();
  for (const c of benchComponents(doc)) {
    const s = at.get(c.id);
    if (!s) continue;
    c.nets.forEach((n, i) => {
      const t = symbolTerminal(s.kind, s.x, s.y, s.rot, i);
      const list = byNet.get(n) ?? [];
      list.push(t);
      byNet.set(n, list);
    });
  }
  const nets: Net[] = [];
  for (const [id, pts] of byNet) {
    if (pts.length < 2) continue;
    // shortest tree (Prim, Manhattan distance)
    const inTree = [0];
    const degree = new Array(pts.length).fill(1);
    const paths: Pt[][] = [];
    while (inTree.length < pts.length) {
      let best: [number, number, number] | null = null;
      for (const i of inTree)
        for (let j = 0; j < pts.length; j++) {
          if (inTree.includes(j)) continue;
          const d = Math.abs(pts[i].x - pts[j].x) + Math.abs(pts[i].y - pts[j].y);
          if (!best || d < best[2]) best = [i, j, d];
        }
      const [i, j] = best!;
      inTree.push(j);
      degree[i]++;
      degree[j]++;
      if (best![2] > 0) paths.push(elbow(pts[i], pts[j]));
    }
    const dots = pts.filter((_, k) => degree[k] >= 3).map((p) => ({ x: p.x, y: p.y }));
    nets.push({ id, paths, dots });
  }
  return nets;
}
