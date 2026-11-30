import * as THREE from "three";
import { rng } from "../../clouds";
import { distanceGrid } from "../core/distance";
import { ribbon, smooth, type V2 } from "../core/lines";
import { Builder, Many, place, type Lod } from "../core/place";
import { unitBox, unitDome, unitVault } from "../parts/basic";
import { boat } from "../parts/boats/river-boat";
import { courtHouse } from "../parts/houses/mudbrick";
import { palm, palmFar } from "../parts/trees/date-palm";
import { roundTree } from "../parts/trees/round";
import { ringWall } from "../parts/walls/ring";
import { waterMaterial } from "../parts/water/river";

// Baghdad, the Round City (Madinat al-Salam) of al-Mansur, as built in 762–766: a perfect circle about 2.6 km across on the west
// bank of the Tigris. From outside in: a moat, an outer wall, the great main wall with its 112 towers, a ring of houses cut into four
// by the vaulted avenues of the four gates (Khurasan to the north-east, Basra south-east, Kufa south-west, Sham north-west), an inner
// wall, and the great open court with the Palace of the Golden Gate and its green dome, the mosque beside it. Around it: palm groves
// and fields watered by canals (the Sarat, the Isa), the Karkh market quarter to the south, a bridge of boats over the Tigris.
//
// Units are metres; x runs east, z south, the city's centre at 0. Angles ("az") are clockwise from north. Built once (a second or so),
// then kept.

export interface Model {
  root: THREE.Group;
  /** named points (labels look at them) */
  anchors: Record<string, THREE.Vector3>;
  /** the living parts at scene time `t` (seconds): water, boats, birds, smoke */
  animate(t: number): void;
  /** the near/far versions, switched by the distance from the camera, height included (`reach`: metres where far begins); true when
   * what casts shadows changed (the shadow map must be redrawn) */
  lod(cam: THREE.Vector3, reach: number): boolean;
  /** smoke plumes: where they rise (the engine draws them with the clouds) */
  smoke: THREE.Vector3[];
  textures: THREE.Texture[];
  /** work that can wait until after the build (painting the ground): the engine does one step at a time, between the page's other
   * work, before it sends the textures (PERFORMANCE.md, rule 4) */
  later: (() => void)[];
  /** the model's own light (an evening, a dawn); none: the engine's midday sun (engine.ts, DAY) */
  light?: Light;
  /** data to fetch before the model can be shown (a relief's heights and pictures): the engine waits for it, in the background, before
   * it sends the textures */
  load?: () => Promise<void>;
  /** named lines on the model (a border, a route) a scene can draw as glowing lines (DIORAMA_PATHS) */
  paths?: Record<string, THREE.Vector3[]>;
  /** a credit line for the data the model shows (a relief's imagery), in a corner of the picture */
  credit?: string;
  /** how strong the tilt-shift blur is (default 1): a relief is a map, not a model on a table */
  lens?: number;
  /** the cloud layer (default: all of it): `keep` a share of it (over a relief seen from high up, a full layer hides the land), and
   * `clear` a round gap of that many metres round the centre (where the camera comes down) */
  clouds?: { keep: number; clear?: number };
}

/** the light of a model's scene: the sun's direction (towards it) and colour, the sky's fill, the haze */
export interface Light {
  sun: THREE.Vector3;
  sunColor: THREE.ColorRepresentation;
  sunIntensity: number;
  /** the hemisphere fill: from the sky, from the ground, its strength */
  sky: THREE.ColorRepresentation;
  ground: THREE.ColorRepresentation;
  fill: number;
  /** the haze at the horizon (fog and the sky's foot), and the sky overhead */
  haze: THREE.ColorRepresentation;
  top: THREE.ColorRepresentation;
}

const TAU = Math.PI * 2;
const polar = (r: number, az: number): V2 => [Math.sin(az) * r, -Math.cos(az) * r];
const GATES = { "khurasan-gate": TAU / 8, "basra-gate": (3 * TAU) / 8, "kufa-gate": (5 * TAU) / 8, "sham-gate": (7 * TAU) / 8 } as const;
const GATE_AZ = Object.values(GATES);

// the rings of the city (radii, metres)
const R = {
  moatOut: 1300,
  moatIn: 1258,
  outerWall: [1222, 1230] as const,
  mainWall: [1160, 1178] as const,
  housesOut: 1138,
  housesIn: 772,
  innerWall: [744, 752] as const,
};
const GARDEN_R = 440; // the court's gardens: how far from the centre, and how big
const GARDEN_W = 105;
const AVENUE = 30; // half-width of a gate's avenue band (no houses in it)
const CITY_HALF = 3600; // the detailed ground: 7.2 km square
const FAR_HALF = 22000;

// the waters (centre lines)
const TIGRIS = smooth(
  [
    [2900, -22000],
    [2400, -9000],
    [2600, -6000],
    [2100, -3800],
    [2350, -2200],
    [1980, -900],
    [1880, 300],
    [2220, 1600],
    [2060, 3000],
    [2500, 4400],
    [3200, 6200],
    [3900, 9000],
    [3500, 22000],
  ],
  40,
);
const TIGRIS_W = 300;
const SARAT = smooth([[-22000, 2300], [-6000, 2000], [-3000, 1750], [-1400, 1560], [0, 1580], [1300, 1520], [2000, 1560]], 30);
const ISA = smooth([[-22000, 4300], [-6000, 3900], [-2500, 3620], [0, 3480], [1400, 3300], [2050, 3150]], 30);
const CANAL_W = 26;

// ---- noise ----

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
const N1 = noise(7);
const N2 = noise(19);

/** a distance known everywhere, read from grids made the first time it is asked (a fine one over the detailed ground, a coarse one
 * out to the horizon; core/distance.ts) */
