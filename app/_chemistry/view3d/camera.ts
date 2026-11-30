// Looking at one piece closely (phase 8): the side it is seen from, and where the camera goes. Like the Electricity Lab's
// (copied, not shared: the labs stay apart), with one more side for chemistry: at eye level, the camera level with a
// liquid's surface and square to the glass, the way a meniscus is read in class.

import * as THREE from "three";
import type { Body } from "../core/bodies";
import { MM } from "./geometry";

import type { FocusView } from "./focus";
export type { Focus, FocusView } from "./focus";

export interface Pose {
  pos: THREE.Vector3;
  target: THREE.Vector3;
}

/** the direction from the piece to the camera (front = +z, the viewer's side of the bench) */
const SIDE: Record<Exclude<FocusView, "level">, { x: number; z: number; up: number }> = {
  angle: { x: -0.45, z: 0.9, up: 0.5 },
  front: { x: 0, z: 1, up: 0.2 },
  back: { x: 0, z: -1, up: 0.2 },
  left: { x: -1, z: 0, up: 0.2 },
  right: { x: 1, z: 0, up: 0.2 },
  // (not quite straight down: the orbit needs a side to turn from)
  top: { x: 0, z: 0.03, up: 1 },
};

/** the box round a piece's solid bodies, world units */
export function bodiesBox(bodies: Body[]): THREE.Box3 | null {
  if (!bodies.length) return null;
  const box = new THREE.Box3();
  for (const b of bodies) {
    const [x0, x1, y0, y1, z0, z1] = b.t === "cyl" ? [b.x - b.r, b.x + b.r, b.y0, b.y1, b.z - b.r, b.z + b.r] : [b.x0, b.x1, b.y0, b.y1, b.z0, b.z1];
    box.expandByPoint(new THREE.Vector3(x0 * MM, y0 * MM, z0 * MM));
    box.expandByPoint(new THREE.Vector3(x1 * MM, y1 * MM, z1 * MM));
  }
  return box;
}

/** the distance at which a sphere of this radius fills the narrower of the camera's two view angles */
function distFor(radius: number, cam: THREE.PerspectiveCamera): number {
  const halfV = THREE.MathUtils.degToRad(cam.fov / 2);
  const halfH = Math.atan(Math.tan(halfV) * cam.aspect);
  return (radius / Math.sin(Math.min(halfV, halfH))) * 1.05;
}

/** where the camera goes to see the whole of `box` from a side */
export function focusPose(box: THREE.Box3, view: Exclude<FocusView, "level">, cam: THREE.PerspectiveCamera): Pose {
  const target = box.getCenter(new THREE.Vector3());
  const radius = Math.max(1.2, box.getSize(new THREE.Vector3()).length() / 2);
  const s = SIDE[view];
  const flat = Math.sqrt(1 - s.up * s.up);
  const dir = new THREE.Vector3(s.x * flat, s.up, s.z * flat).normalize();
  return { target, pos: target.clone().addScaledVector(dir, distFor(radius, cam)) };
}

/** at eye level: square to the glass at the height of its liquid's surface (x, y, z mm), close enough to read a few marks
 *  either side of it */
export function levelPose(x: number, y: number, z: number, cam: THREE.PerspectiveCamera): Pose {
  const target = new THREE.Vector3(x * MM, y * MM, z * MM);
  return { target, pos: target.clone().add(new THREE.Vector3(0, 0, distFor(32 * MM, cam))) };
}
