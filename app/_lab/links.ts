import { curveEnds, curveLow, halfH, inclineTop, onSegment, placeOn, surfaces } from "./geom";
import { uid } from "./presets";
import { carryPulleys } from "./pulleys";
import type { Element, Experiment, Vec } from "./types";

// Surfaces linked together into one track: their ends meet exactly (snapped end to end) and they share a group, so they move
// together. An object passes from one to the next with its speed (the engine joins surfaces whose ends meet).

export type SurfaceEl = Extract<Element, { kind: "floor" | "incline" | "curve" | "wall" }>;

export const isSurface = (e: Element | undefined): e is SurfaceEl => !!e && (e.kind === "floor" || e.kind === "incline" || e.kind === "curve" || e.kind === "wall");

/** The size of the scene's world (1 m on the bench, 10 m outdoors): what "the same point" means. */
const unitOf = (exp: Experiment) => (exp.scene === "outdoors" ? 10 : exp.scene === "space" ? 1e6 : 1);
export const sameTol = (exp: Experiment) => 1e-6 * unitOf(exp);

/** The points of a surface that can be linked: the ends of a floor, the foot and the top of an incline, the ends of an arc
 *  (a whole circle: its lowest point), the bottom and top of a thin wall, the two top corners of a thick one. */
export function surfaceEnds(e: Element): Vec[] {
  switch (e.kind) {
    case "floor":
      return [
        { x: e.x, y: e.y },
        { x: e.x + e.length, y: e.y },
      ];
    case "incline":
      return inclineTop(e);
    case "curve":
      return e.shape === "circle" ? [curveLow(e)] : curveEnds(e);
    case "wall":
      return (e.thick ?? 0) > 0
        ? [
            { x: e.x, y: e.y + e.height },
            { x: e.x + e.thick!, y: e.y + e.height },
          ]
        : [
            { x: e.x, y: e.y },
            { x: e.x, y: e.y + e.height },
          ];
    default:
      return [];
  }
}

/** A side of a surface: which end (left/right for a floor, foot/top for an incline, start/end of an arc…). */
export const endName = (e: Element, i: number): string => {
  switch (e.kind) {
    case "floor":
      return i === 0 ? "left end" : "right end";
    case "incline":
      return (e.rising === "right") === (i === 0) ? "foot" : "top";
    case "wall":
      return (e.thick ?? 0) > 0 ? (i === 0 ? "left corner" : "right corner") : i === 0 ? "bottom" : "top";
    case "curve": {
      if (e.shape === "circle") return "lowest point";
      // the lower or the upper end (both at one height: the left or the right one)
      const [p, q] = curveEnds(e);
      const me = i === 0 ? p : q;
      const other = i === 0 ? q : p;
      if (Math.abs(me.y - other.y) > 1e-9 * Math.max(1, e.r)) return me.y < other.y ? "lower end" : "upper end";
      return me.x < other.x ? "left end" : "right end";
    }
    default:
      return "end";
  }
};

export interface Joint {
  a: string;
  ai: number;
  b: string;
  bi: number;
  p: Vec;
  /** the two share a group: linked (they move together) */
  linked: boolean;
}

/** Every place two surfaces' ends meet. */
export function jointsOf(exp: Experiment): Joint[] {
  const tol = sameTol(exp);
  const list = exp.elements.filter(isSurface).map((e) => ({ e, ends: surfaceEnds(e) }));
  const out: Joint[] = [];
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++)
      list[i].ends.forEach((p, ai) =>
        list[j].ends.forEach((q, bi) => {
          if (Math.hypot(p.x - q.x, p.y - q.y) <= tol) out.push({ a: list[i].e.id, ai, b: list[j].e.id, bi, p, linked: !!list[i].e.group && list[i].e.group === list[j].e.group });
        }),
      );
  return out;
}

const moveBy = (e: Element, d: Vec): Element => ("x" in e && "y" in e ? ({ ...e, x: e.x + d.x, y: e.y + d.y } as Element) : e);

/** One group for all these elements (keeping a group one of them already has). */
export function joinGroups(exp: Experiment, ids: string[]): Experiment {
  const set = new Set(ids);
  const groups = new Set(exp.elements.filter((e) => set.has(e.id) && e.group).map((e) => e.group!));
  const g = [...groups][0] ?? uid("g");
  return { ...exp, elements: exp.elements.map((e) => (set.has(e.id) || (e.group && groups.has(e.group)) ? { ...e, group: g } : e)) };
}

/** While surfaces are dragged by `delta`: if one of their ends comes within `tol` of the end of a surface left in place, the
 *  delta is corrected so the two meet exactly. Returns the corrected delta and the surface met (null: nothing near). */