function gridded(lines: readonly (readonly V2[])[]) {
  let near: ((x: number, z: number) => number) | null = null;
  let far: ((x: number, z: number) => number) | null = null;
  return (x: number, z: number) => {
    if (Math.abs(x) < CITY_HALF && Math.abs(z) < CITY_HALF) return (near ??= distanceGrid(lines, CITY_HALF, 40))(x, z);
    return (far ??= distanceGrid(lines, FAR_HALF, 300))(x, z);
  };
}
const dRiver = gridded([TIGRIS]);
const dCanal = gridded([SARAT, ISA]);
/** how much palm grove there is at a point (0 to 1) */
function groveAt(x: number, z: number) {
  const r = Math.hypot(x, z);
  if (r < R.moatOut + 25) return 0;
  const dr = dRiver(x, z) - TIGRIS_W / 2;
  const dc = dCanal(x, z) - CANAL_W / 2;
  if (dr < 25 || dc < 10) return 0;
  const river = dr < 1100 ? 1 - dr / 1100 : 0;
  const canal = dc < 160 ? 1 - dc / 160 : 0;
  const garden = r < 1700 ? (1700 - r) / 400 : 0;
  const n = N1(x / 420, z / 420);
  return Math.max(0, Math.min(1, Math.max(river * 1.3, canal, garden * 0.6) * (n * 1.6 - 0.25)));
}
/** the Karkh quarter (south of the city, between the canals) and the smaller suburbs: how built-up a point is (0 to 1) */
function suburbAt(x: number, z: number) {
  const k = Math.max(0, 1 - Math.hypot((x - 250) / 1550, (z - 2520) / 820));
  const h = Math.max(0, 1 - Math.hypot((x + 1750) / 720, (z + 1950) / 560));
  const e = Math.max(0, 1 - Math.hypot((x - 2950) / 520, (z + 700) / 760));
  return Math.max(k * 1.4, h * 1.2, e);
}

// ---- the ground: painted once in a canvas ----

/** painted in steps (it pauses every few thousand shapes: each step is one short task; PERFORMANCE.md, rule 4), on a canvas kept in
 * the computer's memory, so each step's drawing is done in that step (drawn by the graphics card, the shapes would all be drawn at
 * once when the picture is sent: a freeze of a second or more) */
function* paintGround(c: HTMLCanvasElement, half: number, fine: boolean) {
  const N = c.width;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  let shapes = 0;
  const STEP = 6000;
  const r = rng(fine ? 3 : 4);
  const s = N / (2 * half);
  g.setTransform(s, 0, 0, s, N / 2, N / 2); // world metres from here on
  const px = 1 / s;

  // the land: dry steppe, mottled
  g.fillStyle = "#c4ab7e";
  g.fillRect(-half, -half, 2 * half, 2 * half);
  for (let i = 0; i < (fine ? 26000 : 9000); i++) {
    if (++shapes % STEP === 0) yield;
    const x = (r() * 2 - 1) * half;
    const z = (r() * 2 - 1) * half;
    const n = N2(x / 900, z / 900);
    const l = 0.82 + n * 0.3 + (r() - 0.5) * 0.08;
    g.fillStyle = `rgba(${Math.round(196 * l)},${Math.round(171 * l)},${Math.round(126 * l)},0.35)`;
    const rad = (fine ? 6 : 60) + r() * (fine ? 26 : 200);
    g.beginPath();
    g.ellipse(x, z, rad, rad * (0.5 + r() * 0.5), r() * 3, 0, TAU);
    g.fill();
  }

  // fields, where the rivers and canals water the land: parcels in a slightly turned grid
  const fw = fine ? 64 : 150;
  const fd = fine ? 42 : 100;
  const rot = 0.32;
  const ca = Math.cos(rot);
  const sa = Math.sin(rot);
  const FIELD = ["#7b8f4c", "#8b9a52", "#6d8545", "#a8a160", "#9c8a5c", "#b4a46a", "#7f9450", "#5f7a40"];
  for (let i = -half / fw - 6; i < half / fw + 6; i++)
    for (let j = -half / fd - 6; j < half / fd + 6; j++) {
      if (++shapes % STEP === 0) yield;
      const lx = i * fw;
      const lz = j * fd;
      const x = lx * ca - lz * sa;
      const z = lx * sa + lz * ca;
      if (Math.abs(x) > half + fw || Math.abs(z) > half + fd) continue;
      if (Math.hypot(x, z) < R.moatOut + 60) continue;
      const dr = dRiver(x, z) - TIGRIS_W / 2;
      const dc = dCanal(x, z) - CANAL_W / 2;
      if (dr < 20 || dc < 8) continue;
      const wet = Math.max(1 - dr / 2600, 1 - dc / 1300);
      if (wet <= 0 || N1(x / 700 + 9, z / 700) * 1.5 * wet < 0.25 + r() * 0.2) continue;
      g.save();
      g.translate(x, z);
      g.rotate(rot);
      g.fillStyle = FIELD[Math.floor(r() * FIELD.length)];
      g.globalAlpha = 0.55 + wet * 0.4;
      g.fillRect(-fw / 2 + 1.5, -fd / 2 + 1.5, fw - 3, fd - 3);
      // furrows
      if (fine && r() < 0.6) {
        g.globalAlpha = 0.12;
        g.strokeStyle = "#3d4a26";
        g.lineWidth = 1.2;
        for (let k = -fw / 2 + 4; k < fw / 2; k += 4) {
          g.beginPath();
          g.moveTo(k, -fd / 2 + 2);
          g.lineTo(k, fd / 2 - 2);
          g.stroke();
        }
      }
      g.restore();
    }
  g.globalAlpha = 1;

  // the groves' shade under the palms (and far away, where no palm is drawn, the groves themselves)
  for (let i = 0; i < (fine ? 60000 : 30000); i++) {
    if (++shapes % STEP === 0) yield;
    const x = (r() * 2 - 1) * half;
    const z = (r() * 2 - 1) * half;
    const v = groveAt(x, z);
    if (v < 0.2 || r() > v) continue;
    g.fillStyle = r() < 0.5 ? "rgba(60,82,44,0.55)" : "rgba(78,98,52,0.5)";
    const rad = fine ? 4 + r() * 6 : 30 + r() * 60;
    g.beginPath();
    g.arc(x, z, rad, 0, TAU);
    g.fill();
  }

  // banks: wet mud along the waters
  const stroke = (line: readonly V2[], w: number, color: string) => {
    g.strokeStyle = color;
    g.lineWidth = w;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.beginPath();
    line.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
    g.stroke();
  };
  stroke(TIGRIS, TIGRIS_W + 90, "rgba(140,124,88,0.6)");
  stroke(TIGRIS, TIGRIS_W + 30, "#8a7a58");
  for (const c of [SARAT, ISA]) stroke(c, CANAL_W + 16, "#8f7f5c");
  // far away the water is only painted (its ribbon stops before)
  if (!fine) {
    stroke(TIGRIS, TIGRIS_W, "#4f7f80");
    for (const c of [SARAT, ISA]) stroke(c, CANAL_W, "#557f7c");
  }

  // roads from the four gates, and along the river
  for (const az of GATE_AZ) {
    const pts: V2[] = [];
    for (let d = R.moatOut; d < 9000; d += 200) {
      const [x, z] = polar(d, az + Math.sin(d / 1300) * 0.05);
      pts.push([x, z]);
    }
    stroke(pts, fine ? 14 : 40, "rgba(222,204,160,0.95)");
  }

  // the suburbs' ground
  for (let i = 0; i < (fine ? 30000 : 8000); i++) {
    if (++shapes % STEP === 0) yield;
    const x = (r() * 2 - 1) * half;
    const z = (r() * 2 - 1) * half;
    const v = suburbAt(x, z);
    if (v <= 0 || r() > v) continue;
    g.fillStyle = "rgba(176,150,110,0.5)";
    g.fillRect(x, z, fine ? 10 : 60, fine ? 10 : 60);
  }

  if (fine) yield* paintCity(g, r, px);
}

