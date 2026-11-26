import type { Body, Curve, Element, End, Incline, Pulley, Vec } from "./types";

// Geometry shared by the engine and the drawing: surfaces as segments, attachment points, the path of a rope over a pulley.

export const v = (x: number, y: number): Vec => ({ x, y });
export const add = (a: Vec, b: Vec): Vec => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y });
export const mul = (a: Vec, k: number): Vec => ({ x: a.x * k, y: a.y * k });
export const dot = (a: Vec, b: Vec) => a.x * b.x + a.y * b.y;
export const len = (a: Vec) => Math.hypot(a.x, a.y);
export const norm = (a: Vec): Vec => {
  const l = len(a);
  return l > 1e-12 ? { x: a.x / l, y: a.y / l } : { x: 0, y: 0 };
};
export const rad = (deg: number) => (deg * Math.PI) / 180;
export const deg = (r: number) => (r * 180) / Math.PI;

/** A surface a body can sit on or land on. n is the unit normal on the side bodies sit (always upward for a left→right segment).
 *  A curved surface has `arc`: then t and n change along it (read them with onSegment / frameAt), t and n here are the ones at a. */
export interface Segment {
  id: string;
  a: Vec;
  b: Vec;
  t: Vec;
  n: Vec;
  length: number;
  mu: number;
  muS: number;
  arc?: Arc;
}

/** An arc of a circle run counter-clockwise from the angle a0 (rad) over `span`; the objects on its inside or its outside. */
export interface Arc {
  c: Vec;
  r: number;
  a0: number;
  span: number;
  inside: boolean;
  closed: boolean; // a whole circle: no ends
}

export const CURVE_SPAN: Record<Curve["shape"], number> = { circle: 360, semicircle: 180, quarter: 90 };

/** The arc of a curved track. */
export function curveArc(e: Curve): Arc {
  const span = CURVE_SPAN[e.shape];
  return { c: v(e.x, e.y), r: e.r, a0: rad(span === 360 ? 0 : e.turn), span: rad(span), inside: e.inside, closed: span === 360 };
}

/** Points along a curved track (world), from its start to its end. */
export function curvePoints(e: Curve, n = 64): Vec[] {
  const a = curveArc(e);
  const k = Math.max(4, Math.round((n * a.span) / (2 * Math.PI)));
  return Array.from({ length: k + 1 }, (_, i) => {
    const t = a.a0 + (a.span * i) / k;
    return v(a.c.x + a.r * Math.cos(t), a.c.y + a.r * Math.sin(t));
  });
}

/** The ends of a curved track (the lowest point for a whole circle, twice). */
export function curveEnds(e: Curve): [Vec, Vec] {
  const a = curveArc(e);
  if (a.closed) return [v(e.x, e.y - e.r), v(e.x, e.y - e.r)];
  const at = (t: number) => v(a.c.x + a.r * Math.cos(t), a.c.y + a.r * Math.sin(t));
  return [at(a.a0), at(a.a0 + a.span)];
}

