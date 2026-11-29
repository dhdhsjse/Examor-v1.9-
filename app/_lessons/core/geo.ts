import type { Camera, LonLat, Shape } from "./types";

// The map's drawing: longitude and latitude to the map's own units (a plain equirectangular projection, squeezed east–west by the
// cosine of a middle latitude so the Middle East keeps its shape), and the camera to an SVG transform over a 1600 × 900 picture.

export const VIEW_W = 1600;
export const VIEW_H = 900;
const K = 40; // map units per degree of latitude
const COS = Math.cos((28 * Math.PI) / 180);

export const project = ([lon, lat]: LonLat): [number, number] => [lon * K * COS, -lat * K];

/** an SVG path through the points (closed for a shape, open for a river) */
export function pathOf(points: readonly LonLat[], closed = true): string {
  const d = points.map((p, i) => {
    const [x, y] = project(p);
    return `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
  });
  return d.join("") + (closed ? "Z" : "");
}

/** how much the map is enlarged on screen for this camera */
export const scaleOf = (c: Camera) => VIEW_W / (c.span * K * COS);

export function transformOf(c: Camera): string {
  const [x, y] = project(c.center);
  const s = scaleOf(c);
  return `translate(${VIEW_W / 2} ${VIEW_H / 2}) scale(${s.toFixed(5)}) translate(${(-x).toFixed(2)} ${(-y).toFixed(2)})`;
}

/** the outlines of a shape (one outline, or a list of them) */
export const ringsOf = (shape: Shape): readonly (readonly LonLat[])[] =>
  shape.length > 0 && Array.isArray(shape[0][0]) ? (shape as readonly (readonly LonLat[])[]) : [shape as readonly LonLat[]];

/** an SVG path through every outline of a shape */
export const shapePath = (shape: Shape) => ringsOf(shape).map((r) => pathOf(r)).join("");

/** the radius, in map units, that covers the whole shape when grown from `from` */
export function reachOf(from: LonLat, shape: Shape): number {
  const [fx, fy] = project(from);
  let r = 0;
  for (const ring of ringsOf(shape))
    for (const p of ring) {
      const [x, y] = project(p);
      r = Math.max(r, Math.hypot(x - fx, y - fy));
    }
  return r * 1.05;
}

/** the points of a map line in the map's units; a two-point line with a `bend` becomes an arc */
export function linePoints(points: readonly LonLat[], bend = 0): [number, number][] {
  const pts = points.map(project);
  if (pts.length !== 2 || !bend) return pts;
  const [[ax, ay], [bx, by]] = pts;
  // a quadratic curve pulled sideways: its control point is twice as far out as the curve's middle ends up
  const cx = (ax + bx) / 2 + bend * (ay - by) * 2;
  const cy = (ay + by) / 2 + bend * (bx - ax) * 2;
  const out: [number, number][] = [];
  for (let i = 0; i <= 32; i++) {
    const t = i / 32;
    const u = 1 - t;
    out.push([u * u * ax + 2 * u * t * cx + t * t * bx, u * u * ay + 2 * u * t * cy + t * t * by]);
  }
  return out;
}

/** the part of a line from its start to `f` (0 to 1) of its length, and the way it heads at its end (radians) */
export function partOf(pts: readonly [number, number][], f: number): { d: string; end: [number, number]; angle: number } {
  const lens = [0];
  for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const want = lens[lens.length - 1] * Math.max(0, Math.min(1, f));
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  let end = pts[0];
  let angle = pts.length > 1 ? Math.atan2(pts[1][1] - pts[0][1], pts[1][0] - pts[0][0]) : 0;
  for (let i = 1; i < pts.length; i++) {
    const [px, py] = pts[i - 1];
    const [qx, qy] = pts[i];
    angle = Math.atan2(qy - py, qx - px);
    if (lens[i] >= want) {
      const k = lens[i] === lens[i - 1] ? 0 : (want - lens[i - 1]) / (lens[i] - lens[i - 1]);
      end = [px + (qx - px) * k, py + (qy - py) * k];
      d += `L${end[0].toFixed(1)} ${end[1].toFixed(1)}`;
      return { d, end, angle };
    }
    d += `L${qx.toFixed(1)} ${qy.toFixed(1)}`;
    end = pts[i];
  }
  return { d, end, angle };
}
