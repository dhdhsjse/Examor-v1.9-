// Pieces never cross each other. `clashes` finds the pairs whose bodies (core/bodies.ts) overlap; `settleDrops` lets pieces
// go by the bench's rules (core/bench.ts dropItems) and then, for any that would cross something, finds the nearest place
// where it crosses nothing (sideways for what stands, up or down for what is held or slid on a rod), or puts it back.

import { specOf } from "../catalog/glass";
import { descendants, dropItems, isInverted, layout, STIR_BAR_H, type Drop, type Item, type Pose, type Rel } from "./bench";
import { bodiesOf, type Body } from "./bodies";
import { depthOf, SHARES, stirBarLength } from "./depth";
import { levelAt } from "./vessel";

/** how far two bodies may overlap and still only touch (a beaker on a hot plate, a jaw on glass), mm */
const EPS = 0.6;

const parentOf = (r: Rel): string | null =>
  r.t === "on" || r.t === "in" ? r.target : r.t === "mounted" ? r.stand : r.t === "held" ? r.clamp : r.t === "slot" ? r.rack : null;

function span(bs: Body[]) {
  let x0 = Infinity,
    x1 = -Infinity,
    y0 = Infinity,
    y1 = -Infinity,
    z0 = Infinity,
    z1 = -Infinity;
  for (const b of bs) {
    const [a0, a1, b0, b1, c0, c1] = b.t === "cyl" ? [b.x - b.r, b.x + b.r, b.y0, b.y1, b.z - b.r, b.z + b.r] : [b.x0, b.x1, b.y0, b.y1, b.z0, b.z1];
    x0 = Math.min(x0, a0);
    x1 = Math.max(x1, a1);
    y0 = Math.min(y0, b0);
    y1 = Math.max(y1, b1);
    z0 = Math.min(z0, c0);
    z1 = Math.max(z1, c1);
  }
  return { x0, x1, y0, y1, z0, z1 };
}

const over = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0) > EPS;

/** whether two bodies cross (not when one is inside the other's hollow, not when they only touch) */
export function hits(a: Body, b: Body): boolean {
  if (!over(a.y0, a.y1, b.y0, b.y1)) return false;
  if (a.t === "box" && b.t === "box") return over(a.x0, a.x1, b.x0, b.x1) && over(a.z0, a.z1, b.z0, b.z1);
  if (a.t === "cyl" && b.t === "cyl") {
    const d = Math.hypot(a.x - b.x, a.z - b.z);
    if (d >= a.r + b.r - EPS) return false;
    if (b.ri && d + a.r <= b.ri + EPS) return false;
    if (a.ri && d + b.r <= a.ri + EPS) return false;
    return true;
  }
  const c = (a.t === "cyl" ? a : b) as Extract<Body, { t: "cyl" }>;
  const k = (a.t === "box" ? a : b) as Extract<Body, { t: "box" }>;
  const nx = Math.max(k.x0, Math.min(c.x, k.x1));
  const nz = Math.max(k.z0, Math.min(c.z, k.z1));
  if (Math.hypot(nx - c.x, nz - c.z) >= c.r - EPS) return false;
  // a box all inside a ring's hollow
  if (c.ri) {
    const far = Math.max(...[k.x0, k.x1].flatMap((x) => [k.z0, k.z1].map((z) => Math.hypot(x - c.x, z - c.z))));
    if (far <= c.ri + EPS) return false;
  }
  return true;
}

export interface World {
  poses: Map<string, Pose>;
  depth: Map<string, number>;
  bodies: Map<string, Body[]>;
}

/** every piece's bodies where it is now */
export function worldOf(items: readonly Item[], poses: Map<string, Pose> = layout(items)): World {
  const depth = depthOf(items, poses);
  const byId = new Map(items.map((i) => [i.id, i]));
  const heldBy = new Map<string, string>();
  for (const i of items) if (i.rel.t === "held") heldBy.set(i.rel.clamp, i.id);
  const bodies = new Map<string, Body[]>();
  for (const i of items) {
    const p = poses.get(i.id);
    if (!p) continue;
    const held = heldBy.get(i.id);
    const gripR = held ? specOf(byId.get(held)!.kind).grip?.r : undefined;
    bodies.set(i.id, bodiesOf(i, p, depth.get(i.id) ?? 0, { gripR, inverted: isInverted(items, i) }));
  }
  return { poses, depth, bodies };
}

/** two pieces made to touch: one rests on, in, or is held by the other; what is in a held piece and its clamp; a burner
 *  under a tripod */
function together(a: Item, b: Item, byId: Map<string, Item>): boolean {
  const pa = parentOf(a.rel);
  const pb = parentOf(b.rel);
  if (pa === b.id || pb === a.id) return true;
  // (a stopper or a condenser in a flask held by a clamp: the jaws grip the neck it is in)
  const holderOf = (i: Item) => {
    const p = parentOf(i.rel);
    const parent = p ? byId.get(p) : undefined;
    return i.rel.t === "in" && parent ? parentOf(parent.rel) : null;
  };
  if (holderOf(a) === b.id || holderOf(b) === a.id) return true;
  const fa = specOf(a.kind).family;
  const fb = specOf(b.kind).family;
  return (fa === "burner" && fb === "tripod") || (fa === "tripod" && fb === "burner");
}

