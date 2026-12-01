import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { plain, shade } from "../../core/shade";

// A stone house of the Aurès mountains (Chaoui villages, the dechras, as they stood up to the mid-20th century): dry-laid or
// mud-bound stone walls the colour of the hillside, a flat roof of beams, brushwood and beaten earth that overhangs a little, one
// low door and a small window or two. Built in tight clusters stepped down a slope, the roof of one the yard of the next. 1 × 1 × 1
// (scaled by the city: about 6–12 m wide, 4–6 m high); its door on the -x side (turn the house so that side faces downhill).

/** the house: walls, an overhanging earth roof (darker), a door and a window (dark) on its -x face */
export function stoneHouse() {
  const walls = shade(plain(new THREE.BoxGeometry(1, 0.9, 1).translate(0, 0.45, 0)), 0.66, 1.04);
  const roof = plain(new THREE.BoxGeometry(1.06, 0.1, 1.06).translate(0, 0.95, 0));
  tint(roof, 0.82);
  const door = plain(new THREE.BoxGeometry(0.02, 0.42, 0.16).translate(-0.505, 0.21, -0.12));
  tint(door, 0.22);
  const window = plain(new THREE.BoxGeometry(0.02, 0.1, 0.09).translate(-0.505, 0.6, 0.22));
  tint(window, 0.2);
  return mergeGeometries([walls, roof, door, window])!;
}

/** far away: the block alone */
export function stoneHouseFar() {
  return shade(plain(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)), 0.7, 1.0);
}

function tint(g: THREE.BufferGeometry, k: number) {
  const n = g.getAttribute("position").count;
  g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * 3).fill(k), 3));
}
