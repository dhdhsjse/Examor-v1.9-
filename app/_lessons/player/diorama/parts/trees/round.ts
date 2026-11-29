import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { plain } from "../../core/shade";

/** a round tree, about 1 high (a crown on a short trunk) */
export function roundTree() {
  const crown = plain(new THREE.IcosahedronGeometry(0.42, 0).scale(1, 0.85, 1).translate(0, 0.6, 0));
  const cp = crown.getAttribute("position");
  const cc = new Float32Array(cp.count * 3);
  for (let i = 0; i < cp.count; i++) {
    const k = 0.7 + (cp.getY(i) - 0.25) * 0.5;
    cc.set([0.36 * k, 0.5 * k, 0.26 * k], i * 3);
  }
  crown.setAttribute("color", new THREE.BufferAttribute(cc, 3));
  const trunk = plain(new THREE.CylinderGeometry(0.04, 0.06, 0.3, 4, 1, true).translate(0, 0.15, 0));
  const tc = new Float32Array(trunk.getAttribute("position").count * 3).fill(0.4);
  trunk.setAttribute("color", new THREE.BufferAttribute(tc, 3));
  return mergeGeometries([crown, trunk])!;
}

/** far away: a lump */
export function treeFar() {
  const g = plain(new THREE.OctahedronGeometry(0.42, 0).scale(1, 0.8, 1).translate(0, 0.55, 0));
  const n = g.getAttribute("position").count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set([0.3, 0.44, 0.22], i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  return g;
}
