import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { plain, shade } from "../core/shade";

// The simple shapes every style is built from: a box, a dome, a round tower, a vault. Each 1 × 1 × 1, standing on the ground.

/** a 1 × 1 × 1 box standing on the ground (y from 0 to 1) */
export const unitBox = () => {
  const g = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  g.clearGroups();
  const idx = g.index!.array;
  // BoxGeometry's faces come as +x, -x, +y, -y, +z, -z, six indices each: leave out the bottom (-y)
  g.setIndex([...idx.slice(0, 18), ...idx.slice(24)]);
  return shade(plain(g));
};

/** a dome on the ground, 1 across and 1 high */
export const unitDome = (seg = 14) => shade(plain(new THREE.SphereGeometry(0.5, seg, Math.ceil(seg / 2), 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 2, 1)), 0.8, 1.08);

/** a round tower, 1 across and 1 high, with a flat top */
export const unitTower = (seg = 10) => shade(plain(new THREE.CylinderGeometry(0.5, 0.54, 1, seg).translate(0, 0.5, 0)));

/** a vault (half a cylinder along x), 1 × 1 × 1, its springing at half height */
export function unitVault() {
  const wall = new THREE.BoxGeometry(1, 0.5, 1).translate(0, 0.25, 0);
  const roof = new THREE.CylinderGeometry(0.5, 0.5, 1, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(0, 0.5, 0);
  return shade(mergeGeometries([plain(wall), plain(roof)])!, 0.6, 1.05);
}

/** a dome for far away (fewer faces) */
export const domeFar = () => unitDome(6);
