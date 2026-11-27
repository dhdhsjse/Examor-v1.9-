import { curveBox, curveEnds, curveLow, deg, halfH, inclineHeight, inclineTop, onSegment, placeOn, rad, surfaces } from "./geom";
import type { Piece } from "./labStore";
import { isSurface, joinGroups, snapEnds } from "./links";
import { BF, Sim, axesOf } from "./engine";
import { newBody, uid } from "./presets";
import { lineUpOverPulley, mountPulley } from "./pulleys";
import { G_CONST, SCENES, minZoom } from "./scenes";
import type { Body, BodyShape, Element, End, Experiment, Vec } from "./types";

// Building an experiment: placing elements from the toolbox, snapping them where they belong, connecting ropes and springs,
// resizing with handles, moving / copying / grouping several elements, and keeping a group as a reusable piece.

export interface ConnectState {
  kind: "rope" | "spring";
  first?: End;
  via?: string;
}

const unit = (exp: Experiment) => (exp.scene === "outdoors" ? 10 : exp.scene === "space" ? 1e6 : 1);
const hasXY = (e: Element): e is Extract<Element, { x: number; y: number }> => "x" in e && "y" in e;

/** The highest floor (or bench) under a point, to stand inclines, walls and tanks on. */
function floorBelow(exp: Experiment, p: Vec): number | null {
  let best: number | null = null;
  for (const e of exp.elements) {
    if (e.kind !== "floor") continue;
    if (p.x < e.x || p.x > e.x + e.length || e.y > p.y + 0.05 * unit(exp)) continue;
    if (best === null || e.y > best) best = e.y;
  }
  return best;
}

function nextLabel(exp: Experiment, taken: string[] = []) {
  const used = new Set([...exp.elements.filter((e): e is Body => e.kind === "body").map((b) => b.label), ...taken]);
  for (const l of ["S", "S'", "S''", "S₁", "S₂", "S₃", "S₄", "S₅", "S₆"]) if (!used.has(l)) return l;
  return `S${used.size + 1}`;
}

/** A body sits on the surface near it; a hanging mass hangs under the side of a pulley. */
export function snapBody(exp: Experiment, b: Body, p: Vec, tol: number): Vec {
  if (SCENES[exp.scene].view === "top" || exp.scene === "space") return p;
  const d = halfH(b);
  let best: { q: Vec; gap: number } | null = null;
  for (const s of surfaces(exp.elements)) {
    const { gap, along } = onSegment(p, d, s);
    if (gap > tol || gap < -2 * tol - d) continue;
    // just past an end (dropped at the top of a ramp): it sits at that end
    if (along < -tol || along > s.length + tol) continue;
    const q = placeOn(s, Math.max(0, Math.min(s.length, along)), d);
    if (Math.hypot(q.x - p.x, q.y - p.y) > 2 * tol + d) continue;
    if (!best || Math.abs(gap) < Math.abs(best.gap)) best = { q, gap };
  }
  if (best) return best.q;
  for (const e of exp.elements) {
    if (e.kind !== "pulley") continue;
    if (Math.abs(p.x - (e.x + e.r)) < tol && p.y < e.y) return { x: e.x + e.r, y: p.y };
    if (Math.abs(p.x - (e.x - e.r)) < tol && p.y < e.y) return { x: e.x - e.r, y: p.y };
  }
  return p;
}

export interface Placed {
  exp: Experiment;
  select?: string[];
  connect?: ConnectState;
  error?: string;
}

export function placeTool(exp: Experiment, tool: string, p: Vec, selected: string | null, tolM: number): Placed {
  const u = unit(exp);
  const def = SCENES[exp.scene];
  const add = (e: Element): Placed => ({ exp: { ...exp, elements: [...exp.elements, e] }, select: [e.id] });
  if (tool === "rope" || tool === "spring") return { exp, connect: { kind: tool } };
  if (tool.startsWith("body:")) {
    const b = newBody(tool.slice(5) as BodyShape, p.x, p.y, exp.scene, nextLabel(exp));
    const q = snapBody(exp, b, p, tolM);
    b.x = q.x;
    b.y = q.y;
    return add(b);
  }
  const fy = floorBelow(exp, p);
  switch (tool) {
    case "floor":
      return add({ id: uid("f"), kind: "floor", x: p.x - 0.4 * u, y: p.y, length: 0.8 * u, mu: def.friction, muS: def.friction + 0.1 });
    case "incline":
      return add({ id: uid("i"), kind: "incline", x: p.x - 0.25 * u, y: fy ?? p.y, base: 0.5 * u, angle: 30, rising: "right", mu: def.friction, muS: def.friction + 0.1 });
    case "wall":
      return add({ id: uid("w"), kind: "wall", x: p.x, y: fy ?? p.y, height: (exp.scene === "airtable" ? 0.6 : 0.2) * u, side: "left" });
    // curved tracks: a loop (whole circle), a bowl (semicircle), a ramp curving up (quarter circle); smooth to start with,
    // as the exercises take them; their lowest point stands on the floor under them
    case "circle":
    case "semicircle":
    case "quarter": {
      const r = (tool === "circle" ? 0.15 : tool === "semicircle" ? 0.2 : 0.25) * u;
      const x = tool === "quarter" ? p.x + r / 2 : p.x;
      return add({ id: uid("c"), kind: "curve", shape: tool, x, y: fy !== null ? fy + r : p.y, r, turn: 180, inside: true, mu: 0, muS: 0 });
    }
    case "tank":
      return add({ id: uid("t"), kind: "tank", x: p.x - 0.15, y: fy ?? p.y, w: 0.3, h: 0.32, level: 0.24, rho: 1000, k: 0.5 });
    case "pulley":
      // on the edge of the table, the top of the incline, the wall or the support near it; else fixed in the air
      return add(mountPulley(exp, { id: uid("p"), kind: "pulley", x: p.x, y: p.y, r: 0.04 * u }, p, tolM));
    case "support":
      return add({ id: uid("s"), kind: "support", x: p.x, y: p.y });
    case "target":
      return add({ id: uid("g"), kind: "target", x: p.x - 0.15 * u, y: fy ?? p.y, width: 0.3 * u });
    // the surfaces of the studies, already made
    case "ground":
    case "road":
      // a ground running far to both sides (grass or a road outdoors, the floor of the room on the bench)
      return add({ id: uid("f"), kind: "floor", x: p.x - 20 * u, y: p.y, length: 40 * u, mu: tool === "road" ? 0.7 : def.friction, muS: tool === "road" ? 0.8 : def.friction + 0.1, ...(exp.scene === "outdoors" ? { ground: tool === "road" ? ("road" as const) : ("grass" as const) } : {}) });
    case "table": {
      // a table standing on what is under it (its legs go down to it)
      const top = fy !== null ? fy + (exp.scene === "outdoors" ? 1 : 0.4) : p.y;
      const length = exp.scene === "outdoors" ? 1.2 : 0.8;
      return add({ id: uid("f"), kind: "floor", bench: true, x: p.x - length / 2, y: top, length, mu: 0.3, muS: 0.4 });
    }
    case "brick-wall":
      return add({ id: uid("w"), kind: "wall", x: p.x - 0.02 * u, y: fy ?? p.y, height: 0.2 * u, thick: 0.04 * u, side: "right" });
    case "building":
      // its roof is a surface: a ball can land on it
      return add({ id: uid("w"), kind: "wall", look: "building", x: p.x - 0.4 * u, y: fy ?? p.y, height: 1.2 * u, thick: 0.8 * u, side: "right" });
    case "cliff":
      return add({ id: uid("w"), kind: "wall", look: "rock", x: p.x - 0.6 * u, y: fy ?? p.y, height: 1 * u, thick: 0.6 * u, side: "left" });
    case "planet": {
      const has = exp.elements.some((e) => e.kind === "planet");
      return add(has ? { id: uid("p"), kind: "planet", label: "Moon", x: p.x, y: p.y, r: 1.737e6, M: 7.35e22 } : { id: uid("p"), kind: "planet", label: "Earth", x: p.x, y: p.y, r: 6.371e6, M: 5.972e24 });
    }
    case "stopwatch":
      return add({ id: uid("c"), kind: "stopwatch", x: p.x, y: p.y });
    case "ruler":
      return add({ id: uid("u"), kind: "ruler", x: p.x, y: p.y, length: exp.scene === "outdoors" ? 50 : 0.5, angle: 0 });
    case "protractor":
      return add({ id: uid("a"), kind: "protractor", x: p.x, y: p.y, angle: 30 });
    case "dynamometer": {
      // it reads the rope or spring nearest to where it is put
      const links = exp.elements.filter((e) => e.kind === "rope" || e.kind === "spring");
      const sel = links.find((l) => l.id === selected) ?? links[0];
      if (!sel) return { exp, error: "Draw a rope or a spring first: the dynamometer reads its tension." };
      return add({ id: uid("d"), kind: "dynamometer", x: p.x, y: p.y, target: sel.id });
    }
    case "force": {
      const bodies = exp.elements.filter((e): e is Body => e.kind === "body");
      const near = bodies.slice().sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      const target = bodies.find((b) => b.id === selected) ?? near;
      if (!target) return { exp, error: "Place an object first: a force acts on an object." };
      const F = Math.round(target.mass * exp.g * 10) / 10 || 1;
      return add({ id: uid("F"), kind: "force", body: target.id, label: "F", F, angle: 0 });
    }
  }
  return { exp };
}

/** Moves one element during setup; bodies snap onto surfaces, stands snap onto the floor. */
export function moveElement(exp: Experiment, id: string, p: Vec, tolM: number): Experiment {
  const elements = exp.elements.map((e) => {
    if (e.id !== id) return e;
    switch (e.kind) {
      case "body": {
        const q = snapBody(exp, e, p, tolM);
        return { ...e, x: q.x, y: q.y };
      }
      case "incline":
      case "wall":
      case "tank": {
        const fy = floorBelow({ ...exp, elements: exp.elements.filter((x) => x.id !== id) }, { x: p.x + (e.kind === "wall" ? 0 : e.kind === "tank" ? e.w / 2 : e.base / 2), y: p.y });
        return { ...e, x: p.x, y: fy !== null && Math.abs(fy - p.y) < 2 * tolM ? fy : p.y };
      }
      // a pulley is held by what it is dropped near (the edge of a table…), else fixed in the air
      case "pulley":
        return mountPulley(exp, e, p, tolM);
      // a target lies on the ground: it slides along it; standing up it goes anywhere (its bottom onto the floor near it)
      case "target": {
        if (!e.vertical) return { ...e, x: p.x };
        const fy = floorBelow(exp, p);
        return { ...e, x: p.x, y: fy !== null && Math.abs(fy - p.y) < 2 * tolM ? fy : p.y };
      }
      // a curved track: its lowest point comes down onto the floor under it when it is close
      case "curve": {
        const low = curveLow({ ...e, x: p.x, y: p.y });
        const fy = floorBelow({ ...exp, elements: exp.elements.filter((x) => x.id !== id) }, low);
        return { ...e, x: p.x, y: fy !== null && Math.abs(fy - low.y) < 2 * tolM ? p.y + fy - low.y : p.y };
      }
      default:
        return hasXY(e) ? { ...e, x: p.x, y: p.y } : e;
    }
  });
  return { ...exp, elements };
}

/** Every element that goes with these ones (same group). */
export function withGroups(exp: Experiment, ids: string[]): string[] {
  const groups = new Set(exp.elements.filter((e) => ids.includes(e.id) && e.group).map((e) => e.group));
  return exp.elements.filter((e) => ids.includes(e.id) || (e.group && groups.has(e.group))).map((e) => e.id);
}

/** Moves several elements by the same amount, from where they were when the drag began (`base`). */
export function moveMany(base: Experiment, ids: string[], delta0: Vec, tolM: number): Experiment {
  const all = withGroups(base, ids);
  // a surface's end coming near another surface's end snaps onto it, and the two are linked into one track
  const snap = snapEnds(base, all, delta0, tolM / 2);
  const delta = snap.delta;
  const linked = (e: Experiment) => (snap.to ? joinGroups(e, [...all.filter((id) => isSurface(base.elements.find((x) => x.id === id))), snap.to]) : e);
  const movable = base.elements.filter((e) => all.includes(e.id) && hasXY(e));
  if (movable.length === 1 && !snap.to) {
    const e = movable[0] as Extract<Element, { x: number; y: number }>;
    return moveElement(base, e.id, { x: e.x + delta.x, y: e.y + delta.y }, tolM);
  }
  const free = (end: End): End => (end.id ? end : { ...end, ox: end.ox + delta.x, oy: end.oy + delta.y });
  return linked({
    ...base,
    elements: base.elements.map((e) => {
      if (!all.includes(e.id)) return e;
      if (hasXY(e)) return { ...e, x: e.x + delta.x, y: e.y + delta.y };
      if (e.kind === "rope" || e.kind === "spring") return { ...e, a: free(e.a), b: free(e.b) };
      return e;
    }),
  });
}

function endFor(e: Element | undefined, p: Vec): End {
  if (!e) return { ox: p.x, oy: p.y };
  switch (e.kind) {
    case "wall":
      return { id: e.id, ox: 0, oy: Math.max(0, Math.min(e.height, p.y - e.y)) };
    case "floor":
    case "incline":
      return { id: e.id, ox: p.x - e.x, oy: p.y - e.y };
    default:
      return { id: e.id, ox: 0, oy: 0 };
  }
}

