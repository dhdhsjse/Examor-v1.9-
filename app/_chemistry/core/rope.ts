// A flexible lead (an electric wire, a sensor's cable) laid on the bench like a real one: a chain of short links of a fixed
// length, held at both ends, pulled down by its weight, and kept out of every piece's solid bodies (core/bodies.ts) and out
// of the table: it drapes over a beaker's rim, round a meter, along the table — never through anything. Worked out once when
// the bench changes (position-based dynamics: move, then put the links and the bodies right, again and again), mm.
// Kept cheap for weak computers: each short stretch of the lead is tried only against the bodies right round it, nothing is
// made anew while it settles.

import type { Body } from "./bodies";

export type P = [number, number, number];

/** the longest link (shorter than the thinnest wall grown by the lead's radius: no link can step across a wall), the
 *  fewest and most links, the rounds of settling (the last ones without its weight: its links come back to their length) */
const LINK = 5;
const MIN_NODES = 16;
const MAX_NODES = 130;
const ROUNDS = 70;
const STILL = 18;
const WEIGHT = 1.8;
/** how stiff it is: each point drawn this much toward the middle of its neighbours each round (slack lies in soft curves,
 *  not crinkled in little zigzags) */
const STIFF = 0.3;
/** the links in one stretch (tried against the bodies round it) */
const STRETCH = 8;
/** how far from each end it is held as it leaves (stiff where it is plugged in: out of a probe's top, a meter's face), mm */
export const PLUGGED = 14;
/** the room it keeps from the pieces besides its radius, mm */
const ROOM = 1;

const dist = (a: P, b: P) => {
  const x = a[0] - b[0];
  const y = a[1] - b[1];
  const z = a[2] - b[2];
  return Math.sqrt(x * x + y * y + z * z);
};

/** points spread evenly along a path */
function resample(path: P[], n: number): P[] {
  const len: number[] = [0];
  for (let k = 1; k < path.length; k++) len.push(len[k - 1] + dist(path[k - 1], path[k]));
  const total = len[len.length - 1] || 1;
  const out: P[] = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const s = (total * i) / (n - 1);
    while (j < path.length - 2 && len[j + 1] < s) j++;
    const seg = len[j + 1] - len[j] || 1;
    const u = Math.min(1, Math.max(0, (s - len[j]) / seg));
    const [a, b] = [path[j], path[j + 1]];
    out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]);
  }
  return out;
}

/** where a point pushed out of a body goes (r: the lead's own radius), written into `out`: the shortest way out — sideways
 *  out of a cylinder (or into its hollow, a beaker's inside, when nearer and `open`), over its top or under its bottom; out
 *  of a box by its nearest face. false: it is not inside. */
function pushOut(px: number, py: number, pz: number, b: Body, r: number, open: boolean, out: P): boolean {
  if (b.t === "cyl") {
    const R = b.r + r;
    if (py <= b.y0 - r || py >= b.y1 + r) return false;
    const dx = px - b.x;
    const dz = pz - b.z;
    const d2 = dx * dx + dz * dz;
    if (d2 >= R * R) return false;
    const d = Math.sqrt(d2);
    // inside the hollow, clear of the wall: free (a lead being laid: never — it goes over the rim, it does not fall in)
    if (open && b.ri && d <= b.ri - r) return false;
    const ux = d > 1e-6 ? dx / d : 0;
    const uz = d > 1e-6 ? dz / d : 1;
    let cost = R - d;
    out[0] = b.x + ux * R;
    out[1] = py;
    out[2] = b.z + uz * R;
    if (open && b.ri && b.ri - r > 0 && d - (b.ri - r) < cost) {
      cost = d - (b.ri - r);
      out[0] = b.x + ux * (b.ri - r);
      out[2] = b.z + uz * (b.ri - r);
    }
    if (b.y1 + r - py < cost) {
      cost = b.y1 + r - py;
      [out[0], out[1], out[2]] = [px, b.y1 + r, pz];
    }
    if (b.y0 > 1 && py - (b.y0 - r) < cost) [out[0], out[1], out[2]] = [px, b.y0 - r, pz];
    return true;
  }
  const x0 = b.x0 - r;
  const x1 = b.x1 + r;
  const y0 = b.y0 - r;
  const y1 = b.y1 + r;
  const z0 = b.z0 - r;
  const z1 = b.z1 + r;
  if (px <= x0 || px >= x1 || py <= y0 || py >= y1 || pz <= z0 || pz >= z1) return false;
  out[0] = px;
  out[1] = py;
  out[2] = pz;
  let cost = px - x0;
  let k = 0;
  let to = x0;
  if (x1 - px < cost) [cost, k, to] = [x1 - px, 0, x1];
  if (y1 - py < cost) [cost, k, to] = [y1 - py, 1, y1];
  if (pz - z0 < cost) [cost, k, to] = [pz - z0, 2, z0];
  if (z1 - pz < cost) [cost, k, to] = [z1 - pz, 2, z1];
  if (b.y0 > 1 && py - y0 < cost) [k, to] = [1, y0];
  out[k] = to;
  return true;
}

