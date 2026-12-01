import type { V2 } from "./lines";

// The distance to a set of lines (rivers, canals, roads), known everywhere on a grid and read back smoothly. Measuring every grid
// point against every point of the lines took seconds (PERFORMANCE.md, rule 4); here the points next to a line get their exact
// distance, then each point takes the nearest line point of its neighbours, sweeping the grid forwards and backwards (a vector
// distance transform): a few milliseconds, the same values to well under a metre.

/** the grid's own values, for tests: the distance at node (i, j) is `at(i, j)`, node (0, 0) at (-half, -half) */
export function distanceNodes(lines: readonly (readonly V2[])[], half: number, cell: number) {
  const n = Math.ceil((2 * half) / cell) + 1;
  const d = new Float64Array(n * n).fill(Infinity); // squared, until the end
  const seg = new Int32Array(n * n).fill(-1); // the segment the nearest point is on
  const node = (i: number) => -half + i * cell;
  // every segment of every line, in flat arrays (this runs millions of times): its start, its direction, and the first and last
  // segment of its line
  const count = lines.reduce((a, l) => a + Math.max(0, l.length - 1), 0);
  const AX = new Float64Array(count);
  const AZ = new Float64Array(count);
  const DX = new Float64Array(count);
  const DZ = new Float64Array(count);
  const IL = new Float64Array(count);
  const FIRST = new Int32Array(count);
  const LAST = new Int32Array(count);
  let c = 0;
  for (const l of lines) {
    const first = c;
    for (let k = 1; k < l.length; k++, c++) {
      AX[c] = l[k - 1][0];
      AZ[c] = l[k - 1][1];
      DX[c] = l[k][0] - l[k - 1][0];
      DZ[c] = l[k][1] - l[k - 1][1];
      IL[c] = 1 / (DX[c] * DX[c] + DZ[c] * DZ[c] || 1);
      FIRST[c] = first;
      LAST[c] = first + l.length - 2;
    }
  }
  /** the squared distance from (x, z) to segment s */
  const to = (s: number, x: number, z: number) => {
    const px = x - AX[s];
    const pz = z - AZ[s];
    let t = (px * DX[s] + pz * DZ[s]) * IL[s];
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = px - t * DX[s];
    const ez = pz - t * DZ[s];
    return ex * ex + ez * ez;
  };

  // next to each segment: the exact distance
  for (let s = 0; s < count; s++) {
    const bx = AX[s] + DX[s];
    const bz = AZ[s] + DZ[s];
    const i0 = Math.max(0, Math.floor((Math.min(AX[s], bx) + half) / cell) - 1);
    const i1 = Math.min(n - 1, Math.ceil((Math.max(AX[s], bx) + half) / cell) + 1);
    const j0 = Math.max(0, Math.floor((Math.min(AZ[s], bz) + half) / cell) - 1);
    const j1 = Math.min(n - 1, Math.ceil((Math.max(AZ[s], bz) + half) / cell) + 1);
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const dd = to(s, node(i), node(j));
        if (dd < d[j * n + i]) {
          d[j * n + i] = dd;
          seg[j * n + i] = s;
        }
      }
  }

  // carried outwards: each node keeps the nearest of its own segment and its neighbours' segments
  const take = (id: number, from: number, x: number, z: number) => {
    const s = seg[from];
    if (s < 0 || s === seg[id]) return;
    const dd = to(s, x, z);
    if (dd < d[id]) {
      d[id] = dd;
      seg[id] = s;
    }
  };
  const sweep = () => {
    for (let j = 0; j < n; j++) {
      const z = node(j);
      for (let i = 0; i < n; i++) {
        const id = j * n + i;
        const x = node(i);
        if (i > 0) take(id, id - 1, x, z);
        if (j > 0) {
          take(id, id - n, x, z);
          if (i > 0) take(id, id - n - 1, x, z);
          if (i < n - 1) take(id, id - n + 1, x, z);
        }
      }
      for (let i = n - 2; i >= 0; i--) take(j * n + i, j * n + i + 1, node(i), z);
    }
    for (let j = n - 1; j >= 0; j--) {
      const z = node(j);
      for (let i = n - 1; i >= 0; i--) {
        const id = j * n + i;
        const x = node(i);
        if (i < n - 1) take(id, id + 1, x, z);
        if (j < n - 1) {
          take(id, id + n, x, z);
          if (i < n - 1) take(id, id + n + 1, x, z);
          if (i > 0) take(id, id + n - 1, x, z);
        }
      }
      for (let i = 1; i < n; i++) take(j * n + i, j * n + i - 1, node(i), z);
    }
  };
  sweep();
  // then made exact: the nearest point is on the same stretch of line as the one found, a few segments either way
  let len = 0;
  for (let s = 0; s < count; s++) len += Math.sqrt(DX[s] * DX[s] + DZ[s] * DZ[s]);
  len /= Math.max(1, count);
  const W = 3 + Math.ceil((3 * cell) / Math.max(1, len));
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const id = j * n + i;
      const s0 = seg[id];
      if (s0 < 0) continue;
      for (let s = Math.max(FIRST[s0], s0 - W); s <= Math.min(LAST[s0], s0 + W); s++) {
        const dd = to(s, node(i), node(j));
        if (dd < d[id]) {
          d[id] = dd;
          seg[id] = s;
        }
      }
    }
  sweep();
  const v = new Float32Array(n * n);
  for (let k = 0; k < v.length; k++) v[k] = Math.sqrt(d[k]);
  return { n, values: v, at: (i: number, j: number) => v[j * n + i] };
}

/** the distance to `lines` anywhere in the square ±`half` (outside it, at its edge), from a grid of `cell`-metre squares. `margin`:
 * how far beyond the square the lines still count (a line just outside it is still the nearest for points near its edge) */
export function distanceGrid(lines: readonly (readonly V2[])[], half: number, cell: number, margin = 3000) {
  const outer = half + Math.ceil(margin / cell) * cell; // so the square's edge falls on a node
  const { n, values: v } = distanceNodes(lines, outer, cell);
  const lo = (outer - half) / cell; // the first node inside the square
  const hi = n - 1 - lo;
  return (x: number, z: number) => {
    const gx = Math.max(lo, Math.min(hi - 0.001, (x + outer) / cell));
    const gz = Math.max(lo, Math.min(hi - 0.001, (z + outer) / cell));
    const i = Math.floor(gx);
    const j = Math.floor(gz);
    const u = gx - i;
    const w = gz - j;
    const a = v[j * n + i] + (v[j * n + i + 1] - v[j * n + i]) * u;
    const b = v[(j + 1) * n + i] + (v[(j + 1) * n + i + 1] - v[(j + 1) * n + i]) * u;
    return a + (b - a) * w;
  };
}
