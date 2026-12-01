import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { plain } from "../../core/shade";

/** a date palm, about 1 high: a leaning trunk and a crown of drooping fronds (trunk brown, fronds green: the instance colour tints it) */
export function palm() {
  const trunk = plain(new THREE.CylinderGeometry(0.018, 0.03, 0.82, 4, 2, true).translate(0, 0.41, 0));
  // a slight curve in the trunk
  const tp = trunk.getAttribute("position");
  for (let i = 0; i < tp.count; i++) tp.setX(i, tp.getX(i) + Math.pow(tp.getY(i), 2) * 0.09);
  const tc = new Float32Array(tp.count * 3);
  for (let i = 0; i < tp.count; i++) {
    const k = 0.55 + tp.getY(i) * 0.4;
    tc.set([0.62 * k, 0.48 * k, 0.32 * k], i * 3);
  }
  trunk.setAttribute("color", new THREE.BufferAttribute(tc, 3));
  trunk.computeVertexNormals();

  // fronds: each a strip of two quads, arching out and down from the top
  const pos: number[] = [];
  const col: number[] = [];
  const top = new THREE.Vector3(0.06, 0.82, 0);
  const N = 7;
  for (let f = 0; f < N; f++) {
    const a = (f / N) * Math.PI * 2 + (f % 2) * 0.2;
    const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const side = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(0.05);
    const lift = f % 3 === 0 ? 0.12 : 0.04;
    const pts = [0, 0.5, 1].map((t) => top.clone().addScaledVector(dir, t * 0.36).add(new THREE.Vector3(0, lift * Math.sin(t * Math.PI) - t * t * 0.2, 0)));
    for (let s = 0; s < 2; s++) {
      const p0 = pts[s];
      const p1 = pts[s + 1];
      const w0 = s === 0 ? 0.6 : 1;
      const w1 = s === 0 ? 1 : 0.15;
      const q = [
        p0.clone().addScaledVector(side, -w0),
        p0.clone().addScaledVector(side, w0),
        p1.clone().addScaledVector(side, w1),
        p1.clone().addScaledVector(side, -w1),
      ];
      for (const i of [0, 1, 2, 0, 2, 3]) pos.push(q[i].x, q[i].y, q[i].z);
      const k = 0.85 + s * 0.15;
      for (let i = 0; i < 6; i++) col.push(0.33 * k, 0.5 * k, 0.24 * k);
    }
  }
  const fronds = new THREE.BufferGeometry();
  fronds.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  fronds.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  fronds.computeVertexNormals();
  // the fronds are lit from both sides alike (they are thin): their normals point up
  const fn = fronds.getAttribute("normal");
  for (let i = 0; i < fn.count; i++) fn.setXYZ(i, fn.getX(i) * 0.3, 1, fn.getZ(i) * 0.3);
  return mergeGeometries([trunk, fronds])!;
}

/** far away: a flat star of fronds at crown height */
export function palmFar() {
  const pos: number[] = [];
  const col: number[] = [];
  for (let f = 0; f < 4; f++) {
    const a = (f / 4) * Math.PI * 2;
    const [x, z] = [Math.cos(a) * 0.36, Math.sin(a) * 0.36];
    const [sx, sz] = [-Math.sin(a) * 0.09, Math.cos(a) * 0.09];
    pos.push(0.06, 0.82, 0, x + sx + 0.06, 0.7, z + sz, x - sx + 0.06, 0.7, z - sz);
    col.push(0.3, 0.46, 0.22, 0.36, 0.52, 0.26, 0.36, 0.52, 0.26);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(new Array(pos.length / 3).fill([0, 1, 0]).flat(), 3));
  return g;
}