/** the space a body takes, grown by r (to skip the far ones quickly) */
function boundsOf(b: Body, r: number): [number, number, number, number, number, number] {
  return b.t === "cyl"
    ? [b.x - b.r - r, b.x + b.r + r, b.y0 - r, b.y1 + r, b.z - b.r - r, b.z + b.r + r]
    : [b.x0 - r, b.x1 + r, b.y0 - r, b.y1 + r, b.z0 - r, b.z1 + r];
}

/** the bodies a lead from `start` could touch */
export function nearBodies(start: P[], bodies: readonly Body[], r = 2.5): Body[] {
  let length = 0;
  for (let k = 1; k < start.length; k++) length += dist(start[k - 1], start[k]);
  const lo = [0, 1, 2].map((k) => Math.min(...start.map((p) => p[k])) - length / 2);
  const hi = [0, 1, 2].map((k) => Math.max(...start.map((p) => p[k])) + length / 2);
  return bodies.filter((bd) => {
    const [x0, x1, y0, y1, z0, z1] = boundsOf(bd, r);
    return x1 > lo[0] && x0 < hi[0] && y1 > lo[1] && y0 < hi[1] && z1 > lo[2] && z0 < hi[2];
  });
}

/** Lays a lead from `start` (its shape before it settles: from one end to the other, with its slack) among the bodies: its
 *  ends stay where they are plugged in and leave as they start (PLUGGED), the rest hangs and drapes. `r`: its radius (and a
 *  little room), mm. */