function* paintCity(g: CanvasRenderingContext2D, r: () => number, px: number) {
  const disc = (rad: number, color: string) => {
    g.fillStyle = color;
    g.beginPath();
    g.arc(0, 0, rad, 0, TAU);
    g.fill();
  };
  disc(R.moatOut + 14, "#a08a62"); // the glacis
  disc(R.moatIn, "#bba278"); // between the walls
  disc(R.housesOut + 8, "#ad966f"); // the houses' ground (seen in the lanes)
  // the ring streets and the lanes
  g.strokeStyle = "#cdb98f";
  for (const [rad] of RING_STREETS) {
    g.lineWidth = 7;
    g.beginPath();
    g.arc(0, 0, rad, 0, TAU);
    g.stroke();
  }
  disc(R.innerWall[1] + 6, "#cfbd95");
  // the great court: pale paving, with rings of slabs
  disc(R.innerWall[0], "#dccca6");
  g.strokeStyle = "rgba(170,148,110,0.22)";
  g.lineWidth = 1.4;
  for (let rad = 40; rad < R.innerWall[0]; rad += 26) {
    g.beginPath();
    g.arc(0, 0, rad, 0, TAU);
    g.stroke();
  }
  // the gardens (their palms and pools are in the model), and paths from the palace to them
  for (const az of GATE_AZ) {
    const [x, z] = polar(GARDEN_R, az + TAU / 8);
    g.fillStyle = "#7b8f50";
    g.beginPath();
    g.arc(x, z, GARDEN_W, 0, TAU);
    g.fill();
    g.strokeStyle = "#c9b48a";
    g.lineWidth = 5;
    g.beginPath();
    g.arc(x, z, GARDEN_W + 4, 0, TAU);
    g.stroke();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + az;
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(x, z);
      g.lineTo(x + Math.sin(a) * GARDEN_W, z - Math.cos(a) * GARDEN_W);
      g.stroke();
    }
    g.strokeStyle = "#e6d8b6";
    g.lineWidth = 10;
    g.beginPath();
    g.moveTo(...polar(120, az + TAU / 8));
    g.lineTo(...polar(GARDEN_R - GARDEN_W, az + TAU / 8));
    g.stroke();
  }
  // the avenues, from gate to court
  for (const az of GATE_AZ) {
    const a = polar(R.innerWall[0] - 10, az);
    const b = polar(R.moatOut + 10, az);
    g.strokeStyle = "#d9c79e";
    g.lineWidth = AVENUE * 2 - 4;
    g.beginPath();
    g.moveTo(a[0], a[1]);
    g.lineTo(b[0], b[1]);
    g.stroke();
  }
  // grain over all of it
  for (let i = 0; i < 40000; i++) {
    if (i % 6000 === 0) yield;
    const rad = Math.sqrt(r()) * (R.moatOut + 10);
    const [x, z] = polar(rad, r() * TAU);
    g.fillStyle = r() < 0.5 ? "rgba(90,70,40,0.07)" : "rgba(255,245,220,0.07)";
    g.fillRect(x, z, 2 + r() * 5, 2 + r() * 5);
  }
  void px;
}

// the residential ring: ring streets (radius, width) and the bands of blocks between them
const RING_STREETS: [number, number][] = [];
for (let rad = R.housesIn - 6; rad <= R.housesOut + 4; rad += 46) RING_STREETS.push([rad, 7]);

// ---- the model ----

