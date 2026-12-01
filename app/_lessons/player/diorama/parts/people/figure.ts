import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { plain } from "../../core/shade";

// A person as a model-railway figure (lemo-opuscar's tilt-shift style: small colour capsules): a cloak widening to the ground (a
// burnous, a gandoura) and a round head, 1 high. The city scales it a little larger than life (about 2.2 m) so it reads from the
// helicopter's height, and colours it (the head stays lighter). Many of them are drawn as one; they cast no shadow (too small, and
// they move).

export function figure() {
  const body = plain(new THREE.CylinderGeometry(0.13, 0.22, 0.78, 6).translate(0, 0.39, 0));
  const bn = body.getAttribute("position").count;
  const bc = new Float32Array(bn * 3);
  for (let i = 0; i < bn; i++) bc.fill(0.75 + body.getAttribute("position").getY(i) * 0.3, i * 3, i * 3 + 3);
  body.setAttribute("color", new THREE.BufferAttribute(bc, 3));
  const head = plain(new THREE.IcosahedronGeometry(0.11, 0).translate(0, 0.89, 0));
  head.setAttribute("color", new THREE.BufferAttribute(new Float32Array(head.getAttribute("position").count * 3).fill(1.25), 3));
  return mergeGeometries([body, head])!;
}
