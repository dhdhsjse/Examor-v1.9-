import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { plain, shade } from "../../core/shade";

// Mud-brick houses of the Middle East: flat roofs, a courtyard open to the sky. (A plain house is the basic box, parts/basic.ts.)

/** a house around a courtyard, 1 × 1 × 1: four wings (the court is open to the sky) */
export function courtHouse() {
  const w = 0.3;
  const parts = [
    new THREE.BoxGeometry(1, 1, w).translate(0, 0.5, -0.5 + w / 2),
    new THREE.BoxGeometry(1, 1, w).translate(0, 0.5, 0.5 - w / 2),
    new THREE.BoxGeometry(w, 1, 1 - 2 * w).translate(-0.5 + w / 2, 0.5, 0),
    new THREE.BoxGeometry(w, 1, 1 - 2 * w).translate(0.5 - w / 2, 0.5, 0),
  ];
  return shade(mergeGeometries(parts.map(plain))!);
}
