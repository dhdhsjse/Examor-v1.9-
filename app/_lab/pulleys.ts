import { halfH, halfW, inclineTop, onSegment, rad, surfaces } from "./geom";
import type { Body, Element, End, Experiment, Pulley, Rope, Vec } from "./types";

// What holds a pulley: the end of a table (or of a floor), the top of an incline, the top of a wall, a support (a hook in
// the ceiling), or nothing: fixed in the air (drawn hanging from a short rod under a ceiling plate). A pulley that is held
// goes with what holds it when that is moved or changed.

export type PulleyHost = Extract<Element, { kind: "floor" | "incline" | "wall" | "support" }>;

const isHost = (e: Element | undefined): e is PulleyHost => !!e && (e.kind === "floor" || e.kind === "incline" || e.kind === "wall" || e.kind === "support");

const unitOf = (exp: Experiment) => (exp.scene === "outdoors" ? 10 : exp.scene === "space" ? 1e6 : 1);

/** The points of a host a pulley's arm can be fixed to */
export function anchorsOf(h: PulleyHost): Vec[] {
  switch (h.kind) {
    case "floor":
      return [
        { x: h.x, y: h.y },
        { x: h.x + h.length, y: h.y },
      ];
    case "incline":
      return [inclineTop(h)[h.rising === "right" ? 1 : 0]];
    case "wall":
      return [{ x: h.x + (h.thick ?? 0) / 2, y: h.y + h.height }];
    case "support":
      return [{ x: h.x, y: h.y }];
  }
}

/** Where a pulley of radius r sits on this point of its host: just past a table's edge (its top ¾ r above the table, the
 *  height of the middle of a block on it: the rope leaves the block parallel to the table), just past
 *  the top of an incline (along it), on the top of a wall, under a support. */
export function seatOf(h: PulleyHost, i: number, r: number): Vec {
  const A = anchorsOf(h)[i];
  switch (h.kind) {
    case "floor":
      return { x: A.x + (i === 0 ? -1.1 : 1.1) * r, y: A.y - 0.25 * r };
    case "incline": {
      const a = rad(h.angle);
      const out = h.rising === "right" ? { x: Math.cos(a), y: Math.sin(a) } : { x: -Math.cos(a), y: Math.sin(a) };
      return { x: A.x + 1.2 * r * out.x, y: A.y + 1.2 * r * out.y };
    }
    case "wall":
      return { x: A.x, y: A.y + 1.6 * r };
    case "support":
      return { x: A.x, y: A.y - 2.5 * r };
  }
}

/** How far from a host's point a pulley can still be held by it */
export const reachOf = (exp: Experiment, r: number) => Math.max(5 * r, 0.06 * unitOf(exp));

/** The nearest point of a host within reach of c (the host and the index of the point) */
export function nearestHost(exp: Experiment, c: Vec, r: number, except?: string): { host: PulleyHost; i: number; d: number } | null {
  let best: { host: PulleyHost; i: number; d: number } | null = null;
  const reach = reachOf(exp, r);
  for (const e of exp.elements) {
    if (!isHost(e) || e.id === except) continue;
    const pts = anchorsOf(e);
    for (let i = 0; i < pts.length; i++) {
      const s = seatOf(e, i, r);
      const d = Math.min(Math.hypot(pts[i].x - c.x, pts[i].y - c.y), Math.hypot(s.x - c.x, s.y - c.y));
      if (d <= reach && (!best || d < best.d)) best = { host: e, i, d };
    }
  }
  return best;
}

/** What holds this pulley (null: fixed in the air), and the point of it the arm goes to. A pulley from before the choice
 *  existed is held by the nearest host within reach. */
export function hostOf(exp: Experiment, p: Pulley): { host: PulleyHost; i: number; at: Vec } | null {
  if (p.mount === "air") return null;
  if (p.mount) {
    const id = p.mount.id;
    const h = exp.elements.find((e) => e.id === id);
    if (!isHost(h)) return null;
    const pts = anchorsOf(h);
    let i = 0;
    pts.forEach((A, k) => {
      if (Math.hypot(A.x - p.x, A.y - p.y) < Math.hypot(pts[i].x - p.x, pts[i].y - p.y)) i = k;
    });
    return { host: h, i, at: pts[i] };
  }
  const n = nearestHost(exp, p, p.r);
  return n ? { host: n.host, i: n.i, at: anchorsOf(n.host)[n.i] } : null;
}

/** A pulley put (or dropped) at c: on the seat of the host near it (snapped when within `snap`, else where it was put), or
 *  fixed in the air where it was put. */
export function mountPulley(exp: Experiment, p: Pulley, c: Vec, snap: number): Pulley {
  const n = nearestHost(exp, c, p.r);
  if (!n) return { ...p, x: c.x, y: c.y, mount: "air" };
  const s = seatOf(n.host, n.i, p.r);
  const at = Math.hypot(s.x - c.x, s.y - c.y) <= Math.max(snap, 1.5 * p.r) ? s : c;
  return { ...p, x: at.x, y: at.y, mount: { id: n.host.id } };
}

