import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { unitBox, unitDome, unitTower, unitVault } from "../parts/basic";

// Putting parts in the world. Unique buildings are merged into one mesh (one draw: `Builder`); things that repeat (houses, palms)
// are one model drawn many times, grouped by squares of ground so what is out of view is skipped, with a simpler far version (`Many`).

/** Unique buildings, gathered into one mesh: each part a geometry, placed, in its colour */
export class Builder {
  private parts: THREE.BufferGeometry[] = [];
  add(g: THREE.BufferGeometry, color: THREE.ColorRepresentation, m: THREE.Matrix4) {
    const c = new THREE.Color(color);
    const p = g.clone().applyMatrix4(m);
    const col = p.getAttribute("color") as THREE.BufferAttribute;
    for (let i = 0; i < col.count; i++) col.setXYZ(i, col.getX(i) * c.r, col.getY(i) * c.g, col.getZ(i) * c.b);
    this.parts.push(p);
    return this;
  }
  /** a box: centre on the ground at (x, z), size w (along x) × d (along z) × h, turned by `rot` (radians), standing at `y` */
  box(x: number, z: number, w: number, d: number, h: number, color: THREE.ColorRepresentation, rot = 0, y = 0) {
    return this.add(BOX, color, place(x, z, w, h, d, rot, y));
  }
  dome(x: number, z: number, d: number, h: number, color: THREE.ColorRepresentation, y = 0) {
    return this.add(DOME, color, place(x, z, d, h, d, 0, y));
  }
  tower(x: number, z: number, d: number, h: number, color: THREE.ColorRepresentation, y = 0) {
    return this.add(TOWER, color, place(x, z, d, h, d, 0, y));
  }
  vault(x: number, z: number, w: number, d: number, h: number, color: THREE.ColorRepresentation, rot = 0) {
    return this.add(VAULT, color, place(x, z, w, h, d, rot, 0));
  }
  geometry() {
    const g = mergeGeometries(this.parts)!;
    this.parts.forEach((p) => p.dispose());
    this.parts = [];
    return g;
  }
}
const BOX = unitBox();
const DOME = unitDome(20);
const TOWER = unitTower(14);
const VAULT = unitVault();

/** a placement: on the ground at (x, z), scaled, turned about the vertical (radians, clockwise seen from above) */
export function place(x: number, z: number, sx: number, sy: number, sz: number, rot = 0, y = 0) {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -rot), new THREE.Vector3(sx, sy, sz));
}

/** a part drawn in two versions: the full one near the camera, a simpler one far away (switched each frame by the engine) */
export interface Lod {
  hi: THREE.Object3D;
  lo: THREE.Object3D;
  at: THREE.Vector3;
}

const CHUNK = 600; // metres: copies are grouped by squares this big, so the ones out of view are skipped whole

/** many copies of one model: placements and colours given one by one, then made into instanced meshes, one per square of ground
 * (so what is out of view is not drawn), each with a simpler far version when `lo` is given */
export class Many {
  private ms: THREE.Matrix4[] = [];
  private cs: THREE.Color[] = [];
  constructor(
    private geo: THREE.BufferGeometry,
    private lo?: THREE.BufferGeometry,
  ) {}
  push(m: THREE.Matrix4, c: THREE.ColorRepresentation) {
    this.ms.push(m);
    this.cs.push(new THREE.Color(c));
  }
  get count() {
    return this.ms.length;
  }
  meshes(mat: THREE.Material, root: THREE.Object3D, lods: Lod[], shadows = true) {
    const cells = new Map<string, number[]>();
    const p = new THREE.Vector3();
    this.ms.forEach((m, i) => {
      p.setFromMatrixPosition(m);
      const k = `${Math.floor(p.x / CHUNK)},${Math.floor(p.z / CHUNK)}`;
      const list = cells.get(k);
      if (list) list.push(i);
      else cells.set(k, [i]);
    });
    const make = (geo: THREE.BufferGeometry, ids: number[]) => {
      const im = new THREE.InstancedMesh(geo, mat, ids.length);
      ids.forEach((id, j) => (im.setMatrixAt(j, this.ms[id]), im.setColorAt(j, this.cs[id])));
      im.castShadow = shadows;
      im.receiveShadow = true;
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      return im;
    };
    for (const [k, ids] of cells) {
      const hi = make(this.geo, ids);
      root.add(hi);
      if (this.lo) {
        const lo = make(this.lo, ids);
        lo.visible = false;
        root.add(lo);
        const [cx, cz] = k.split(",").map(Number);
        lods.push({ hi, lo, at: new THREE.Vector3((cx + 0.5) * CHUNK, 0, (cz + 0.5) * CHUNK) });
      }
    }
  }
}
