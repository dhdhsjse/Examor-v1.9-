import type { Camera, LonLat } from "./types";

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

/** the radius, in map units, that covers the whole shape when grown from `from` */
export function reachOf(from: LonLat, shape: readonly LonLat[]): number {
  const [fx, fy] = project(from);
  let r = 0;
  for (const p of shape) {
    const [x, y] = project(p);
    r = Math.max(r, Math.hypot(x - fx, y - fy));
  }
  return r * 1.05;
}
