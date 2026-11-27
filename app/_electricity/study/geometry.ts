// Electricity Lab, study of parts: solids that can be cut open. A round piece is a profile (r, y) turned around its axis;
// cut open, a quarter is taken away (the one facing the camera at the start) and the two cut faces are filled in.

import * as THREE from "three";
import { mergeGeometries, toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type Profile = [number, number][];

/** the quarter taken away by a cut, as angles of the turned profile: kept from `start`, for three quarters */
export type Cut = { start: number };
/** a piece standing up (axis y): the front-right quarter goes */
export const CUT_Y: Cut = { start: Math.PI / 2 };
/** a piece facing the camera (axis z, turned with rotation-x = π/2): the top-right quarter goes */
export const CUT_Z: Cut = { start: Math.PI };
/** a piece lying along x (turned with rotation-z = −π/2): the top-front quarter (y > 0, z > 0) goes */
export const CUT_X: Cut = { start: 0 };
export const CUTS = { x: CUT_X, y: CUT_Y, z: CUT_Z };
/** how a piece turned around y is laid along its axis */
export const AXIS_ROT: Record<"x" | "y" | "z", [number, number, number] | undefined> = {
  x: [0, 0, -Math.PI / 2],
  y: undefined,
  z: [Math.PI / 2, 0, 0],
};

/** the points of a helix along x from x0 to x1 (a coil's winding): at angle θ the point is (x, −ρ·sin θ, ρ·cos θ), the
 * way a profile turned along x is laid, so the same quarter is taken away by a cut; θ starts at θ0 */
export function helixPoints(x0: number, x1: number, rho: number, turns: number, theta0: number, perTurn = 20): [number, number, number][] {
  const n = Math.max(2, Math.round(turns * perTurn));
  return Array.from({ length: n + 1 }, (_, k) => {
    const th = theta0 + (k / n) * turns * Math.PI * 2;
    return [x0 + ((x1 - x0) * k) / n, -rho * Math.sin(th), rho * Math.cos(th)] as [number, number, number];
  });
}

/** the wire of a helix as a tube; cut open, the parts of its turns in the top-front quarter go */
export function helixGeometry(x0: number, x1: number, rho: number, turns: number, theta0: number, r: number, cut: boolean): THREE.BufferGeometry {
  return cached(`helix:${x0}:${x1}:${rho}:${turns}:${theta0}:${r}:${cut}`, () => {
    const pts = helixPoints(x0, x1, rho, turns, theta0, 24);
    const runs: [number, number, number][][] = [];
    let run: [number, number, number][] = [];
    for (const p of pts) {
      const gone = cut && p[1] > 0 && p[2] > 0;
      if (gone) {
        if (run.length > 1) runs.push(run);
        run = [];
      } else run.push(p);
    }
    if (run.length > 1) runs.push(run);
    const parts = runs.map((rp) => {
      const curve = new THREE.CatmullRomCurve3(rp.map((p) => new THREE.Vector3(...p)));
      const g = new THREE.TubeGeometry(curve, rp.length * 2, r, 8, false);
      g.deleteAttribute("uv");
      return g.index ? g.toNonIndexed() : g;
    });
    const g = mergeGeometries(parts)!;
    g.computeBoundingSphere();
    return g;
  });
}

const cache = new Map<string, THREE.BufferGeometry>();
const cached = (key: string, make: () => THREE.BufferGeometry) => {
  let g = cache.get(key);
  if (!g) {
    g = make();
    cache.set(key, g);
  }
  return g;
};

/** a ring (or a disc when rIn = 0) from y0 to y1: its profile, turned anticlockwise in (r, y) so the faces look out */
export function ringProfile(rIn: number, rOut: number, y0: number, y1: number): Profile {
  return rIn > 0
    ? [
        [rIn, y0],
        [rOut, y0],
        [rOut, y1],
        [rIn, y1],
        [rIn, y0],
      ]
    : [
        [0, y0],
        [rOut, y0],
        [rOut, y1],
        [0, y1],
      ];
}

/** the profile turned around y; cut open, three quarters of it with its two cut faces */
export function latheGeometry(profile: Profile, cut: Cut | null, segments = 64): THREE.BufferGeometry {
  return cached(`lathe:${JSON.stringify(profile)}:${cut?.start ?? "-"}:${segments}`, () => {
    const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
    const turned = new THREE.LatheGeometry(pts, cut ? Math.ceil(segments * 0.75) : segments, cut?.start ?? 0, cut ? Math.PI * 1.5 : Math.PI * 2);
    const parts: THREE.BufferGeometry[] = [turned.index ? turned.toNonIndexed() : turned];
    if (cut) {
      const shape = new THREE.Shape(pts.filter((p, i) => i === 0 || !p.equals(pts[i - 1])));
      for (const phi of [cut.start, cut.start + Math.PI * 1.5]) {
        const flat = new THREE.ShapeGeometry(shape);
        const face = flat.index ? flat.toNonIndexed() : flat;
        face.rotateY(phi - Math.PI / 2);
        // each cut face looks out of the solid: the shape's face looks the right way at the first angle, not at the last
        if (phi !== cut.start) flip(face);
        parts.push(face);
      }
    }
    for (const p of parts) p.deleteAttribute("uv");
    const g = toCreasedNormals(mergeGeometries(parts)!, Math.PI / 5);
    g.computeBoundingSphere();
    return g;
  });
}

/** turns the faces of a non-indexed geometry the other way */
function flip(g: THREE.BufferGeometry) {
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 3) {
    const x = pos.getX(i + 1),
      y = pos.getY(i + 1),
      z = pos.getZ(i + 1);
    pos.setXYZ(i + 1, pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2));
    pos.setXYZ(i + 2, x, y, z);
  }
  pos.needsUpdate = true;
}

