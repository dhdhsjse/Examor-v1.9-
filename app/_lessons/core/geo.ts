import type { Camera, LonLat, MapData, Shape } from "./types";

// The map's geometry: longitude and latitude to the map's own units (a plain equirectangular projection, squeezed east–west by the
// cosine of a middle latitude so the Middle East keeps its shape), the camera's scale onto the 1600 × 900 stage, and the painted
// world's tiles a camera needs. The drawing itself is player/mapgl.ts.

export const VIEW_W = 1600;
export const VIEW_H = 900;
const K = 40; // map units per degree of latitude
const COS = Math.cos((28 * Math.PI) / 180);

export const project = ([lon, lat]: LonLat): [number, number] => [lon * K * COS, -lat * K];

/** how much the map is enlarged on screen for this camera */
export const scaleOf = (c: Camera) => VIEW_W / (c.span * K * COS);

/** the outlines of a shape (one outline, or a list of them) */
export const ringsOf = (shape: Shape): readonly (readonly LonLat[])[] =>
  shape.length > 0 && Array.isArray(shape[0][0]) ? (shape as readonly (readonly LonLat[])[]) : [shape as readonly LonLat[]];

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

/** where a line drawn up to `f` (0 to 1) of its length ends, and the way it heads there (radians): for its arrowhead */
export function partOf(pts: readonly [number, number][], f: number): { end: [number, number]; angle: number } {
  const lens = [0];
  for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const want = lens[lens.length - 1] * Math.max(0, Math.min(1, f));
  let end = pts[0];
  let angle = pts.length > 1 ? Math.atan2(pts[1][1] - pts[0][1], pts[1][0] - pts[0][0]) : 0;
  for (let i = 1; i < pts.length; i++) {
    const [px, py] = pts[i - 1];
    const [qx, qy] = pts[i];
    angle = Math.atan2(qy - py, qx - px);
    if (lens[i] >= want) {
      const k = lens[i] === lens[i - 1] ? 0 : (want - lens[i - 1]) / (lens[i] - lens[i - 1]);
      return { end: [px + (qx - px) * k, py + (qy - py) * k], angle };
    }
    end = pts[i];
  }
  return { end, angle };
}

/** a tile of the painted world: its level, and its square in degrees */
export interface TileRef {
  key: string;
  z: number;
  west: number;
  north: number;
  deg: number;
}

type Tiles = NonNullable<MapData["tiles"]>;
const tileNames = new WeakMap<Tiles, Set<string>[]>();

/** The painted world's tiles this camera needs: for each level sharper than the one under it is enough for this zoom (it needs more
 * pixels a degree the more the camera leans back), the tiles over the part of the world in view, with room for a leaning, turning
 * camera. Coarse levels first, so the sharper tiles are drawn over them. */
export function tilesInView(tiles: Tiles, c: Camera, tilt = 0): TileRef[] {
  let have = tileNames.get(tiles);
  if (!have) tileNames.set(tiles, (have = tiles.levels.map((l) => new Set(l.tiles))));
  const needPpd = (VIEW_W / c.span) * (1 + tilt / 40);
  const room = 1.4 + tilt / 40;
  const halfLon = (c.span / 2) * room;
  const halfLat = c.span * 0.32 * room;
  const out: TileRef[] = [];
  let below = tiles.world.ppd;
  tiles.levels.forEach((l, i) => {
    if (needPpd < below * 0.9) return;
    below = l.ppd;
    const west = Math.floor((c.center[0] - halfLon + 180) / l.deg) * l.deg - 180;
    const north = Math.ceil((c.center[1] + halfLat - 90) / l.deg) * l.deg + 90;
    for (let n = Math.min(90, north); n > Math.max(-90, c.center[1] - halfLat); n -= l.deg)
      for (let w = west; w < c.center[0] + halfLon; w += l.deg) {
        const ww = ((((w + 180) % 360) + 360) % 360) - 180; // wraps round the date line
        const name = `${ww}_${n}`;
        if (have[i].has(name)) out.push({ key: `${l.z}/${name}`, z: l.z, west: w, north: n, deg: l.deg });
      }
  });
  return out;
}
