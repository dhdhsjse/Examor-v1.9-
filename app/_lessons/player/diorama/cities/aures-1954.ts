import * as THREE from "three";
import { rng } from "../../clouds";
import { ribbon, smooth, type V2 } from "../core/lines";
import { Builder, Many, place, type Lod } from "../core/place";
import { stoneHouse, stoneHouseFar } from "../parts/houses/stone";
import { figure } from "../parts/people/figure";
import { roundTree, treeFar } from "../parts/trees/round";
import { pine, pineFar } from "../parts/trees/pine";
import { waterMaterial } from "../parts/water/river";
import type { Light, Model } from "./baghdad-762";

// The Aurès on the evening of 31 October 1954: Dechra Ouled Moussa (Ighzer Amokrane, near Ichmoul and Arris), the Chaoui village
// where Mostefa Ben Boulaïd's men gathered and the weapons were handed out to the groups before midnight. A village of flat-roofed
// stone houses stepped up the west-facing slope of a valley, a fortified granary (the guelaa) above it, a threshing floor where the
// men gather, apricot orchards on the terraces, a stream (a branch of the Oued Abiod) in a gorge of layered rock below, pines and
// junipers on the dry mountains all round. The low sun of late afternoon, from the south-west.
// Schematic, not a survey: the lie of the land is the region's (a village above a gorge, mountains to 2,000 m), not this valley's.
//
// Units are metres; x runs east, z south; the village's centre is at 0 and at height 0 (the stream about 150 m below it, the ridges
// up to 600 m above). Built once (well under a second), then kept.

const TAU = Math.PI * 2;
const NEAR = 3000; // the detailed ground: 6 km square
const FAR = 16000;
const GRID = 256; // the detailed ground's cells a side (23 m)
const BED = -210; // the stream's bed

// late afternoon: a low, warm sun from the south-south-west (cheated round to the south, so both sides of the valley catch it; the
// camera mostly looks east, the sun behind its right shoulder); the valley's air hazy gold
const SUN_AZ = (186 * Math.PI) / 180;
const SUN_EL = (29 * Math.PI) / 180;
const SUN = new THREE.Vector3(Math.sin(SUN_AZ) * Math.cos(SUN_EL), Math.sin(SUN_EL), -Math.cos(SUN_AZ) * Math.cos(SUN_EL));
const LIGHT: Light = { sun: SUN, sunColor: "#ffd29c", sunIntensity: 3.2, sky: "#c4cbd4", ground: "#93785a", fill: 1.4, haze: "#d9c8ab", top: "#7a95bd" };

// the places (labels look at them)
const SQUARE: V2 = [-40, 34]; // the threshing floor, at the foot of the village
const GUELAA: V2 = [168, -96]; // the granary, on a spur above it
const VILLAGE = { rx: 175, rz: 235 }; // the village's half-sizes (an ellipse, longer along the slope's contour)

// ---- the land ----

