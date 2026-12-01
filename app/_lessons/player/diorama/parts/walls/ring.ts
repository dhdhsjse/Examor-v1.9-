import * as THREE from "three";
import { shade } from "../../core/shade";

/** a ring wall from angle `a0` to `a1` (radians, clockwise from north), `rIn`–`rOut` metres from the centre, `h` high */
export function ringWall(rIn: number, rOut: number, h: number, a0: number, a1: number, seg = 48): THREE.BufferGeometry {
  const pos: number[] = [];
  const at = (r: number, a: number, y: number) => [Math.sin(a) * r, y, -Math.cos(a) * r];
  const quad = (p: number[][]) => [0, 2, 1, 0, 3, 2].forEach((i) => pos.push(...p[i]));
  for (let i = 0; i < seg; i++) {
    const a = a0 + ((a1 - a0) * i) / seg;
    const b = a0 + ((a1 - a0) * (i + 1)) / seg;
    quad([at(rOut, a, 0), at(rOut, b, 0), at(rOut, b, h), at(rOut, a, h)]);
    quad([at(rIn, b, 0), at(rIn, a, 0), at(rIn, a, h), at(rIn, b, h)]);
    quad([at(rOut, a, h), at(rOut, b, h), at(rIn, b, h), at(rIn, a, h)]);
  }
  // the ends (at the gates)
  quad([at(rIn, a0, 0), at(rOut, a0, 0), at(rOut, a0, h), at(rIn, a0, h)]);
  quad([at(rOut, a1, 0), at(rIn, a1, 0), at(rIn, a1, h), at(rOut, a1, h)]);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return shade(g, 0.58, 1.04);
}