export const ATTACH = new Set(["body", "support", "pulley", "wall", "floor", "incline"]);

/** One click of the connect tool: first end, then (for a rope) an optional pulley, then the second end. */
export function connectClick(exp: Experiment, st: ConnectState, p: Vec, id: string | null): { exp: Experiment; state: ConnectState | null; select?: string } {
  const el = id ? exp.elements.find((e) => e.id === id) : undefined;
  const target = el && ATTACH.has(el.kind) ? el : undefined;
  if (!st.first) {
    if (target?.kind === "pulley" && st.kind === "rope") return { exp, state: { ...st, via: target.id } };
    return { exp, state: { ...st, first: endFor(target, p) } };
  }
  if (st.kind === "rope" && target?.kind === "pulley" && !st.via) return { exp, state: { ...st, via: target.id } };
  const second = endFor(target, p);
  if (st.kind === "rope") {
    const rope = { id: uid("r"), kind: "rope" as const, a: st.first, b: second, via: st.via };
    // over a pulley: tied the way the textbook draws it (parallel to the table, hanging straight)
    const made = { ...exp, elements: [...exp.elements, rope] };
    return { exp: rope.via ? lineUpOverPulley(made, rope.id) : made, state: null, select: rope.id };
  }
  const pos = (end: End): Vec => {
    const e = end.id ? exp.elements.find((x) => x.id === end.id) : undefined;
    const a = e && hasXY(e) ? { x: e.x, y: e.y } : { x: 0, y: 0 };
    return { x: a.x + end.ox, y: a.y + end.oy };
  };
  const A = pos(st.first);
  const B = pos(second);
  const spring = { id: uid("k"), kind: "spring" as const, a: st.first, b: second, k: 20, l0: Math.round(Math.hypot(B.x - A.x, B.y - A.y) * 1000) / 1000 };
  return { exp: { ...exp, elements: [...exp.elements, spring] }, state: null, select: spring.id };
}

/** Removes elements, the forces drawn on them and the instruments reading them. Ropes and springs left with a loose end are kept and marked. */
export function removeElements(exp: Experiment, ids: string[]): Experiment {
  const gone = new Set(ids);
  return { ...exp, elements: exp.elements.filter((e) => !gone.has(e.id) && !(e.kind === "force" && gone.has(e.body)) && !(e.kind === "dynamometer" && e.target && gone.has(e.target))) };
}

/** Changes a curved track (its shape, the way it is turned, the side the objects are on, its radius): its lowest point stays
 *  where it stands (on the floor), so the track does not jump. */
export function setCurve(exp: Experiment, id: string, patch: Partial<Extract<Element, { kind: "curve" }>>): Experiment {
  return {
    ...exp,
    elements: exp.elements.map((e) => {
      if (e.id !== id || e.kind !== "curve") return e;
      const low = curveLow(e);
      const next = { ...e, ...patch };
      if (patch.x !== undefined || patch.y !== undefined) return next;
      const m = curveLow(next);
      return { ...next, x: next.x + low.x - m.x, y: next.y + low.y - m.y };
    }),
  };
}

// ---------- handles ----------

/** Where the radius handle of a curved track is: the end of the arc away from its lowest point (a whole circle: its right). */
export function curveHandle(e: Extract<Element, { kind: "curve" }>): Vec {
  if (e.shape === "circle") return { x: e.x + e.r, y: e.y };
  const low = curveLow(e);
  const [a, b] = curveEnds(e);
  return Math.hypot(a.x - low.x, a.y - low.y) >= Math.hypot(b.x - low.x, b.y - low.y) ? a : b;
}

export interface Handle {
  key: string;
  p: Vec;
}

/** The small squares that resize or turn the selected element. `mPerPx`: metres in one screen pixel; `mPerN`: length of 1 N. */
export function handlesOf(e: Element, exp: Experiment, mPerPx: number, mPerN: number): Handle[] {
  switch (e.kind) {
    case "floor":
      return [
        { key: "a", p: { x: e.x, y: e.y } },
        { key: "b", p: { x: e.x + e.length, y: e.y } },
      ];
    case "incline": {
      const [l, r] = inclineTop(e);
      return [
        { key: "top", p: e.rising === "right" ? r : l },
        { key: "foot", p: e.rising === "right" ? { x: e.x, y: e.y } : { x: e.x + e.base, y: e.y } },
      ];
    }
    case "wall":
      return [{ key: "top", p: { x: e.x + (e.thick ?? 0) / 2, y: e.y + e.height } }];
    case "curve":
      return [{ key: "r", p: curveHandle(e) }];
    case "tank":
      return [
        { key: "size", p: { x: e.x + e.w, y: e.y + e.h } },
        { key: "level", p: { x: e.x + e.w / 2, y: e.y + e.level } },
      ];
    case "pulley":
    case "planet":
      return [{ key: "r", p: { x: e.x + e.r, y: e.y } }];
    case "ruler":
      return [{ key: "end", p: { x: e.x + e.length * Math.cos(rad(e.angle)), y: e.y + e.length * Math.sin(rad(e.angle)) } }];
    case "protractor":
      return [{ key: "arm", p: { x: e.x + 86 * mPerPx * Math.cos(rad(e.angle)), y: e.y + 86 * mPerPx * Math.sin(rad(e.angle)) } }];
    case "target":
      return [{ key: "end", p: e.vertical ? { x: e.x, y: e.y + e.width } : { x: e.x + e.width, y: e.y } }];
    case "force": {
      const b = exp.elements.find((x) => x.id === e.body);
      return b?.kind === "body" ? [{ key: "tip", p: { x: b.x + e.F * mPerN * Math.cos(rad(e.angle)), y: b.y + e.F * mPerN * Math.sin(rad(e.angle)) } }] : [];
    }
    default:
      return [];
  }
}

const snapAngle = (a: number, every = 15, within = 2.5) => {
  const near = Math.round(a / every) * every;
  return Math.abs(a - near) <= within ? near : Math.round(a);
};

/** A handle dragged to p. `mPerN` is the force scale when the drag began (it must not change under the pointer). */
export function dragHandle(exp: Experiment, id: string, key: string, p: Vec, mPerN: number, tolM: number): Experiment {
  const min = 0.02 * unit(exp);
  if (id === "axes") {
    const ax = axesOf(exp);
    if (key === "o") {
      let q = p;
      for (const e of exp.elements) if (e.kind === "body" && Math.hypot(e.x - p.x, e.y - p.y) < tolM) q = { x: e.x, y: e.y };
      return setOrigin(exp, { x: +q.x.toPrecision(6), y: +q.y.toPrecision(6) });
    }
    return setOrigin(exp, { angle: snapAngle(deg(Math.atan2(p.y - ax.y, p.x - ax.x))) });
  }
  const round = (v: number) => +v.toPrecision(4);
  return {
    ...exp,
    elements: exp.elements.map((e) => {
      if (e.id !== id) return e;
      switch (e.kind) {
        case "floor": {
          if (key === "b") return { ...e, length: round(Math.max(min, p.x - e.x)) };
          const end = e.x + e.length;
          const x = Math.min(p.x, end - min);
          return { ...e, x, length: round(end - x) };
        }
        case "incline": {
          if (key === "top") return { ...e, angle: Math.max(1, Math.min(80, Math.round(deg(Math.atan2(p.y - e.y, e.base)) * 2) / 2)) };
          if (e.rising === "left") return { ...e, base: round(Math.max(min, p.x - e.x)) };
          const end = e.x + e.base;
          const x = Math.min(p.x, end - min);
          return { ...e, x, base: round(end - x) };
        }
        case "wall":
          return { ...e, height: round(Math.max(min, p.y - e.y)) };
        case "curve": {
          // the radius grows from the lowest point, which stays where it stands (on the floor): the handle moves on a line
          // from it, and the radius is where the pointer is along that line
          const low = curveLow(e);
          const at = (r: number) => {
            const m = curveLow({ ...e, r });
            return { ...e, r, x: e.x + low.x - m.x, y: e.y + low.y - m.y };
          };
          const h1 = curveHandle(at(1));
          const D = { x: h1.x - low.x, y: h1.y - low.y };
          const dd = D.x * D.x + D.y * D.y;
          if (dd < 1e-12) return e;
          return at(round(Math.max(min, ((p.x - low.x) * D.x + (p.y - low.y) * D.y) / dd)));
        }
        case "tank":
          if (key === "level") return { ...e, level: round(Math.max(0, Math.min(e.h, p.y - e.y))) };
          return { ...e, w: round(Math.max(min * 3, p.x - e.x)), h: round(Math.max(min * 3, p.y - e.y)), level: Math.min(e.level, Math.max(min * 3, p.y - e.y)) };
        case "pulley":
        case "planet":
          return { ...e, r: round(Math.max(min / 4, Math.hypot(p.x - e.x, p.y - e.y))) };
        case "ruler":
          return { ...e, length: round(Math.max(min, Math.hypot(p.x - e.x, p.y - e.y))), angle: snapAngle(deg(Math.atan2(p.y - e.y, p.x - e.x))) };
        case "protractor":
          return { ...e, angle: Math.round(deg(Math.atan2(p.y - e.y, p.x - e.x)) * 2) / 2 };
        case "target":
          return { ...e, width: round(Math.max(min, e.vertical ? p.y - e.y : p.x - e.x)) };
        case "force": {
          const b = exp.elements.find((x) => x.id === e.body);
          if (b?.kind !== "body") return e;
          const F = Math.hypot(p.x - b.x, p.y - b.y) / Math.max(1e-12, mPerN);
          return { ...e, F: +F.toPrecision(2), angle: snapAngle(deg(Math.atan2(p.y - b.y, p.x - b.x))) };
        }
        default:
          return e;
      }
    }),
  };
}

// ---------- copies, groups, pieces ----------

/** Copies of elements, with new ids, linked to each other the way the originals are. */
function cloneSet(exp: Experiment, source: Element[], shift: Vec): Element[] {
  const ids = new Map(source.map((e) => [e.id, uid(e.id[0] ?? "e")] as const));
  const groups = new Map<string, string>();
  const labels: string[] = [];
  const end = (en: End): End => (en.id ? { ...en, id: ids.get(en.id) ?? en.id } : { ...en, ox: en.ox + shift.x, oy: en.oy + shift.y });
  return source.map((e) => {
    const c = structuredClone(e);
    c.id = ids.get(e.id)!;
    if (c.group) {
      if (!groups.has(c.group)) groups.set(c.group, uid("g"));
      c.group = groups.get(c.group);
    }
    if (hasXY(c)) {
      c.x += shift.x;
      c.y += shift.y;
    }
    if (c.kind === "body") {
      c.label = nextLabel(exp, labels);
      labels.push(c.label);
    } else if (c.kind === "rope" || c.kind === "spring") {
      c.a = end(c.a);
      c.b = end(c.b);
      if (c.kind === "rope" && c.via) c.via = ids.get(c.via) ?? c.via;
    } else if (c.kind === "force") c.body = ids.get(c.body) ?? c.body;
    else if (c.kind === "dynamometer" && c.target) c.target = ids.get(c.target) ?? c.target;
    return c;
  });
}

/** What goes with a selection when it is copied: the forces on its objects. */
function withForces(exp: Experiment, ids: string[]): Element[] {
  const set = new Set(withGroups(exp, ids));
  return exp.elements.filter((e) => set.has(e.id) || (e.kind === "force" && set.has(e.body)));
}

export function duplicate(exp: Experiment, ids: string[]): { exp: Experiment; select: string[] } {
  const copies = cloneSet(exp, withForces(exp, ids), { x: 0.08 * unit(exp), y: 0 });
  return { exp: { ...exp, elements: [...exp.elements, ...copies] }, select: copies.filter((c) => c.kind !== "force").map((c) => c.id) };
}

export const copyOf = (exp: Experiment, ids: string[]): Element[] => structuredClone(withForces(exp, ids));

export function paste(exp: Experiment, clip: Element[], at?: Vec): { exp: Experiment; select: string[] } {
  const c = centreOf(clip);
  const shift = at && c ? { x: at.x - c.x, y: at.y - c.y } : { x: 0.08 * unit(exp), y: 0 };
  const copies = cloneSet(exp, clip, shift);
  return { exp: { ...exp, elements: [...exp.elements, ...copies] }, select: copies.filter((x) => x.kind !== "force").map((x) => x.id) };
}

export function setGroup(exp: Experiment, ids: string[], on: boolean): Experiment {
  const all = new Set(on ? ids : withGroups(exp, ids));
  const g = on ? uid("g") : undefined;
  return { ...exp, elements: exp.elements.map((e) => (all.has(e.id) ? { ...e, group: g } : e)) };
}

function centreOf(list: Element[]): Vec | null {
  const pts = list.filter(hasXY);
  if (!pts.length) return null;
  return { x: pts.reduce((s, e) => s + e.x, 0) / pts.length, y: pts.reduce((s, e) => s + e.y, 0) / pts.length };
}