function noise(seed: number) {
  const h = (x: number, y: number) => {
    let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const n2 = (x: number, y: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const a = h(xi, yi);
    const b = h(xi + 1, yi);
    const c = h(xi, yi + 1);
    const d = h(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  return (x: number, y: number) => (n2(x, y) + 0.5 * n2(x * 2.03, y * 2.03) + 0.25 * n2(x * 4.1, y * 4.1)) / 1.75;
}
const N1 = noise(54);
const N2 = noise(1954);
const N3 = noise(11);
const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** the stream's centre at `z` (it runs north–south, west of the village) */
const streamX = (z: number) => -430 + 150 * Math.sin((z + 300) / 950) + 55 * Math.sin(z / 330);
const STREAM = smooth(
  Array.from({ length: 81 }, (_, i): V2 => {
    const z = -FAR + (i / 80) * 2 * FAR;
    return [streamX(z), z];
  }),
  40,
);

/** the ground's height, before the village's terrace (see `height`) */
function raw(x: number, z: number) {
  const d = x - streamX(z); // across the valley: + east (the village's side), − west
  const g = Math.abs(d);
  // the gorge: a flat bed, walls of layered rock, then the slopes, then the mountains on either side
  let h = BED + 175 * smoothstep(30, 150, g) + 0.36 * Math.max(0, g - 150);
  h += 520 * smoothstep(800, 3000, d) + 420 * smoothstep(600, 2600, -d);
  // ridges and gullies, none on the bed
  const rough = smoothstep(32, 170, g);
  h += rough * (210 * (N1(x / 900, z / 900) - 0.5) + 55 * (N2(x / 240, z / 240) - 0.5) + 10 * (N3(x / 60, z / 60) - 0.5));
  // far away the land evens out into rolling mountains (no detail is seen there)
  return h;
}
const RAW0 = raw(0, 0);
/** the ground's height at (x, z): the village's terrace eased in (a gentle slope down to the west) */
export function height(x: number, z: number) {
  const h = raw(x, z) - RAW0;
  const w = 1 - smoothstep(0.75, 1.25, Math.hypot(x / (VILLAGE.rx + 60), z / (VILLAGE.rz + 60)));
  const terrace = 0.24 * x + 4 * (N3(x / 80, z / 80) - 0.5);
  return h + (terrace - h) * w;
}
/** the slope (rise over run) at (x, z) of the ground `h` */
function slopeOf(h: (x: number, z: number) => number, x: number, z: number, e = 12) {
  return Math.hypot(h(x + e, z) - h(x - e, z), h(x, z + e) - h(x, z - e)) / (2 * e);
}

// ---- the ground: painted once in a canvas, in steps (PERFORMANCE.md, rule 4) ----

function* paintGround(c: HTMLCanvasElement, half: number, fine: boolean, heights: (x: number, z: number) => number) {
  const N = c.width;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  let shapes = 0;
  const STEP = 6000;
  const r = rng(fine ? 31 : 32);
  const s = N / (2 * half);
  g.setTransform(s, 0, 0, s, N / 2, N / 2); // world metres from here on

  // the land by its slope and height: dry grass and earth on the gentle slopes, grey rock on the steep, darker scrub up high
  const cells = fine ? 384 : 160;
  const cs = (2 * half) / cells;
  for (let i = 0; i < cells; i++)
    for (let j = 0; j < cells; j++) {
      if (++shapes % STEP === 0) yield;
      const x = -half + (i + 0.5) * cs;
      const z = -half + (j + 0.5) * cs;
      const h = heights(x, z);
      const sl = Math.hypot(heights(x + cs, z) - heights(x - cs, z), heights(x, z + cs) - heights(x, z - cs)) / (2 * cs);
      const rock = smoothstep(0.38, 0.85, sl);
      const high = smoothstep(150, 520, h);
      const n = N2(x / 300, z / 300);
      // grass/earth (ochre) → rock (grey-brown); higher up, the dark of the scrub
      // dry grass and earth (pale straw), limestone (grey), the olive of the scrub high up
      const R = 178 - rock * 22 - high * 52 + (n - 0.5) * 24;
      const G = 163 - rock * 18 - high * 40 + (n - 0.5) * 22;
      const B = 128 - rock * 0 - high * 40 + (n - 0.5) * 16;
      g.fillStyle = `rgb(${R | 0},${G | 0},${B | 0})`;
      g.fillRect(x - cs / 2 - 0.5, z - cs / 2 - 0.5, cs + 1, cs + 1);
    }

  // mottling: patches of lighter earth and darker scrub
  for (let i = 0; i < (fine ? 40000 : 12000); i++) {
    if (++shapes % STEP === 0) yield;
    const x = (r() * 2 - 1) * half;
    const z = (r() * 2 - 1) * half;
    const dark = r() < 0.55;
    g.fillStyle = dark ? "rgba(86,90,60,0.24)" : "rgba(206,196,170,0.2)";
    const rad = (fine ? 3 : 40) + r() * (fine ? 16 : 160);
    g.beginPath();
    g.ellipse(x, z, rad, rad * (0.4 + r() * 0.6), r() * 3, 0, TAU);
    g.fill();
  }

  // the gorge's walls: bands of layered rock along the stream (the Rhoufi's strata), and the pale gravel of its bed
  const along = (off: number, w: number, color: string) => {
    g.strokeStyle = color;
    g.lineWidth = w;
    g.lineJoin = "round";
    g.beginPath();
    STREAM.forEach(([x, z], i) => (i ? g.lineTo(x + off, z) : g.moveTo(x + off, z)));
    g.stroke();
  };
  for (const side of [-1, 1])
    for (let k = 0; k < 12; k++) {
      const off = side * (34 + k * 9 + r() * 4);
      along(off, 1.2 + r() * 2, k % 2 ? "rgba(110,96,82,0.3)" : "rgba(214,200,176,0.28)");
    }
  along(0, 44, "#cdbd9c");
  along(0, 30, "#b9a886");
  if (!fine) along(0, 18, "#5d8a86"); // far away the water is only painted

  // terraced fields and orchards on the gentle ground near the stream and the village: strips along the contour
  if (fine) {
    const FIELD = ["#9d9a58", "#b3a564", "#8a8f4e", "#c2ab6c", "#a49255", "#7e8a4a"];
    for (let k = 0; k < 2600; k++) {
      if (++shapes % 200 === 0) yield;
      const z = (r() * 2 - 1) * 2600;
      const d = 130 + r() * 900;
      const x = streamX(z) + d * (r() < 0.75 ? 1 : -1);
      if (Math.hypot(x / (VILLAGE.rx + 20), z / (VILLAGE.rz + 20)) < 1) continue;
      if (slopeOf(heights, x, z) > 0.42 || heights(x, z) > 260) continue;
      const w = 18 + r() * 40;
      const len = 40 + r() * 110;
      g.save();
      g.translate(x, z);
      g.rotate((r() - 0.5) * 0.25);
      g.fillStyle = FIELD[Math.floor(r() * FIELD.length)];
      g.globalAlpha = 0.45;
      g.fillRect(-w / 2, -len / 2, w, len);
      // the terrace's dry-stone edge
      g.globalAlpha = 0.5;
      g.fillStyle = "#6f5d45";
      g.fillRect(-w / 2 - 1.2, -len / 2, 1.4, len);
      g.restore();
    }
    g.globalAlpha = 1;
  }

  // the village's ground: beaten earth, its alleys, and the threshing floor
  if (fine) {
    for (let k = 0; k < 9000; k++) {
      if (++shapes % STEP === 0) yield;
      const a = r() * TAU;
      // a ragged edge: the village's ground thins out into the hillside
      const q = Math.sqrt(r()) * (0.85 + 0.45 * N3(Math.sin(a) * 3 + 7, Math.cos(a) * 3));
      const x = Math.sin(a) * q * VILLAGE.rx;
      const z = Math.cos(a) * q * VILLAGE.rz;
      g.fillStyle = r() < 0.5 ? "rgba(176,156,122,0.3)" : "rgba(150,132,104,0.26)";
      g.fillRect(x, z, 5 + r() * 6, 5 + r() * 6);
    }
    g.fillStyle = "#d3bf96";
    g.beginPath();
    g.ellipse(SQUARE[0], SQUARE[1], 24, 20, 0, 0, TAU);
    g.fill();
    g.strokeStyle = "rgba(120,100,70,0.6)";
    g.lineWidth = 1.5;
    g.stroke();
  }

  // the paths: from the village down to the stream and along it, and up to the passes
  g.lineCap = "round";
  g.lineJoin = "round";
  for (const path of PATHS) {
    g.strokeStyle = fine ? "rgba(224,206,166,0.9)" : "rgba(224,206,166,0.6)";
    g.lineWidth = fine ? 3.2 : 18;
    g.beginPath();
    path.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
    g.stroke();
  }
}

// the trails the groups leave by: down from the threshing floor in bends to the stream, then along the valley; and one up east
const TRAIL_DOWN = smooth(
  [
    SQUARE,
    [-110, 60],
    [-150, 20],
    [-230, 70],
    [-290, 40],
    [streamX(90) + 30, 90],
    [streamX(400) + 24, 400],
    [streamX(900) + 30, 900],
    [streamX(1800) + 34, 1800],
    [streamX(2900) + 30, 2900],
  ],
  8,
);
const TRAIL_NORTH = smooth([[streamX(90) + 30, 90], [streamX(-500) + 28, -500], [streamX(-1400) + 32, -1400], [streamX(-2900) + 30, -2900]], 10);
const TRAIL_EAST = smooth([GUELAA, [320, -150], [520, -60], [800, -220], [1200, -120], [1700, -260], [2400, -200], [2950, -320]], 10);
const PATHS = [TRAIL_DOWN, TRAIL_NORTH, TRAIL_EAST];

// ---- the model ----

export function buildAures(): Model {
  const root = new THREE.Group();
  const r = rng(1954);
  const textures: THREE.Texture[] = [];
  const later: (() => void)[] = [];
  const solid = new THREE.MeshLambertMaterial({ vertexColors: true });
  const leafy = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });

  // the detailed ground's heights, on its grid (the mesh's points; the painter reads them too)
  const n = GRID + 1;
  const cell = (2 * NEAR) / GRID;
  const H = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) H[j * n + i] = height(-NEAR + i * cell, -NEAR + j * cell);
  /** the height from the grid (bilinear): what the mesh shows, so things stand on it exactly */
  const at = (x: number, z: number) => {
    const fx = Math.max(0, Math.min(GRID - 1e-6, (x + NEAR) / cell));
    const fz = Math.max(0, Math.min(GRID - 1e-6, (z + NEAR) / cell));
    const i = Math.floor(fx);
    const j = Math.floor(fz);
    const u = fx - i;
    const v = fz - j;
    const a = H[j * n + i];
    const b = H[j * n + i + 1];
    const c = H[(j + 1) * n + i];
    const d = H[(j + 1) * n + i + 1];
    // the grid's triangles (as the mesh splits each cell)
    return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  };
  const ground = (x: number, z: number) => (Math.abs(x) < NEAR && Math.abs(z) < NEAR ? at(x, z) : height(x, z));

  /** a ground texture, painted later (one step of `later`) */
  const tex = (N: number, half: number, fine: boolean, anisotropy: number) => {
    const c = document.createElement("canvas");
    c.width = c.height = N;
    const t = new THREE.CanvasTexture(c);
    const paint = paintGround(c, half, fine, ground);
    const next = () => {
      if (!paint.next().done) later.unshift(next);
      else t.needsUpdate = true;
    };
    later.push(next);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = anisotropy;
    textures.push(t);
    return t;
  };

  // the near ground: the grid, lit by its own slopes (its own shadows on itself, with a sun this low, were acne and a dark valley)
  const nearGeo = new THREE.PlaneGeometry(2 * NEAR, 2 * NEAR, GRID, GRID).rotateX(-Math.PI / 2);
  const np = nearGeo.getAttribute("position");
  for (let k = 0; k < np.count; k++) {
    const i = Math.round((np.getX(k) + NEAR) / cell);
    const j = Math.round((np.getZ(k) + NEAR) / cell);
    np.setY(k, H[j * n + i]);
  }
  nearGeo.computeVertexNormals();
  const near = new THREE.Mesh(nearGeo, new THREE.MeshLambertMaterial({ map: tex(4096, NEAR, true, 2) }));
  near.name = "ground";
  near.renderOrder = 0.5;
  near.receiveShadow = true;
  near.castShadow = false;
  root.add(near);
  // the far ground: coarse, with a hole where the near one is (PERFORMANCE.md, rule 2); a little lower, so the seam never shows
  const far = new THREE.Mesh(farGround(), new THREE.MeshLambertMaterial({ map: tex(1024, FAR, false, 1) }));
  far.name = "ground";
  far.renderOrder = 0.5;
  far.position.y = -3;
  root.add(far);

  // the stream: water on its bed, through the near ground
  const water = waterMaterial(SUN);
  water.uniforms.uDeep.value.set("#3f6a6c");
  water.uniforms.uShallow.value.set("#7fa596");
  const wm = new THREE.Mesh(ribbon(STREAM.filter(([, z]) => Math.abs(z) < NEAR - 30), (t) => 18 + 6 * Math.sin(t * 40), BED - RAW0 + 2.2), water);
  wm.name = "water";
  wm.renderOrder = 1;
  root.add(wm);

  const anchors: Record<string, THREE.Vector3> = {};
  const lods: Lod[] = [];

  // ---- the village ----
  const houses = new Many("houses", stoneHouse(), stoneHouseFar());
  const STONE = ["#c4ae90", "#b8a183", "#cdb898", "#ab9478", "#bfa98b", "#d2bea0", "#b09a7e"];
  const occupied: [number, number, number][] = [];
  const free = (x: number, z: number, rad: number) => occupied.every(([ox, oz, or]) => Math.hypot(x - ox, z - oz) > or + rad);
  occupied.push([SQUARE[0], SQUARE[1], 26], [GUELAA[0], GUELAA[1], 26]);
  // rows along the contour (north–south), stepping up to the east; lanes between every few rows and along the slope
  for (let gx = -VILLAGE.rx; gx <= VILLAGE.rx; gx += 12.5)
    for (let gz = -VILLAGE.rz; gz <= VILLAGE.rz; gz += 11) {
      const q = Math.hypot(gx / VILLAGE.rx, gz / VILLAGE.rz);
      if (q > 1 || r() > 1.15 - q * 0.6) continue;
      if (Math.round(gx / 12.5) % 4 === 0 || Math.round(gz / 11) % 6 === 0) continue; // lanes
      const x = gx + (r() - 0.5) * 3;
      const z = gz + (r() - 0.5) * 3;
      const w = 8 + r() * 4;
      const d = 7 + r() * 4;
      if (!free(x, z, Math.max(w, d) * 0.45)) continue;
      const lo = Math.min(at(x - w / 2, z), at(x + w / 2, z), at(x, z - d / 2), at(x, z + d / 2));
      const hi = Math.max(at(x - w / 2, z), at(x + w / 2, z));
      const h = 3.6 + r() * 2.2 + (hi - lo); // on the slope: the downhill side stands taller on its footing
      const rot = (r() - 0.5) * 0.18; // the door (-x) faces downhill, west
      houses.push(place(x, z, w, h, d, rot, lo - 0.4), STONE[Math.floor(r() * STONE.length)]);
      occupied.push([x, z, Math.max(w, d) * 0.45]);
      // some have an upper room at the back
      if (r() < 0.22) houses.push(place(x + w * 0.2, z, w * 0.5, 3.2, d * 0.7, rot, lo - 0.4 + h - 0.3), STONE[Math.floor(r() * STONE.length)]);
    }
  houses.meshes(solid, root, lods, true, 2);
  anchors.dechra = new THREE.Vector3(30, at(30, -40) + 24, -40);

  // the guelaa: the granary-fortress on its spur, storeys of cells in stone, stepped back
  const B = new Builder();
  const gy = at(GUELAA[0], GUELAA[1]);
  for (let k = 0; k < 4; k++) {
    const s = 1 - k * 0.12;
    B.box(GUELAA[0], GUELAA[1], 30 * s, 22 * s, 4.2, k % 2 ? "#a48b6e" : "#9a8266", 0.15, gy - 3 + k * 4.2);
  }
  // its cells' openings: rows of dark slots on the west face
  for (let k = 0; k < 4; k++)
    for (let c = -3; c <= 3; c++) {
      const s = 1 - k * 0.12;
      const x = GUELAA[0] - 15 * s - 0.2;
      B.box(x + Math.sin(0.15) * c * 3, GUELAA[1] + c * 2.6 * s, 0.5, 1.2, 1.4, "#3a3028", 0.15, gy - 1.6 + k * 4.2);
    }
  // dry-stone terrace walls round the threshing floor, and its low parapet
  for (let a = 0; a < TAU; a += TAU / 40) B.box(SQUARE[0] + Math.sin(a) * 25, SQUARE[1] + Math.cos(a) * 21, 3.6, 1.2, 1.1, "#8d7962", -a, at(SQUARE[0] + Math.sin(a) * 25, SQUARE[1] + Math.cos(a) * 21) - 0.3);
  // the weapons: crates and bundles on the threshing floor
  const sy = at(SQUARE[0], SQUARE[1]);
  for (let k = 0; k < 9; k++) B.box(SQUARE[0] - 6 + (k % 3) * 2.6, SQUARE[1] - 3 + Math.floor(k / 3) * 2.2, 1.9, 1.1, 0.9, k % 2 ? "#5a4632" : "#6b5236", 0.3, sy);
  const walls = new THREE.Mesh(B.geometry(), solid);
  walls.name = "guelaa and walls";
  walls.castShadow = true;
  walls.receiveShadow = true;
  root.add(walls);
  anchors.guelaa = new THREE.Vector3(GUELAA[0], gy + 22, GUELAA[1]);
  anchors.square = new THREE.Vector3(SQUARE[0], sy + 8, SQUARE[1]);

  // ---- trees: apricots and walnuts on the terraces and round the village, pines and junipers on the slopes ----
  const orchard = new Many("orchards", roundTree(), treeFar());
  const pines = new Many("pines", pine(), pineFar());
  let tries = 0;
  while (orchard.count < 2600 && tries++ < 40000) {
    const z = (r() * 2 - 1) * 2700;
    const x = streamX(z) + (40 + r() * 950) * (r() < 0.72 ? 1 : -1);
    const q = Math.hypot(x / VILLAGE.rx, z / VILLAGE.rz);
    if (q < 0.85) continue;
    if (q > 1.6 && N1(x / 260 + 4, z / 260) < 0.5) continue; // in groves
    const y = ground(x, z);
    if (y > 230 || slopeOf(ground, x, z) > 0.45) continue;
    if (!free(x, z, 3)) continue;
    const s = 7 + r() * 4;
    orchard.push(place(x, z, s, s * 0.9, s, r() * TAU, y - 0.3), new THREE.Color().setHSL(0.19 + r() * 0.05, 0.28, 0.36 + r() * 0.1).multiplyScalar(1.7));
  }
  tries = 0;
  while (pines.count < 9000 && tries++ < 90000) {
    const x = (r() * 2 - 1) * NEAR * 0.98;
    const z = (r() * 2 - 1) * NEAR * 0.98;
    const y = ground(x, z);
    const g = Math.abs(x - streamX(z));
    if (g < 60 || Math.hypot(x / VILLAGE.rx, z / VILLAGE.rz) < 1.4) continue;
    const want = (0.2 + smoothstep(0, 320, y)) * (0.25 + N2(x / 420, z / 420)) - slopeOf(ground, x, z) * 0.2;
    if (r() > want) continue;
    const s = 7 + r() * 6;
    pines.push(place(x, z, s * 0.8, s, s * 0.8, r() * TAU, y - 0.4), new THREE.Color().setHSL(0.24 + r() * 0.06, 0.3, 0.3 + r() * 0.1).multiplyScalar(2.3));
  }
  orchard.meshes(leafy, root, lods, true, 2);
  pines.meshes(leafy, root, lods, true, 1.5);
  anchors.orchards = new THREE.Vector3(streamX(500) + 300, ground(streamX(500) + 300, 500) + 10, 500);
  const gz = 360;
  anchors.gorge = new THREE.Vector3(streamX(gz), BED - RAW0 + 30, gz);

  // ---- the people ----
  const body = figure();
  const CLOAK = ["#e6dccb", "#6b5a48", "#8a7560", "#504a40", "#b8a88e", "#7d6a52", "#d8cdb8"];
  // gathered on the threshing floor, round the crates
  const crowd = new Many("people", body);
  for (let k = 0; k < 70; k++) {
    const a = r() * TAU;
    const q = 5 + Math.sqrt(r()) * 15;
    const x = SQUARE[0] + Math.sin(a) * q;
    const z = SQUARE[1] + Math.cos(a) * q * 0.85;
    crowd.push(place(x, z, 2.3, 2.3, 2.3, r() * TAU, at(x, z)), CLOAK[Math.floor(r() * CLOAK.length)]);
  }
  crowd.meshes(solid, root, lods, false);

  // the groups leaving: files of men walking the trails (time-lapse: they step on at 8 a second, like the style's wind-up toys)
  const trails = [TRAIL_DOWN, TRAIL_EAST, TRAIL_NORTH];
  const lens = trails.map((t) => cumulative(t));
  const GROUPS = [
    { trail: 0, start: 40, n: 11 },
    { trail: 0, start: 520, n: 10 },
    { trail: 1, start: 30, n: 9 },
    { trail: 2, start: 200, n: 10 },
    { trail: 0, start: 1300, n: 9 },
  ];
  const walkers = GROUPS.flatMap((grp) => Array.from({ length: grp.n }, (_, k) => ({ ...grp, k, color: CLOAK[Math.floor(r() * CLOAK.length)] })));
  const walking = new THREE.InstancedMesh(body, solid, walkers.length);
  walking.name = "people walking";
  walking.castShadow = false; // what moves casts no shadow (PERFORMANCE.md, rule 6)
  walking.frustumCulled = false;
  walkers.forEach((w, i) => walking.setColorAt(i, new THREE.Color(w.color)));
  root.add(walking);
  anchors.trail = new THREE.Vector3(-230, at(-230, 70) + 10, 70);

  // a flock coming home: sheep and goats on the slope below the village
  const flock = Array.from({ length: 60 }, () => ({ x: -150 - r() * 90, z: 140 + r() * 120, ph: r() * TAU }));
  const sheep = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 6, 4).scale(1.4, 0.8, 0.9), new THREE.MeshLambertMaterial({ color: "#e8e0cf" }), flock.length);
  sheep.name = "flock";
  sheep.castShadow = false;
  sheep.frustumCulled = false;
  root.add(sheep);

  // kites circling over the gorge in the warm air
  const BIRDS = 14;
  const wing = new THREE.BufferGeometry();
  wing.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, -0.3, -1, 0.25, 0.2, 0, 0, 0.3, 0, 0, -0.3, 0, 0, 0.3, 1, 0.25, 0.2], 3));
  wing.computeVertexNormals();
  const birds = new THREE.InstancedMesh(wing, new THREE.MeshBasicMaterial({ color: "#3a2f26", side: THREE.DoubleSide, fog: true }), BIRDS);
  birds.frustumCulled = false;
  birds.name = "birds";
  const kites = Array.from({ length: BIRDS }, () => ({ rad: 90 + r() * 260, h: 60 + r() * 140, ph: r() * TAU, sp: (0.05 + r() * 0.05) * (r() < 0.5 ? 1 : -1), cx: -200 + (r() - 0.5) * 400, cz: (r() - 0.5) * 500 }));
  root.add(birds);

  // the evening fires: smoke from the hearths
  const smoke: THREE.Vector3[] = [];
  for (let k = 0; k < 3; k++) {
    const a = r() * TAU;
    const q = 0.2 + r() * 0.65;
    const x = Math.sin(a) * q * VILLAGE.rx;
    const z = Math.cos(a) * q * VILLAGE.rz;
    smoke.push(new THREE.Vector3(x, at(x, z) + 6, z));
  }

  const m4 = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const Y = new THREE.Vector3(0, 1, 0);
  const v3 = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const animate = (t: number) => {
    water.uniforms.uTime.value = t;
    const ts = Math.floor(t * 8) / 8; // the time-lapse's steps
    walkers.forEach((w, i) => {
      const trail = trails[w.trail];
      const L = lens[w.trail];
      const s = Math.min(L.at(-1)! - 1, w.start + ts * 7.5 - w.k * 4.2);
      const [x, z, dir] = alongLine(trail, L, Math.max(0, s));
      const bob = Math.abs(Math.sin(ts * 9 + i)) * 0.25;
      v3.set(x + Math.cos(dir) * ((w.k % 2) - 0.5) * 1.2, ground(x, z) + bob, z + Math.sin(dir) * ((w.k % 2) - 0.5) * 1.2);
      quat.setFromAxisAngle(Y, -dir);
      walking.setMatrixAt(i, m4.compose(v3, quat, sc.set(2.3, 2.3, 2.3)));
    });
    walking.instanceMatrix.needsUpdate = true;
    flock.forEach((f, i) => {
      const x = f.x + ts * 2.2 + Math.sin(ts * 0.8 + f.ph) * 1.5;
      const z = f.z - ts * 1.4 + Math.cos(ts * 0.6 + f.ph) * 1.5;
      v3.set(x, ground(x, z) + 0.4, z);
      quat.setFromAxisAngle(Y, f.ph);
      sheep.setMatrixAt(i, m4.compose(v3, quat, sc.set(1.4, 1.4, 1.4)));
    });
    sheep.instanceMatrix.needsUpdate = true;
    kites.forEach((b, i) => {
      const a = b.ph + t * b.sp * 3;
      v3.set(b.cx + Math.sin(a) * b.rad, b.h + Math.sin(t * 0.5 + i) * 8, b.cz - Math.cos(a) * b.rad);
      quat.setFromAxisAngle(Y, -(a + (b.sp > 0 ? Math.PI / 2 : -Math.PI / 2)));
      const f = 0.5 + Math.abs(Math.sin(t * 2.2 + i)) * 0.6; // they glide more than they flap
      birds.setMatrixAt(i, m4.compose(v3, quat, sc.set(4, 4 * f, 4)));
    });
    birds.instanceMatrix.needsUpdate = true;
  };
  animate(0);

  // the far versions by the distance from the camera, its height included (PERFORMANCE.md, rule 7)
  const lod = (cam: THREE.Vector3, reach: number) => {
    const r2 = reach * reach;
    let changed = false;
    for (const l of lods) {
      const d2 = (cam.x - l.at.x) ** 2 + cam.y ** 2 + (cam.z - l.at.z) ** 2;
      if (l.lo) {
        const isNear = d2 < r2;
        if (l.hi.visible !== isNear && l.hi.castShadow) changed = true;
        l.hi.visible = isNear;
        l.lo.visible = !isNear;
      }
      if (l.shadowsWithin) {
        const cast = d2 < r2 * l.shadowsWithin ** 2;
        if (l.hi.castShadow !== cast) {
          l.hi.castShadow = cast;
          changed = true;
        }
      }
    }
    return changed;
  };
  return { root, anchors, animate, lod, smoke, textures, later, light: LIGHT };

  /** the far ground: a coarse grid of the same land out to the horizon, without the near square */
  function farGround() {
    const step = 500;
    const k = (2 * FAR) / step + 1;
    const pos: number[] = [];
    const uv: number[] = [];
    for (let j = 0; j < k; j++)
      for (let i = 0; i < k; i++) {
        const x = -FAR + i * step;
        const z = -FAR + j * step;
        pos.push(x, height(x, z), z);
        uv.push((x + FAR) / (2 * FAR), (FAR - z) / (2 * FAR));
      }
    const idx: number[] = [];
    for (let j = 0; j < k - 1; j++)
      for (let i = 0; i < k - 1; i++) {
        const x0 = -FAR + i * step;
        const z0 = -FAR + j * step;
        if (x0 >= -NEAR && x0 + step <= NEAR && z0 >= -NEAR && z0 + step <= NEAR) continue; // the hole
        const a = j * k + i;
        idx.push(a, a + k, a + 1, a + 1, a + k, a + k + 1);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }
}

/** the distance along a line at each of its points */
function cumulative(line: readonly V2[]) {
  const out = [0];
  for (let i = 1; i < line.length; i++) out.push(out[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  return out;
}
/** the point `s` metres along a line, and its heading (radians, as atan2(dz, dx)) */
function alongLine(line: readonly V2[], cum: number[], s: number): [number, number, number] {
  let i = 1;
  while (i < cum.length - 1 && cum[i] < s) i++;
  const f = Math.max(0, Math.min(1, (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1)));
  const [ax, az] = line[i - 1];
  const [bx, bz] = line[i];
  return [ax + (bx - ax) * f, az + (bz - az) * f, Math.atan2(bz - az, bx - ax)];
}