export function drape(start: P[], bodies: readonly Body[], r = 2.5): P[] {
  // its length: as long as it starts (its slack kept), each link the same
  let length = 0;
  for (let k = 1; k < start.length; k++) length += dist(start[k - 1], start[k]);
  const N = Math.max(MIN_NODES, Math.min(MAX_NODES, Math.ceil(length / LINK) + 1));
  const pts = resample(start, N);
  const link = length / (N - 1);
  // (kept a little further from them than its radius: where it bends over an edge, between its points, it stays clear)
  const room = r + ROOM;
  const near = nearBodies(start, bodies, room);
  const boxes = near.map((b) => boundsOf(b, room));
  // (held: its ends, and as it leaves them)
  const held = pts.map((_, i) => Math.min(i, N - 1 - i) * link <= PLUGGED);
  const w = held.map((h) => (h ? 0 : 1));
  const to: P = [0, 0, 0];
  // the bodies round each stretch (found again each round: it moves)
  const stretches = Math.ceil((N - 1) / STRETCH);
  const round: Body[][] = Array.from({ length: stretches }, () => []);
  const findNear = () => {
    for (let s = 0; s < stretches; s++) {
      const i0 = s * STRETCH;
      const i1 = Math.min(N - 1, i0 + STRETCH);
      let [ax, bx, ay, by, az, bz] = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
      for (let i = i0; i <= i1; i++) {
        const p = pts[i];
        if (p[0] < ax) ax = p[0];
        if (p[0] > bx) bx = p[0];
        if (p[1] < ay) ay = p[1];
        if (p[1] > by) by = p[1];
        if (p[2] < az) az = p[2];
        if (p[2] > bz) bz = p[2];
      }
      // (with room for how far it can move in a round)
      const m = link + WEIGHT;
      const list = round[s];
      list.length = 0;
      for (let k = 0; k < near.length; k++) {
        const q = boxes[k];
        if (q[1] > ax - m && q[0] < bx + m && q[3] > ay - m && q[2] < by + m && q[5] > az - m && q[4] < bz + m) list.push(near[k]);
      }
    }
  };
  const bodiesPass = () => {
    findNear();
    // the table and the bodies
    for (let i = 0; i < N; i++) {
      if (held[i]) continue;
      const p = pts[i];
      if (p[1] < r) p[1] = r;
      const list = round[Math.min(stretches - 1, Math.floor(i / STRETCH))];
      for (let pass = 0; pass < 2; pass++)
        for (let k = 0; k < list.length; k++) if (pushOut(p[0], p[1], p[2], list[k], room, false, to)) [p[0], p[1], p[2]] = to;
    }
    // (its links too: one cutting a corner — a rim, a box's edge — is pushed out by its middle, its free ends moved)
    for (let i = 0; i < N - 1; i++) {
      if (held[i] && held[i + 1]) continue;
      const p = pts[i];
      const q = pts[i + 1];
      const list = round[Math.floor(i / STRETCH)];
      for (let k = 0; k < list.length; k++) {
        const mx = (p[0] + q[0]) / 2;
        const my = (p[1] + q[1]) / 2;
        const mz = (p[2] + q[2]) / 2;
        if (!pushOut(mx, my, mz, list[k], room, false, to)) continue;
        // (one end held: the other moves twice as far, so the middle comes out)
        const s = 2 / (w[i] + w[i + 1]);
        const [dx, dy, dz] = [to[0] - mx, to[1] - my, to[2] - mz];
        p[0] += dx * w[i] * s;
        p[1] += dy * w[i] * s;
        p[2] += dz * w[i] * s;
        q[0] += dx * w[i + 1] * s;
        q[1] += dy * w[i + 1] * s;
        q[2] += dz * w[i + 1] * s;
      }
    }
  };
  for (let k = 0; k < ROUNDS; k++) {
    // its weight
    if (k < ROUNDS - STILL) for (let i = 0; i < N; i++) if (!held[i]) pts[i][1] -= WEIGHT;
    // its stiffness
    for (let i = 1; i < N - 1; i++) {
      if (held[i]) continue;
      const [a, p, b] = [pts[i - 1], pts[i], pts[i + 1]];
      p[0] += ((a[0] + b[0]) / 2 - p[0]) * STIFF;
      p[1] += ((a[1] + b[1]) / 2 - p[1]) * STIFF;
      p[2] += ((a[2] + b[2]) / 2 - p[2]) * STIFF;
    }
    // its links (never longer than they are)
    for (let pass = 0; pass < 6; pass++)
      for (let i = 0; i < N - 1; i++) {
        const sum = w[i] + w[i + 1];
        if (!sum) continue;
        const p = pts[i];
        const q = pts[i + 1];
        const dx = q[0] - p[0];
        const dy = q[1] - p[1];
        const dz = q[2] - p[2];
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
        // (a lead does not stretch, but it folds: a link only ever pulls; slack lying on the table lies, it does not crinkle)
        if (d <= link) continue;
        const f = (d - link) / d / sum;
        p[0] += dx * f * w[i];
        p[1] += dy * f * w[i];
        p[2] += dz * f * w[i];
        q[0] -= dx * f * w[i + 1];
        q[1] -= dy * f * w[i + 1];
        q[2] -= dz * f * w[i + 1];
      }
    bodiesPass();
  }
  // (last: nothing through anything, even if a link is a little long for it)
  for (let k = 0; k < 4; k++) bodiesPass();
  return pts;
}

const scratch: P = [0, 0, 0];
/** whether a point of a lead is inside a body's glass, plastic or metal (its radius counted, a little play): for tests */
export const insideAny = (p: P, bodies: readonly Body[], r: number) => bodies.some((b) => pushOut(p[0], p[1], p[2], b, r - 0.5, true, scratch));