/** A selection kept as one piece of the personal library (positions from its centre; links to things outside it are dropped). */
export function makePiece(exp: Experiment, ids: string[], name: string): Piece | null {
  const set = new Set(withGroups(exp, ids));
  const inside = (id?: string) => !id || set.has(id);
  const list = structuredClone(withForces(exp, ids)).filter((e) => (e.kind === "rope" || e.kind === "spring" ? inside(e.a.id) && inside(e.b.id) && (e.kind !== "rope" || inside(e.via)) : e.kind === "dynamometer" ? inside(e.target) : true));
  const c = centreOf(list);
  if (!c) return null;
  for (const e of list) {
    if (hasXY(e)) {
      e.x -= c.x;
      e.y -= c.y;
    }
    if (e.kind === "rope" || e.kind === "spring")
      for (const en of [e.a, e.b])
        if (!en.id) {
          en.ox -= c.x;
          en.oy -= c.y;
        }
  }
  return { id: uid("pc"), name, scene: exp.scene, elements: list };
}

export function placePiece(exp: Experiment, piece: Piece, p: Vec): { exp: Experiment; select: string[] } {
  const g = uid("g");
  const copies = cloneSet(exp, piece.elements, p).map((e) => ({ ...e, group: g }));
  return { exp: { ...exp, elements: [...exp.elements, ...copies] }, select: copies.filter((x) => x.kind !== "force").map((x) => x.id) };
}

// ---------- the projectile: launch point and axes held at the origin ----------

/** The experiments studied as the projectile is: one object, its conditions in a box over the scene, the panel at the side */
export type Study =
  | "projectile"
  | "fall"
  | "pendulum"
  | "satellite"
  | "table-pulley"
  | "incline-pulley"
  | "archimedes"
  | "uniform-road"
  | "braking"
  | "hanging-equilibrium"
  | "friction-pull"
  | "collision-airtable"
  | "inertia-airtable"
  | "circular-airtable"
  | "incline-friction"
  | "spring-energy"
  | "kepler"
  | "ellipse"
  | "parachute"
  | "balloon"
  | "crane"
  | "angles"
  | "ramp"
  | "moon"
  | "gravitation"
  | "frames"
  | "planets";
export const STUDIES: Study[] = ["projectile", "fall", "pendulum", "satellite", "table-pulley", "incline-pulley", "archimedes", "uniform-road", "braking", "hanging-equilibrium", "friction-pull", "collision-airtable", "inertia-airtable", "circular-airtable", "incline-friction", "spring-energy", "kepler", "ellipse", "parachute", "balloon", "crane", "angles", "ramp", "moon", "gravitation", "frames", "planets"];
/** The lessons of Space (1AS: the Earth and the Moon, gravitation and altitude, the two frames; 3AS: the planets): O at the
 *  centre of the central body */
export const SPACE_STUDIES: Study[] = ["moon", "gravitation", "frames", "planets"];
/** Kepler's third law with several bodies on circular orbits (the planets round the Sun are the same study) */
export const isKepler = (s: Study | null) => s === "kepler" || s === "planets";
/** The studies of 4AM, 1AS and 2AS (O at the object's start, or where the lesson puts it) */
/** The experiments drawn from the exams (Kepler, the parachutist, the balloon, the crane, the angles, the ramp) */
export const EXAM_STUDIES: Study[] = ["kepler", "ellipse", "parachute", "balloon", "crane", "angles", "ramp"];
const OTHER_YEARS: Study[] = ["hanging-equilibrium", "friction-pull", "collision-airtable", "inertia-airtable", "circular-airtable", "incline-friction", "spring-energy"];
export const studyOf = (exp: Experiment): Study | null => (STUDIES.includes(exp.readyMade as Study) ? (exp.readyMade as Study) : null);

/** The studies: the object starts from the study's own point; O is there by default (the user can put it elsewhere). */
export const launchPinned = (exp: Experiment) => studyOf(exp) !== null;

/** Puts the origin O (and the angle of the axes) where the user wants it and shows the axes. In a study the study's own O
 *  stays as the default (display.axes) and the user's goes in display.origin; back on the default point it is dropped. */
export function setOrigin(exp: Experiment, p: { x?: number; y?: number; angle?: number }): Experiment {
  const cur = axesOf(exp);
  const o = { x: p.x ?? cur.x, y: p.y ?? cur.y, angle: p.angle ?? cur.angle };
  const ax = exp.display.axes;
  if (!launchPinned(exp)) return { ...exp, display: { ...exp.display, axes: { ...ax, on: true, ...o }, origin: undefined } };
  const atDefault = Math.abs(o.x - ax.x) < 1e-9 && Math.abs(o.y - ax.y) < 1e-9 && Math.abs(o.angle - ax.angle) < 1e-9;
  return { ...exp, display: { ...exp.display, axes: { ...ax, on: true }, origin: atDefault ? undefined : o } };
}

/** Puts the thrown object back on O (its centre, a point or a solid) and the axes back at O.
 * The same experiment comes back when nothing had moved. */
export function pinLaunch(exp: Experiment): Experiment {
  if (!launchPinned(exp)) return exp;
  if (studyOf(exp) === "pendulum") return pinPendulum(exp);
  if (studyOf(exp) === "satellite") return pinSatellite(exp);
  if (studyOf(exp) === "table-pulley") return pinTablePulley(exp);
  if (studyOf(exp) === "incline-pulley") return pinInclinePulley(exp);
  if (studyOf(exp) === "archimedes") return pinArchimedes(exp);
  if (studyOf(exp) === "uniform-road" || studyOf(exp) === "braking") return pinCar(exp);
  if (OTHER_YEARS.includes(studyOf(exp) as Study)) return pinOther(exp);
  if (EXAM_STUDIES.includes(studyOf(exp) as Study) || SPACE_STUDIES.includes(studyOf(exp) as Study)) return pinExam(exp);
  const movable = exp.elements.filter((e): e is Body => e.kind === "body" && !e.fixed);
  const thrown = movable.length === 1 ? movable[0] : null;
  const ax = exp.display.axes;
  const axesOk = ax.x === 0 && ax.y === 0 && ax.angle === 0;
  const bodyOk = !thrown || (thrown.x === 0 && thrown.y === 0);
  // the run stops at the impact; a ball falling with no ground under it falls for the whole duration
  const stop = studyOf(exp) === "fall" ? !!groundOf(exp) : true;
  if (axesOk && bodyOk && !!exp.stopOnLanding === stop) return exp;
  return {
    ...exp,
    stopOnLanding: stop,
    elements: bodyOk ? exp.elements : exp.elements.map((e) => (e === thrown ? { ...thrown, x: 0, y: 0 } : e)),
    display: axesOk ? exp.display : { ...exp.display, axes: { ...ax, x: 0, y: 0, angle: 0 } },
  };
}

// ---------- the block pulled by a hanging mass: O at the block's start ----------

type Floor = Extract<Element, { kind: "floor" }>;
type PulleyEl = Extract<Element, { kind: "pulley" }>;

/** The block on the table, the mass hanging from the rope over the pulley, the table and the floor under it */
export function tablePulleyOf(exp: Experiment): { block: Body; hanging: Body; pulley: PulleyEl; rope: Extract<Element, { kind: "rope" }>; table: Floor; floor: Floor | null } | null {
  const rope = exp.elements.find((e): e is Extract<Element, { kind: "rope" }> => e.kind === "rope" && !!e.via);
  const pulley = rope ? exp.elements.find((e): e is PulleyEl => e.kind === "pulley" && e.id === rope.via) : undefined;
  const table = exp.elements.find((e): e is Floor => e.kind === "floor" && !!e.bench);
  if (!rope || !pulley || !table) return null;
  const a = exp.elements.find((e): e is Body => e.kind === "body" && e.id === rope.a.id);
  const b = exp.elements.find((e): e is Body => e.kind === "body" && e.id === rope.b.id);
  if (!a || !b) return null;
  // the hanging one is beside the pulley, under it; the block is on the table
  const [hanging, block] = Math.abs(a.x - (pulley.x + pulley.r)) < Math.abs(b.x - (pulley.x + pulley.r)) ? [a, b] : [b, a];
  const floor = exp.elements.find((e): e is Floor => e.kind === "floor" && !e.bench) ?? null;
  return { block, hanging, pulley, rope, table, floor };
}

/** Where the block starts (its distance d to the pulley) and how high the hanging mass is above the floor (h, its bottom) */
export function tablePulleyState(exp: Experiment): { d: number; h: number | null } | null {
  const s = tablePulleyOf(exp);
  if (!s) return null;
  return { d: s.pulley.x - (s.block.x + s.block.w / 2), h: s.floor ? s.hanging.y - halfH(s.hanging) - s.floor.y : null };
}

/** The block d from the pulley (its front), the hanging mass h above the floor (its bottom) */
export function setTablePulley(exp: Experiment, d?: number, h?: number): Experiment {
  const s = tablePulleyOf(exp);
  if (!s) return exp;
  const maxD = s.pulley.x - s.table.x - s.block.w;
  return {
    ...exp,
    elements: exp.elements.map((e) => {
      if (e.id === s.block.id && d !== undefined) return { ...s.block, x: s.pulley.x - Math.max(0.01, Math.min(maxD, d)) - s.block.w / 2 };
      if (e.id === s.hanging.id && h !== undefined && s.floor) return { ...s.hanging, y: s.floor.y + Math.max(0.005, h) + halfH(s.hanging) };
      return e;
    }),
  };
}

/** The axes start at the block (its centre), along the table */
function pinTablePulley(exp: Experiment): Experiment {
  const s = tablePulleyOf(exp);
  const ax = exp.display.axes;
  if (!s) return exp;
  // (shown or hidden as the teacher wants: hidden, they still give O to every measure)
  const ok = ax.x === s.block.x && ax.y === s.block.y && ax.angle === 0;
  if (ok && !exp.stopOnLanding) return exp;
  return { ...exp, stopOnLanding: false, display: { ...exp.display, axes: { ...ax, x: s.block.x, y: s.block.y, angle: 0 } } };
}

// ---------- the incline, the pulley and the hanging mass: O at the block's start, x up the incline ----------

type InclineEl = Extract<Element, { kind: "incline" }>;

/** The block on the incline, the mass hanging from the rope over the pulley at its top, the floor under the hanging mass */
export function inclinePulleyOf(exp: Experiment): { block: Body; hanging: Body; pulley: PulleyEl; rope: Extract<Element, { kind: "rope" }>; incline: InclineEl; floor: Floor | null } | null {
  const rope = exp.elements.find((e): e is Extract<Element, { kind: "rope" }> => e.kind === "rope" && !!e.via);
  const pulley = rope ? exp.elements.find((e): e is PulleyEl => e.kind === "pulley" && e.id === rope.via) : undefined;
  const incline = exp.elements.find((e): e is InclineEl => e.kind === "incline" && e.rising === "right");
  if (!rope || !pulley || !incline) return null;
  const a = exp.elements.find((e): e is Body => e.kind === "body" && e.id === rope.a.id);
  const b = exp.elements.find((e): e is Body => e.kind === "body" && e.id === rope.b.id);
  if (!a || !b) return null;
  const [hanging, block] = Math.abs(a.x - (pulley.x + pulley.r)) < Math.abs(b.x - (pulley.x + pulley.r)) ? [a, b] : [b, a];
  const floor = exp.elements.find((e): e is Floor => e.kind === "floor" && !e.bench) ?? null;
  return { block, hanging, pulley, rope, incline, floor };
}

/** The angle α, the length L of the incline, where the block starts (d from its front to the top) and the height h of the
 *  hanging mass above the floor (its bottom) */
export function inclinePulleyState(exp: Experiment): { angle: number; L: number; d: number; h: number | null } | null {
  const s = inclinePulleyOf(exp);
  if (!s) return null;
  const [foot, top] = inclineTop(s.incline);
  const L = Math.hypot(top.x - foot.x, top.y - foot.y);
  const a = rad(s.incline.angle);
  const along = (s.block.x - foot.x) * Math.cos(a) + (s.block.y - foot.y) * Math.sin(a);
  return { angle: s.incline.angle, L, d: L - along - s.block.w / 2, h: s.floor ? s.hanging.y - halfH(s.hanging) - s.floor.y : null };
}

/** The incline at the angle α (its length and its top kept, the pulley with it), the block d from the top, the hanging mass
 *  h above the floor */
