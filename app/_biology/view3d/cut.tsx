"use client";
// Cells cut away: a quarter of the cell (x > 0 and z > 0, the side facing the camera) is taken off by clipping planes, and
// flat cut faces close what was cut (the cytoplasm, the nucleus, the nucleolus…), so the inside shows as in a drawing of a
// cell cut open. Also: a group fading in and out by a number computed each frame (the microscope, the lesson time).

import { useFrame } from "@react-three/fiber";
import { createContext, useContext, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import type { Vec3 } from "../core/lesson";
import { blobBump } from "./geometry";

/** the quarter taken off: a point is cut when it is on the far side of both planes (x > 0 and z > 0) */
export const CUT = [new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0), new THREE.Plane(new THREE.Vector3(0, 0, -1), 0)];
/** each cut face keeps to its half: the face in the plane x = 0 where z > 0, the face in z = 0 where x > 0 */
const KEEP: Record<Face, THREE.Plane[]> = {
  x: [new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)],
  z: [new THREE.Plane(new THREE.Vector3(1, 0, 0), 0)],
};

export type Face = "x" | "z";
export const FACES: Face[] = ["x", "z"];

/** where the cell being cut is centred in the scene (several cells side by side: each is cut through its own centre) */
export const CutOrigin = createContext<Vec3>([0, 0, 0]);

const planes = new Map<string, { cut: THREE.Plane[]; keep: Record<Face, THREE.Plane[]> }>();

/** the cut planes and the faces' planes through a centre */
function planesAt(o: Vec3) {
  const key = o.join(",");
  let p = planes.get(key);
  if (!p) {
    if (o[0] === 0 && o[1] === 0 && o[2] === 0) p = { cut: CUT, keep: KEEP };
    else
      p = {
        cut: [new THREE.Plane(new THREE.Vector3(-1, 0, 0), o[0]), new THREE.Plane(new THREE.Vector3(0, 0, -1), o[2])],
        keep: { x: [new THREE.Plane(new THREE.Vector3(0, 0, 1), -o[2])], z: [new THREE.Plane(new THREE.Vector3(1, 0, 0), -o[0])] },
      };
    planes.set(key, p);
  }
  return p;
}

function clip(root: THREE.Object3D, planes: THREE.Plane[] | null) {
  root.traverse((o) => {
    if ((o as THREE.Sprite).isSprite || o.userData.face) return;
    const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    if (!m) return;
    for (const mat of Array.isArray(m) ? m : [m]) {
      if (mat.clippingPlanes === planes) continue;
      mat.clippingPlanes = planes;
      mat.clipIntersection = true;
    }
  });
}

/** cuts everything under it (not the labels, not the cut faces) */
export function Cut({ on = true, children }: { on?: boolean; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  const cut = planesAt(useContext(CutOrigin)).cut;
  // every frame, so what appears later (a part faded in) is cut too
  useFrame(() => {
    if (ref.current) clip(ref.current, on ? cut : null);
  });
  return <group ref={ref}>{children}</group>;
}

// ── the cut faces ─────────────────────────────────────────────────────────────────────────────────────────────────

/** a point of a face's plane in the face's own flat coordinates (a shape drawn in x, y, turned into place) */
const flat = (face: Face, p: THREE.Vector3): THREE.Vector2 => (face === "x" ? new THREE.Vector2(-p.z, p.y) : new THREE.Vector2(p.x, p.y));

/** the outline of a blob (blobGeometry centred at the origin, then scaled) where a cut plane goes through it */
export function blobOutline(face: Face, r: number, amp: number, seed: number, scale: Vec3 = [1, 1, 1], n = 96): THREE.Vector2[] {
  const out: THREE.Vector2[] = [];
  const d = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    if (face === "x") d.set(0, Math.cos(a), Math.sin(a));
    else d.set(Math.cos(a), Math.sin(a), 0);
    const rad = r + amp * blobBump(d.x, d.y, d.z, seed);
    d.multiplyScalar(rad).multiply(new THREE.Vector3(...scale));
    out.push(flat(face, d));
  }
  return out;
}

/** the outline of an ellipsoid (centre, radii along x, y, z) where a cut plane goes through it, or null if it does not */
export function ellipsoidOutline(face: Face, c: Vec3, radii: Vec3, n = 72): THREE.Vector2[] | null {
  const [cx, cy, cz] = c;
  const [rx, ry, rz] = radii;
  const across = face === "x" ? cx / rx : cz / rz;
  const s2 = 1 - across * across;
  if (s2 <= 0) return null;
  const s = Math.sqrt(s2);
  const out: THREE.Vector2[] = [];
  const p = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    if (face === "x") p.set(0, cy + ry * s * Math.cos(a), cz + rz * s * Math.sin(a));
    else p.set(cx + rx * s * Math.cos(a), cy + ry * s * Math.sin(a), 0);
    out.push(flat(face, p));
  }
  return out;
}

/** an outline drawn smaller toward its middle (a ring's inner edge) */
export function shrink(pts: THREE.Vector2[], by: number): THREE.Vector2[] {
  const c = pts.reduce((a, p) => a.add(p), new THREE.Vector2()).multiplyScalar(1 / pts.length);
  return pts.map((p) => {
    const d = p.clone().sub(c);
    const L = d.length();
    return c.clone().add(d.multiplyScalar(Math.max(L - by, 0) / Math.max(L, 1e-6)));
  });
}

