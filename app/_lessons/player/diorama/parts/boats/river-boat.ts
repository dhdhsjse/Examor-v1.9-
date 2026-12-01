import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { plain } from "../../core/shade";

/** a river boat, about 1 long: a hull and a lateen sail */
export function boat() {
  const hull = plain(new THREE.CylinderGeometry(0.5, 0.5, 1, 8, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).scale(0.22, 0.12, 1));
  hull.translate(0, 0.06, 0);
  const hp = hull.getAttribute("position");
  for (let i = 0; i < hp.count; i++) {
    const z = hp.getZ(i);
    const k = 1 - Math.pow(Math.abs(z) * 2, 3) * 0.8; // pointed at both ends
    hp.setX(i, hp.getX(i) * k);
  }
  hull.computeVertexNormals();
  hull.setAttribute("color", new THREE.BufferAttribute(new Float32Array(hp.count * 3).fill(0.42), 3));
  const sail = new THREE.BufferGeometry();
  sail.setAttribute("position", new THREE.Float32BufferAttribute([0, 0.1, -0.3, 0, 0.75, 0.15, 0, 0.1, 0.35], 3));
  sail.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  sail.setAttribute("color", new THREE.Float32BufferAttribute([1.25, 1.2, 1.1, 1.3, 1.25, 1.15, 1.2, 1.15, 1.05], 3));
  return mergeGeometries([hull, sail])!;
}