export function setInclinePulley(exp: Experiment, p: { angle?: number; d?: number; h?: number }): Experiment {
  const s = inclinePulleyOf(exp);
  const st = inclinePulleyState(exp);
  if (!s || !st) return exp;
  const [, top0] = inclineTop(s.incline);
  const alpha = Math.max(5, Math.min(60, p.angle ?? st.angle));
  const a = rad(alpha);
  const base = st.L * Math.cos(a);
  const inc: InclineEl = { ...s.incline, angle: alpha, base, x: top0.x - base };
  const [foot, top] = inclineTop(inc);
  const t = { x: Math.cos(a), y: Math.sin(a) };
  const nrm = { x: -t.y, y: t.x };
  const d = Math.max(0.01, Math.min(st.L - s.block.w, p.d ?? st.d));
  const along = st.L - d - s.block.w / 2;
  const block = { ...s.block, x: foot.x + t.x * along + nrm.x * (s.block.h / 2), y: foot.y + t.y * along + nrm.y * (s.block.h / 2) };
  // the rope stays parallel to the incline: the pulley just past the top, its top level with the block's centre
  const r = s.pulley.r;
  const off = s.block.h / 2 - r;
  const pulley = { ...s.pulley, x: top.x + 0.03 * t.x + off * nrm.x, y: top.y + 0.03 * t.y + off * nrm.y };
  let hanging = { ...s.hanging, x: pulley.x + r };
  if (s.floor) {
    const hMax = pulley.y - r - 0.03 - 2 * halfH(s.hanging) - s.floor.y;
    const h = Math.max(0.005, Math.min(hMax, p.h ?? st.h ?? 0.2));
    hanging = { ...hanging, y: s.floor.y + h + halfH(s.hanging) };
  }
  const map = new Map<string, Element>([
    [inc.id, inc],
    [block.id, block],
    [pulley.id, pulley],
    [hanging.id, hanging],
  ]);
  return { ...exp, elements: exp.elements.map((e) => map.get(e.id) ?? e) };
}

/** The axes start at the block (its centre), x up the incline towards the pulley */
function pinInclinePulley(exp: Experiment): Experiment {
  const s = inclinePulleyOf(exp);
  const ax = exp.display.axes;
  if (!s) return exp;
  const ok = ax.x === s.block.x && ax.y === s.block.y && ax.angle === s.incline.angle;
  if (ok && !exp.stopOnLanding) return exp;
  return { ...exp, stopOnLanding: false, display: { ...exp.display, axes: { ...ax, x: s.block.x, y: s.block.y, angle: s.incline.angle } } };
}

// ---------- the ball in a liquid: O where it is let go ----------

type TankEl = Extract<Element, { kind: "tank" }>;

/** The ball and the tank of liquid it falls into */
export function archimedesOf(exp: Experiment): { ball: Body; tank: TankEl } | null {
  const ball = exp.elements.find((e): e is Body => e.kind === "body" && !e.fixed);
  const tank = exp.elements.find((e): e is TankEl => e.kind === "tank");
  return ball && tank ? { ball, tank } : null;
}

/** The volume of the ball V = m / ρ_s (m³), its radius */
export const ballVolume = (b: Body) => b.mass / Math.max(1, b.density);
export const ballRadius = (b: Body) => Math.cbrt((3 * ballVolume(b)) / (4 * Math.PI));

/** Where the ball is let go: in the liquid (its top at the surface) or its bottom a height h above the surface */
export function archimedesState(exp: Experiment): { inLiquid: boolean; h: number; surface: number } | null {
  const s = archimedesOf(exp);
  if (!s) return null;
  const surface = s.tank.y + s.tank.level;
  const r = s.ball.w / 2;
  return { inLiquid: s.ball.y + r <= surface + 1e-9, h: Math.max(0, s.ball.y - r - surface), surface };
}

/** The time it needs to go down to the bottom, a little more (the duration of the run): the fall in the air, then the
 *  liquid at its limit speed after a few τ */
function archimedesDuration(exp: Experiment): number {
  const s = archimedesOf(exp);
  const st = archimedesState(exp);
  if (!s || !st || exp.g <= 0) return exp.duration;
  const m = s.ball.mass;
  const k = s.tank.k;
  const drive = (m - s.tank.rho * ballVolume(s.ball)) * exp.g;
  if (drive <= 0 || k <= 0) return Math.max(2, exp.duration);
  const vlim = drive / k;
  const tAir = st.inLiquid ? 0 : Math.sqrt((2 * st.h) / exp.g);
  const t = tAir + 3 * (m / k) + s.tank.level / vlim;
  return +Math.min(60, Math.max(1, t * 1.15)).toPrecision(2);
}

/** The ball (its mass and density give its volume, so its size), the liquid (density, friction k, height), where it is let go */
export function setArchimedes(exp: Experiment, p: { mass?: number; density?: number; start?: "liquid" | "above"; h?: number; level?: number; rho?: number; k?: number }): Experiment {
  const s = archimedesOf(exp);
  const st = archimedesState(exp);
  if (!s || !st) return exp;
  const level = Math.max(0.05, Math.min(1, p.level ?? s.tank.level));
  const tank: TankEl = { ...s.tank, level, h: Math.max(s.tank.h, level + 0.06), rho: p.rho ?? s.tank.rho, k: p.k ?? s.tank.k };
  const ball0: Body = { ...s.ball, mass: p.mass ?? s.ball.mass, density: p.density ?? s.ball.density };
  const r = Math.min(ballRadius(ball0), tank.w / 2 - 0.005);
  const inLiquid = p.start ? p.start === "liquid" : st.inLiquid;
  const h = Math.max(0, p.h ?? (st.inLiquid ? 0.1 : st.h));
  const surface = tank.y + level;
  const ball: Body = { ...ball0, w: 2 * r, h: 2 * r, x: tank.x + tank.w / 2, y: inLiquid ? surface - r : surface + h + r, v0: 0 };
  const map = new Map<string, Element>([
    [tank.id, tank],
    [ball.id, ball],
  ]);
  const out = { ...exp, elements: exp.elements.map((e) => map.get(e.id) ?? e) };
  return { ...out, duration: archimedesDuration(out) };
}

/** The axes start where the ball is let go */
function pinArchimedes(exp: Experiment): Experiment {
  const s = archimedesOf(exp);
  const ax = exp.display.axes;
  if (!s) return exp;
  const ok = ax.x === s.ball.x && ax.y === s.ball.y && ax.angle === 0;
  if (ok && !exp.stopOnLanding && !exp.air.on) return exp;
  return { ...exp, stopOnLanding: false, air: { ...exp.air, on: false }, display: { ...exp.display, axes: { ...ax, x: s.ball.x, y: s.ball.y, angle: 0 } } };
}

// ---------- the car on the road (3AM): O where it starts ----------

/** The car and the road it drives on */
export function carOf(exp: Experiment): { car: Body; road: Floor } | null {
  const car = exp.elements.find((e): e is Body => e.kind === "body" && !e.fixed);
  const road = groundOf(exp);
  return car && road ? { car, road } : null;
}

/** The roads of road safety: their friction μ with locked wheels */
export const ROADS = { dry: 0.7, wet: 0.4, icy: 0.1 } as const;
export type RoadKind = keyof typeof ROADS;

/** The stopping distance as the lesson splits it: during the reaction time t_R the speed does not change (d_R = v₀·t_R), then
 *  the locked wheels slide (a = μ·g, d_F = v₀² / (2μ·g)); d_A = d_R + d_F, the car stops at t_R + v₀ / (μ·g) */
export function brakingTheory(exp: Experiment): { v0: number; tR: number; mu: number; a: number; dR: number; dF: number; dA: number; tStop: number } | null {
  const s = carOf(exp);
  if (!s || s.car.brakeAt === undefined || exp.g <= 0 || s.road.mu <= 0) return null;
  const v0 = s.car.v0;
  const tR = s.car.brakeAt;
  const a = s.road.mu * exp.g;
  const dR = v0 * tR;
  const dF = (v0 * v0) / (2 * a);
  return { v0, tR, mu: s.road.mu, a, dR, dF, dA: dR + dF, tStop: tR + v0 / a };
}

/** The speed of the car, its mass, the reaction time and the road (μ); a braking car runs until a little after it stops */
export function setCar(exp: Experiment, p: { v0?: number; tR?: number; mu?: number; mass?: number }): Experiment {
  const s = carOf(exp);
  if (!s) return exp;
  const car: Body = { ...s.car, v0: Math.max(0, p.v0 ?? s.car.v0), mass: p.mass ?? s.car.mass, v0Angle: 0, ...(s.car.brakeAt !== undefined && p.tR !== undefined ? { brakeAt: Math.max(0, p.tR) } : {}) };
  const road: Floor = p.mu !== undefined ? { ...s.road, mu: Math.max(0, p.mu), muS: Math.max(0, p.mu) + 0.1 } : s.road;
  const map = new Map<string, Element>([
    [car.id, car],
    [road.id, road],
  ]);
  const out = { ...exp, elements: exp.elements.map((e) => map.get(e.id) ?? e) };
  const th = brakingTheory(out);
  return th ? { ...out, duration: +Math.min(60, Math.max(2, th.tStop + 0.8)).toFixed(1) } : out;
}

/** The axes start at the car (its centre), along the road */
function pinCar(exp: Experiment): Experiment {
  const s = carOf(exp);
  const ax = exp.display.axes;
  if (!s) return exp;
  const ok = ax.x === s.car.x && ax.y === s.car.y && ax.angle === 0;
  if (ok && !exp.stopOnLanding) return exp;
  return { ...exp, stopOnLanding: false, display: { ...exp.display, axes: { ...ax, x: s.car.x, y: s.car.y, angle: 0 } } };
}

/** Where the moving objects go during the run (to see the whole drive, the whole path on the air table…) */
function motionBounds(exp: Experiment): { x1: number; y1: number; x2: number; y2: number } | null {
  const bodies = exp.elements.filter((e): e is Body => e.kind === "body" && !e.fixed);
  if (!bodies.length) return null;
  const sim = new Sim(exp);
  sim.runTo(Math.min(exp.duration, 60), 60000);
  let x1 = Infinity;
  let x2 = -Infinity;
  let y1 = Infinity;
  let y2 = -Infinity;
  for (const b of bodies) {
    const bi = sim.bodyIndex(b.id);
    if (bi < 0) continue;
    const r = Math.max(b.w, b.h);
    for (let i = 0; i < sim.n; i += i + 10 < sim.n ? 10 : Math.max(1, sim.n - 1 - i)) {
      x1 = Math.min(x1, sim.get(i, bi, BF.x) - r);
      x2 = Math.max(x2, sim.get(i, bi, BF.x) + r);
      y1 = Math.min(y1, sim.get(i, bi, BF.y) - r);
      y2 = Math.max(y2, sim.get(i, bi, BF.y) + r);
    }
  }
  return x1 === Infinity ? null : { x1, y1, x2, y2 };
}

// ---------- 4AM: the mass hanging from a spring, at rest ----------

type SpringEl = Extract<Element, { kind: "spring" }>;
type SupportEl = Extract<Element, { kind: "support" }>;

/** The support, the spring hanging from it and the mass at its end */
export function hangingOf(exp: Experiment): { support: SupportEl; spring: SpringEl; mass: Body } | null {
  const spring = exp.elements.find((e): e is SpringEl => e.kind === "spring");
  if (!spring) return null;
  const support = exp.elements.find((e): e is SupportEl => e.kind === "support" && (e.id === spring.a.id || e.id === spring.b.id));
  const mass = exp.elements.find((e): e is Body => e.kind === "body" && (e.id === spring.a.id || e.id === spring.b.id));
  return support && mass ? { support, spring, mass } : null;
}

/** The mass m, the stiffness k, the natural length l₀: the mass put at rest where T = P (l = l₀ + m·g / k) */
export function setHanging(exp: Experiment, p: { mass?: number; k?: number; l0?: number }): Experiment {
  const s = hangingOf(exp);
  if (!s) return exp;
  const spring: SpringEl = { ...s.spring, k: Math.max(0.1, p.k ?? s.spring.k), l0: Math.max(0.02, p.l0 ?? s.spring.l0) };
  const mass: Body = { ...s.mass, mass: Math.max(0.001, p.mass ?? s.mass.mass) };
  const l = spring.l0 + (mass.mass * exp.g) / spring.k;
  const moved: Body = { ...mass, x: s.support.x, y: s.support.y - l, v0: 0 };
  const map = new Map<string, Element>([
    [spring.id, spring],
    [moved.id, moved],
  ]);
  return { ...exp, elements: exp.elements.map((e) => map.get(e.id) ?? e) };
}

// ---------- 4AM: pulling a block on a table ----------

type ForceEl = Extract<Element, { kind: "force" }>;

/** The block, the force pulling it and the table */
export function pullOf(exp: Experiment): { block: Body; force: ForceEl; table: Floor } | null {
  const force = exp.elements.find((e): e is ForceEl => e.kind === "force");
  const block = force ? exp.elements.find((e): e is Body => e.kind === "body" && e.id === force.body) : undefined;
  const table = exp.elements.find((e): e is Floor => e.kind === "floor" && !!e.bench);
  return force && block && table ? { block, force, table } : null;
}

// ---------- 1AS: on the air table ----------

/** The two pucks of the collision: S the one launched, S′ the other */
export function pucksOf(exp: Experiment): { a: Body; b: Body } | null {
  const list = exp.elements.filter((e): e is Body => e.kind === "body" && !e.fixed);
  if (list.length !== 2) return null;
  const [a, b] = list[0].label === "S'" || list[0].label === "S′" ? [list[1], list[0]] : [list[0], list[1]];
  return { a, b };
}

/** The velocities after the collision along the line of the pucks: e = 1 they bounce (elastic), e = 0 they go on together */
export function collisionTheory(m1: number, m2: number, v1: number, v2: number, e: number): { u1: number; u2: number } {
  const p = m1 * v1 + m2 * v2;
  return { u1: (p - m2 * e * (v1 - v2)) / (m1 + m2), u2: (p + m1 * e * (v1 - v2)) / (m1 + m2) };
}

