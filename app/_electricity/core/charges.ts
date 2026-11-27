// Electricity Lab: static electricity (4AM). Charges are kept as a number on rods and electroscopes (in "units":
// a rubbed rod has one). Rubbing charges a rod (glass +, plastic −); touching it with a hand discharges it; a charged rod
// that touches the electroscope's knob shares its charge; a charged rod near the knob spreads the leaves by influence
// (the charge is only moved inside the electroscope, so the leaves close again when the rod goes away).

import type { Part } from "./doc";
import { rotXZ } from "./doc";
import { ROD } from "../catalog/alternating";
import { PITH } from "../catalog/extras";

export type P3 = [number, number, number];

export const chargeOf = (p: Part) => Number(p.props.charge ?? 0);
/** where the electroscope's knob is */
export const KNOB_HEIGHT = 13;
export const knobOf = (p: Part): P3 => [p.x, KNOB_HEIGHT, p.z];

/** the rod's axis ends (lying on the table, or on its pivot) */
export const rodHold = (p: Part) => String(p.props.hold ?? "table");
export const rodHeight = (p: Part) => ROD.heights[rodHold(p)] ?? ROD.heights.table;

export function rodEnds(p: Part, swing = 0): [P3, P3] {
  const y = rodHeight(p);
  const [dx, dz] = rotXZ(ROD.length / 2, 0, p.rot);
  const c = Math.cos(swing);
  const s = Math.sin(swing);
  const ex = dx * c - dz * s;
  const ez = dx * s + dz * c;
  return [
    [p.x - ex, y, p.z - ez],
    [p.x + ex, y, p.z + ez],
  ];
}

/** the point of a segment closest to a point */
function closestOnSegment(pt: P3, a: P3, b: P3): P3 {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const ap = [pt[0] - a[0], pt[1] - a[1], pt[2] - a[2]];
  const t = Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2 || 1)));
  return [a[0] + t * ab[0], a[1] + t * ab[1], a[2] + t * ab[2]];
}

/** distance from a point to a segment (cm) */
export function distToSegment(pt: P3, a: P3, b: P3): number {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const ap = [pt[0] - a[0], pt[1] - a[1], pt[2] - a[2]];
  const t = Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2 || 1)));
  return Math.hypot(ap[0] - t * ab[0], ap[1] - t * ab[1], ap[2] - t * ab[2]);
}

/** a rod touches the knob when it is this close (cm) */
export const TOUCH_CM = 2.5;
/** influence fades out beyond this distance (cm) */
export const NEAR_CM = 12;

/** the charge the electroscope's leaves show: its own, plus what a charged rod nearby pushes down into them */
export function leavesCharge(es: Part, parts: Part[]): number {
  let q = chargeOf(es);
  for (const r of parts) {
    if (r.kind !== "rod" || !chargeOf(r)) continue;
    const [a, b] = rodEnds(r);
    const d = distToSegment(knobOf(es), a, b);
    if (d < NEAR_CM) q += chargeOf(r) * Math.max(0, 1 - d / NEAR_CM) ** 2;
  }
  return q;
}

/** leaves' half-angle (radians) */
export const leavesAngle = (q: number) => Math.min(1.0, 0.75 * Math.sqrt(Math.abs(q)));

/** rods touching electroscopes they were not touching before share their charge (half each). Returns the changes. */
export function shareOnContact(parts: Part[], touching: Set<string>): { id: string; charge: number }[] {
  const changes = new Map<string, number>();
  const now = new Set<string>();
  for (const r of parts) {
    if (r.kind !== "rod") continue;
    const [a, b] = rodEnds(r);
    for (const es of parts) {
      if (es.kind !== "electroscope" && es.kind !== "pithBall") continue;
      const key = `${r.id}|${es.id}`;
      const at = es.kind === "electroscope" ? knobOf(es) : pithPoint(es, parts);
      if (distToSegment(at, a, b) > TOUCH_CM) continue;
      now.add(key);
      if (touching.has(key)) continue;
      const qr = changes.get(r.id) ?? chargeOf(r);
      const qe = changes.get(es.id) ?? chargeOf(es);
      if (!qr) continue;
      changes.set(es.id, qe + qr / 2);
      changes.set(r.id, qr / 2);
    }
  }
  touching.clear();
  now.forEach((k) => touching.add(k));
  return [...changes].map(([id, charge]) => ({ id, charge: Math.round(charge * 1000) / 1000 }));
}

/** a rod on a pivot swings towards a charged rod of the other sign, away from one of the same sign (radians) */
export function pivotSwing(r: Part, parts: Part[]): number {
  const q = chargeOf(r);
  if (rodHold(r) !== "pivot" || !q) return 0;
  let torque = 0;
  const [, tip] = rodEnds(r);
  for (const o of parts) {
    if (o.id === r.id || o.kind !== "rod" || !chargeOf(o)) continue;
    const [a, b] = rodEnds(o);
    const d = distToSegment(tip, a, b);
    if (d > NEAR_CM * 1.5) continue;
    // direction from the tip to the other rod, across the pivoted rod (which side it is on)
    const mid: P3 = [(a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2];
    const [ax, az] = rotXZ(1, 0, r.rot);
    const side = Math.sign((mid[0] - r.x) * -az + (mid[2] - r.z) * ax) || 1;
    const strength = (q * chargeOf(o)) / Math.max(4, d) ** 2;
    // unlike charges (strength < 0) pull the tip towards the other rod
    torque += -strength * side * 60;
  }
  return Math.max(-0.7, Math.min(0.7, torque));
}

// ---- Pith ball ---------------------------------------------------------------------------------------------------------
/** where the pith ball hangs at rest */
export const pithRest = (p: Part): P3 => [p.x, PITH.y, p.z];

/** how far the ball swings (cm, along the table): a neutral ball is drawn to a charged rod (influence), a charged one is
 *  drawn by the other sign and pushed away by the same */
export function pithSwing(ball: Part, parts: Part[]): [number, number] {
  const rest = pithRest(ball);
  const qb = chargeOf(ball);
  let dx = 0;
  let dz = 0;
  const range = NEAR_CM * 1.3;
  for (const r of parts) {
    if (r.kind !== "rod" || !chargeOf(r)) continue;
    const [a, b] = rodEnds(r);
    const c = closestOnSegment(rest, a, b);
    const d = Math.hypot(c[0] - rest[0], c[1] - rest[1], c[2] - rest[2]);
    if (d > range) continue;
    const flat = Math.hypot(c[0] - rest[0], c[2] - rest[2]) || 1;
    const ux = (c[0] - rest[0]) / flat;
    const uz = (c[2] - rest[2]) / flat;
    const qr = chargeOf(r);
    // > 0: towards the rod
    const pull = Math.abs(qb) < 0.005 ? Math.abs(qr) * 0.6 : -Math.sign(qb * qr) * Math.min(1, Math.abs(qb * qr) * 4);
    const k = pull * (1 - d / range) * 9;
    dx += ux * k;
    dz += uz * k;
  }
  const len = Math.hypot(dx, dz);
  if (len > PITH.reach) {
    dx *= PITH.reach / len;
    dz *= PITH.reach / len;
  }
  return [dx, dz];
}

/** where the ball is now */
export function pithPoint(ball: Part, parts: Part[]): P3 {
  const [dx, dz] = pithSwing(ball, parts);
  return [ball.x + dx, PITH.y, ball.z + dz];
}
