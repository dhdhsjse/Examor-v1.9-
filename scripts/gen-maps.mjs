// Builds app/_lib/figures/geography/mapData.ts from Natural Earth 1:50m (public domain), as published by the world-atlas
// package: download https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json into <data dir>, then
//   node scripts/gen-maps.mjs <data dir> app/_lib/figures/geography/mapData.ts
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [dataDir, outFile] = process.argv.slice(2);
const topo50 = JSON.parse(readFileSync(join(dataDir, "countries-50m.json"), "utf8"));

function decodeArcs(topo) {
  const [sx, sy] = topo.transform.scale;
  const [tx, ty] = topo.transform.translate;
  return topo.arcs.map((arc) => {
    let x = 0, y = 0;
    return arc.map(([dx, dy]) => {
      x += dx; y += dy;
      return [x * sx + tx, y * sy + ty];
    });
  });
}

// Douglas-Peucker on a polyline (keeps both ends).
function simplify(pts, tol) {
  if (pts.length <= 2) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay;
    const L = Math.hypot(dx, dy) || 1e-12;
    let best = -1, bi = -1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = pts[i];
      const d = L < 1e-9 ? Math.hypot(px - ax, py - ay) : Math.abs(dx * (ay - py) - dy * (ax - px)) / L;
      if (d > best) { best = d; bi = i; }
    }
    if (best > tol) { keep[bi] = 1; stack.push([a, bi], [bi, b]); }
  }
  // a closed arc (a whole island) must keep enough points to stay a shape
  const out = pts.filter((_, i) => keep[i]);
  if (out.length < 4 && pts.length >= 4 && Math.hypot(pts[0][0] - pts.at(-1)[0], pts[0][1] - pts.at(-1)[1]) < 1e-9) {
    const step = Math.floor(pts.length / 3);
    return [pts[0], pts[step], pts[2 * step], pts.at(-1)];
  }
  return out;
}

const q = (v, unit) => Math.round(v / unit);
// Encode a polyline as deltas of quantized coordinates: "x0 y0 dx dy dx dy…" (first point absolute).
function encode(pts, unit) {
  // Google's polyline encoding: each delta in 5-bit chunks, as characters from '?'.
  let out = '', px = 0, py = 0, first = true;
  const num = (v) => {
    let z = v < 0 ? ~(v << 1) : v << 1;
    while (z >= 0x20) { out += String.fromCharCode((0x20 | (z & 0x1f)) + 63); z >>= 5; }
    out += String.fromCharCode(z + 63);
  };
  for (const [x, y] of pts) {
    const X = q(x, unit), Y = q(y, unit);
    if (!first && X === px && Y === py) continue;
    num(X - px); num(Y - py);
    px = X; py = Y; first = false;
  }
  return out;
}

const ringArea = (pts) => {
  let a = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1]);
  return Math.abs(a / 2);
};

// ---------- World: every country, as a topology (shared borders once) ----------
function world(topo, tol, unit, minArea) {
  const arcs = decodeArcs(topo);
  const geoms = topo.objects.countries.geometries.filter((g) => g.id && g.arcs);
  const arcPts = (i) => (i >= 0 ? arcs[i] : [...arcs[~i]].reverse());
  const used = new Map(); // old arc → new index
  const outArcs = [];
  const countries = {};
  for (const g of geoms) {
    const polys = g.type === "Polygon" ? [g.arcs] : g.arcs;
    // the rings of the country, the small islands left out (but never its biggest piece)
    const rings = polys.flatMap((poly) => poly.map((ring, k) => ({ ring, hole: k > 0, area: ringArea(ring.flatMap((i) => arcPts(i))) })));
    const biggest = Math.max(...rings.map((r) => r.area));
    const kept = rings.filter((r) => r.area >= minArea || r.area === biggest);
    countries[g.id] = kept.map(({ ring }) =>
      ring.map((i) => {
        const a = i >= 0 ? i : ~i;
        if (!used.has(a)) {
          used.set(a, outArcs.length);
          outArcs.push(encode(simplify(arcs[a], tol), unit));
        }
        const n = used.get(a);
        return i >= 0 ? n : ~n;
      }),
    );
  }
  return { arcs: outArcs, countries, names: Object.fromEntries(geoms.map((g) => [g.id, g.properties.name])) };
}