/** The masses and the speeds (along x) of the two pucks */
export function setPucks(exp: Experiment, p: { m1?: number; m2?: number; v1?: number; v2?: number }): Experiment {
  const s = pucksOf(exp);
  if (!s) return exp;
  const along = (b: Body, v: number | undefined): Body => (v === undefined ? b : { ...b, v0: Math.abs(v), v0Angle: v < 0 ? 180 : 0 });
  const a = along({ ...s.a, mass: p.m1 ?? s.a.mass }, p.v1);
  const b = along({ ...s.b, mass: p.m2 ?? s.b.mass }, p.v2);
  const map = new Map<string, Element>([
    [a.id, a],
    [b.id, b],
  ]);
  return { ...exp, elements: exp.elements.map((e) => map.get(e.id) ?? e) };
}

/** The puck held by a string: the centre (the support), the puck, the string */
export function circleOf(exp: Experiment): { support: SupportEl; puck: Body; rope: Extract<Element, { kind: "rope" }> } | null {
  const rope = exp.elements.find((e): e is Extract<Element, { kind: "rope" }> => e.kind === "rope");
  if (!rope) return null;
  const support = exp.elements.find((e): e is SupportEl => e.kind === "support" && (e.id === rope.a.id || e.id === rope.b.id));
  const puck = exp.elements.find((e): e is Body => e.kind === "body" && !e.fixed && (e.id === rope.a.id || e.id === rope.b.id));
  return support && puck ? { support, puck, rope } : null;
}

/** The radius r (the string), the speed v (across the string, turning the positive way) and the mass */
export function setCircle(exp: Experiment, p: { r?: number; v?: number; mass?: number }): Experiment {
  const s = circleOf(exp);
  if (!s) return exp;
  const r = Math.max(0.02, p.r ?? Math.hypot(s.puck.x - s.support.x, s.puck.y - s.support.y));
  const puck: Body = { ...s.puck, x: s.support.x + r, y: s.support.y, v0: Math.max(0, p.v ?? s.puck.v0), v0Angle: 90, mass: p.mass ?? s.puck.mass };
  return { ...exp, elements: exp.elements.map((e) => (e.id === puck.id ? puck : e)) };
}

// ---------- 2AS: the block sliding down an incline ----------

/** The incline (its top on the left), the block on it and the bench it slides onto */
export function slideOf(exp: Experiment): { incline: InclineEl; block: Body; bench: Floor } | null {
  const incline = exp.elements.find((e): e is InclineEl => e.kind === "incline" && e.rising === "left");
  const block = exp.elements.find((e): e is Body => e.kind === "body" && !e.fixed);
  const bench = exp.elements.find((e): e is Floor => e.kind === "floor" && !!e.bench);
  return incline && block && bench ? { incline, block, bench } : null;
}

/** The angle α, the length L of the incline, how far d the block starts from the foot (along it) and so its height h */
export function slideState(exp: Experiment): { angle: number; L: number; d: number; h: number; foot: Vec } | null {
  const s = slideOf(exp);
  if (!s) return null;
  const [top, foot] = inclineTop(s.incline);
  const L = Math.hypot(top.x - foot.x, top.y - foot.y);
  const a = rad(s.incline.angle);
  // up the incline from the foot: (−cos α, sin α)
  const d = (s.block.x - foot.x) * -Math.cos(a) + (s.block.y - foot.y) * Math.sin(a);
  return { angle: s.incline.angle, L, d, h: d * Math.sin(a), foot };
}

/** What the lesson finds: it slides if tan α > μs; at the foot v² = 2g·d·(sin α − μ·cos α); on the bench it stops after v² / (2μ′g) */
export function slideTheory(exp: Experiment): { slides: boolean; a1: number; vB: number; t1: number; d2: number; t2: number } | null {
  const s = slideOf(exp);
  const st = slideState(exp);
  if (!s || !st) return null;
  const al = rad(st.angle);
  const g = exp.g;
  const a1 = g * (Math.sin(al) - s.incline.mu * Math.cos(al));
  const slides = Math.tan(al) > s.incline.muS && a1 > 0;
  const vB = slides ? Math.sqrt(2 * a1 * st.d) : 0;
  const t1 = slides ? vB / a1 : 0;
  const a2 = s.bench.mu * g;
  return { slides, a1, vB, t1, d2: a2 > 0 ? (vB * vB) / (2 * a2) : Infinity, t2: a2 > 0 ? vB / a2 : Infinity };
}

/** The angle (the foot and the length of the incline kept), where the block starts (d from the foot), the frictions; the run
 *  lasts until the block stops on the bench */
export function setSlide(exp: Experiment, p: { angle?: number; d?: number; mu?: number; muS?: number; mu2?: number; mass?: number }): Experiment {
  const s = slideOf(exp);
  const st = slideState(exp);
  if (!s || !st) return exp;
  const alpha = Math.max(5, Math.min(60, p.angle ?? st.angle));
  const a = rad(alpha);
  const base = st.L * Math.cos(a);
  const incline: InclineEl = { ...s.incline, angle: alpha, base, x: st.foot.x - base, mu: p.mu ?? s.incline.mu, muS: p.muS ?? s.incline.muS };
  const d = Math.max(s.block.w / 2 + 0.005, Math.min(st.L - s.block.w / 2, p.d ?? st.d));
  // along the incline from the foot, then away from it by half the block
  const block: Body = { ...s.block, mass: p.mass ?? s.block.mass, x: st.foot.x - d * Math.cos(a) + Math.sin(a) * (s.block.h / 2), y: st.foot.y + d * Math.sin(a) + Math.cos(a) * (s.block.h / 2), v0: 0 };
  const bench: Floor = p.mu2 !== undefined ? { ...s.bench, mu: p.mu2, muS: p.mu2 + 0.1 } : s.bench;
  const map = new Map<string, Element>([
    [incline.id, incline],
    [block.id, block],
    [bench.id, bench],
  ]);
  const out = { ...exp, elements: exp.elements.map((e) => map.get(e.id) ?? e) };
  const th = slideTheory(out);
  const T = th && th.slides && Number.isFinite(th.t2) ? th.t1 + th.t2 + 0.5 : exp.duration;
  return { ...out, duration: +Math.min(30, Math.max(1, T)).toFixed(1) };
}

// ---------- 2AS: the horizontal spring and the block ----------

/** The wall, the spring and the block it holds, the table */
export function springOf(exp: Experiment): { wall: Extract<Element, { kind: "wall" }>; spring: SpringEl; block: Body; table: Floor } | null {
  const spring = exp.elements.find((e): e is SpringEl => e.kind === "spring");
  if (!spring) return null;
  const wall = exp.elements.find((e): e is Extract<Element, { kind: "wall" }> => e.kind === "wall" && (e.id === spring.a.id || e.id === spring.b.id));
  const block = exp.elements.find((e): e is Body => e.kind === "body" && (e.id === spring.a.id || e.id === spring.b.id));
  const table = exp.elements.find((e): e is Floor => e.kind === "floor" && !!e.bench);
  return wall && block && table ? { wall, spring, block, table } : null;
}

/** Where the block is at rest (its centre: the wall + l₀) and how far x₀ it is pulled from there */
export function springState(exp: Experiment): { rest: number; x0: number } | null {
  const s = springOf(exp);
  if (!s) return null;
  const rest = s.wall.x + s.spring.l0;
  return { rest, x0: s.block.x - rest };
}

/** The mass, the stiffness k, the stretch x₀ at the start (the block let go without speed), the friction of the table */
export function setSpringBlock(exp: Experiment, p: { mass?: number; k?: number; x0?: number; mu?: number }): Experiment {
  const s = springOf(exp);
  const st = springState(exp);
  if (!s || !st) return exp;
  const room = s.spring.l0 - s.block.w / 2 - 0.02;
  const x0 = Math.max(-room, Math.min(0.25, p.x0 ?? st.x0));
  const block: Body = { ...s.block, mass: Math.max(0.001, p.mass ?? s.block.mass), x: st.rest + x0, v0: 0 };
  const spring: SpringEl = { ...s.spring, k: Math.max(0.1, p.k ?? s.spring.k) };
  const table: Floor = p.mu !== undefined ? { ...s.table, mu: Math.max(0, p.mu), muS: Math.max(0, p.mu) } : s.table;
  const map = new Map<string, Element>([
    [block.id, block],
    [spring.id, spring],
    [table.id, table],
  ]);
  return { ...exp, elements: exp.elements.map((e) => map.get(e.id) ?? e) };
}

/** O for the other years: the object's start (or the centre of the circle, the foot of the incline, the rest position of the
 *  spring), the axes horizontal */
function pinOther(exp: Experiment): Experiment {
  const key = studyOf(exp);
  const ax = exp.display.axes;
  let o: Vec | null = null;
  if (key === "hanging-equilibrium") o = hangingOf(exp)?.mass ?? null;
  else if (key === "friction-pull") o = pullOf(exp)?.block ?? null;
  else if (key === "collision-airtable") o = pucksOf(exp)?.a ?? null;
  else if (key === "inertia-airtable") o = exp.elements.find((e): e is Body => e.kind === "body" && !e.fixed) ?? null;
  else if (key === "circular-airtable") o = circleOf(exp)?.support ?? null;
  else if (key === "incline-friction") {
    const s = slideOf(exp);
    const st = slideState(exp);
    // on the bench at the foot, at the height of the block's centre: Ep = 0 once it is on the bench
    o = s && st ? { x: st.foot.x, y: st.foot.y + s.block.h / 2 } : null;
  } else if (key === "spring-energy") {
    const s = springOf(exp);
    const st = springState(exp);
    o = s && st ? { x: st.rest, y: s.block.y } : null;
  }
  if (!o) return exp;
  const ok = ax.x === o.x && ax.y === o.y && ax.angle === 0;
  if (ok && !exp.stopOnLanding) return exp;
  return { ...exp, stopOnLanding: false, display: { ...exp.display, axes: { ...ax, x: o.x, y: o.y, angle: 0 } } };
}

// ---------- from the exams: Kepler's third law, the ellipse, the parachutist, the balloon, the crane, the angles, the ramp ----------

type PlanetEl = Extract<Element, { kind: "planet" }>;
const planetOf = (exp: Experiment) => exp.elements.find((e): e is PlanetEl => e.kind === "planet") ?? null;
const movers = (exp: Experiment) => exp.elements.filter((e): e is Body => e.kind === "body" && !e.fixed);
/** the period of a circular orbit of radius r: 2π·√(r³ / (G·M)) */
export const orbitPeriod = (M: number, r: number) => 2 * Math.PI * Math.sqrt((r * r * r) / (G_CONST * M));

/** The bodies the satellites turn around, with four orbits each (altitudes above the surface, m), the engine's step (s),
 *  the playback speed, the chronophotography interval (s) and the ellipse it opens with (perigee and apogee altitudes, m).
 *  The Sun: Mercury, Venus, the Earth and Mars on their orbits (a year: steps of an hour). Saturn: Janus, Mimas, Enceladus
 *  and Dione at the radii the exams give. */
const SUN_R = 6.957e8;
const SATURN_R = 5.8232e7;
export const KEPLER_SETS = {
  earth: { label: "Earth", M: 5.972e24, R: 6.371e6, heights: [400e3, 2000e3, 20200e3, 35786e3], step: 1, rate: 3600, tau: 3600, ellipse: [300e3, 6000e3] },
  mars: { label: "Mars", M: 6.417e23, R: 3.3895e6, heights: [300e3, 1500e3, 6000e3, 20000e3], step: 1, rate: 3600, tau: 3600, ellipse: [400e3, 6000e3] },
  sun: {
    label: "Sun",
    M: 1.989e30,
    R: SUN_R,
    heights: [5.791e10 - SUN_R, 1.082e11 - SUN_R, 1.496e11 - SUN_R, 2.279e11 - SUN_R],
    step: 3600,
    rate: 2e6,
    tau: 10 * 86400,
    // the Earth's orbit: perihelion 147.1 × 10⁶ km, aphelion 152.1 × 10⁶ km
    ellipse: [1.471e11 - SUN_R, 1.521e11 - SUN_R],
  },
  saturn: { label: "Saturn", M: 5.683e26, R: SATURN_R, heights: [159.0e6 - SATURN_R, 185.8e6 - SATURN_R, 283.3e6 - SATURN_R, 377.9e6 - SATURN_R], step: 10, rate: 36000, tau: 3 * 3600, ellipse: [100e6 - SATURN_R, 300e6 - SATURN_R] },
} as const;
export type KeplerPlanet = keyof typeof KEPLER_SETS;
const keplerKey = (label: string): KeplerPlanet => (label === "Mars" ? "mars" : label === "Sun" ? "sun" : label === "Saturn" ? "saturn" : "earth");
/** the step, playback speed and image interval that suit orbits round this body (the scene's step for the Earth and Mars) */
const orbitTiming = (exp: Experiment, key: KeplerPlanet, tau?: number): Partial<Experiment> => {
  const set = KEPLER_SETS[key];
  return { dt: set.step === 1 ? undefined : set.step, display: { ...exp.display, rate: set.rate, tau: tau ?? set.tau } };
};