/** a flat shape (its texture coordinates 0 … 1 over its box) */
function shapeGeometry(outline: THREE.Vector2[], hole?: THREE.Vector2[]): THREE.ShapeGeometry {
  const sh = new THREE.Shape(outline);
  if (hole) sh.holes.push(new THREE.Path([...hole].reverse()));
  const g = new THREE.ShapeGeometry(sh, 1);
  g.computeBoundingBox();
  const b = g.boundingBox!;
  const pos = g.attributes.position as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const w = Math.max(b.max.x - b.min.x, 1e-6);
  const h = Math.max(b.max.y - b.min.y, 1e-6);
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - b.min.x) / w, (pos.getY(i) - b.min.y) / h);
  uv.needsUpdate = true;
  return g;
}

/** a cut face: the outline filled (or a ring, with `ring` its width), set in its plane a little in front (`lift`) so the
 *  faces of things inside one another draw in order */
export function CutFace({
  face,
  outline,
  ring,
  hole,
  lift = 0.01,
  material,
  role,
}: {
  face: Face;
  outline: THREE.Vector2[];
  ring?: number;
  /** an inner outline left open (a wall around what it holds) */
  hole?: THREE.Vector2[];
  lift?: number;
  /** made for this face (faceMaterial) */
  material: THREE.Material;
  /** a name the scene finds it by (userData.role) to change its colour each frame */
  role?: string;
}) {
  const g = useMemo(() => shapeGeometry(outline, hole ?? (ring ? shrink(outline, ring) : undefined)), [outline, ring, hole]);
  const keep = planesAt(useContext(CutOrigin)).keep[face];
  const ref = useRef<THREE.Mesh>(null);
  // its half of the plane, through the cell's own centre
  useLayoutEffect(() => {
    const m = ref.current?.material as THREE.Material | undefined;
    if (m) m.clippingPlanes = keep;
  }, [keep, material]);
  return (
    <mesh
      ref={ref}
      geometry={g}
      material={material}
      userData={{ face: true, role }}
      position={face === "x" ? [lift, 0, 0] : [0, 0, lift]}
      rotation={face === "x" ? [0, Math.PI / 2, 0] : [0, 0, 0]}
      renderOrder={2}
    />
  );
}

/** a material for one cut face: flat colour, see-through, drawn from both sides, kept to its half of the plane */
export function faceMaterial(face: Face, color: string, opacity: number, map?: THREE.Texture): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    clippingPlanes: KEEP[face],
    color,
    opacity,
    map: map ?? null,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

// ── fading ─────────────────────────────────────────────────────────────────────────────────────────────────────────

const shown = (o: THREE.Object3D, k: number) => {
  o.traverse((c) => {
    const m = (c as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    if (!m || (c as THREE.Sprite).isSprite) return;
    for (const mat of Array.isArray(m) ? m : [m]) {
      const u = (mat as THREE.ShaderMaterial).uniforms;
      if (u?.uFade) {
        u.uFade.value = k;
        continue;
      }
      const base = (mat.userData.fade ??= { op: mat.opacity, tr: mat.transparent }) as { op: number; tr: boolean };
      mat.opacity = base.op * k;
      mat.transparent = base.tr || k < 0.999;
    }
  });
};

/** shows what it holds as much as `k()` says (0 hidden … 1 shown), worked out every frame */
export function Fade({ k, children }: { k: () => number; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  const last = useRef(-1);
  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    const v = k();
    g.visible = v > 0.01;
    if (Math.abs(v - last.current) < 1e-3) return;
    last.current = v;
    shown(g, v);
  });
  return <group ref={ref}>{children}</group>;
}

/** every material under `root` whose object has this role (to set colours each frame) */
export function eachRole(root: THREE.Object3D | null, role: string, f: (m: THREE.MeshBasicMaterial | THREE.MeshStandardMaterial) => void) {
  root?.traverse((o) => {
    if (o.userData.role === role) f((o as THREE.Mesh).material as THREE.MeshBasicMaterial);
  });
}

/** the outline of any surface centred at the origin that keeps the cut planes (a point of the plane x = 0 stays in it,
 *  and so for z = 0): `map` takes a direction of the unit sphere to the surface */
export function surfaceOutline(face: Face, map: (d: THREE.Vector3) => THREE.Vector3, n = 96): THREE.Vector2[] {
  const out: THREE.Vector2[] = [];
  const d = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    if (face === "x") d.set(0, Math.cos(a), Math.sin(a));
    else d.set(Math.cos(a), Math.sin(a), 0);
    out.push(flat(face, map(d.clone())));
  }
  return out;
}

/** a rounded rectangle: the section of a box with rounded edges (half sizes h, centred at the origin) by a cut plane */
export function roundedRectOutline(face: Face, h: Vec3, r: number, n = 8): THREE.Vector2[] {
  const [a, b] = face === "x" ? [h[2], h[1]] : [h[0], h[1]];
  const rr = Math.min(r, a, b);
  const out: THREE.Vector2[] = [];
  const corners: [number, number, number][] = [
    [a - rr, b - rr, 0],
    [-(a - rr), b - rr, Math.PI / 2],
    [-(a - rr), -(b - rr), Math.PI],
    [a - rr, -(b - rr), (3 * Math.PI) / 2],
  ];
  for (const [cx, cy, a0] of corners)
    for (let i = 0; i <= n; i++) {
      const t = a0 + (i / n) * (Math.PI / 2);
      out.push(new THREE.Vector2(cx + rr * Math.cos(t), cy + rr * Math.sin(t)));
    }
  return out;
}
