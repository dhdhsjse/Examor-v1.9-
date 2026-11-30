// The bench's leads in 3D, worked out from the bench alone (no drawing): where each electric wire and sensor cable is plugged
// in, the shape it starts from (out of each end, sagging toward the front of the row), and where it lies once laid among
// the pieces (core/rope.ts): never through a beaker, a meter, a stand. mm.

import { specOf } from "../catalog/glass";
import type { Item } from "../core/bench";
import { depthOfBox, type Body } from "../core/bodies";
import type { World } from "../core/collide";
import type { BenchDoc } from "../core/store";
import { drape, nearBodies, type P } from "../core/rope";
import { terminalLocal } from "../ui/draw";

/** in front of every piece standing on the row: where wires and cables hang */
export const ROW_FRONT = 95;
/** the leads' radii with a little room (a wire, a sensor's cable), mm */
export const WIRE_R = 2.4;
export const CABLE_R = 3;

type ById = ReadonlyMap<string, Item>;

const zOf = (world: World, id: string) => world.depth.get(id) ?? 0;

/** where a terminal is: on the front face of a meter or a supply, on top of an electrode or a clip */
export function terminalAt(byId: ById, world: World, id: string, term: string): P | null {
  const it = byId.get(id);
  const p = world.poses.get(id);
  if (!it || !p) return null;
  const o = terminalLocal(it.kind, term);
  const f = specOf(it.kind).family;
  const z = f === "meter" || f === "supply" ? zOf(world, id) + depthOfBox(specOf(it.kind)) / 2 + 6 : zOf(world, id);
  return [p.x + o.x, p.b - o.y, z];
}

/** where a sensor's cable leaves it: out of its top; lying on the table, out of its end (it lies along the row) */
export function plugOf(byId: ById, world: World, id: string): P | null {
  const it = byId.get(id);
  const p = world.poses.get(id);
  if (!it || !p) return null;
  const s = specOf(it.kind);
  return p.lying ? [p.x + s.h / 2 + 6, p.b + s.w / 2, zOf(world, id)] : [p.x, p.b + s.h + 8, zOf(world, id)];
}

/** a wire's shape before it is laid: out of each end toward the front, sagging down toward the table between them */
export function hanging(a: P, b: P, front: number): P[] {
  const low = Math.max(4, Math.min(a[1], b[1]) - 40 - Math.abs(a[0] - b[0]) * 0.15);
  const z = Math.max(a[2], b[2], front);
  return [a, [a[0], a[1] + 10, a[2] + 12], [(a[0] * 2 + b[0]) / 3, low, z], [(a[0] + b[0] * 2) / 3, low, z], [b[0], b[1] + 10, b[2] + 12], b];
}

/** a sensor's cable before it is laid: up out of the probe (along the table out of one lying down), hanging toward the
 *  front, into its port on the logger's side */
export function cableStart(a: P, b: P, front: number): P[] {
  const low = Math.max(6, Math.min(a[1], b[1]) * 0.35);
  const z = Math.max(a[2], b[2], front);
  const out: P = a[1] < 30 ? [a[0] + 25, a[1], a[2]] : [a[0], a[1] + 35, a[2]];
  return [a, out, [a[0] + (b[0] - a[0]) * 0.3, low, z], [b[0] - 40, b[1] - 10, (z + b[2]) / 2], [b[0] - 12, b[1], b[2]], b];
}

// (a lead is laid again only when it or what is near it moves: the liquids flowing, the clock running leave it as it is)
const laid = new Map<string, P[]>();

/** a lead laid among the bodies, from its starting shape */
export function layLead(start: P[], bodies: readonly Body[], r: number): P[] {
  const near = nearBodies(start, bodies, r);
  const key = JSON.stringify([r, start.map((p) => p.map((v) => Math.round(v * 10) / 10)), near]);
  const hit = laid.get(key);
  if (hit) return hit;
  const pts = drape(start, near, r);
  if (laid.size > 200) laid.clear();
  laid.set(key, pts);
  return pts;
}

export interface WireLead {
  k: number;
  a: P;
  b: P;
  red: boolean;
  pts: P[];
}
export interface CableLead {
  key: string;
  a: P;
  b: P;
  pts: P[];
}

const bodiesOfWorld = (world: World) => [...world.bodies.values()].flat();

/** every wire on the bench, laid */
export function wiresOf(bench: Pick<BenchDoc, "wires">, byId: ById, world: World, bodies: readonly Body[] = bodiesOfWorld(world)): WireLead[] {
  return bench.wires.flatMap((w, k) => {
    const a = terminalAt(byId, world, w.a.id, w.a.term);
    const b = terminalAt(byId, world, w.b.id, w.b.term);
    if (!a || !b) return [];
    return [{ k, a, b, red: w.a.term === "+" || w.b.term === "+", pts: layLead(hanging(a, b, ROW_FRONT), bodies, WIRE_R) }];
  });
}

/** every sensor's cable on the bench, laid */
export function cablesOf(bench: Pick<BenchDoc, "cables">, byId: ById, world: World, bodies: readonly Body[] = bodiesOfWorld(world)): CableLead[] {
  return bench.cables.flatMap((c) => {
    const probe = byId.get(c.probe);
    const lg = byId.get(c.logger);
    const lp = lg && world.poses.get(lg.id);
    const a = probe && plugOf(byId, world, probe.id);
    if (!lg || !lp || !a) return [];
    const b: P = [lp.x - specOf(lg.kind).w / 2 - 2, lp.b + 80 - (c.port - 1) * 16, zOf(world, lg.id)];
    return [{ key: c.probe, a, b, pts: layLead(cableStart(a, b, ROW_FRONT), bodies, CABLE_R) }];
  });
}