/** The planet and its satellites (their altitudes above it) */
export function keplerState(exp: Experiment): { planet: KeplerPlanet; heights: number[] } | null {
  const pl = planetOf(exp);
  if (!pl) return null;
  return { planet: keplerKey(pl.label), heights: movers(exp).map((b) => Math.hypot(b.x - pl.x, b.y - pl.y) - pl.r) };
}

/** The satellites on circular orbits at the altitudes given (spread around the planet), the run as long as the slowest turn */
export function setKepler(exp: Experiment, p: { planet?: KeplerPlanet; heights?: number[] }): Experiment {
  const pl = planetOf(exp);
  const st = keplerState(exp);
  if (!pl || !st) return exp;
  const key = p.planet ?? st.planet;
  const set = KEPLER_SETS[key];
  const planet: PlanetEl = { ...pl, label: set.label, M: set.M, r: set.R, x: 0, y: 0 };
  const heights = p.planet && p.planet !== st.planet ? [...set.heights] : (p.heights ?? st.heights).map((h) => Math.max(50e3, h));
  const sats = movers(exp);
  const placed = sats.map((b, k) => {
    const r = set.R + (heights[k] ?? set.heights[k] ?? set.heights[0]);
    const th = (k * Math.PI) / 2;
    return { ...b, x: r * Math.cos(th), y: r * Math.sin(th), v0: Math.sqrt((G_CONST * set.M) / r), v0Angle: ((th * 180) / Math.PI + 90) % 360 };
  });
  const map = new Map<string, Element>([[planet.id, planet], ...placed.map((b) => [b.id, b] as [string, Element])]);
  const longest = Math.max(...placed.map((b) => orbitPeriod(set.M, Math.hypot(b.x, b.y))));
  const switched = key !== st.planet;
  return { ...exp, ...(switched ? orbitTiming(exp, key) : {}), elements: exp.elements.map((e) => map.get(e.id) ?? e), duration: Math.ceil((longest * 1.04) / 3600) * 3600 };
}

/** The satellite on an ellipse: its perigee and apogee (altitudes), the half major axis a, the period */
export function ellipseState(exp: Experiment): { planet: KeplerPlanet; hP: number; hA: number; a: number; T: number; vP: number } | null {
  const pl = planetOf(exp);
  const b = movers(exp)[0];
  if (!pl || !b) return null;
  const GM = G_CONST * pl.M;
  const r = Math.hypot(b.x - pl.x, b.y - pl.y);
  // the energy gives a: v² = G·M·(2/r − 1/a)
  const a = 1 / (2 / r - (b.v0 * b.v0) / GM);
  const rA = 2 * a - r;
  return { planet: keplerKey(pl.label), hP: r - pl.r, hA: rA - pl.r, a, T: 2 * Math.PI * Math.sqrt((a * a * a) / GM), vP: b.v0 };
}

/** The satellite let go at its perigee (hP) with the speed that takes it up to the apogee (hA); one turn, images every T/16.
 *  Another central body (the Earth round the Sun, a probe round Mars) starts from that body's own ellipse. */
export function setEllipse(exp: Experiment, p: { planet?: KeplerPlanet; hP?: number; hA?: number; mass?: number }): Experiment {
  const pl0 = planetOf(exp);
  const st = ellipseState(exp);
  const b = movers(exp)[0];
  if (!pl0 || !st || !b) return exp;
  const switched = !!p.planet && p.planet !== st.planet;
  const set = KEPLER_SETS[p.planet ?? st.planet];
  const pl: PlanetEl = switched ? { ...pl0, label: set.label, M: set.M, r: set.R, x: 0, y: 0 } : pl0;
  const hP = Math.max(100e3, switched ? set.ellipse[0] : (p.hP ?? st.hP));
  const hA = Math.max(hP, switched ? set.ellipse[1] : (p.hA ?? st.hA));
  const rP = pl.r + hP;
  const rA = pl.r + hA;
  const GM = G_CONST * pl.M;
  const vP = Math.sqrt((GM * 2 * rA) / (rP * (rP + rA)));
  const sat: Body = { ...b, mass: p.mass ?? b.mass, x: pl.x + rP, y: pl.y, v0: vP, v0Angle: 90 };
  const a = (rP + rA) / 2;
  const T = 2 * Math.PI * Math.sqrt((a * a * a) / GM);
  const tau = +(T / 16).toPrecision(3);
  return {
    ...exp,
    ...(switched ? orbitTiming(exp, p.planet!, tau) : { display: { ...exp.display, tau } }),
    elements: exp.elements.map((e) => (e.id === sat.id ? sat : e.id === pl.id ? pl : e)),
    duration: Math.ceil((T * 1.03) / 60) * 60,
  };
}

// ---------- Space lessons: the Earth and the Moon, gravitation and altitude, the two frames (1AS) ----------

/** The Moon: its mass (kg), its radius (m), its mean distance to the Earth's centre (m) */
export const MOON = { M: 7.342e22, R: 1.7374e6, d: 3.844e8 };

/** The Earth (at O), the Moon, and the moment the Earth's attraction is cut (a live change of the Earth's mass to 0) */
export function moonState(exp: Experiment): { planet: PlanetEl; moon: Body; d: number; cut: number | null } | null {
  const pl = planetOf(exp);
  const moon = movers(exp)[0];
  if (!pl || !moon) return null;
  const ch = exp.changes.find((c) => c.target === pl.id && c.prop === "M");
  return { planet: pl, moon, d: Math.hypot(moon.x - pl.x, moon.y - pl.y), cut: ch ? ch.t : null };
}

/** The Moon at a distance d from the Earth's centre, on its circular orbit (v = √(G·M/d)); the attraction cut at a moment, or
 *  never (null); the run one turn long */
export function setMoon(exp: Experiment, p: { d?: number; cut?: number | null; mass?: number }): Experiment {
  const st = moonState(exp);
  if (!st) return exp;
  const d = Math.max(st.planet.r * 2, p.d ?? st.d);
  const cut = p.cut === undefined ? st.cut : p.cut;
  const v = Math.sqrt((G_CONST * st.planet.M) / d);
  const moon: Body = { ...st.moon, mass: p.mass ?? st.moon.mass, x: st.planet.x, y: st.planet.y + d, v0: v, v0Angle: 180 };
  const T = orbitPeriod(st.planet.M, d);
  const changes = exp.changes.filter((c) => !(c.target === st.planet.id && c.prop === "M"));
  if (cut !== null) changes.push({ t: Math.max(0, Math.min(cut, T)), target: st.planet.id, prop: "M", from: st.planet.M, to: 0 });
  return { ...exp, changes, elements: exp.elements.map((e) => (e.id === moon.id ? moon : e)), duration: Math.ceil((T * 1.02) / 3600) * 3600 };
}

/** The central bodies of the lesson on gravitation and altitude */
export const GRAVITATION_SETS = {
  earth: { label: "Earth", M: 5.972e24, R: 6.371e6 },
  moon: { label: "Moon", M: MOON.M, R: MOON.R },
  mars: { label: "Mars", M: 6.417e23, R: 3.3895e6 },
} as const;
export type GravitationPlanet = keyof typeof GRAVITATION_SETS;
const gravitationKey = (label: string): GravitationPlanet => (label === "Moon" ? "moon" : label === "Mars" ? "mars" : "earth");

/** The central body, the mass of the objects and their altitudes */
export function gravitationState(exp: Experiment): { planet: GravitationPlanet; mass: number; heights: number[] } | null {
  const pl = planetOf(exp);
  const bs = movers(exp);
  if (!pl || !bs.length) return null;
  return { planet: gravitationKey(pl.label), mass: bs[0].mass, heights: bs.map((b) => Math.hypot(b.x - pl.x, b.y - pl.y) - pl.r) };
}

/** The objects let go at rest at their altitudes (a little above the ground, R, 2R, 3R when the body changes), spread round
 *  the body; the run as long as the fall of the highest one */
export function setGravitation(exp: Experiment, p: { planet?: GravitationPlanet; mass?: number; heights?: number[] }): Experiment {
  const pl = planetOf(exp);
  const st = gravitationState(exp);
  if (!pl || !st) return exp;
  const key = p.planet ?? st.planet;
  const set = GRAVITATION_SETS[key];
  const switched = key !== st.planet;
  const planet: PlanetEl = { ...pl, label: set.label, M: set.M, r: set.R, x: 0, y: 0 };
  const heights = switched ? [0.002, 1, 2, 3].map((k) => k * set.R) : (p.heights ?? st.heights).map((h) => Math.max(1000, h));
  const mass = Math.max(1e-6, p.mass ?? st.mass);
  const angles = [90, 30, -30, -90, 150, 210];
  const objs = movers(exp).map((b, k) => {
    const r = set.R + (heights[k] ?? heights[heights.length - 1]);
    const a = (angles[k % angles.length] * Math.PI) / 180;
    return { ...b, mass, x: r * Math.cos(a), y: r * Math.sin(a), v0: 0, v0Angle: 0 };
  });
  const map = new Map<string, Element>([[planet.id, planet], ...objs.map((b) => [b.id, b] as [string, Element])]);
  // the time of the fall from rest from r₀ down to R: √(r₀³/2GM)·(√(x(1−x)) + arccos √x), x = R/r₀
  const GM = G_CONST * set.M;
  const fall = Math.max(
    ...objs.map((b) => {
      const r0 = Math.hypot(b.x, b.y);
      const x = set.R / r0;
      return Math.sqrt((r0 * r0 * r0) / (2 * GM)) * (Math.sqrt(x * (1 - x)) + Math.acos(Math.sqrt(x)));
    }),
  );
  return { ...exp, elements: exp.elements.map((e) => map.get(e.id) ?? e), duration: Math.ceil((fall * 1.05) / 60) * 60 };
}

/** The satellites seen from the two frames: their altitudes (circular orbits) */
export function framesState(exp: Experiment): { heights: number[] } | null {
  const pl = planetOf(exp);
  if (!pl) return null;
  return { heights: movers(exp).map((b) => Math.hypot(b.x - pl.x, b.y - pl.y) - pl.r) };
}

/** The satellites on circular orbits at the altitudes given: S₁ over Algeria (above O, +y), the others spread round the Earth;
 *  the run one sidereal day long */
export function setFrames(exp: Experiment, p: { heights?: number[] }): Experiment {
  const pl = planetOf(exp);
  const st = framesState(exp);
  if (!pl || !st) return exp;
  const heights = (p.heights ?? st.heights).map((h) => Math.max(100e3, h));
  const placed = movers(exp).map((b, k) => {
    const r = pl.r + (heights[k] ?? heights[0]);
    const th = ((90 + k * 120) * Math.PI) / 180;
    return { ...b, x: pl.x + r * Math.cos(th), y: pl.y + r * Math.sin(th), v0: Math.sqrt((G_CONST * pl.M) / r), v0Angle: ((th * 180) / Math.PI + 90) % 360 };
  });
  const map = new Map<string, Element>(placed.map((b) => [b.id, b] as [string, Element]));
  return { ...exp, elements: exp.elements.map((e) => map.get(e.id) ?? e), duration: Math.round(SIDEREAL_DAY) };
}

/** The parachutist: the height of the jump, the moment the parachute opens and its friction (the air's k then) */
export function parachuteState(exp: Experiment): { h: number; t1: number; k: number } | null {
  const ground = groundOf(exp);
  const ch = exp.changes.find((c) => c.target === "exp" && c.prop === "airK");
  if (!ground || !ch) return null;
  return { h: -ground.y, t1: ch.t, k: ch.to };
}

/** No air friction until t₁ (a free fall), then the parachute: f = k·v (or k·v²) */
export function setParachute(exp: Experiment, p: { h?: number; t1?: number; k?: number; model?: "linear" | "quadratic"; mass?: number }): Experiment {
  const st = parachuteState(exp);
  const ground = groundOf(exp);
  const b = movers(exp)[0];
  if (!st || !ground || !b) return exp;
  const h = Math.max(5, p.h ?? st.h);
  const t1 = Math.max(0, p.t1 ?? st.t1);
  const k = Math.max(0.01, p.k ?? st.k);
  return {
    ...exp,
    air: { ...exp.air, on: true, k: 0, model: p.model ?? exp.air.model },
    changes: [{ t: t1, target: "exp", prop: "airK", from: 0, to: k }],
    elements: exp.elements.map((e) => (e.id === ground.id ? { ...ground, y: -h } : e.id === b.id ? { ...b, mass: p.mass ?? b.mass } : e)),
  };
}

/** The balloon: its mass (envelope, gas, instruments), its volume, the density of the air (so P and Π) */
export function balloonState(exp: Experiment): { mass: number; V: number; rho: number; k: number } | null {
  const b = movers(exp)[0];
  if (!b) return null;
  return { mass: b.mass, V: b.mass / b.density, rho: exp.air.rho ?? 0, k: exp.air.k };
}