export function snapEnds(exp: Experiment, moving: string[], delta: Vec, tol: number): { delta: Vec; to: string | null } {
  if (tol <= 0) return { delta, to: null };
  const set = new Set(moving);
  const mine = exp.elements.filter((e) => set.has(e.id) && isSurface(e));
  if (!mine.length) return { delta, to: null };
  const others = exp.elements.filter((e) => !set.has(e.id) && isSurface(e));
  let best: { d: number; fix: Vec; to: string } | null = null;
  for (const e of mine)
    for (const p of surfaceEnds(e)) {
      const q0 = { x: p.x + delta.x, y: p.y + delta.y };
      for (const o of others)
        for (const q of surfaceEnds(o)) {
          const d = Math.hypot(q.x - q0.x, q.y - q0.y);
          if (d <= tol && (!best || d < best.d)) best = { d, fix: { x: q.x - p.x, y: q.y - p.y }, to: o.id };
        }
    }
  return best ? { delta: best.fix, to: best.to } : { delta, to: null };
}

/** The surfaces reached from `start` through linked joints, not going through `stop`. */
function reach(exp: Experiment, joints: Joint[], start: string, stop: string): Set<string> {
  const seen = new Set([start]);
  const todo = [start];
  while (todo.length) {
    const id = todo.pop()!;
    for (const j of joints) {
      if (!j.linked) continue;
      const other = j.a === id ? j.b : j.b === id ? j.a : null;
      if (!other || other === stop || seen.has(other)) continue;
      seen.add(other);
      todo.push(other);
    }
  }
  return seen;
}

/** After a surface changed its shape (an incline's angle, a floor's length, an arc's radius…), the surfaces linked to it are
 *  moved so every joint it had stays closed: the track keeps together. Only linked joints (same group) are kept. */
export function keepJoined(before: Experiment, after: Experiment): Experiment {
  const joints = jointsOf(before).filter((j) => j.linked);
  if (!joints.length) return after;
  const prev = new Map(before.elements.map((e) => [e.id, e] as const));
  let out = after;
  const done = new Set<string>();
  for (const e of after.elements) {
    const old = prev.get(e.id);
    if (!old || old === e || !isSurface(e)) continue;
    for (const j of joints) {
      if (j.a !== e.id && j.b !== e.id) continue;
      const mineI = j.a === e.id ? j.ai : j.bi;
      const otherId = j.a === e.id ? j.b : j.a;
      const otherI = j.a === e.id ? j.bi : j.ai;
      if (done.has(`${e.id}:${otherId}`)) continue;
      const cur = new Map(out.elements.map((x) => [x.id, x] as const));
      const me = cur.get(e.id);
      const other = cur.get(otherId);
      if (!me || !other) continue;
      const p = surfaceEnds(me)[mineI];
      const q = surfaceEnds(other)[otherI];
      if (!p || !q) continue;
      const d = { x: p.x - q.x, y: p.y - q.y };
      done.add(`${otherId}:${e.id}`);
      if (Math.hypot(d.x, d.y) <= sameTol(before)) continue;
      // the whole side of the track on the other's side follows
      const side = reach(before, joints, otherId, e.id);
      out = { ...out, elements: out.elements.map((x) => (side.has(x.id) ? moveBy(x, d) : x)) };
    }
  }
  return out;
}

/** Links the selected surfaces into one track: each next one (in the order given) is moved so its end nearest to the track
 *  meets it, then they are put in one group. */
export function linkSurfaces(exp: Experiment, ids: string[]): Experiment {
  const surf = ids.map((id) => exp.elements.find((e) => e.id === id)).filter(isSurface);
  if (surf.length < 2) return exp;
  let out = exp;
  const inTrack = [surf[0].id];
  for (const s of surf.slice(1)) {
    const cur = new Map(out.elements.map((x) => [x.id, x] as const));
    const me = cur.get(s.id)!;
    // the free ends of the track (an end already joined takes no third piece), all of them if none is free
    const tol = sameTol(out);
    const trackEnds = inTrack.flatMap((id) => surfaceEnds(cur.get(id)!));
    const free = trackEnds.filter((q) => trackEnds.filter((r) => Math.hypot(r.x - q.x, r.y - q.y) <= tol).length === 1);
    let best: { d: number; fix: Vec } | null = null;
    for (const p of surfaceEnds(me))
      for (const q of free.length ? free : trackEnds) {
        const d = Math.hypot(q.x - p.x, q.y - p.y);
        if (!best || d < best.d) best = { d, fix: { x: q.x - p.x, y: q.y - p.y } };
      }
    // what was already linked to it comes along
    const side = me.group ? out.elements.filter((x) => x.group === me.group && !inTrack.includes(x.id)).map((x) => x.id) : [s.id];
    if (best) out = { ...out, elements: out.elements.map((x) => (side.includes(x.id) || x.id === s.id ? moveBy(x, best!.fix) : x)) };
    inTrack.push(s.id);
  }
  return joinGroups(out, surf.map((s) => s.id));
}