/** The pairs of pieces that cross each other (with `only`: pairs with one piece in it and the other not). */
export function clashes(items: readonly Item[], only?: ReadonlySet<string>, world: World = worldOf(items)): [string, string][] {
  const byId = new Map(items.map((i) => [i.id, i]));
  const boxes = new Map([...world.bodies].map(([id, bs]) => [id, span(bs)]));
  const out: [string, string][] = [];
  const list = items.filter((i) => world.bodies.has(i.id));
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i];
      const b = list[j];
      if (only && only.has(a.id) === only.has(b.id)) continue;
      const sa = boxes.get(a.id)!;
      const sb = boxes.get(b.id)!;
      if (!over(sa.x0, sa.x1, sb.x0, sb.x1) || !over(sa.y0, sa.y1, sb.y0, sb.y1) || !over(sa.z0, sa.z1, sb.z0, sb.z1)) continue;
      if (together(a, b, byId)) continue;
      const ba = world.bodies.get(a.id)!;
      const bb = world.bodies.get(b.id)!;
      if (ba.some((x) => bb.some((y) => hits(x, y)))) out.push([a.id, b.id]);
    }
  }
  // what stands in a liquid (a probe, a rod, a thermometer) must keep off the stir bar turning on its floor
  for (const i of list) {
    if (i.rel.t !== "in" || !SHARES.has(specOf(i.kind).family)) continue;
    const c = byId.get(i.rel.target);
    const under = c && c.rel.t === "on" ? byId.get(c.rel.target) : undefined;
    if (!c || !under || specOf(under.kind).family !== "stirrer") continue;
    if (only && only.has(i.id) === only.has(c.id)) continue;
    const cp = world.poses.get(c.id)!;
    const floor = cp.b + levelAt(c.kind, 0);
    const bar: Body = { t: "cyl", x: cp.x, z: world.depth.get(c.id) ?? 0, y0: floor, y1: floor + STIR_BAR_H, r: stirBarLength(c.kind) / 2 + 1 };
    if (world.bodies.get(i.id)!.some((x) => hits(x, bar))) out.push([i.id, c.id]);
  }
  return out;
}

/** the steps tried round where a piece was let go: sideways for what stands, up and down for what is held or slid */
function offsets(vertical: boolean): { dx: number; db: number }[] {
  const out: { dx: number; db: number }[] = [];
  const reach = vertical ? 400 : 600;
  for (let k = 5; k <= reach; k += 5) for (const s of [1, -1]) out.push(vertical ? { dx: 0, db: s * k } : { dx: s * k, db: 0 });
  // (what is held may also go a little aside)
  if (vertical) for (let k = 5; k <= 200; k += 5) for (const s of [1, -1]) out.push({ dx: s * k, db: 0 });
  return out;
}

const sameKind = (a: Rel, b: Rel) => a.t === b.t && parentOf(a) === parentOf(b);

export interface Settled {
  items: Item[];
  /** the pieces that found no place and went back where they were */
  back: string[];
}

/** Pieces let go (by the bench's rules), each then moved to the nearest place where it crosses nothing; one with no such
 *  place goes back where it was (with what rests on it). */
export function settleDrops(items: readonly Item[], drops: readonly Drop[]): Settled {
  let out = dropItems(items, drops);
  const back: string[] = [];
  for (const d of drops) {
    const it = out.find((i) => i.id === d.id);
    if (!it || it.locked) continue;
    const moving = new Set([d.id, ...descendants(out, d.id)]);
    if (!clashes(out, moving).length) continue;
    const want = it.rel;
    const vertical = !!d.slideOn || want.t === "held" || want.t === "mounted" || want.t === "hand";
    const at = (dx: number, db: number) => dropItems(out, [{ ...d, x: d.x + dx, b: d.b + db }]);
    let found: Item[] | null = null;
    let fallback: Item[] | null = null;
    for (const o of offsets(vertical)) {
      const cand = at(o.dx, o.db);
      if (clashes(cand, moving).length) continue;
      const rel = cand.find((i) => i.id === d.id)!.rel;
      if (sameKind(rel, want)) {
        found = cand;
        break;
      }
      fallback ??= cand;
    }
    if (found ?? fallback) out = (found ?? fallback)!;
    else {
      // no room anywhere near: back where it was, with what rests on it
      const was = new Map(items.map((i) => [i.id, i]));
      out = out.map((i) => (moving.has(i.id) ? (was.get(i.id) ?? i) : i));
      back.push(d.id);
    }
  }
  return { items: out, back };
}

/** Pieces just put on the bench (added, pasted, turned round): each one settles where it is, like a drop on the spot. */
export function settleIds(items: readonly Item[], ids: readonly string[]): Settled {
  const poses = layout(items);
  const roots = ids.filter((id) => !ids.some((o) => o !== id && descendants(items, o).includes(id)));
  const drops: Drop[] = roots.flatMap((id) => {
    const it = items.find((i) => i.id === id);
    const p = poses.get(id);
    if (!it || !p) return [];
    return [it.rel.t === "mounted" ? { id, x: p.x, b: p.b, slideOn: it.rel.stand } : { id, x: p.x, b: p.b }];
  });
  return settleDrops(items, drops);
}