/** Its size follows its volume (a sphere); it starts on the ground */
export function setBalloon(exp: Experiment, p: { mass?: number; V?: number; rho?: number; k?: number }): Experiment {
  const st = balloonState(exp);
  const b = movers(exp)[0];
  if (!st || !b) return exp;
  const mass = Math.max(0.01, p.mass ?? st.mass);
  const V = Math.max(0.01, p.V ?? st.V);
  const r = Math.cbrt((3 * V) / (4 * Math.PI));
  const gy = groundLevel(exp);
  const ball: Body = { ...b, mass, density: mass / V, w: 2 * r, h: 2 * r, y: gy + r, x: 0, v0: 0 };
  return { ...exp, air: { ...exp.air, on: true, rho: Math.max(0, p.rho ?? st.rho), k: Math.max(0, p.k ?? st.k) }, elements: exp.elements.map((e) => (e.id === ball.id ? ball : e)) };
}

/** The load of the crane and the pull of its cable: four times, each its force (speeding up, steady, slowing down, held) */
export function craneOf(exp: Experiment): { load: Body; forces: ForceEl[] } | null {
  const load = movers(exp)[0];
  if (!load) return null;
  const forces = exp.elements.filter((e): e is ForceEl => e.kind === "force" && e.body === load.id).sort((a, b) => (a.from ?? 0) - (b.from ?? 0));
  return forces.length === 4 ? { load, forces } : null;
}
export function craneState(exp: Experiment): { a: number; t1: number; t2: number; t3: number } | null {
  const s = craneOf(exp);
  if (!s) return null;
  const [f1, f2, f3] = s.forces;
  return { a: f1.F / s.load.mass - exp.g, t1: f1.until ?? 0, t2: (f2.until ?? 0) - (f1.until ?? 0), t3: (f3.until ?? 0) - (f2.until ?? 0) };
}
/** The cable pulls m·(g + a) while it speeds up for t₁, m·g at the steady speed for t₂, m·(g − v/t₃) while it slows down to rest */
export function setCrane(exp: Experiment, p: { mass?: number; a?: number; t1?: number; t2?: number; t3?: number }): Experiment {
  const s = craneOf(exp);
  const st = craneState(exp);
  if (!s || !st) return exp;
  const m = Math.max(1, p.mass ?? s.load.mass);
  const a = Math.max(0.01, p.a ?? st.a);
  const t1 = Math.max(0.1, p.t1 ?? st.t1);
  const t2 = Math.max(0, p.t2 ?? st.t2);
  const t3 = Math.max(0.1, p.t3 ?? st.t3);
  const g = exp.g;
  const v = a * t1;
  const Fs = [m * (g + a), m * g, m * (g - v / t3), m * g];
  const ends = [t1, t1 + t2, t1 + t2 + t3, undefined];
  const forces = s.forces.map((f, k) => ({ ...f, F: +Fs[k].toFixed(6), angle: 90, from: k ? ends[k - 1] : 0, until: ends[k] }));
  const map = new Map<string, Element>([[s.load.id, { ...s.load, mass: m }], ...forces.map((f) => [f.id, f] as [string, Element])]);
  return { ...exp, elements: exp.elements.map((e) => map.get(e.id) ?? e), duration: +(t1 + t2 + t3 + 2).toFixed(2) };
}

/** The balls thrown at the same speed, each its angle; the run as long as the highest flight */
export function setAngles(exp: Experiment, p: { v0?: number; angles?: number[] }): Experiment {
  const balls = movers(exp);
  const v0 = Math.max(0.1, p.v0 ?? balls[0]?.v0 ?? 20);
  const angles = balls.map((b, k) => Math.max(1, Math.min(89, p.angles?.[k] ?? b.v0Angle)));
  const ids = new Map(balls.map((b, k) => [b.id, k]));
  const els = exp.elements.map((e) => (ids.has(e.id) && e.kind === "body" ? { ...e, v0, v0Angle: angles[ids.get(e.id)!], x: 0, y: 0 } : e));
  const longest = Math.max(...angles.map((a) => (2 * v0 * Math.sin((a * Math.PI) / 180)) / Math.max(0.01, exp.g)));
  return { ...exp, elements: els, duration: +(longest + 0.3).toFixed(2) };
}

/** The ramp: the incline (its foot at x = 0), the object thrown up it from its foot */
export function rampOf(exp: Experiment): { incline: InclineEl; body: Body } | null {
  const incline = exp.elements.find((e): e is InclineEl => e.kind === "incline" && e.rising === "right");
  const body = movers(exp)[0];
  return incline && body ? { incline, body } : null;
}
export function rampState(exp: Experiment): { angle: number; L: number; vA: number; top: Vec } | null {
  const s = rampOf(exp);
  if (!s) return null;
  const [, top] = inclineTop(s.incline);
  return { angle: s.incline.angle, L: s.incline.base / Math.cos(rad(s.incline.angle)), vA: s.body.v0, top };
}
/** Up the ramp a = −g·(sin α + μ·cos α): v_C² = v_A² − 2g·L·(sin α + μ·cos α); then a flight from C (its height H) */
export function rampTheory(exp: Experiment): { a: number; reaches: boolean; vC: number; H: number; hMax: number; xLand: number; tFlight: number } | null {
  const s = rampOf(exp);
  const st = rampState(exp);
  if (!s || !st) return null;
  const al = rad(st.angle);
  const g = exp.g;
  const a = g * (Math.sin(al) + s.incline.mu * Math.cos(al));
  // from where it starts (at the foot) up to the top C
  const D = Math.hypot(st.top.x - s.body.x, st.top.y - s.body.y);
  const v2 = st.vA * st.vA - 2 * a * D;
  const reaches = v2 > 0;
  const vC = reaches ? Math.sqrt(v2) : 0;
  const H = st.top.y - groundLevel(exp);
  const vx = vC * Math.cos(al);
  const vy = vC * Math.sin(al);
  const tFlight = (vy + Math.sqrt(vy * vy + 2 * g * H)) / g;
  return { a, reaches, vC, H, hMax: (vy * vy) / (2 * g), xLand: vx * tFlight, tFlight };
}
/** The angle and the length of the ramp (its foot kept), the speed at its foot, its friction */
export function setRamp(exp: Experiment, p: { angle?: number; L?: number; vA?: number; mu?: number; mass?: number }): Experiment {
  const s = rampOf(exp);
  const st = rampState(exp);
  if (!s || !st) return exp;
  const angle = Math.max(5, Math.min(60, p.angle ?? st.angle));
  const L = Math.max(0.5, p.L ?? st.L);
  const al = rad(angle);
  const incline: InclineEl = { ...s.incline, angle, base: L * Math.cos(al), mu: p.mu ?? s.incline.mu, muS: (p.mu ?? s.incline.mu) + 0.05 };
  const d = 0.001;
  const body: Body = { ...s.body, mass: p.mass ?? s.body.mass, x: incline.x + d * Math.cos(al), y: incline.y + d * Math.sin(al), v0: Math.max(0, p.vA ?? st.vA), v0Angle: angle };
  const map = new Map<string, Element>([
    [incline.id, incline],
    [body.id, body],
  ]);
  const out = { ...exp, elements: exp.elements.map((e) => map.get(e.id) ?? e) };
  const th = rampTheory(out);
  if (!th) return out;
  // up the ramp (its mean speed), then the flight; or up and back down when it does not reach the top
  const T = th.reaches ? (2 * L) / Math.max(0.1, body.v0 + th.vC) + th.tFlight : (2 * body.v0) / Math.max(0.1, th.a);
  return { ...out, duration: +Math.min(30, Math.max(1, T + 0.5)).toFixed(2) };
}

/** O for the experiments from the exams: the planet's centre, the jump, the start of the balloon and of the load, the launch
 *  point of the balls, the top C of the ramp */
function pinExam(exp: Experiment): Experiment {
  const key = studyOf(exp);
  const ax = exp.display.axes;
  let o: Vec | null = null;
  if (key === "kepler" || key === "ellipse" || SPACE_STUDIES.includes(key as Study)) {
    const pl = planetOf(exp);
    o = pl ? { x: pl.x, y: pl.y } : null;
  } else if (key === "angles") o = { x: 0, y: 0 };
  else if (key === "ramp") o = rampState(exp)?.top ?? null;
  else o = movers(exp)[0] ?? null;
  if (!o) return exp;
  const stop = key === "parachute";
  const ok = ax.x === o.x && ax.y === o.y && ax.angle === 0;
  if (ok && !!exp.stopOnLanding === stop) return exp;
  return { ...exp, stopOnLanding: stop, display: { ...exp.display, axes: { ...ax, x: o.x, y: o.y, angle: 0 } } };
}

// ---------- the satellite: O at the centre of the Earth ----------

type Planet = Extract<Element, { kind: "planet" }>;
/** The Earth turns once in a sidereal day (s) */
export const SIDEREAL_DAY = 86164.1;
/** The altitude of the geostationary orbit of a planet (m): the one turning in a sidereal day, r = (G·M·T²/4π²)^(1/3), h = r − R
 *  (35 793 km for the Earth with R = 6 371 km) */
export const geoAltitude = (planet: Planet) => Math.cbrt((G_CONST * planet.M * SIDEREAL_DAY * SIDEREAL_DAY) / (4 * Math.PI * Math.PI)) - planet.r;

/** The Earth and the satellite of the experiment */
export function satelliteOf(exp: Experiment): { planet: Planet; body: Body } | null {
  const planet = exp.elements.find((e): e is Planet => e.kind === "planet");
  const body = exp.elements.find((e): e is Body => e.kind === "body" && !e.fixed);
  return planet && body ? { planet, body } : null;
}
/** The speed of a circular orbit of radius r: √(G·M/r) */
export const circularSpeed = (planet: Planet, r: number) => Math.sqrt((G_CONST * planet.M) / r);

/** The satellite h above the surface (on the vertical over O), and its speed v₀ along its orbit (counter-clockwise);
 *  a speed that was the circular one stays circular at the new altitude */
export function setSatellite(exp: Experiment, h: number, v0?: number): Experiment {
  const s = satelliteOf(exp);
  if (!s) return exp;
  const rOld = Math.hypot(s.body.x - s.planet.x, s.body.y - s.planet.y);
  const wasCircular = Math.abs(s.body.v0 - circularSpeed(s.planet, rOld)) < 1e-6 * s.body.v0;
  const r = s.planet.r + Math.max(0, h);
  const v = v0 ?? (wasCircular ? circularSpeed(s.planet, r) : s.body.v0);
  return { ...exp, elements: exp.elements.map((e) => (e.id === s.body.id ? { ...s.body, x: 0, y: r, v0: v, v0Angle: 180 } : e)) };
}

/** The Earth stays at O, the axes too; the satellite starts along its orbit (across its radius, counter-clockwise) */
function pinSatellite(exp: Experiment): Experiment {
  const s = satelliteOf(exp);
  const ax = exp.display.axes;
  const axesOk = ax.x === 0 && ax.y === 0 && ax.angle === 0;
  let out = exp;
  if (s) {
    const planetOk = s.planet.x === 0 && s.planet.y === 0;
    const phi = (Math.atan2(s.body.y, s.body.x) * 180) / Math.PI;
    let along = phi + 90;
    if (along > 180) along -= 360;
    const angleOk = Math.abs(((s.body.v0Angle - along + 540) % 360) - 180) < 1e-9;
    if (!planetOk || !angleOk)
      out = { ...exp, elements: exp.elements.map((e) => (e.id === s.planet.id ? { ...s.planet, x: 0, y: 0 } : e.id === s.body.id ? { ...s.body, x: s.body.x - s.planet.x, y: s.body.y - s.planet.y, v0Angle: along } : e)) };
  }
  if (axesOk && !out.stopOnLanding && out === exp) return exp;
  return { ...out, stopOnLanding: false, display: axesOk ? out.display : { ...out.display, axes: { ...ax, x: 0, y: 0, angle: 0 } } };
}

// ---------- the pendulum: O at the rest position, the pivot l above it ----------

type Support = Extract<Element, { kind: "support" }>;
type Rope = Extract<Element, { kind: "rope" }>;

/** The pendulum of the experiment: the support (the pivot), the object hanging from it, the rope */
export function pendulumOf(exp: Experiment): { support: Support; body: Body; rope: Rope } | null {
  for (const r of exp.elements) {
    if (r.kind !== "rope") continue;
    const a = exp.elements.find((e) => e.id === r.a.id);
    const b = exp.elements.find((e) => e.id === r.b.id);
    if (a?.kind === "support" && b?.kind === "body") return { support: a, body: b, rope: r };
    if (b?.kind === "support" && a?.kind === "body") return { support: b, body: a, rope: r };
  }
  return null;
}

/** Its length l (m) and the angle θ₀ (°) it starts from, read on the setup */
export function pendulumState(exp: Experiment): { l: number; th0: number } | null {
  const p = pendulumOf(exp);
  if (!p) return null;
  const dx = p.body.x - p.support.x;
  const dy = p.support.y - p.body.y;
  return { l: Math.hypot(dx, dy), th0: (Math.atan2(dx, dy) * 180) / Math.PI };
}

/** The pendulum of length l let go from θ₀ (°): the pivot at (0, l), O at the rest position (0, 0), the object on its circle;
 *  a push v₀ goes across the rope, towards the rest position */