/** A group made of surfaces only: a track (its pieces are picked one by one; dragging one moves them all). */
export function isTrack(exp: Experiment, group: string | undefined): boolean {
  if (!group) return false;
  const members = exp.elements.filter((e) => e.group === group);
  return members.length > 1 && members.every(isSurface);
}

/** Like withGroups, but the pieces of a track stay alone (picking or deleting one piece of a track is that piece only). */
export function withGroupsNotTracks(exp: Experiment, ids: string[], withGroups: (exp: Experiment, ids: string[]) => string[]): string[] {
  const keep = ids.filter((id) => isTrack(exp, exp.elements.find((e) => e.id === id)?.group));
  const rest = ids.filter((id) => !keep.includes(id));
  return [...new Set([...keep, ...(rest.length ? withGroups(exp, rest) : [])])];
}

/** Tracks split where their pieces no longer meet (a piece taken out or deleted): each part linked end to end keeps a group,
 *  a piece left alone loses it. */
export function regroupTracks(exp: Experiment, only: (string | undefined)[]): Experiment {
  const groups = new Set(exp.elements.filter((e) => isSurface(e) && e.group && only.includes(e.group) && isTrackGroupLoose(exp, e.group)).map((e) => e.group!));
  if (!groups.size) return exp;
  const joints = jointsOf(exp).filter((j) => j.linked);
  const next = new Map<string, string | undefined>();
  for (const g of groups) {
    const members = exp.elements.filter((e) => e.group === g).map((e) => e.id);
    const left = new Set(members);
    let first = true;
    while (left.size) {
      const start = [...left][0];
      const part = reach(exp, joints, start, "");
      for (const id of part) left.delete(id);
      const name = part.size < 2 ? undefined : first ? g : uid("g");
      if (part.size >= 2) first = false;
      for (const id of part) next.set(id, name);
    }
  }
  return { ...exp, elements: exp.elements.map((e) => (next.has(e.id) ? { ...e, group: next.get(e.id) } : e)) };
}

/** a group of surfaces only (one piece left counts too) */
function isTrackGroupLoose(exp: Experiment, group: string) {
  return exp.elements.filter((e) => e.group === group).every(isSurface);
}

/** Takes a surface out of its track: it stops moving with the others (it still touches them until it is moved away). */
export function unlinkSurface(exp: Experiment, id: string): Experiment {
  const g = exp.elements.find((e) => e.id === id)?.group;
  return regroupTracks({ ...exp, elements: exp.elements.map((e) => (e.id === id ? { ...e, group: undefined } : e)) }, [g]);
}

/** The objects resting on a surface go with it: when surfaces moved or changed shape (a track dragged, an incline made steeper,
 *  the rest of a track following), every object that sat on one of them (and was not moved itself) is put back on it at the
 *  same place along it. */
export function carryResting(before: Experiment, after: Experiment): Experiment {
  const segsBefore = surfaces(before.elements);
  if (!segsBefore.length) return after;
  const segsAfter = new Map(surfaces(after.elements).map((sg) => [sg.id, sg] as const));
  const prev = new Map(before.elements.map((e) => [e.id, e] as const));
  const changed = new Set(after.elements.filter((e) => isSurface(e) && prev.get(e.id) !== e).map((e) => e.id));
  if (!changed.size) return after;
  const tol = 1e-5 * unitOf(before);
  let out: Experiment | null = null;
  const elements = after.elements.map((e) => {
    if (e.kind !== "body") return e;
    const old = prev.get(e.id);
    // moved or changed itself in the same gesture: it goes where it was put
    if (!old || old !== e || old.kind !== "body") return e;
    const d = halfH(e);
    const on = (sg: (typeof segsBefore)[number]) => {
      const f = onSegment({ x: e.x, y: e.y }, d, sg);
      return Math.abs(f.gap) <= tol && f.along >= -tol && f.along <= sg.length + tol ? f : null;
    };
    let best: { id: string; along: number; gap: number } | null = null;
    for (const sg of segsBefore) {
      if (!changed.has(sg.id)) continue;
      const f = on(sg);
      if (f && (!best || Math.abs(f.gap) < Math.abs(best.gap))) best = { id: sg.id, along: f.along, gap: f.gap };
    }
    // not on a surface that changed, or also standing on one that stayed (at the joint with a fixed floor): it stays
    if (!best || segsBefore.some((sg) => !changed.has(sg.id) && on(sg))) return e;
    const sg = segsAfter.get(best.id);
    if (!sg) return e;
    const q = placeOn(sg, Math.max(0, Math.min(sg.length, best.along)), d);
    out = after;
    return { ...e, x: q.x, y: q.y };
  });
  return out ? { ...after, elements } : after;
}

/** After a change of the setup: linked surfaces keep their joints, the objects resting on surfaces go with them, and so do
 *  the pulleys held by a table, an incline, a wall or a support. */
export const followSurfaces = (before: Experiment, after: Experiment) => carryPulleys(before, carryResting(before, keepJoined(before, after)));