// ---------- Algeria and its neighbours: coasts and borders as lines, Algeria as a ring ----------
function region(topo, tol, unit, box) {
  const arcs = decodeArcs(topo);
  const geoms = topo.objects.countries.geometries.filter((g) => g.id && g.arcs);
  const owners = new Map(); // arc → ids of the countries it bounds
  for (const g of geoms) {
    const polys = g.type === "Polygon" ? [g.arcs] : g.arcs;
    for (const poly of polys) for (const ring of poly) for (const i of ring) {
      const a = i >= 0 ? i : ~i;
      if (!owners.has(a)) owners.set(a, []);
      owners.get(a).push(g.id);
    }
  }
  const [x1, y1, x2, y2] = box;
  const inside = ([x, y]) => x >= x1 && x <= x2 && y >= y1 && y <= y2;
  // The parts of a line inside the box (with the point just outside on each side, so it reaches the edge).
  const clip = (pts) => {
    const parts = [];
    let cur = null;
    for (let i = 0; i < pts.length; i++) {
      const inP = inside(pts[i]);
      if (inP) {
        if (!cur) cur = i > 0 ? [pts[i - 1]] : [];
        cur.push(pts[i]);
      } else if (cur) {
        cur.push(pts[i]);
        parts.push(cur);
        cur = null;
      }
    }
    if (cur) parts.push(cur);
    return parts.filter((p) => p.length >= 2);
  };
  const coast = [], border = [], dzBorder = [], dzCoast = [];
  for (const [a, ids] of owners) {
    const pts = simplify(arcs[a], tol);
    for (const part of clip(pts)) {
      const s = encode(part, unit);
      const dz = ids.includes("012");
      if (ids.length === 1) (dz ? dzCoast : coast).push(s);
      else (dz ? dzBorder : border).push(s);
    }
  }
  const dz = geoms.find((g) => g.id === "012");
  const dzRings = (dz.type === "Polygon" ? [dz.arcs] : dz.arcs).flatMap((poly) =>
    poly.map((ring) => encode(ring.flatMap((i) => (i >= 0 ? simplify(arcs[i], tol) : [...simplify(arcs[~i], tol)].reverse())), unit)),
  );
  return { coast, border, dzCoast, dzBorder, dz: dzRings };
}

const W = world(topo50, 0.15, 0.05, 0.3);
const R = region(topo50, 0.025, 0.02, [-14, 13, 17, 41]);

const size = (o) => JSON.stringify(o).length;
console.error("world arcs", W.arcs.length, "bytes", size(W.arcs) + size(W.countries), "region bytes", size(R));

const header = `// Country outlines for the Geography figures, from Natural Earth (1:50m, public domain: naturalearthdata.com), simplified.
// Generated by scripts/gen-maps.mjs: do not edit by hand. Coordinates are longitude/latitude written as integers and deltas
// (see decodeLine in maps.ts).
`;
const body = `
// The world: shared lines once (\`WORLD_ARCS\`, in steps of 0.05°), each country a list of rings of arc numbers (~n: the arc reversed).
export const WORLD_ARCS: string[] = ${JSON.stringify(W.arcs)};
export const WORLD_COUNTRIES: Record<string, number[][]> = ${JSON.stringify(W.countries)};

// Algeria and the lands around it, in steps of 0.02°: coasts and borders (Algeria's own apart), and Algeria's outline.
export const DZ_REGION = ${JSON.stringify(R)};
`;
writeFileSync(outFile, header + body);
