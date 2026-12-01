import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { plain } from "../../core/shade";

// A mountain conifer of North Africa: the Aleppo pine and the juniper of the Aurès slopes (the cedars higher up are close enough).
// A dark, ragged, taller-than-wide crown on a short trunk, about 1 high. Scattered on dry slopes, thicker on the north faces.

export function pine() {
  const crown = plain(new THREE.IcosahedronGeometry(0.34, 0).scale(1, 1.45, 1).translate(0, 0.6, 0));
  const cp = crown.getAttribute("position");
  const cc = new Float32Array(cp.count * 3);
  for (let i = 0; i < cp.count; i++) {
    const k = 0.62 + (cp.getY(i) - 0.15) * 0.45;
    cc.set([0.25 * k, 0.36 * k, 0.21 * k], i * 3);
  }
  crown.setAttribute("color", new THREE.BufferAttribute(cc, 3));
  const trunk = plain(new THREE.CylinderGeometry(0.035, 0.05, 0.22, 4, 1, true).translate(0, 0.11, 0));
  trunk.setAttribute("color", new THREE.BufferAttribute(new Float32Array(trunk.getAttribute("position").count * 3).fill(0.32), 3));
  return mergeGeometries([crown, trunk])!;
}

/** far away: a dark spike */
export function pineFar() {
  const g = plain(new THREE.ConeGeometry(0.3, 1, 4).translate(0, 0.5, 0));
  const n = g.getAttribute("position").count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set([0.2, 0.29, 0.17], i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  return g;
}
