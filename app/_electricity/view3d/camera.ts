// Electricity Lab: looking at one part closely — the side it is seen from, and where the camera goes.
import * as THREE from "three";
import { type Part, rotXZ } from "../core/doc";

export type FocusView = "angle" | "front" | "back" | "left" | "right" | "top";
export const FOCUS_VIEWS: FocusView[] = ["angle", "front", "back", "left", "right", "top"];

/** the part looked at, the side it is seen from; `n` changes on each request (the same side asked again flies back to it) */
export interface Focus {
  id: string;
  view: FocusView;
  n: number;
}

/** a request to move the camera nearer (k < 1) or further (k > 1); `n` changes on each request */
export interface Zoom {
  k: number;
  n: number;
}

export interface Pose {
  pos: THREE.Vector3;
  target: THREE.Vector3;
}

/** direction from the part to the camera, in the part's own frame (front = +z), before it is turned with the part */
const SIDE: Record<FocusView, { x: number; z: number; up: number }> = {
  angle: { x: 0.55, z: 0.85, up: 0.62 },
  front: { x: 0, z: 1, up: 0.36 },
  back: { x: 0, z: -1, up: 0.36 },
  left: { x: -1, z: 0, up: 0.36 },
  right: { x: 1, z: 0, up: 0.36 },
  // not quite straight down: the orbit needs a side to turn from
  top: { x: 0, z: 0.02, up: 1 },
};

/** the box around what is drawn of a part (glow halos and other sprites left out) */
export function partBox(obj: THREE.Object3D): THREE.Box3 | null {
  obj.updateWorldMatrix(true, true);
  const box = new THREE.Box3();
  const one = new THREE.Box3();
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.visible || !m.geometry) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    one.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld);
    box.union(one);
  });
  return box.isEmpty() ? null : box;
}

/** where the camera goes to see the whole of `box` from `view`, the part turned by `rot` */
export function focusPose(box: THREE.Box3, view: FocusView, rot: Part["rot"], cam: THREE.PerspectiveCamera): Pose {
  const target = box.getCenter(new THREE.Vector3());
  const radius = Math.max(1.2, box.getSize(new THREE.Vector3()).length() / 2);
  // the narrower of the two view angles, the camera's zoom (a narrow bench zooms out) counted in
  const halfV = Math.atan(Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) / cam.zoom);
  const halfH = Math.atan(Math.tan(halfV) * cam.aspect);
  const dist = (radius / Math.sin(Math.min(halfV, halfH))) * 1.08;
  const s = SIDE[view];
  const [x, z] = rotXZ(s.x, s.z, rot);
  const dir = new THREE.Vector3(x * Math.sqrt(1 - s.up * s.up), s.up, z * Math.sqrt(1 - s.up * s.up)).normalize();
  return { target, pos: target.clone().addScaledVector(dir, dist) };
}