export function setPendulum(exp: Experiment, l: number, th0: number): Experiment {
  const p = pendulumOf(exp);
  if (!p) return exp;
  const L = Math.max(0.02, l);
  const a = rad(th0);
  const bx = L * Math.sin(a);
  const by = L - L * Math.cos(a);
  const v0Angle = th0 > 1e-9 ? 180 + th0 : th0 < -1e-9 ? th0 : 0;
  return {
    ...exp,
    elements: exp.elements.map((e) =>
      e.id === p.support.id ? { ...p.support, x: 0, y: L } : e.id === p.body.id ? { ...p.body, x: bx, y: by, v0Angle } : e.id === p.rope.id ? { ...p.rope, a: { ...p.rope.a, ox: 0, oy: 0 }, b: { ...p.rope.b, ox: 0, oy: 0 } } : e,
    ),
  };
}

/** The pendulum keeps its pivot l above O and O at its rest position, whatever is dragged (dragging the object sets l and θ₀) */
function pinPendulum(exp: Experiment): Experiment {
  const st = pendulumState(exp);
  const ax = exp.display.axes;
  const axesOk = ax.x === 0 && ax.y === 0 && ax.angle === 0;
  let out = exp;
  if (st) {
    const p = pendulumOf(exp)!;
    const a = rad(st.th0);
    const close = (u: number, w: number) => Math.abs(u - w) < 1e-9;
    const placed = close(p.support.x, 0) && close(p.support.y, st.l) && close(p.body.x, st.l * Math.sin(a)) && close(p.body.y, st.l - st.l * Math.cos(a));
    if (!placed) out = setPendulum(exp, st.l, st.th0);
  }
  if (axesOk && !out.stopOnLanding && out === exp) return exp;
  return { ...out, stopOnLanding: false, display: axesOk ? out.display : { ...out.display, axes: { ...ax, x: 0, y: 0, angle: 0 } } };
}

// ---------- the projectile thrown from a height (a table, a cliff) ----------

/** The ground: the long floor the objects come down on (not a table, not the launch support) */
export function groundOf(exp: Experiment): Extract<Element, { kind: "floor" }> | null {
  let best: Extract<Element, { kind: "floor" }> | null = null;
  for (const e of exp.elements) if (e.kind === "floor" && !e.bench && !e.launch && (!best || e.length > best.length)) best = e;
  return best;
}
export const groundLevel = (exp: Experiment) => groundOf(exp)?.y ?? 0;

export type LaunchFrom = "ground" | "table" | "cliff" | "air";
/** Where the projectile is thrown from, and the height h of O above the ground */
export function launchFrom(exp: Experiment): { from: LaunchFrom; h: number } {
  const sup = exp.elements.find((e) => (e.kind === "wall" || e.kind === "floor") && e.launch);
  const h = Math.max(0, -groundLevel(exp));
  // no support under O and the ground below it: dropped from a helicopter (or a plane)
  return { from: !sup ? (h > 1e-9 ? "air" : "ground") : sup.kind === "floor" ? "table" : "cliff", h };
}

/** Throws from the ground, or from a table or a cliff h high: O stays at the launch point, the ground goes down to y = −h
 *  (with the walls, buildings and targets standing on it) and the support is put under O, ending just behind it (so the
 *  throw starts in the air, even straight across or downwards). */
export function setLaunch(exp: Experiment, from: LaunchFrom, h: number): Experiment {
  const old = groundLevel(exp);
  const gy = from === "ground" ? 0 : -Math.max(0.05, h);
  const ground = groundOf(exp);
  const els: Element[] = exp.elements
    .filter((e) => !((e.kind === "wall" || e.kind === "floor") && e.launch))
    .map((e) => (e === ground ? { ...e, y: gy } : (e.kind === "wall" || e.kind === "target") && Math.abs(e.y - old) < 1e-9 ? { ...e, y: gy } : e));
  const edge = 1e-6;
  if (from === "table") els.push({ id: uid("f"), kind: "floor", launch: true, bench: true, x: -1.2, y: 0, length: 1.2 - edge, mu: 0.3, muS: 0.4 });
  if (from === "cliff") {
    const w = Math.max(6, Math.min(40, -gy * 0.8));
    els.push({ id: uid("w"), kind: "wall", launch: true, look: "rock", x: -w, y: gy, height: -gy, thick: w - edge, side: "left" });
  }
  return { ...exp, elements: els };
}

// ---------- the falling ball: a ground h under O, or none ----------

/** The ground h under O (the run stops when the ball reaches it; the view is free), or no ground at all (it falls for the
 *  whole duration and the scene keeps it in its middle, the paper and the graduations moving by) */
export function setFallGround(exp: Experiment, on: boolean, h: number): Experiment {
  const ground = groundOf(exp);
  if (!on) return { ...exp, stopOnLanding: false, display: { ...exp.display, follow: true }, elements: exp.elements.filter((e) => e !== ground) };
  const y = -Math.max(0.05, h);
  const elements: Element[] = ground
    ? exp.elements.map((e) => (e === ground ? { ...ground, y } : e))
    : [...exp.elements, { id: uid("f"), kind: "floor", x: -200, y, length: 400, mu: 0.4, muS: 0.5, ground: "grass" }];
  return { ...exp, stopOnLanding: true, display: { ...exp.display, follow: undefined }, elements };
}

/** The view that keeps the moving object in the middle of what is seen (beside a box over the scene, `reserve` px on the right) */
export function followView(exp: Experiment, sim: Sim, frame: number, reserve = 0): Experiment {
  const b = exp.elements.find((e): e is Body => e.kind === "body" && !e.fixed);
  const bi = b ? sim.bodyIndex(b.id) : -1;
  if (bi < 0) return exp;
  const i = Math.max(0, Math.min(frame, sim.n - 1));
  const base = SCENES[exp.scene].pxPerM;
  const shift = reserve / 2 / (base * exp.view.zoom);
  return { ...exp, view: { ...exp.view, cx: sim.get(i, bi, BF.x) + shift, cy: sim.get(i, bi, BF.y) } };
}

// ---------- the view ----------

/** The part of the world the setup takes (the ground counts for its height only: it runs far to both sides). */
export function worldBounds(exp: Experiment): { x1: number; y1: number; x2: number; y2: number } | null {
  let x1 = Infinity;
  let y1 = Infinity;
  let x2 = -Infinity;
  let y2 = -Infinity;
  const add = (x: number, y: number) => {
    x1 = Math.min(x1, x);
    x2 = Math.max(x2, x);
    y1 = Math.min(y1, y);
    y2 = Math.max(y2, y);
  };
  const grounds: number[] = [];
  for (const e of exp.elements) {
    switch (e.kind) {
      case "body":
        add(e.x - e.w / 2, e.y - e.h / 2);
        add(e.x + e.w / 2, e.y + e.h / 2);
        break;
      case "floor":
        if (e.bench || e.length <= 3 * unit(exp)) {
          add(e.x, e.y);
          add(e.x + e.length, e.y);
        } else grounds.push(e.y);
        break;
      case "incline":
        add(e.x, e.y);
        add(e.x + e.base, e.y + inclineHeight(e));
        break;
      case "curve": {
        const bx = curveBox(e);
        add(bx.x1, bx.y1);
        add(bx.x2, bx.y2);
        break;
      }
      case "wall":
        add(e.x, e.y);
        add(e.x + (e.thick ?? 0), e.y + e.height);
        break;
      case "tank":
        add(e.x, e.y);
        add(e.x + e.w, e.y + e.h);
        break;
      case "pulley":
      case "planet":
        add(e.x - e.r, e.y - e.r);
        add(e.x + e.r, e.y + e.r);
        break;
      case "support":
      case "stopwatch":
      case "ruler":
      case "dynamometer":
      case "protractor":
        add(e.x, e.y);
        break;
      case "target":
        add(e.x, e.y);
        if (e.vertical) add(e.x, e.y + e.width);
        else add(e.x + e.width, e.y);
        break;
      default:
        break;
    }
  }
  if (x1 === Infinity) return null;
  for (const gy of grounds) add(x1, gy);
  return { x1, y1, x2, y2 };
}

/** Where the objects launched into the air go until they land (a short run of the experiment): a projectile's whole flight. */
export function flightBounds(exp: Experiment): { x1: number; y1: number; x2: number; y2: number } | null {
  if (!SCENES[exp.scene].gravity) return null;
  const flying = exp.elements.filter((e): e is Body => e.kind === "body" && !e.fixed && e.v0 > 0);
  if (!flying.length) return null;
  const sim = new Sim(exp);
  const free = flying.map((b) => sim.bodyIndex(b.id)).filter((bi) => bi >= 0 && sim.get(0, bi, BF.c) < 0);
  if (!free.length) return null;
  sim.runTo(exp.stopOnLanding ? 30 : Math.min(exp.duration, 30), 60000);
  let x1 = Infinity;
  let y1 = Infinity;
  let x2 = -Infinity;
  let y2 = -Infinity;
  for (const bi of free) {
    const b = flying.find((f) => f.id === sim.bodyIds[bi])!;
    const r = b.point ? 0 : Math.max(b.w, b.h) / 2;
    for (let i = 0; i < sim.n; i += 10) {
      const x = sim.get(i, bi, BF.x);
      const y = sim.get(i, bi, BF.y);
      x1 = Math.min(x1, x - r);
      x2 = Math.max(x2, x + r);
      y1 = Math.min(y1, y - r);
      y2 = Math.max(y2, y + r);
      if (sim.get(i, bi, BF.c) >= 0 || sim.get(i, bi, BF.stopped)) break;
    }
  }
  return x1 === Infinity ? null : { x1, y1, x2, y2 };
}

/** The view that shows the whole setup in a W × H scene, with some air around it. */
/** `reserve`: pixels covered by a box over the scene, on the right (> 0) or on the left (< 0): the setup is fitted beside it */
export function fitView(exp: Experiment, W: number, H: number, pad = 90, reserve = 0): Experiment["view"] {
  // a view that follows the object: the height of the fall in sight (40 m with no ground), the object in the middle
  if (exp.display.follow) {
    const base = SCENES[exp.scene].pxPerM;
    const g = groundOf(exp);
    const span = g ? Math.max(6, -g.y * 1.3) : 40;
    const zoom = +Math.min(8, Math.max(minZoom(exp.scene), (H - 2 * pad) / (span * base))).toPrecision(3);
    return { cx: reserve / 2 / (base * zoom), cy: 0, zoom };
  }
  const b = worldBounds(exp);
  if (!b) return exp.view;
  // the satellites, the ellipse: their whole orbits around the planet (O)
  if (studyOf(exp) === "kepler" || studyOf(exp) === "ellipse" || SPACE_STUDIES.includes(studyOf(exp) as Study)) {
    const pl = planetOf(exp);
    const far = Math.max(pl?.r ?? 0, ...movers(exp).map((m) => Math.hypot(m.x, m.y)), studyOf(exp) === "ellipse" ? (2 * (ellipseState(exp)?.a ?? 0) - Math.hypot(movers(exp)[0]?.x ?? 0, movers(exp)[0]?.y ?? 0)) : 0);
    const w = far * 1.12;
    b.x1 = -w;
    b.x2 = w;
    b.y1 = -w;
    b.y2 = w;
  }
  // a satellite: its whole orbit around the Earth (O), as far as its start
  if (studyOf(exp) === "satellite") {
    const s = satelliteOf(exp);
    const w = s ? Math.max(s.planet.r, Math.hypot(s.body.x, s.body.y)) * 1.15 : Math.max(Math.abs(b.x1), Math.abs(b.x2), Math.abs(b.y1), Math.abs(b.y2));
    b.x1 = -w;
    b.x2 = w;
    b.y1 = -w;
    b.y2 = w;
  }
  // a car on the road, the pucks on the air table, a block that slides…: their whole motion
  if (studyOf(exp) === "uniform-road" || studyOf(exp) === "braking" || OTHER_YEARS.includes(studyOf(exp) as Study) || (EXAM_STUDIES.includes(studyOf(exp) as Study) && exp.scene !== "space")) {
    const d = motionBounds(exp);
    if (d) {
      b.x1 = Math.min(b.x1, d.x1);
      b.y1 = Math.min(b.y1, d.y1);
      b.x2 = Math.max(b.x2, d.x2);
      b.y2 = Math.max(b.y2, d.y2);
    }
  }
  // a pendulum swings to both sides of its pivot (x = 0): the view is centred on it
  if (studyOf(exp) === "pendulum") {
    const w = Math.max(Math.abs(b.x1), Math.abs(b.x2));
    b.x1 = -w;
    b.x2 = w;
  }
  const f = flightBounds(exp);
  if (f) {
    b.x1 = Math.min(b.x1, f.x1);
    b.y1 = Math.min(b.y1, f.y1);
    b.x2 = Math.max(b.x2, f.x2);
    b.y2 = Math.max(b.y2, f.y2);
  }
  const base = SCENES[exp.scene].pxPerM;
  const w = Math.max(b.x2 - b.x1, 1e-9);
  const h = Math.max(b.y2 - b.y1, 1e-9);
  const free = Math.max(W - Math.abs(reserve), W / 3);
  const zoom = +Math.min(8, Math.max(minZoom(exp.scene), Math.min((free - 2 * pad) / (w * base), (H - 2 * pad) / (h * base)))).toPrecision(3);
  const shift = (Math.sign(reserve) * (W - free)) / 2 / (base * zoom);
  return { cx: (b.x1 + b.x2) / 2 + shift, cy: (b.y1 + b.y2) / 2, zoom };
}