/** many rings of one material (the layers of a rolled capacitor) as one geometry */
export function ringsGeometry(rings: [number, number, number, number][], cut: Cut | null): THREE.BufferGeometry {
  return cached(`rings:${JSON.stringify(rings)}:${cut?.start ?? "-"}`, () => {
    const g = mergeGeometries(rings.map(([a, b, y0, y1]) => latheGeometry(ringProfile(a, b, y0, y1), cut, 72)))!;
    g.computeBoundingSphere();
    return g;
  });
}

/** a box standing on y = 0 with its centre at x = z = 0; cut open, its front-right quarter (x > 0, z > 0) goes. Hollow
 * boxes keep walls of thickness `wall` (with a bottom and a lid). */
export function boxGeometry(w: number, h: number, d: number, cut: boolean, wall = 0): THREE.BufferGeometry {
  return cached(`box:${w}:${h}:${d}:${cut}:${wall}`, () => {
    // drawn in the shape's plane as (x, -z): the extrusion is turned up afterwards
    const shapeOf = (pts: [number, number][]) => new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
    const X = w / 2;
    const Z = d / 2;
    const t = wall;
    const outer: [number, number][] = cut
      ? [
          [-X, Z],
          [-X, -Z],
          [X, -Z],
          [X, 0],
          [0, 0],
          [0, Z],
        ]
      : [
          [-X, Z],
          [-X, -Z],
          [X, -Z],
          [X, Z],
        ];
    const extrude = (shape: THREE.Shape, y0: number, y1: number) => {
      const g = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false });
      g.rotateX(-Math.PI / 2);
      g.translate(0, y0, 0);
      return g.index ? g.toNonIndexed() : g;
    };
    // the walls of a hollow box: a ring around it, or, cut open, a C whose ends are the cut faces
    const walls = () => {
      if (!cut) {
        const s = shapeOf(outer);
        s.holes.push(
          new THREE.Path(
            shapeOf([
              [-X + t, Z - t],
              [-X + t, -Z + t],
              [X - t, -Z + t],
              [X - t, Z - t],
            ]).getPoints(),
          ),
        );
        return s;
      }
      return shapeOf([
        [0, Z],
        [-X, Z],
        [-X, -Z],
        [X, -Z],
        [X, 0],
        [X - t, 0],
        [X - t, -Z + t],
        [-X + t, -Z + t],
        [-X + t, Z - t],
        [0, Z - t],
      ]);
    };
    const parts =
      wall > 0 ? [extrude(walls(), t, h - t), extrude(shapeOf(outer), 0, t), extrude(shapeOf(outer), h - t, h)] : [extrude(shapeOf(outer), 0, h)];
    for (const p of parts) p.deleteAttribute("uv");
    const g = toCreasedNormals(mergeGeometries(parts)!, Math.PI / 5);
    g.computeBoundingSphere();
    return g;
  });
}

/** a wire through points (a lead), as a tube */
export function wireGeometry(points: [number, number, number][], r = 0.08): THREE.BufferGeometry {
  return cached(`wire:${JSON.stringify(points)}:${r}`, () => {
    const path = new THREE.CurvePath<THREE.Vector3>();
    const v = points.map((p) => new THREE.Vector3(...p));
    for (let i = 0; i < v.length - 1; i++) path.add(new THREE.LineCurve3(v[i], v[i + 1]));
    return new THREE.TubeGeometry(path, Math.max(8, (v.length - 1) * 12), r, 10, false);
  });
}

/** part of a turned profile, from angle `start` over `length`, with no cut faces (a stripe on a sleeve) */
export function arcGeometry(profile: Profile, start: number, length: number, segments = 24): THREE.BufferGeometry {
  return cached(`arc:${JSON.stringify(profile)}:${start}:${length}:${segments}`, () => {
    const arc = new THREE.LatheGeometry(
      profile.map(([r, y]) => new THREE.Vector2(r, y)),
      segments,
      start,
      length,
    );
    const g = arc.index ? arc.toNonIndexed() : arc;
    g.deleteAttribute("uv");
    return toCreasedNormals(g, Math.PI / 5);
  });
}

/** a corner rounded with radius `k`, from the point before it to the point after it, as points of a profile */
export function rounded(before: [number, number], corner: [number, number], after: [number, number], k: number, n = 5): Profile {
  const a = new THREE.Vector2(...before).sub(new THREE.Vector2(...corner)).normalize();
  const b = new THREE.Vector2(...after).sub(new THREE.Vector2(...corner)).normalize();
  const p0 = new THREE.Vector2(...corner).addScaledVector(a, k);
  const p1 = new THREE.Vector2(...corner).addScaledVector(b, k);
  const c = new THREE.Vector2(...corner);
  const out: Profile = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    // a quadratic curve through the corner: close to a quarter circle for a right angle
    const q = p0
      .clone()
      .multiplyScalar((1 - t) ** 2)
      .addScaledVector(c, 2 * t * (1 - t))
      .addScaledVector(p1, t * t);
    out.push([q.x, q.y]);
  }
  return out;
}