export function buildBaghdad(sun: THREE.Vector3): Model {
  const root = new THREE.Group();
  const r = rng(762);
  const textures: THREE.Texture[] = [];

  const solid = new THREE.MeshLambertMaterial({ vertexColors: true });
  const glazed = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: new THREE.Color("#a89a7a") });
  const leafy = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });

  // ground: the near ground in detail, a coarse one out to the horizon under it
  const later: (() => void)[] = [];
  /** a ground texture, painted later (one step of `later`) */
  const tex = (N: number, half: number, fine: boolean, anisotropy: number) => {
    const c = document.createElement("canvas");
    c.width = c.height = N;
    const t = new THREE.CanvasTexture(c);
    const paint = paintGround(c, half, fine);
    const next = () => {
      if (!paint.next().done) later.unshift(next); // not finished: its next step comes first
      else t.needsUpdate = true;
    };
    later.push(next);
    t.colorSpace = THREE.SRGBColorSpace;
    // sharper costs: 4 ~0.8 ms and 8 ~3 ms a frame on a modest laptop in wide views (PERFORMANCE.md, rule 3); the far ground, under
    // the haze, none at all
    t.anisotropy = anisotropy;
    textures.push(t);
    return t;
  };
  // the far ground has a hole where the near one is: drawn under it, it would cost a whole screen of pixels for nothing (rule 2)
  const far = new THREE.Mesh(frame(FAR_HALF, CITY_HALF - 40), new THREE.MeshLambertMaterial({ map: tex(1024, FAR_HALF, false, 1) }));
  far.position.y = -2;
  far.name = "ground";
  far.renderOrder = 0.5; // the ground after the buildings and trees: what they cover of it is never shaded
  far.receiveShadow = false;
  root.add(far);
  const nearMat = new THREE.MeshLambertMaterial({ map: tex(4096, CITY_HALF, true, 2), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const near = new THREE.Mesh(new THREE.PlaneGeometry(CITY_HALF * 2, CITY_HALF * 2).rotateX(-Math.PI / 2), nearMat);
  near.receiveShadow = true;
  near.name = "ground";
  near.renderOrder = 0.5;
  root.add(near);

  // water
  const water = waterMaterial(sun);
  const tigrisNear = TIGRIS.filter(([, z]) => Math.abs(z) < CITY_HALF + 2500);
  const addWater = (g: THREE.BufferGeometry) => {
    const m = new THREE.Mesh(g, water);
    m.name = "water";
    m.renderOrder = 1;
    root.add(m);
  };
  addWater(ribbon(tigrisNear, (t) => TIGRIS_W * (0.92 + Math.sin(t * 17) * 0.08), 0.4));
  for (const c of [SARAT, ISA]) addWater(ribbon(c.filter(([x]) => x > -CITY_HALF - 2500), CANAL_W, 0.35));
  const moatLine: V2[] = [];
  for (let i = 0; i <= 360; i++) moatLine.push(polar((R.moatIn + R.moatOut) / 2, (i / 360) * TAU));
  addWater(ribbon(moatLine, R.moatOut - R.moatIn, 0.3));

  // ---- the walls and gates ----
  const B = new Builder(); // mud brick, plaster, wood: one mesh
  const G = new Builder(); // the glazed domes and gilding: one shiny mesh
  const WALL = "#cfa874";
  const WALL_DARK = "#b98f5e";
  const gapAt = (rad: number, half: number) => half / rad;
  const between = (rad: number, gapHalf: number, f: (a0: number, a1: number) => void) => {
    for (let q = 0; q < 4; q++) {
      const g0 = GATE_AZ[q] + gapAt(rad, gapHalf);
      const g1 = GATE_AZ[(q + 1) % 4] + (q === 3 ? TAU : 0) - gapAt(rad, gapHalf);
      f(g0, g1);
    }
  };
  between(R.outerWall[1], 12, (a0, a1) => B.add(ringWall(R.outerWall[0], R.outerWall[1], 10, a0, a1, 90), WALL_DARK, new THREE.Matrix4()));
  between(R.mainWall[1], 19, (a0, a1) => B.add(ringWall(R.mainWall[0], R.mainWall[1], 22, a0, a1, 120), WALL, new THREE.Matrix4()));
  between(R.innerWall[1], 12, (a0, a1) => B.add(ringWall(R.innerWall[0], R.innerWall[1], 9, a0, a1, 80), WALL_DARK, new THREE.Matrix4()));
  // towers: 28 between each two gates on the main wall, as many smaller ones on the outer wall
  between(R.mainWall[1], 19, (a0, a1) => {
    for (let i = 1; i <= 28; i++) {
      const a = a0 + ((a1 - a0) * i) / 29;
      const [x, z] = polar(R.mainWall[1] + 4, a);
      B.tower(x, z, 15, 26, WALL);
      const [ox, oz] = polar(R.outerWall[1] + 2, a);
      B.tower(ox, oz, 8, 12.5, WALL_DARK);
    }
  });
  const houses = new Many("houses", unitBox());
  // battlements on the main wall's outer edge and the outer wall: too small to cast a shadow worth its cost, and gone from afar,
  // where they are under a pixel (rule 6, 7); the same for the stair heads on the roofs
  const crenels = new Many("battlements", unitBox(), "none");
  const roofs = new Many("roof bits", unitBox(), "none");
  between(R.mainWall[1], 19, (a0, a1) => {
    const n = Math.floor(((a1 - a0) * R.mainWall[1]) / 4.5);
    for (let i = 0; i < n; i++) {
      const a = a0 + ((a1 - a0) * (i + 0.5)) / n;
      const [x, z] = polar(R.mainWall[1] - 1, a);
      crenels.push(place(x, z, 2.2, 2.4, 1.6, a, 22), WALL);
      const [ix, iz] = polar(R.mainWall[0] + 1, a);
      if (i % 2 === 0) crenels.push(place(ix, iz, 2, 1.6, 1.4, a, 22), WALL);
    }
  });
  between(R.outerWall[1], 12, (a0, a1) => {
    const n = Math.floor(((a1 - a0) * R.outerWall[1]) / 5);
    for (let i = 0; i < n; i++) {
      const a = a0 + ((a1 - a0) * (i + 0.5)) / n;
      const [x, z] = polar(R.outerWall[1] - 1, a);
      crenels.push(place(x, z, 2, 2, 1.4, a, 10), WALL_DARK);
    }
  });

  const anchors: Record<string, THREE.Vector3> = {};
  const GREEN = "#3f9a80";
  const GOLD = "#e2b552";
  for (const [name, az] of Object.entries(GATES)) {
    // the main gate: a great gatehouse, and on it the domed hall
    const [mx, mz] = polar((R.mainWall[0] + R.mainWall[1]) / 2, az);
    B.box(mx, mz, 36, 42, 27, "#d4ae7a", az);
    B.box(mx, mz, 24, 24, 9, "#dcbc8c", az, 27);
    B.tower(mx, mz, 20, 4, "#d9b989", 36);
    G.dome(mx, mz, 20, 17, GREEN, 40);
    G.tower(mx, mz, 1.2, 6, GOLD, 56);
    // the gateway's dark mouth on both faces
    for (const s of [-1, 1]) {
      const [gx, gz] = polar((R.mainWall[0] + R.mainWall[1]) / 2 + s * 21.2, az);
      B.box(gx, gz, 9, 0.6, 14, "#4a3826", az);
    }
    // the outer and inner gates
    const [ox, oz] = polar((R.outerWall[0] + R.outerWall[1]) / 2, az);
    B.box(ox, oz, 26, 20, 13.5, "#cba273", az);
    const [ix, iz] = polar((R.innerWall[0] + R.innerWall[1]) / 2, az);
    B.box(ix, iz, 26, 18, 13, "#cba273", az);
    B.dome(ix, iz, 10, 7, "#dcc39b", 13);
    // the bridge over the moat
    const [bx, bz] = polar((R.moatIn + R.moatOut) / 2, az);
    B.box(bx, bz, 17, R.moatOut - R.moatIn + 24, 2.6, "#b39871", az, 0);
    for (const s of [-1, 1]) {
      const [px, pz] = [bx + Math.cos(az) * s * 8, bz + Math.sin(az) * s * 8];
      B.box(px, pz, 1, R.moatOut - R.moatIn + 24, 1.2, "#9c8260", az, 2.6);
    }
    anchors[name] = new THREE.Vector3(mx, 58, mz);

    // the avenue: two vaulted arcades of shops, from the inner gate to the main wall, broken where the ring streets cross
    for (const [r0, r1] of AVENUE_SPANS) {
      for (const s of [-1, 1]) {
        const mid = (r0 + r1) / 2;
        const [cx, cz] = polar(mid, az);
        const ox2 = Math.cos(az) * s * 17;
        const oz2 = Math.sin(az) * s * 17;
        B.vault(cx + ox2, cz + oz2, r1 - r0, 11, 9, "#cfb184", az + Math.PI / 2);
      }
    }
  }

  // ---- the houses of the ring ----
  // only the palms have a far version: there are 10,000 of them at 44 triangles; the court houses, domes and trees are a few
  // thousand under 50 triangles, cheap enough in full at any distance (and a court house's court still shows from far away)
  const courts = new Many("court houses", courtHouse());
  const domes = new Many("domes", unitDome(10));
  const trees = new Many("trees", roundTree());
  const palms = new Many("palms", palm(), palmFar());
  const BRICK = ["#d3b98f", "#cdb084", "#c7a676", "#dcc6a0", "#c19e70", "#d7bd93", "#e2d3b4", "#c9ab80", "#bd9a6c"];
  const brick = () => {
    const c = new THREE.Color(BRICK[Math.floor(r() * BRICK.length)]);
    c.offsetHSL((r() - 0.5) * 0.02, (r() - 0.5) * 0.06, (r() - 0.5) * 0.06);
    return c;
  };
  const nearGate = (rad: number, az: number) => GATE_AZ.some((g) => Math.abs(Math.sin(az - g)) * rad < AVENUE + 6 && Math.cos(az - g) > 0);
  /** a house: on the ground at (x, z), w across, d deep, h high, turned by az; with things on its roof */
  const house = (x: number, z: number, w: number, d: number, h: number, az: number) => {
    const big = w > 15 && d > 15 && r() < 0.55;
    if (big) {
      courts.push(place(x, z, w, h, d, az), brick());
      if (r() < 0.75) trees.push(place(x + (r() - 0.5) * 2, z + (r() - 0.5) * 2, 7 + r() * 3, 7 + r() * 4, 7 + r() * 3, r() * TAU), "#ffffff");
    } else houses.push(place(x, z, w, h, d, az), brick());
    const roof = r();
    if (roof < 0.35) {
      // a stair head or a wind catcher in a corner of the roof
      const cx = (r() < 0.5 ? -1 : 1) * (w / 2 - 2);
      const cz = (r() < 0.5 ? -1 : 1) * (d / 2 - 2);
      const p = new THREE.Vector3(cx, 0, cz).applyAxisAngle(new THREE.Vector3(0, 1, 0), -az);
      roofs.push(place(x + p.x, z + p.z, 3, 2.6 + r() * 1.5, 3, az, h), brick().multiplyScalar(1.04));
    } else if (roof < 0.39 && !big) {
      domes.push(place(x, z, Math.min(w, d) * 0.55, Math.min(w, d) * 0.35, Math.min(w, d) * 0.55, 0, h), r() < 0.2 ? "#5fa894" : "#e6dcc6");
    }
  };
  for (let k = 0; k < RING_STREETS.length - 1; k++) {
    const r0 = RING_STREETS[k][0] + 4.5;
    const r1 = RING_STREETS[k + 1][0] - 4.5;
    const mid = (r0 + r1) / 2;
    let az = r() * 0.02;
    while (az < TAU) {
      const len = 34 + r() * 26; // a block, along the ring
      const step = len / mid;
      if (!nearGate(mid, az + step / 2)) {
        // two rows deep, one to three houses along
        const rows = r() < 0.2 ? 1 : 2;
        const cols = 1 + Math.floor(r() * 3);
        for (let a = 0; a < rows; a++)
          for (let b = 0; b < cols; b++) {
            if (r() < 0.04) continue; // a little open yard
            const ra = r0 + ((r1 - r0) * (a + 0.5)) / rows;
            const ab = az + (step * (b + 0.5)) / cols;
            const d = (r1 - r0) / rows - 1.6 - r() * 1.5;
            const w = (len - 4) / cols - 1.6 - r() * 1.5;
            const [x, z] = polar(ra, ab);
            const h = 4.5 + r() * 3.5 + (r() < 0.1 ? 3.5 : 0);
            house(x, z, w, d, h, ab);
          }
      }
      az += step + 4.5 / mid; // the lane
    }
  }

  // ---- the court: the palace, the mosque, the guards' quarters ----
  const P = TAU / 8; // the palace is turned to face the four gates
  const at = (lx: number, lz: number): V2 => [lx * Math.cos(P) - lz * Math.sin(P), lx * Math.sin(P) + lz * Math.cos(P)];
  const pbox = (lx: number, lz: number, w: number, d: number, h: number, color: string, y = 0) => {
    const [x, z] = at(lx, lz);
    B.box(x, z, w, d, h, color, P, y);
  };
  const PAL = "#d6b98d";
  const PAL_HI = "#e0c79e";
  pbox(0, 0, 186, 186, 1.4, "#dccaa4"); // the platform
  // the four outer wings, and the cross of inner wings: four courtyards with gardens
  pbox(0, -80, 172, 24, 15, PAL, 1.4);
  pbox(0, 80, 172, 24, 15, PAL, 1.4);
  pbox(-80, 0, 24, 136, 15, PAL, 1.4);
  pbox(80, 0, 24, 136, 15, PAL, 1.4);
  pbox(0, 0, 136, 20, 13, PAL_HI, 1.4);
  pbox(0, 0, 20, 136, 13, PAL_HI, 1.4);
  // the iwans: tall arched halls in the middle of each face
  for (const [ux, uz] of [
    [0, -1],
    [0, 1],
    [-1, 0],
    [1, 0],
  ] as const) {
    const along = ux === 0;
    pbox(ux * 88, uz * 88, along ? 34 : 14, along ? 14 : 34, 24, "#dcc298", 0);
    pbox(ux * 95.3, uz * 95.3, along ? 16 : 0.6, along ? 0.6 : 16, 16, "#5a4430", 1.4); // its dark mouth
  }
  for (const [qx, qz] of [
    [-39, -39],
    [39, -39],
    [-39, 39],
    [39, 39],
  ] as const) {
    pbox(qx, qz, 46, 46, 0.6, "#6f8f4f", 1.4); // a garden
    pbox(qx, qz, 18, 6, 0.9, "#4f8a92", 1.4); // its pool
    for (const [tx, tz] of [
      [-14, -14],
      [14, -14],
      [-14, 14],
      [14, 14],
    ]) {
      const [x, z] = at(qx + tx, qz + tz);
      trees.push(place(x, z, 8, 9, 8, r() * TAU, 1.4), "#ffffff");
    }
  }
  // the audience hall under the Green Dome, 48 m to the top, a horseman on it
  pbox(0, 0, 44, 44, 22, "#dcc196", 1.4);
  B.tower(0, 0, 34, 12, "#e4cda4", 23.4);
  G.dome(0, 0, 36, 30, GREEN, 35);
  G.tower(0, 0, 2.2, 8, GOLD, 64);
  G.box(0, 0, 3.4, 1.2, 2.6, GOLD, P, 72);
  anchors.palace = new THREE.Vector3(...xz3(at(0, -80), 18));
  anchors.dome = new THREE.Vector3(0, 70, 0);

  // the mosque, against the palace on the Kufa side (its qibla wall away from the palace)
  const ml = (lx: number, lz: number): V2 => at(lx, lz + 158);
  const mbox = (lx: number, lz: number, w: number, d: number, h: number, color: string, y = 0) => {
    const [x, z] = ml(lx, lz);
    B.box(x, z, w, d, h, color, P, y);
  };
  const MOS = "#dac7a0";
  mbox(0, 0, 118, 118, 1, "#d8c8a2");
  mbox(0, 31, 114, 52, 10, "#cdb58c", 1); // the prayer hall (flat roofed, on its columns)
  for (let i = -5; i <= 5; i++) mbox(i * 10, 31, 1.2, 52, 0.8, "#bea47a", 11); // the roof's ridges, one per aisle
  mbox(0, -46, 114, 22, 8.5, MOS, 1); // the arcades round the court
  mbox(-46, -8, 22, 56, 8.5, MOS, 1);
  mbox(46, -8, 22, 56, 8.5, MOS, 1);
  mbox(0, -58, 118, 2.5, 11, MOS); // the outer walls
  mbox(0, 58, 118, 2.5, 11, MOS);
  mbox(-58, 0, 2.5, 118, 11, MOS);
  mbox(58, 0, 2.5, 118, 11, MOS);
  {
    const [x, z] = ml(0, 52);
    G.dome(x, z, 13, 10, GREEN, 11); // over the mihrab
    const [fx, fz] = ml(0, -10);
    B.tower(fx, fz, 7, 1.4, "#cbb48b", 1); // the fountain
    const [wx, wz] = ml(-56, -56);
    B.tower(wx, wz, 7.5, 40, "#dcc6a0"); // the minaret
    B.tower(wx, wz, 5.5, 5, "#e6d4b2", 40);
    G.dome(wx, wz, 5.5, 4, GOLD, 45);
    anchors.mosque = new THREE.Vector3(...xz3(ml(0, 0), 14));
  }

  // the guards' and officials' quarters at the court's edge, by the avenues
  for (const az of GATE_AZ)
    for (const s of [-1, 1]) {
      const [x, z] = polar(640, az + s * 0.17);
      courts.push(place(x, z, 64, 9, 44, az), brick());
      const [x2, z2] = polar(560, az + s * 0.38);
      courts.push(place(x2, z2, 48, 8, 40, az + s * 0.38), brick());
      // trees along the avenue in the court
      for (let d = 260; d < 720; d += 18)
        for (const t of [-1, 1]) {
          const [tx, tz] = polar(d, az);
          trees.push(place(tx + Math.cos(az) * t * 16, tz + Math.sin(az) * t * 16, 7, 8, 7, r() * TAU), "#ffffff");
        }
    }
  // the court's gardens: between the avenues, round beds of palms and trees with a pool and a pavilion; a ring of trees round the
  // palace
  for (const g of GATE_AZ) {
    const [gx, gz] = polar(GARDEN_R, g + TAU / 8);
    for (let k = 0; k < 150; k++) {
      const a = r() * TAU;
      const d = Math.sqrt(r()) * (GARDEN_W - 8);
      const x = gx + Math.sin(a) * d;
      const z = gz - Math.cos(a) * d;
      if (Math.hypot(x - gx, z - gz) < 22) continue;
      if (r() < 0.55) {
        const sc = 9 + r() * 5;
        palms.push(place(x, z, sc, sc, sc, r() * TAU), "#ffffff");
      } else trees.push(place(x, z, 7 + r() * 3, 7 + r() * 4, 7 + r() * 3, r() * TAU), "#ffffff");
    }
    B.tower(gx, gz, 30, 0.8, "#cdb48b");
    B.tower(gx, gz, 26, 0.9, "#4f8a92", 0.1);
    B.box(gx, gz, 10, 10, 6, "#e0cba4", g, 0.9);
    G.dome(gx, gz, 9, 7, GREEN, 6.9);
  }
  for (let k = 0; k < 64; k++) {
    const [x, z] = polar(205, (k / 64) * TAU);
    trees.push(place(x, z, 8, 9, 8, r() * TAU), "#ffffff");
  }
  anchors.court = new THREE.Vector3(...xz3(polar(420, TAU / 4), 2));
  anchors.walls = new THREE.Vector3(...xz3(polar(R.mainWall[1], TAU / 4), 26));

  // ---- outside: the suburbs, the groves ----
  // houses in loose quarters, their lanes in a turned grid
  for (let i = -CITY_HALF; i < CITY_HALF; i += 17)
    for (let j = -CITY_HALF; j < CITY_HALF; j += 17) {
      const v = suburbAt(i, j);
      if (v <= 0.05) continue;
      if (r() > v * 0.9) continue;
      const rot = 0.18 + N2(i / 1500, j / 1500) * 0.5;
      // lanes: every 5th row and 4th column of the turned grid stays open
      const li = Math.round((i * Math.cos(rot) + j * Math.sin(rot)) / 17);
      const lj = Math.round((-i * Math.sin(rot) + j * Math.cos(rot)) / 17);
      if (li % 5 === 0 || lj % 4 === 0) continue;
      const x = i + (r() - 0.5) * 3;
      const z = j + (r() - 0.5) * 3;
      if (Math.hypot(x, z) < R.moatOut + 80 || dRiver(x, z) < TIGRIS_W / 2 + 25 || dCanal(x, z) < CANAL_W / 2 + 12) continue;
      house(x, z, 11 + r() * 5, 11 + r() * 5, 3.8 + r() * 3.5, rot);
    }
  // the Karkh markets: long vaulted halls
  const vaults = new Many("market halls", unitVault());
  for (let k = 0; k < 26; k++) {
    const x = -700 + r() * 1700;
    const z = 2150 + r() * 700;
    if (dCanal(x, z) < 60) continue;
    vaults.push(place(x, z, 60 + r() * 60, 8, 10, 0.3 + (r() < 0.5 ? 0 : Math.PI / 2)), "#cdb287");
  }
  anchors.karkh = new THREE.Vector3(250, 12, 2520);

  // palms: thick along the river, in lines along the canals, in the gardens round the walls
  let tries = 0;
  while (palms.count < 9000 && tries++ < 160000) {
    const x = (r() * 2 - 1) * CITY_HALF;
    const z = (r() * 2 - 1) * CITY_HALF;
    const v = groveAt(x, z);
    if (v < 0.15 || r() > v) continue;
    if (suburbAt(x, z) > 0.35) continue;
    const s = 10 + r() * 7;
    palms.push(place(x, z, s, s, s, r() * TAU), new THREE.Color().setHSL(0.18 + r() * 0.05, 0.25 + r() * 0.2, 0.42 + r() * 0.12).multiplyScalar(2.2));
  }
  // a few palms in the suburbs, by the houses
  for (let k = 0; k < 900; k++) {
    const x = -1500 + r() * 4400;
    const z = -2600 + r() * 6000;
    if (suburbAt(x, z) < 0.3 || dRiver(x, z) < TIGRIS_W / 2 + 20) continue;
    const s = 9 + r() * 6;
    palms.push(place(x, z, s, s, s, r() * TAU), "#ffffff");
  }

  // the bridge of boats over the Tigris, at the end of the Khurasan road
  const bridgeAt = TIGRIS.reduce((best, p) => (Math.abs(p[1] + 620) < Math.abs(best[1] + 620) ? p : best));
  const bi = TIGRIS.indexOf(bridgeAt);
  const [tx0, tz0] = TIGRIS[Math.max(0, bi - 1)];
  const [tx1, tz1] = TIGRIS[Math.min(TIGRIS.length - 1, bi + 1)];
  const flow = Math.atan2(tx1 - tx0, -(tz1 - tz0)); // the river's az here
  const across = flow + Math.PI / 2;
  const boatGeo = boat();
  const moored = new Many("bridge boats", boatGeo);
  for (let k = -13; k <= 13; k++) {
    const x = bridgeAt[0] + Math.sin(across) * k * 12;
    const z = bridgeAt[1] - Math.cos(across) * k * 12;
    moored.push(place(x, z, 12, 12, 12, flow), "#8a6a48");
  }
  B.box(bridgeAt[0], bridgeAt[1], 7, TIGRIS_W + 40, 0.8, "#9c7b55", across, 1.4);
  anchors.bridge = new THREE.Vector3(bridgeAt[0], 4, bridgeAt[1]);
  anchors.tigris = new THREE.Vector3(...xz3(TIGRIS.reduce((best, p) => (Math.abs(p[1] - 300) < Math.abs(best[1] - 300) ? p : best)), 2));

  // ---- the meshes ----
  const add = (m: THREE.Mesh, cast = true) => {
    m.castShadow = cast;
    m.receiveShadow = true;
    root.add(m);
  };
  const named = (m: THREE.Mesh, name: string) => ((m.name = name), m);
  add(named(new THREE.Mesh(B.geometry(), solid), "walls and buildings"));
  add(named(new THREE.Mesh(G.geometry(), glazed), "domes (glazed)"));
  const lods: Lod[] = [];
  houses.meshes(solid, root, lods, true, 2);
  crenels.meshes(solid, root, lods, false);
  roofs.meshes(solid, root, lods);
  courts.meshes(solid, root, lods);
  domes.meshes(solid, root, lods);
  vaults.meshes(solid, root, lods);
  trees.meshes(leafy, root, lods);
  palms.meshes(leafy, root, lods);
  moored.meshes(solid, root, lods);

  // ---- the living parts ----
  // boats on the river, going down with the stream or poling up it
  const BOATS = 46;
  const sailing = new THREE.InstancedMesh(boatGeo, solid, BOATS);
  // no shadow: the water does not show shadows, and what moves would make the shadow map redraw every frame
  sailing.castShadow = false;
  sailing.name = "boats";
  sailing.frustumCulled = false;
  const trip = Array.from({ length: BOATS }, () => ({ s: r(), v: (r() < 0.6 ? 1 : -1) * (1.2 + r() * 2.6), lane: (r() - 0.5) * 0.62, size: 10 + r() * 9 }));
  trip.forEach((_, i) => sailing.setColorAt(i, new THREE.Color().setHSL(0.08, 0.35, 0.3 + r() * 0.15)));
  root.add(sailing);
  const tl = tigrisNear;
  const cum = [0];
  for (let i = 1; i < tl.length; i++) cum.push(cum[i - 1] + Math.hypot(tl[i][0] - tl[i - 1][0], tl[i][1] - tl[i - 1][1]));
  const total = cum[cum.length - 1];
  const along = (d: number): [number, number, number] => {
    d = ((d % total) + total) % total;
    let i = 1;
    while (i < cum.length - 1 && cum[i] < d) i++;
    const f = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
    const [ax, az] = tl[i - 1];
    const [bx, bz] = tl[i];
    return [ax + (bx - ax) * f, az + (bz - az) * f, Math.atan2(bx - ax, -(bz - az))];
  };

  // birds circling over the court
  const BIRDS = 36;
  const wing = new THREE.BufferGeometry();
  wing.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, -0.3, -1, 0.25, 0.2, 0, 0, 0.3, 0, 0, -0.3, 0, 0, 0.3, 1, 0.25, 0.2], 3));
  wing.computeVertexNormals();
  const birds = new THREE.InstancedMesh(wing, new THREE.MeshBasicMaterial({ color: "#3a332b", side: THREE.DoubleSide, fog: true }), BIRDS);
  birds.frustumCulled = false;
  birds.name = "birds";
  const flock = Array.from({ length: BIRDS }, () => ({ rad: 120 + r() * 320, h: 80 + r() * 110, ph: r() * TAU, sp: (0.08 + r() * 0.06) * (r() < 0.5 ? 1 : -1), flap: 6 + r() * 4, cx: (r() - 0.5) * 300, cz: (r() - 0.5) * 300 }));
  root.add(birds);

  const smoke = Array.from({ length: 7 }, () => {
    const x = -600 + r() * 1600;
    const z = 2050 + r() * 800;
    return new THREE.Vector3(x, 8, z);
  });

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const Y = new THREE.Vector3(0, 1, 0);
  const v3 = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const animate = (t: number) => {
    water.uniforms.uTime.value = t;
    trip.forEach((b, i) => {
      const [x, z, dir] = along(b.s * total + b.v * t * 6);
      const [nx, nz] = along(b.s * total + b.v * t * 6 + 1);
      const side = Math.atan2(nx - x, -(nz - z)) + Math.PI / 2;
      v3.set(x + Math.sin(side) * b.lane * TIGRIS_W, 0.6 + Math.sin(t * 1.3 + i) * 0.15, z - Math.cos(side) * b.lane * TIGRIS_W);
      q.setFromAxisAngle(Y, -dir + (b.v < 0 ? Math.PI : 0));
      sailing.setMatrixAt(i, m4.compose(v3, q, sc.set(b.size, b.size, b.size)));
    });
    sailing.instanceMatrix.needsUpdate = true;
    flock.forEach((b, i) => {
      const a = b.ph + t * b.sp * 3;
      v3.set(b.cx + Math.sin(a) * b.rad, b.h + Math.sin(t * 0.7 + i) * 6, b.cz - Math.cos(a) * b.rad);
      q.setFromAxisAngle(Y, -(a + (b.sp > 0 ? Math.PI / 2 : -Math.PI / 2)));
      const f = 0.35 + Math.abs(Math.sin(t * b.flap + i)) * 1.1;
      birds.setMatrixAt(i, m4.compose(v3, q, sc.set(2.4, 2.4 * f, 2.4)));
    });
    birds.instanceMatrix.needsUpdate = true;
  };
  animate(0);

  // the distance counts the camera's height: from high up a house is a pixel or two, and the far versions are enough (the whole city
  // in full from 5 km up was half a million triangles)
  const lod = (cam: THREE.Vector3, reach: number) => {
    const r2 = reach * reach;
    let changed = false;
    for (const l of lods) {
      const d2 = (cam.x - l.at.x) ** 2 + cam.y ** 2 + (cam.z - l.at.z) ** 2;
      if (l.lo) {
        const near = d2 < r2;
        if (l.hi.visible !== near && l.hi.castShadow) changed = true;
        l.hi.visible = near;
        l.lo.visible = !near;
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
  return { root, anchors, animate, lod, smoke, textures, later };
}

const xz3 = ([x, z]: V2, y: number): [number, number, number] => [x, y, z];

/** flat ground: the square ±`half` with a square hole ±`hole` in it, facing up, its texture across the whole square */
function frame(half: number, hole: number) {
  const ring = [
    [-half, -half],
    [half, -half],
    [half, half],
    [-half, half],
    [-hole, -hole],
    [hole, -hole],
    [hole, hole],
    [-hole, hole],
  ];
  const pos: number[] = [];
  const uv: number[] = [];
  for (const [x, z] of ring) {
    pos.push(x, 0, z);
    uv.push((x + half) / (2 * half), (half - z) / (2 * half)); // as a PlaneGeometry laid flat: north at the top of the picture
  }
  // four strips between the edges, each two triangles wound to face up (+y)
  const idx: number[] = [];
  for (let k = 0; k < 4; k++) {
    const [o0, o1, i0, i1] = [k, (k + 1) % 4, 4 + k, 4 + ((k + 1) % 4)];
    idx.push(o0, i0, o1, o1, i0, i1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(new Array(8).fill([0, 1, 0]).flat(), 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

// the avenues' arcades run between the ring streets
const AVENUE_SPANS: [number, number][] = [];
for (let k = 0; k < RING_STREETS.length - 1; k++) AVENUE_SPANS.push([RING_STREETS[k][0] + 5, RING_STREETS[k + 1][0] - 5]);
