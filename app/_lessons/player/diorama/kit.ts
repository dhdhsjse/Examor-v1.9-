import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// The pieces a diorama is built of. Everything is drawn in flat, warm colours (vertex colours: no textures on the buildings), the
// light baked in a little: the foot of every wall darker, roofs a touch lighter (a cheap stand-in for ambient occlusion), and the sun
// and its shadows on top. Unique buildings are merged into one mesh (one draw); things that repeat (houses, palms, towers) are one
// model drawn many times (instancing).

export type V2 = readonly [number, number];

/** every vertex coloured: `top` on faces looking up, the sides shading from `base` (at the foot) to 1 (at the top) */
function shade(g: THREE.BufferGeometry, base = 0.62, top = 1.06): THREE.BufferGeometry {
  g.computeBoundingBox();
  const bb = g.boundingBox!;
  const h = Math.max(1e-6, bb.max.y - bb.min.y);
  const pos = g.getAttribute("position");
  const nor = g.getAttribute("normal");
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const up = nor.getY(i);
    const k = up > 0.7 ? top : base + (1 - base) * Math.pow((pos.getY(i) - bb.min.y) / h, 0.7);
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k;
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

/** keep only what the merged meshes share */
function plain(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const n = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(n.attributes)) if (k !== "position" && k !== "normal" && k !== "color") n.deleteAttribute(k);
  return n;
}

/** a 1 × 1 × 1 box standing on the ground (y from 0 to 1) */
export const unitBox = () => {
  const g = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  g.clearGroups();
  const idx = g.index!.array;
  // BoxGeometry's faces come as +x, -x, +y, -y, +z, -z, six indices each: leave out the bottom (-y)
  g.setIndex([...idx.slice(0, 18), ...idx.slice(24)]);
  return shade(plain(g));
};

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

/** far versions: a palm as a flat star of fronds at crown height, a tree as a lump, a house as a plain box */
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
export function treeFar() {
  const g = plain(new THREE.OctahedronGeometry(0.42, 0).scale(1, 0.8, 1).translate(0, 0.55, 0));
  const n = g.getAttribute("position").count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set([0.3, 0.44, 0.22], i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  return g;
}
export const domeFar = () => unitDome(6);

/** a strip along a line (a river, a canal), `width` wide, at height `y`; uv: x across (0 to 1), y along (metres) */
export function ribbon(points: readonly V2[], width: number | ((t: number) => number), y = 0): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let along = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(points.length - 1, i + 1)];
    let dx = b[0] - a[0];
    let dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    if (i > 0) along += Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]);
    const w = (typeof width === "number" ? width : width(i / (points.length - 1))) / 2;
    pos.push(p[0] - dz * w, y, p[1] + dx * w, p[0] + dz * w, y, p[1] - dx * w);
    uv.push(0, along, 1, along);
    if (i > 0) {
      const k = i * 2;
      idx.push(k - 2, k - 1, k, k - 1, k + 1, k);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // make it face up whichever way the line runs
  const n = g.getAttribute("normal");
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  return g;
}

/** a smooth line through points (Catmull-Rom), one point every `step` metres */
export function smooth(points: readonly V2[], step = 30): V2[] {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], 0, p[1])), false, "centripetal");
  const n = Math.max(2, Math.round(curve.getLength() / step));
  return curve.getSpacedPoints(n).map((v) => [v.x, v.z] as const);
}

/** the distance from (x, z) to a line */
export function distTo(line: readonly V2[], x: number, z: number) {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1];
    const [bx, bz] = line[i];
    const dx = bx - ax;
    const dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return best;
}

/** water: ripples, the sky in it, the sun's glints, a lighter edge. Animated by `uTime` (the scene's own time, so it scrubs too) */
export function waterMaterial(sun: THREE.Vector3) {
  return new THREE.ShaderMaterial({
    fog: true,
    side: THREE.DoubleSide, // a strip faces up or down depending on which way its line runs
    // drawn over the ground, which is itself pulled forward (over the far ground under it)
    polygonOffset: true,
    polygonOffsetFactor: -6,
    polygonOffsetUnits: -6,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uSun: { value: sun.clone().normalize() },
        uDeep: { value: new THREE.Color("#3b6168") },
        uShallow: { value: new THREE.Color("#678a80") },
        uSky: { value: new THREE.Color("#b7c6c0") },
        uBank: { value: new THREE.Color("#8a7a58") },
      },
    ]),
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform vec3 uSun, uDeep, uShallow, uSky, uBank;
      varying vec2 vUv;
      varying vec3 vWorld;
      float wave(vec2 p, vec2 d, float f, float s) { return sin(dot(p, d) * f + uTime * s); }
      void main() {
        vec2 p = vWorld.xz;
        // seen from far, the small ripples and the glints would flicker (finer than a pixel): they fade with distance
        float far = smoothstep(500.0, 2600.0, length(cameraPosition - vWorld));
        // ripples: a few crossing waves, their slopes bend the normal
        vec2 g = vec2(0.0);
        g += vec2(0.8, 0.6) * cos(dot(p, vec2(0.8, 0.6)) * 0.09 + uTime * 1.1) * 0.5;
        g += vec2(-0.5, 0.9) * cos(dot(p, vec2(-0.5, 0.9)) * 0.15 + uTime * 1.7) * 0.35;
        g += vec2(0.95, -0.3) * cos(dot(p, vec2(0.95, -0.3)) * 0.31 + uTime * 2.3) * 0.2 * (1.0 - far);
        g += vec2(0.2, 1.0) * cos(dot(p, vec2(0.2, 1.0)) * 0.6 + uTime * 3.1) * 0.12 * (1.0 - far);
        vec3 n = normalize(vec3(-g.x * 0.25, 1.0, -g.y * 0.25));
        vec3 v = normalize(cameraPosition - vWorld);
        float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
        float edge = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
        vec3 col = mix(uShallow, uDeep, edge);
        col = mix(col, uSky, fres * 0.45 + 0.06);
        vec3 h = normalize(uSun + v);
        float spec = pow(max(dot(n, h), 0.0), 180.0) * 1.4 * (1.0 - far * 0.85);
        col += vec3(1.0, 0.92, 0.75) * spec;
        // the muddy margin where it meets the bank
        col = mix(uBank, col, smoothstep(0.0, 0.05, vUv.x) * smoothstep(1.0, 0.95, vUv.x));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}