/** After a change of the setup: a held pulley goes with what holds it (the same offset from the point its arm is fixed to). */
export function carryPulleys(before: Experiment, after: Experiment): Experiment {
  const prev = new Map(before.elements.map((e) => [e.id, e] as const));
  const now = new Map(after.elements.map((e) => [e.id, e] as const));
  let moved = false;
  const elements = after.elements.map((e) => {
    if (e.kind !== "pulley") return e;
    const old = prev.get(e.id);
    // moved or changed itself in the same gesture: it goes where it was put
    if (!old || old !== e || old.kind !== "pulley") return e;
    const h = hostOf(before, old);
    if (!h) return e;
    const h2 = now.get(h.host.id);
    if (!isHost(h2) || h2 === h.host) return e;
    const A2 = anchorsOf(h2)[h.i];
    if (!A2) return e;
    moved = true;
    return { ...e, x: A2.x + old.x - h.at.x, y: A2.y + old.y - h.at.y, mount: e.mount ?? { id: h.host.id } };
  });
  return moved ? { ...after, elements } : after;
}

/** A rope just put over a pulley, made the way the textbook draws it: an object resting on a surface is tied by its face
 *  toward the pulley, at the height of the top of the pulley (the rope parallel to the table or the incline); an object
 *  hanging is put under the side of the pulley it hangs from, tied by its top (the rope vertical); two objects hanging on
 *  both sides get a pulley wide enough for them not to touch. */
export function lineUpOverPulley(exp: Experiment, ropeId: string): Experiment {
  const rope = exp.elements.find((e): e is Rope => e.kind === "rope" && e.id === ropeId);
  const p0 = rope?.via ? exp.elements.find((e): e is Pulley => e.kind === "pulley" && e.id === rope.via) : undefined;
  if (!rope || !p0) return exp;
  const segs = surfaces(exp.elements);
  const tol = 1e-4 * unitOf(exp);
  const bodyOf = (end: End) => (end.id ? exp.elements.find((e): e is Body => e.kind === "body" && e.id === end.id && !e.fixed) : undefined);
  const restOf = (b: Body) => {
    for (const s of segs) {
      if (s.arc) continue; // (a curved track: tied by its centre, as before)
      const f = onSegment({ x: b.x, y: b.y }, halfH(b), s);
      if (Math.abs(f.gap) <= tol && f.along >= -tol && f.along <= s.length + tol) return s;
    }
    return null;
  };
  const ends = [rope.a, rope.b].map((end) => {
    const b = bodyOf(end);
    if (!b) return null;
    const s = restOf(b);
    return { b, s, hangs: !s && b.y < p0.y };
  });
  let r = p0.r;
  // both hanging (Atwood's machine): one on each side, far enough apart not to touch
  const [ea, eb] = ends;
  const sides = [0, 0];
  if (ea?.hangs && eb?.hangs) {
    const need = (halfW(ea.b) + halfW(eb.b)) * 1.15;
    if (2 * r < need) r = +(need / 2).toPrecision(3);
    const aLeft = ea.b.x <= eb.b.x;
    sides[0] = aLeft ? -1 : 1;
    sides[1] = -sides[0];
  } else ends.forEach((e, k) => e?.hangs && (sides[k] = e.b.x < p0.x ? -1 : 1));
  const p = { ...p0, r };
  const moved = new Map<string, Body>();
  const newEnds = ends.map((e, k): End | null => {
    if (!e) return null;
    const { b, s } = e;
    if (s) {
      // tied by its face toward the pulley, at the height of the top of the pulley above that surface
      const G = { x: b.x, y: b.y };
      const toward = (p.x - G.x) * s.t.x + (p.y - G.y) * s.t.y >= 0 ? 1 : -1;
      const hh = halfH(b);
      const up = Math.max(-hh, Math.min(hh, (p.x - G.x) * s.n.x + (p.y - G.y) * s.n.y + p.r));
      const along = toward * halfW(b);
      return { id: b.id, ox: along * s.t.x + up * s.n.x, oy: along * s.t.y + up * s.n.y };
    }
    if (e.hangs) {
      // under the side of the pulley, when it is near it (not one put far away on purpose)
      const x = p.x + sides[k] * p.r;
      if (Math.abs(b.x - x) <= Math.max(4 * p.r, 2 * halfW(b))) moved.set(b.id, { ...b, x });
      return { id: b.id, ox: 0, oy: halfH(b) };
    }
    return null;
  });
  const fix = (end: End, k: number) => newEnds[k] ?? end;
  return {
    ...exp,
    elements: exp.elements.map((e) => {
      if (e.id === rope.id) return { ...rope, a: fix(rope.a, 0), b: fix(rope.b, 1) };
      if (e.id === p.id) return p;
      return moved.get(e.id) ?? e;
    }),
  };
}