/** The lowest point of a curved track (what stands on the ground). */
export function curveLow(e: Curve): Vec {
  const a = curveArc(e);
  const bottom = -Math.PI / 2;
  const rel = (((bottom - a.a0) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  if (a.closed || rel <= a.span + 1e-9) return v(e.x, e.y - e.r);
  const [p, q] = curveEnds(e);
  return p.y <= q.y ? p : q;
}

/** The box a curved track takes (world). */
export function curveBox(e: Curve): { x1: number; y1: number; x2: number; y2: number } {
  const pts = curvePoints(e, 128);
  return { x1: Math.min(...pts.map((p) => p.x)), y1: Math.min(...pts.map((p) => p.y)), x2: Math.max(...pts.map((p) => p.x)), y2: Math.max(...pts.map((p) => p.y)) };
}

export function inclineHeight(e: Incline) {
  return e.base * Math.tan(rad(e.angle));
}

/** The top of an incline, from left to right. */
export function inclineTop(e: Incline): [Vec, Vec] {
  const h = inclineHeight(e);
  return e.rising === "right" ? [v(e.x, e.y), v(e.x + e.base, e.y + h)] : [v(e.x, e.y + h), v(e.x + e.base, e.y)];
}

function segment(id: string, a: Vec, b: Vec, mu: number, muS: number): Segment {
  const d = sub(b, a);
  const t = norm(d);
  return { id, a, b, t, n: v(-t.y, t.x), length: len(d), mu, muS };
}

function arcSegment(e: Curve): Segment {
  const arc = curveArc(e);
  const [a, b] = curveEnds(e);
  const t = v(-Math.sin(arc.a0), Math.cos(arc.a0));
  const u = v(Math.cos(arc.a0), Math.sin(arc.a0));
  return { id: e.id, a, b, t, n: arc.inside ? mul(u, -1) : u, length: arc.r * arc.span, mu: e.mu, muS: e.muS, arc };
}

export function surfaces(els: Element[]): Segment[] {
  const out: Segment[] = [];
  for (const e of els) {
    if (e.kind === "floor") out.push(segment(e.id, v(e.x, e.y), v(e.x + e.length, e.y), e.mu, e.muS));
    else if (e.kind === "incline") {
      const [a, b] = inclineTop(e);
      out.push(segment(e.id, a, b, e.mu, e.muS));
    } else if (e.kind === "curve") {
      if (e.r > 0) out.push(arcSegment(e));
    } else if (e.kind === "tank") out.push(segment(e.id, v(e.x, e.y), v(e.x + e.w, e.y), 0.3, 0.4));
    // the top of a thick wall (a building): objects land on it
    else if (e.kind === "wall" && (e.thick ?? 0) > 0) out.push(segment(e.id, v(e.x, e.y + e.height), v(e.x + e.thick!, e.y + e.height), 0.5, 0.6));
  }
  return out;
}

/** Half the size of a body across a surface (from its centre to what it touches). */
export const halfH = (b: Body) => (b.point ? 0 : b.shape === "ball" || b.shape === "puck" ? b.w / 2 : b.h / 2);
export const halfW = (b: Body) => (b.point ? 0 : b.w / 2);

/** The point an element offers to ropes and springs (before the end's offset). */
export function anchorOf(e: Element | undefined): Vec | null {
  if (!e) return null;
  switch (e.kind) {
    case "body":
    case "support":
    case "pulley":
    case "wall":
    case "floor":
    case "incline":
    case "planet":
      return v(e.x, e.y);
    default:
      return null;
  }
}

export function endPoint(end: End, byId: Map<string, Element>, pos?: (id: string) => Vec | null): Vec | null {
  if (!end.id) return v(end.ox, end.oy);
  const p = pos?.(end.id) ?? anchorOf(byId.get(end.id));
  return p ? v(p.x + end.ox, p.y + end.oy) : null;
}

/** Where a body stands against a surface: signed distance from its contact side (gap), how far along the surface it is, and the
 *  surface's frame there: tangent t (the way `along` grows), normal n (to the side of the objects) and the curvature k of the
 *  path of the body's centre (> 0: it curves towards n, a bowl; < 0: away from it, a dome; 0: straight). */
export function onSegment(c: Vec, d: number, s: Segment): { gap: number; along: number; t: Vec; n: Vec; k: number } {
  const arc = s.arc;
  if (!arc) {
    const rel = sub(c, s.a);
    return { gap: dot(rel, s.n) - d, along: dot(rel, s.t), t: s.t, n: s.n, k: 0 };
  }
  const rel = sub(c, arc.c);
  const dist = len(rel);
  const phi = Math.atan2(rel.y, rel.x);
  const TAU = 2 * Math.PI;
  let u: number;
  if (arc.closed) u = (((phi - arc.a0) % TAU) + TAU) % TAU;
  else {
    const w = phi - (arc.a0 + arc.span / 2);
    u = Math.atan2(Math.sin(w), Math.cos(w)) + arc.span / 2;
  }
  const radial = v(Math.cos(phi), Math.sin(phi));
  const t = v(-radial.y, radial.x);
  const rho = Math.max(1e-9, arc.inside ? arc.r - d : arc.r + d);
  return {
    gap: arc.inside ? arc.r - dist - d : dist - arc.r - d,
    along: arc.r * u,
    t,
    n: arc.inside ? mul(radial, -1) : radial,
    k: (arc.inside ? 1 : -1) / rho,
  };
}

/** The frame of a surface at a body's place (see onSegment). */
export const frameAt = (s: Segment, c: Vec, d: number) => onSegment(c, d, s);

/** Keeps `along` inside a whole circle (it has no ends). */
export function wrapAlong(s: Segment, along: number): number {
  return s.arc?.closed ? ((along % s.length) + s.length) % s.length : along;
}

/** Puts a body on a segment at a distance along it. */
export function placeOn(s: Segment, along: number, d: number): Vec {
  const arc = s.arc;
  if (!arc) return add(add(s.a, mul(s.t, along)), mul(s.n, d));
  const phi = arc.a0 + along / arc.r;
  const rr = arc.inside ? arc.r - d : arc.r + d;
  return v(arc.c.x + rr * Math.cos(phi), arc.c.y + rr * Math.sin(phi));
}

/** The tangent point on a pulley seen from P, on the top side (the rope goes over the pulley). */
function tangentPoint(p: Vec, c: Vec, r: number): Vec {
  const d = len(sub(p, c));
  if (d <= r + 1e-9) return v(c.x, c.y + r);
  const phi = Math.atan2(p.y - c.y, p.x - c.x);
  const a = Math.acos(r / d);
  const t1 = v(c.x + r * Math.cos(phi + a), c.y + r * Math.sin(phi + a));
  const t2 = v(c.x + r * Math.cos(phi - a), c.y + r * Math.sin(phi - a));
  return t1.y >= t2.y ? t1 : t2;
}

export interface RopePath {
  L: number;
  /** For each end, the unit direction the rope pulls it. */
  uA: Vec;
  uB: Vec;
  /** Free lengths next to each end (straight parts), for the curvature term. */
  lA: number;
  lB: number;
  /** Fixed points the straight parts go to (tangent points), or the other end for a straight rope. */
  qA: Vec;
  qB: Vec;
  straight: boolean;
  points: Vec[]; // for drawing
}

export function ropePath(A: Vec, B: Vec, pulley?: Pulley): RopePath {
  if (!pulley) {
    const d = sub(B, A);
    const L = len(d);
    const u = norm(d);
    return { L, uA: u, uB: mul(u, -1), lA: L, lB: L, qA: B, qB: A, straight: true, points: [A, B] };
  }
  const c = v(pulley.x, pulley.y);
  const r = pulley.r;
  const TA = tangentPoint(A, c, r);
  const TB = tangentPoint(B, c, r);
  // The arc from TA to TB goes over the top of the pulley: of the two ways round, take the one whose middle is higher.
  const startA = Math.atan2(TA.y - c.y, TA.x - c.x);
  let dir = Math.atan2(TB.y - c.y, TB.x - c.x) - startA;
  if (dir > Math.PI) dir -= 2 * Math.PI;
  if (dir < -Math.PI) dir += 2 * Math.PI;
  const other = dir > 0 ? dir - 2 * Math.PI : dir + 2 * Math.PI;
  if (Math.abs(dir) > 1e-9 && Math.sin(startA + other / 2) > Math.sin(startA + dir / 2)) dir = other;
  const pts: Vec[] = [A, TA];
  const steps = 16;
  for (let i = 1; i < steps; i++) {
    const ang = startA + (dir * i) / steps;
    pts.push(v(c.x + r * Math.cos(ang), c.y + r * Math.sin(ang)));
  }
  pts.push(TB, B);
  const lA = len(sub(TA, A));
  const lB = len(sub(TB, B));
  return { L: lA + lB + r * Math.abs(dir), uA: norm(sub(TA, A)), uB: norm(sub(TB, B)), lA, lB, qA: TA, qB: TB, straight: false, points: pts };
}
