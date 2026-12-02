// Where each amino acid of a globin chain is (in Å, its α carbon), at the three levels of structure (pure, tested):
// primary — the chain laid out as a snake in rows, 3.8 Å from one amino acid to the next; secondary — the same snake
// with its α helices coiled in place (3.6 amino acids a turn, 1.5 Å up per amino acid, 2.3 Å from the axis); tertiary
// — the helices packed into a ball (a stylised globin fold), joined by loops, with a pocket where the heme sits.

import type { Vec3 } from "../../core/lesson";
import { helixOf } from "./seq";

const STEP = 3.8;
const RISE = 1.5;
const TURN = (100 * Math.PI) / 180;
const HR = 2.3;

type V = [number, number, number];
const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const len = (a: V) => Math.hypot(a[0], a[1], a[2]);
const norm = (a: V): V => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** the snake's rows: their length, and the drop from one row to the next */
const ROW = 84;
const DROP = 12;

/** a point at distance s along the snake (rows of ROW, joined by drops of DROP), and the way it goes there */
function snake(s: number, rows: number): { p: V; t: V } {
  const period = ROW + DROP;
  const r = Math.floor(s / period);
  const u = s - r * period;
  const right = r % 2 === 0;
  const y0 = ((rows - 1) * DROP) / 2;
  if (u <= ROW) return { p: [right ? -ROW / 2 + u : ROW / 2 - u, y0 - r * DROP, 0], t: [right ? 1 : -1, 0, 0] };
  return { p: [right ? ROW / 2 : -ROW / 2, y0 - r * DROP - (u - ROW), 0], t: [0, -1, 0] };
}

/** primary structure: every amino acid 3.8 Å from the one before, along the snake */
export function primary(n: number): Vec3[] {
  const rows = Math.floor(((n - 1) * STEP) / (ROW + DROP)) + 1;
  return Array.from({ length: n }, (_, i) => snake(i * STEP, rows).p);
}

/** secondary structure: along the same snake, the helices' amino acids 1.5 Å apart and coiled round the way */
export function secondary(n: number, helices: [number, number][]): Vec3[] {
  const out: Vec3[] = [];
  let s = 0;
  const rows = Math.floor(((n - 1) * STEP) / (ROW + DROP)) + 1;
  let k = 0;
  for (let i = 0; i < n; i++) {
    const h = helixOf(helices, i);
    const prevH = i > 0 ? helixOf(helices, i - 1) : -1;
    if (i > 0) s += h >= 0 && h === prevH ? RISE : STEP;
    k = h >= 0 && h === prevH ? k + 1 : 0;
    const { p, t } = snake(s, rows);
    if (h < 0) {
      out.push(p);
      continue;
    }
    const n1: V = [0, 0, 1];
    const n2 = cross(t, n1);
    out.push(add(add(p, n1, HR * Math.cos(TURN * k)), n2, HR * Math.sin(TURN * k)));
  }
  return out;
}

/** the tilt of the folded chain (so the bundle reads as a ball, not a drum seen from the side) */
const TILT_X = 0.5;
const TILT_Z = 0.3;
function tilt(p: V): V {
  const cx = Math.cos(TILT_X);
  const sx = Math.sin(TILT_X);
  const y = p[1] * cx - p[2] * sx;
  const z = p[1] * sx + p[2] * cx;
  const cz = Math.cos(TILT_Z);
  const sz = Math.sin(TILT_Z);
  return [p[0] * cz - y * sz, p[0] * sz + y * cz, z];
}

/** tertiary structure (a stylised globin fold): the helices stand side by side round an axis, going up and down in
 *  turn, so the loop from one to the next is short; a helix that follows the one before with no loop between goes on
 *  from its end across to the next column (a kink). The whole is centred on its helices and tilted. */
export function tertiary(n: number, helices: [number, number][]): Vec3[] {
  const kinked = helices.map(([a], k) => k > 0 && helices[k - 1][1] === a - 1);
  const cols = kinked.filter((x) => !x).length;
  const R = 1.7 * cols + 1;
  const colAt = (c: number): V => [R * Math.cos((c / cols) * 2 * Math.PI), 0, R * Math.sin((c / cols) * 2 * Math.PI)];
  const out: (V | null)[] = Array(n).fill(null);
  let col = -1;
  let up = 1;
  helices.forEach(([a, b], k) => {
    const m = b - a + 1;
    const half = ((m - 1) / 2) * RISE;
    let c: V;
    let d: V;
    if (kinked[k]) {
      const prevEnd = out[a - 2]!;
      const next = colAt(col + 1);
      d = norm([next[0] - prevEnd[0], 0, next[2] - prevEnd[2]]);
      c = add(prevEnd, d, half + 1.5);
    } else {
      col++;
      c = colAt(col);
      d = [0, up, 0];
      up = -up;
    }
    const n1 = norm(cross(d, [0.3, 1, 0.2]));
    const n2 = cross(d, n1);
    for (let j = 0; j < m; j++) {
      const along = j * RISE - half;
      out[a - 1 + j] = add(add(add(c, d, along), n1, HR * Math.cos(TURN * j)), n2, HR * Math.sin(TURN * j));
    }
  });
  // the loops: a curve from one helix's end to the next one's start, bulging away from the axis
  for (let k = 0; k + 1 < helices.length; k++) {
    const from = out[helices[k][1] - 1]!;
    const to = out[helices[k + 1][0] - 1]!;
    const m = helices[k + 1][0] - helices[k][1] - 1;
    if (m <= 0) continue;
    const mid: V = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2];
    const ctrl = add(mid, norm([mid[0], mid[1] * 0.6, mid[2]]), 2 + m * 0.4);
    for (let j = 0; j < m; j++) {
      const t = (j + 1) / (m + 1);
      const q = (1 - t) * (1 - t);
      const w = 2 * (1 - t) * t;
      const z = t * t;
      out[helices[k][1] + j] = [from[0] * q + ctrl[0] * w + to[0] * z, from[1] * q + ctrl[1] * w + to[1] * z, from[2] * q + ctrl[2] * w + to[2] * z];
    }
  }
  // the two ends: straight out from the axis
  const first = helices[0][0] - 1;
  const last = helices[helices.length - 1][1] - 1;
  const outward = (p: V) => norm([p[0], 0, p[2]]);
  for (let i = first - 1; i >= 0; i--) out[i] = add(out[i + 1]!, outward(out[i + 1]!), STEP * 0.6);
  for (let i = last + 1; i < n; i++) out[i] = add(out[i - 1]!, outward(out[i - 1]!), STEP * 0.6);
  // centred on the helices, tilted
  const o: V = [0, 0, 0];
  let count = 0;
  for (const [a, b] of helices)
    for (let i = a - 1; i < b; i++) {
      const p = out[i]!;
      o[0] += p[0];
      o[1] += p[1];
      o[2] += p[2];
      count++;
    }
  return out.map((p) => tilt([p![0] - o[0] / count, p![1] - o[1] / count, p![2] - o[2] / count]));
}

/** where the heme sits in the folded chain: in a pocket between the 5th and 6th helices (E and F), near the surface */
export function hemePocket(helices: [number, number][]): Vec3 {
  const ps = tertiary(helices[helices.length - 1][1], helices);
  const k = Math.min(4, helices.length - 2);
  const c: V = [0, 0, 0];
  let count = 0;
  for (const h of [helices[k], helices[k + 1]])
    for (let i = h[0] - 1; i < h[1]; i++) {
      c[0] += ps[i][0];
      c[1] += ps[i][1];
      c[2] += ps[i][2];
      count++;
    }
  const mid: V = [c[0] / count, c[1] / count, c[2] / count];
  return add(mid, norm(mid), 3);
}

/** a denatured chain: the same amino acids in the same order, 3.8 Å apart, but no longer folded: a loose coil (a walk
 *  that keeps its way a little, turning at random; the same every time), centred */
export function coil(n: number, seed = 7): Vec3[] {
  let x = seed;
  const rnd = () => {
    x = (x * 16807) % 2147483647;
    return x / 2147483647;
  };
  const out: V[] = [[0, 0, 0]];
  let d: V = [1, 0, 0];
  for (let i = 1; i < n; i++) {
    // a little turn, pulled back toward the middle so the coil stays loose but not stretched out
    const turn: V = [(rnd() - 0.5) * 1.3, (rnd() - 0.5) * 1.3, (rnd() - 0.5) * 0.9];
    const back = out[i - 1].map((c) => -c * 0.004) as V;
    d = norm(add(add(d, turn), back));
    out.push(add(out[i - 1], d, STEP));
  }
  const c = out.reduce((a, p) => add(a, p), [0, 0, 0] as V).map((v) => v / n) as V;
  return out.map((p) => [p[0] - c[0], p[1] - c[1], p[2] - c[2]]);
}
