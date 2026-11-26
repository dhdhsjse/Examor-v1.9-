import type { ReactNode } from "react";
import { BF, type Sim } from "./engine";
import type { Pen } from "./draw";
import type { Body, Element, Experiment, SpaceSprite, Vec } from "./types";

// The cinematic look of Space: a deep sky with nebulae and stars, the Sun glowing, the Earth as a globe seen from the side
// (as the posters draw it) with its continents turning once in a sidereal day, its atmosphere and its night side, the Moon
// and the planets lit by the Sun, satellites with their solar panels and their dish towards the planet, orbits drawn as
// glowing trails with the path still to come dashed, and the names written on thin leader lines.
// The realistic look of a Space experiment in the flat style draws this way (named "Cinematic" in the top bar).

export const isCine = (pen: Pen) => pen.scene === "space" && pen.look === "real" && pen.style === "flat";

/** the Earth turns once in a sidereal day (s) */
export const SIDEREAL = 86164.1;
/** how far the Earth has turned at t = 0 (degrees) */
export const EARTH_ROT0 = 0;

/** the colour of each moving object's trail (in the order of the objects) */
export const SPACE_TRAILS = ["#38bdf8", "#fbbf24", "#f472b6", "#4ade80", "#a78bfa", "#fb923c"];

export type Globe = "earth" | "moon" | "sun" | "mars" | "venus" | "mercury" | "jupiter" | "saturn";
const GLOBES: Globe[] = ["earth", "moon", "sun", "mars", "venus", "mercury", "jupiter", "saturn"];

/** what a planet element is, from its name (the Earth when it is none of the others) */
export function globeOfLabel(label: string): Globe {
  const k = label.trim().toLowerCase();
  return (GLOBES as string[]).includes(k) ? (k as Globe) : "earth";
}

/** the English name of each globe (translated where it is written) */
export const GLOBE_NAME: Record<Globe, string> = { earth: "Earth", moon: "Moon", sun: "Sun", mars: "Mars", venus: "Venus", mercury: "Mercury", jupiter: "Jupiter", saturn: "Saturn" };

/** the size a planet or a moon is drawn when its real size would be a dot (px) */
export const GLOBE_MIN: Record<Globe, number> = { sun: 22, jupiter: 17, saturn: 14, earth: 12, venus: 11, mars: 9.5, moon: 10, mercury: 7.5 };

// the planets round the Sun, by the radius of their orbit (m): an object turning at about that distance is drawn as it
const ORBITS: [SpaceSprite, number][] = [
  ["mercury", 5.791e10],
  ["venus", 1.082e11],
  ["earth", 1.496e11],
  ["mars", 2.279e11],
  ["jupiter", 7.785e11],
];

type PlanetEl = Extract<Element, { kind: "planet" }>;

/** The body a moving object turns around: the planet nearest to where it starts */
export function centralOf(exp: Experiment, b: { x: number; y: number }): PlanetEl | null {
  let best: PlanetEl | null = null;
  let d = Infinity;
  for (const e of exp.elements)
    if (e.kind === "planet") {
      const r = Math.hypot(e.x - b.x, e.y - b.y);
      if (r < d) [best, d] = [e, r];
    }
  return best;
}

/** How an object of Space is drawn: as its own `sprite`, else a planet when it turns round the Sun (the one whose orbit is
 *  nearest), a moon round a giant planet, a satellite round the Earth or Mars */
export function spriteOf(exp: Experiment, b: Body): SpaceSprite {
  if (b.sprite) return b.sprite;
  const c = centralOf(exp, b);
  if (!c) return "satellite";
  const g = globeOfLabel(c.label);
  if (g === "sun") {
    const r = Math.hypot(b.x - c.x, b.y - c.y);
    let best: SpaceSprite = "earth";
    let d = Infinity;
    for (const [k, R] of ORBITS) {
      const q = Math.abs(Math.log(r / R));
      if (q < d) [best, d] = [k, q];
    }
    return best;
  }
  if (g === "saturn" || g === "jupiter") return "moon";
  return "satellite";
}

// ---------- shared gradients (the same ids in every picture: identical definitions) ----------

export function SpaceDefs() {
  const stops = (list: [number, string, number?][]) => list.map(([o, c, op], k) => <stop key={k} offset={o} stopColor={c} stopOpacity={op ?? 1} />);
  return (
    <>
      <radialGradient id="sp-bg" cx="0.5" cy="0.46" r="0.78">
        {stops([
          [0, "#1b3366"],
          [0.4, "#11244d"],
          [0.75, "#0a1631"],
          [1, "#050b1c"],
        ])}
      </radialGradient>
      <radialGradient id="sp-haze">{stops([[0, "#3b6fc4", 0.22], [0.55, "#2a55a3", 0.08], [1, "#2a55a3", 0]])}</radialGradient>
      <radialGradient id="sp-star">{stops([[0, "#ffffff", 0.95], [0.18, "#dcebff", 0.6], [0.45, "#8fb8ff", 0.18], [1, "#8fb8ff", 0]])}</radialGradient>
      <radialGradient id="sp-ocean" cx="0.42" cy="0.38" r="0.68">
        {stops([
          [0, "#5db4ff"],
          [0.45, "#2a7fe0"],
          [0.8, "#1455b8"],
          [1, "#0a2f78"],
        ])}
      </radialGradient>
      <radialGradient id="sp-atmo">
        {stops([
          [0, "#8fd0ff", 0],
          [0.76, "#8fd0ff", 0],
          [0.8, "#9ad8ff", 0.75],
          [0.87, "#5fb4ff", 0.28],
          [1, "#3b82f6", 0],
        ])}
      </radialGradient>
      <linearGradient id="sp-night" x1="0" y1="0" x2="1" y2="0">
        {stops([
          [0, "#00040f", 0],
          [0.46, "#00040f", 0],
          [0.58, "#00040f", 0.6],
          [1, "#00040f", 0.86],
        ])}
      </linearGradient>
      <radialGradient id="sp-limb">
        {stops([
          [0, "#001233", 0],
          [0.62, "#001233", 0],
          [0.9, "#001233", 0.28],
          [1, "#00081f", 0.6],
        ])}
      </radialGradient>
      <radialGradient id="sp-spec">{stops([[0, "#ffffff", 0.45], [1, "#ffffff", 0]])}</radialGradient>
      <radialGradient id="sp-sun-core" cx="0.45" cy="0.45" r="0.62">
        {stops([
          [0, "#ffe680"],
          [0.35, "#ffc23d"],
          [0.7, "#ff9a24"],
          [1, "#f07412"],
        ])}
      </radialGradient>
      <radialGradient id="sp-sun-limb">
        {stops([
          [0, "#ffe27a", 0],
          [0.8, "#ffe27a", 0],
          [0.94, "#ffd86b", 0.45],
          [1, "#fff0a8", 0.9],
        ])}
      </radialGradient>
      <radialGradient id="sp-sun-glow">
        {stops([
          [0, "#fff6c8", 1],
          [0.3, "#fff1b0", 0.95],
          [0.34, "#ffd166", 0.6],
          [0.48, "#ffb347", 0.24],
          [0.7, "#ff9a1f", 0.07],
          [1, "#ff9a1f", 0],
        ])}
      </radialGradient>
      <clipPath id="sp-unit">
        <circle r={1} />
      </clipPath>
      <radialGradient id="sp-glow-mars">
        {stops([
          [0, "#ff9a7a", 0.5],
          [0.6, "#ff9a7a", 0.42],
          [0.7, "#ff9a7a", 0.16],
          [1, "#ff9a7a", 0],
        ])}
      </radialGradient>
      <radialGradient id="sp-glow-venus">
        {stops([
          [0, "#ffe08a", 0.5],
          [0.6, "#ffe08a", 0.42],
          [0.7, "#ffe08a", 0.16],
          [1, "#ffe08a", 0],
        ])}
      </radialGradient>
      <radialGradient id="sp-glow-mercury">
        {stops([
          [0, "#d6d3d1", 0.5],
          [0.6, "#d6d3d1", 0.42],
          [0.7, "#d6d3d1", 0.16],
          [1, "#d6d3d1", 0],
        ])}
      </radialGradient>
      <radialGradient id="sp-glow-jupiter">
        {stops([
          [0, "#f5d6a8", 0.5],
          [0.6, "#f5d6a8", 0.42],
          [0.7, "#f5d6a8", 0.16],
          [1, "#f5d6a8", 0],
        ])}
      </radialGradient>
      <radialGradient id="sp-glow-saturn">
        {stops([
          [0, "#f3e2b0", 0.5],
          [0.6, "#f3e2b0", 0.42],
          [0.7, "#f3e2b0", 0.16],
          [1, "#f3e2b0", 0],
        ])}
      </radialGradient>
      <radialGradient id="sp-moon-glow">
        {stops([
          [0, "#ffffff", 0.5],
          [0.42, "#f8fafc", 0.42],
          [0.55, "#e2e8f0", 0.14],
          [1, "#e2e8f0", 0],
        ])}
      </radialGradient>
      <radialGradient id="sp-sun-crown">
        {stops([
          [0, "#ffc04d", 0.6],
          [0.84, "#ffc04d", 0.6],
          [0.9, "#ff9a1f", 0.25],
          [1, "#ff8a00", 0],
        ])}
      </radialGradient>
      <radialGradient id="sp-sun-halo">{stops([[0, "#ffd27a", 0.2], [0.4, "#ffb347", 0.07], [1, "#ffb347", 0]])}</radialGradient>
      <radialGradient id="sp-moon" cx="0.42" cy="0.4" r="0.68">
        {stops([
          [0, "#fafaf7"],
          [0.55, "#d6d6d1"],
          [1, "#9a9a94"],
        ])}
      </radialGradient>
      <radialGradient id="sp-mars" cx="0.42" cy="0.4" r="0.68">
        {stops([
          [0, "#ffb27a"],
          [0.5, "#e06a2c"],
          [1, "#8a2f0e"],
        ])}
      </radialGradient>
      <radialGradient id="sp-venus" cx="0.42" cy="0.4" r="0.68">
        {stops([
          [0, "#fff8e0"],
          [0.5, "#f2cf86"],
          [1, "#b0823a"],
        ])}
      </radialGradient>
      <radialGradient id="sp-mercury" cx="0.42" cy="0.4" r="0.65">
        {stops([
          [0, "#ddd4ca"],
          [0.6, "#a3968a"],
          [1, "#5a5048"],
        ])}
      </radialGradient>
      <radialGradient id="sp-jupiter" cx="0.42" cy="0.4" r="0.65">
        {stops([
          [0, "#f6e3c6"],
          [0.6, "#d0a578"],
          [1, "#7f5432"],
        ])}
      </radialGradient>
      <radialGradient id="sp-saturn" cx="0.42" cy="0.4" r="0.65">
        {stops([
          [0, "#f7e8bf"],
          [0.6, "#d6b677"],
          [1, "#7e6433"],
        ])}
      </radialGradient>
      <linearGradient id="sp-panel" x1="0" y1="0" x2="0" y2="1">
        {stops([
          [0, "#3b6fe0"],
          [0.5, "#1c3f99"],
          [1, "#0d2462"],
        ])}
      </linearGradient>
      <linearGradient id="sp-sat-body" x1="0" y1="0" x2="1" y2="1">
        {stops([
          [0, "#f8fafc"],
          [0.5, "#cbd5e1"],
          [1, "#8a94a6"],
        ])}
      </linearGradient>
      <radialGradient id="sp-dish" cx="0.4" cy="0.35" r="0.75">
        {stops([
          [0, "#ffffff"],
          [0.7, "#e2e8f0"],
          [1, "#b8c2cf"],
        ])}
      </radialGradient>
      <linearGradient id="sp-foil" x1="0" y1="0" x2="1" y2="1">
        {stops([
          [0, "#fff0b0"],
          [0.45, "#e0ac45"],
          [1, "#8a5a12"],
        ])}
      </linearGradient>
    </>
  );
}

// ---------- the sky ----------

/** a reproducible sequence of numbers in [0, 1) */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const wrap = (v: number, m: number) => ((v % m) + m) % m;

/** The sky behind everything, as in the posters: a deep navy blue, lighter in the middle, a faint blue haze, and stars in three
 *  layers (many faint points, glowing blue-white stars, a few large soft ones) that move a little with the view (`shift`: where
 *  the world's origin is on the screen) so the far ones seem far */
export function spaceSky(W: number, H: number, shift: Vec = { x: 0, y: 0 }): ReactNode {
  const area = Math.max(0.3, Math.min(2.2, (W * H) / (1500 * 900)));
  const out: ReactNode[] = [<rect key="bg" width={W} height={H} fill="url(#sp-bg)" />];
  const nx = shift.x * 0.01;
  const ny = shift.y * 0.01;
  out.push(<ellipse key="h1" cx={W * 0.5 + nx} cy={H * 0.48 + ny} rx={W * 0.55} ry={H * 0.42} fill="url(#sp-haze)" />);
  out.push(<ellipse key="h2" cx={W * 0.22 + nx} cy={H * 0.3 + ny} rx={W * 0.3} ry={H * 0.25} fill="url(#sp-haze)" opacity={0.6} />);
  const rnd = rng(20261126);
  const at = (k: number) => ({ x: wrap(rnd() * W + shift.x * k, W), y: wrap(rnd() * H + shift.y * k, H) });
  // far: many faint points
  const far: ReactNode[] = [];
  for (let i = 0; i < Math.round(320 * area); i++) {
    const q = at(0.015);
    far.push(<circle key={i} cx={q.x.toFixed(1)} cy={q.y.toFixed(1)} r={(0.35 + rnd() * 0.55).toFixed(2)} fill={rnd() < 0.7 ? "#dbe8ff" : "#ffffff"} opacity={(0.3 + rnd() * 0.55).toFixed(2)} />);
  }
  out.push(<g key="far">{far}</g>);
  // nearer: blue-white stars with a soft round glow
  const mid: ReactNode[] = [];
  for (let i = 0; i < Math.round(95 * area); i++) {
    const q = at(0.04);
    const r = 0.7 + rnd() * 0.8;
    mid.push(
      <g key={i}>
        <circle cx={q.x.toFixed(1)} cy={q.y.toFixed(1)} r={(r * 5).toFixed(1)} fill="url(#sp-star)" opacity={(0.35 + rnd() * 0.35).toFixed(2)} />
        <circle cx={q.x.toFixed(1)} cy={q.y.toFixed(1)} r={r.toFixed(2)} fill="#f4f8ff" />
      </g>,
    );
  }
  out.push(<g key="mid">{mid}</g>);
  // a few large soft stars
  const bright: ReactNode[] = [];
  for (let i = 0; i < Math.max(4, Math.round(14 * area)); i++) {
    const q = at(0.08);
    const g = 9 + rnd() * 9;
    bright.push(
      <g key={i} transform={`translate(${q.x.toFixed(1)},${q.y.toFixed(1)})`}>
        <circle r={g} fill="url(#sp-star)" opacity={0.75} />
        <circle r={1.5 + rnd() * 0.8} fill="#ffffff" />
      </g>,
    );
  }
  out.push(<g key="bright">{bright}</g>);
  return <g>{out}</g>;
}

// ---------- the globes ----------

type LL = [number, number];
const G1 = "#43a047";
const G2 = "#3a9440";
const SAND = "#8fae4a";
const ICE_C = "#f1f6fa";
// coarse outlines of the lands (longitude, latitude in degrees), the deserts over them, the ice
const LANDS: { fill: string; pts: LL[] }[] = [
  // North and Central America
  {
    fill: G1,
    pts: [[-168, 66], [-162, 70], [-156, 71.3], [-140, 69.6], [-128, 70], [-115, 68.5], [-100, 68], [-95, 72], [-85, 69.5], [-80, 63], [-90, 57], [-82, 52], [-78, 59], [-70, 61], [-64, 60], [-56, 52], [-60, 47], [-66, 44], [-70, 41.5], [-74, 40], [-76, 35], [-81, 31], [-80, 25.5], [-82, 27], [-84, 30], [-89, 30], [-94, 29.5], [-97, 26], [-97.5, 21], [-94, 18.5], [-90, 21], [-87, 21], [-88, 16], [-83, 15], [-83, 10], [-79, 9], [-77.5, 8], [-80, 7.5], [-86, 12], [-92, 14.5], [-96, 16], [-105, 20], [-106, 23], [-112, 30], [-115, 31], [-110, 23], [-117, 32.5], [-121, 35], [-124, 40], [-124, 46], [-127, 50], [-133, 55], [-140, 59.5], [-150, 61], [-158, 57], [-165, 54.5], [-160, 59], [-166, 61.5], [-165, 64.5]],
  },
  // South America
  {
    fill: G2,
    pts: [[-77, 8], [-72, 12], [-63, 10.5], [-60, 8.5], [-52, 5], [-50, 0], [-44, -2.5], [-35, -5], [-35, -9], [-39, -15], [-40, -22], [-48, -26], [-53, -34], [-58, -38], [-62, -39], [-65, -42], [-65, -47], [-69, -51], [-68, -55], [-74, -53], [-75, -46], [-73, -38], [-71.5, -30], [-70, -18], [-76, -14], [-81, -6], [-80, -1], [-78, 2]],
  },
  // Africa
  {
    fill: G2,
    pts: [[-17, 21], [-16, 14.5], [-17, 14.7], [-12, 7.5], [-8, 4.5], [-2, 5], [5, 6], [9, 4], [9.5, 1], [9, -4], [12, -6], [13, -12], [12, -17], [15, -27], [18, -34.5], [25, -34], [32, -29], [35, -22], [40, -16], [40, -10], [39, -5], [42, -1], [51, 11.5], [43, 12], [38, 18], [35, 24], [32, 31], [29, 31], [20, 32], [19.5, 30.5], [11, 33], [10, 37], [3, 36.8], [-6, 35.8], [-10, 30], [-13, 27.5]],
  },
  { fill: G2, pts: [[44, -25], [47, -25], [50, -15], [49, -12], [44, -16]] },
  // Europe and Asia
  {
    fill: G1,
    pts: [[-10, 36], [-9, 43], [-2, 43.5], [-4.5, 48], [2, 51], [8, 54], [8, 57.5], [5, 62], [14, 67], [20, 70], [28, 71], [40, 67], [44, 68.5], [55, 68.5], [60, 70], [70, 73], [80, 73.5], [95, 76], [105, 78], [115, 74], [130, 71], [140, 72.5], [160, 70], [180, 69], [180, 65], [178, 62], [170, 60], [163, 57], [156, 51], [155, 59], [142, 59], [136, 54], [141, 48], [132, 43], [129, 35], [127, 39.5], [121, 40], [122, 37], [119, 32], [122, 30], [117, 23.5], [108, 21], [106, 18], [109, 12], [105, 9], [103, 10], [100, 13], [100, 7], [103.5, 1.5], [98.5, 8], [98, 16], [94, 17], [92, 22], [87, 21.5], [80, 15], [77, 8], [73, 17], [70, 21], [67, 25], [57, 25.5], [56, 27], [50, 30], [48, 29], [51, 24], [56, 26], [59, 22], [52, 16], [44, 12.6], [42.5, 15], [39, 21], [35, 28], [33, 31], [35, 36], [27, 36.5], [26, 40], [29, 41], [41, 41], [41.5, 42.5], [35, 45], [30, 46], [28.5, 43], [23, 40], [22.5, 36.5], [20, 40], [19, 42], [13, 45.5], [12.5, 44], [16, 40], [16, 38], [12.5, 41.5], [10, 44], [3, 43], [0, 40], [-1, 37.5], [-5.5, 36]],
  },
  { fill: G1, pts: [[-5.5, 50], [1.5, 51], [0, 53], [-2, 57], [-5, 58.6], [-6, 56], [-3, 54.5], [-5, 52]] },
  { fill: G1, pts: [[130, 31], [135, 34], [140, 35], [142, 39], [141.5, 45.5], [144, 43], [140, 41.5], [136, 37], [132, 34]] },
  { fill: G2, pts: [[109, 1], [117, 7], [119, 5], [118, 1], [116, -4], [110, -3]] },
  { fill: G2, pts: [[95, 5.5], [98, 4], [104, -2], [106, -6], [101, -3]] },
  { fill: G2, pts: [[131, -1], [141, -2.5], [148, -6], [150, -10], [141, -9], [137, -5]] },
  // Australia
  { fill: G2, pts: [[114, -22], [114, -34], [118, -35], [124, -33], [131, -31.5], [138, -35], [141, -38], [147, -38.5], [150, -37], [153, -31], [153, -25], [146, -19], [142, -11], [136, -12], [131, -11], [126, -14], [122, -18]] },
  // the deserts: the Sahara, Arabia, central Asia, Australia
  { fill: SAND, pts: [[-16, 21], [-15, 16], [-5, 16], [10, 15], [22, 16], [33, 18], [35, 24], [31, 30], [20, 31], [11, 31], [3, 34], [-6, 32], [-10, 28], [-13, 26]] },
  { fill: SAND, pts: [[36, 28], [39, 21], [43, 15], [52, 17], [57, 22], [55, 25], [49, 27], [45, 31], [39, 31]] },
  { fill: SAND, pts: [[55, 38], [62, 42], [72, 44], [85, 45], [100, 43], [110, 41], [105, 37], [90, 38], [78, 38], [66, 36]] },
  { fill: SAND, pts: [[118, -21], [122, -30], [132, -30], [138, -27], [137, -21], [130, -18], [123, -19]] },
  // the ice: Greenland, Iceland's glaciers, the Arctic, the Antarctic
  { fill: ICE_C, pts: [[-73, 78], [-60, 82], [-30, 83.5], [-18, 81], [-20, 75], [-22, 70], [-32, 68], [-42, 60], [-48, 61], [-53, 66], [-55, 70], [-60, 76]] },
  { fill: "#dbe7ee", pts: [[-24, 65.5], [-18, 66.5], [-13.5, 65], [-18, 63.5]] },
  { fill: ICE_C, pts: Array.from({ length: 36 }, (_, k) => [k * 10 - 180, 80 + 1.4 * Math.sin(k * 0.9) + 0.8 * Math.cos(k * 2.3)] as LL) },
  { fill: ICE_C, pts: Array.from({ length: 36 }, (_, k) => [180 - k * 10, -70 - 2 * Math.sin(k * 1.3) - 1.2 * Math.cos(k * 2.1)] as LL) },
];
/** the Earth is seen from the side, its North Pole tilted towards us; at t = 0 the Atlantic faces us, Africa and the
 *  Americas on either side (as the textbooks and the posters draw it) */
const EARTH_LON0 = -22;
const EARTH_TILT = 20;

const deg = Math.PI / 180;

/** Things drawn in the globe's own unit (radius 1, centre 0) and cut to its disc: bands, patches, craters that may run over
 *  its edge */
function unitDisc(r: number, children: ReactNode): ReactNode {
  return (
    <g transform={`scale(${r.toFixed(3)})`} clipPath="url(#sp-unit)">
      {children}
    </g>
  );
}

/** a cloud belt across a globe (unit coordinates): between y1 and y2, its edges waving */
function wavyBand(y1: number, y2: number, amp: number, freq: number, phase: number): string {
  const top: string[] = [];
  const bot: string[] = [];
  for (let i = 0; i <= 24; i++) {
    const x = -1.1 + (2.2 * i) / 24;
    top.push(`${x.toFixed(3)},${(y1 + amp * Math.sin(freq * x + phase)).toFixed(3)}`);
    bot.push(`${x.toFixed(3)},${(y2 + amp * Math.sin(freq * x + phase + 1.3)).toFixed(3)}`);
  }
  return `M${top.join("L")}L${bot.reverse().join("L")}Z`;
}

/** the night half of a globe (away from the light) and its rim lit on the day side */
function nightSide(r: number, light: Vec, rim = "#cfe6ff", strength = 1): ReactNode {
  const away = (Math.atan2(-light.y, -light.x) * 180) / Math.PI;
  return (
    <>
      <circle r={r} fill="url(#sp-night)" transform={`rotate(${away.toFixed(1)})`} opacity={strength} />
      <path d={`M${(-light.y * r).toFixed(2)},${(light.x * r).toFixed(2)} A${r},${r} 0 0 0 ${(light.y * r).toFixed(2)},${(-light.x * r).toFixed(2)}`} fill="none" stroke={rim} strokeWidth={Math.max(0.8, r * 0.035)} opacity={0.45} strokeLinecap="round" />
    </>
  );
}

export interface GlobeOpts {
  /** how far the Earth has turned (degrees, eastwards) */
  rot?: number;
  /** where the light comes from (a unit vector on the screen, towards the Sun) */
  light: Vec;
  /** a red point on Algeria (the site under the geostationary satellite) */
  site?: boolean;
  /** time (s): the Sun's glow turns slowly */
  time?: number;
}

/** A globe drawn at c (screen) with radius r (px) */
export function drawGlobe(kind: Globe, c: Vec, r: number, o: GlobeOpts): ReactNode {
  const tf = `translate(${c.x.toFixed(1)},${c.y.toFixed(1)})`;
  if (kind === "sun") return <g transform={tf}>{sunBody(r, o.time ?? 0)}</g>;
  return <g transform={tf}>{planetBody(kind, r, o)}</g>;
}

/** a closed wobbly blob of radius about R round (x, y): a patch of the Sun's surface, a sea of the Moon */
function blob(x: number, y: number, R: number, rnd: () => number, n = 9): string {
  const pts: Vec[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI;
    const q = R * (0.7 + rnd() * 0.45);
    pts.push({ x: x + q * Math.cos(a), y: y + q * Math.sin(a) });
  }
  // smooth: a curve through the middles of the sides, bent towards each point
  const f = (v: number) => +v.toFixed(4);
  const mid = (i: number) => {
    const p = pts[i % n];
    const q = pts[(i + 1) % n];
    return `${f((p.x + q.x) / 2)},${f((p.y + q.y) / 2)}`;
  };
  let d = `M${mid(n - 1)}`;
  for (let i = 0; i < n; i++) d += `Q${f(pts[i].x)},${f(pts[i].y)} ${mid(i)}`;
  return `${d}Z`;
}

/** The Sun as the posters draw it: a wide soft golden glow (no rays), an orange disc mottled with darker and lighter patches,
 *  its edge glowing yellow. Seen close (a big disc) the glow stays a thin crown. */
function sunBody(r: number, time: number): ReactNode {
  void time;
  const near = r > 70;
  const patches: ReactNode[] = [];
  if (r > 9) {
    const rnd = rng(11);
    for (let k = 0; k < 46; k++) {
      const size = r * (0.05 + rnd() * 0.11);
      const a = rnd() * 2 * Math.PI;
      const d = Math.sqrt(rnd()) * (r * 0.92 - size);
      const dark = rnd() < 0.55;
      patches.push(<path key={k} d={blob(d * Math.cos(a), d * Math.sin(a), size, rnd)} fill={dark ? "#e0620c" : "#ffd84d"} opacity={dark ? 0.32 : 0.38} />);
    }
  }
  return (
    <>
      <circle r={near ? r + 260 : r * 6.5} fill="url(#sp-sun-halo)" />
      {near ? <circle r={r * 1.18} fill="url(#sp-sun-crown)" /> : <circle r={r * 3.2} fill="url(#sp-sun-glow)" />}
      <circle r={r} fill="url(#sp-sun-core)" />
      {patches}
      <circle r={r} fill="url(#sp-sun-limb)" />
      <circle r={r} fill="none" stroke="#fff0a8" strokeWidth={Math.max(1, r * 0.035)} opacity={0.75} />
    </>
  );
}

/** the Earth's lands and ice on a globe seen from the side (orthographic, the North Pole tilted towards us), turned
 *  by `turn` degrees since t = 0 (the Earth turns eastwards: what faces us moves to the right) */
function earthSurface(r: number, turn: number, site?: boolean): ReactNode {
  const lon0 = EARTH_LON0 - turn;
  const s0 = Math.sin(EARTH_TILT * deg);
  const c0 = Math.cos(EARTH_TILT * deg);
  // a point of the globe on the screen; one on the far side is put on the edge of the disc (so a land going round the edge
  // follows the edge)
  const at = (lon: number, lat: number): Vec & { seen: boolean } => {
    const l = (lon - lon0) * deg;
    const f = lat * deg;
    const x = Math.cos(f) * Math.sin(l);
    const y = c0 * Math.sin(f) - s0 * Math.cos(f) * Math.cos(l);
    const seen = s0 * Math.sin(f) + c0 * Math.cos(f) * Math.cos(l) >= 0;
    if (seen) return { x: r * x, y: -r * y, seen };
    const L = Math.hypot(x, y) || 1;
    return { x: (r * x) / L, y: (-r * y) / L, seen };
  };
  // edges cut every 3° so they bend round the globe
  const dense = (pts: LL[]): LL[] => {
    const out: LL[] = [];
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length];
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) / 3));
      for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
    });
    return out;
  };
  const xy = (q: Vec) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`;
  const lands: ReactNode[] = [];
  LANDS.forEach((l, k) => {
    const pts = dense(l.pts).map(([lon, lat]) => at(lon, lat));
    if (!pts.some((q) => q.seen)) return;
    lands.push(<path key={k} d={`M${pts.map(xy).join("L")}Z`} fill={l.fill} stroke={l.fill === ICE_C ? "#d6e6f2" : l.fill === SAND ? "none" : "#2e7d32"} strokeWidth={Math.max(0.4, r * 0.008)} strokeLinejoin="round" />);
  });
  const st = site ? at(3, 28) : null;
  return (
    <>
      {lands}
      {st && st.seen && <circle cx={st.x} cy={st.y} r={Math.max(3, r * 0.05)} fill="#ef4444" stroke="#ffffff" strokeWidth={1.2} />}
    </>
  );
}

function planetBody(kind: Globe, r: number, o: GlobeOpts): ReactNode {
  const light = o.light;
  const lit = { x: light.x * r * 0.42, y: light.y * r * 0.42 };
  const spec = <ellipse cx={lit.x} cy={lit.y} rx={r * 0.42} ry={r * 0.3} fill="url(#sp-spec)" transform={`rotate(${((Math.atan2(light.y, light.x) * 180) / Math.PI).toFixed(1)} ${lit.x.toFixed(1)} ${lit.y.toFixed(1)})`} />;
  switch (kind) {
    case "earth":
      return (
        <>
          <circle r={r * 1.25} fill="url(#sp-atmo)" />
          <circle r={r} fill="url(#sp-ocean)" />
          {r >= 9 && earthSurface(r, o.rot ?? EARTH_ROT0, o.site)}
          <circle r={r} fill="url(#sp-limb)" />
          {spec}
          {nightSide(r, light, "#a5d8ff", 0.6)}
        </>
      );
    case "moon": {
      // grey seas (maria), craters with a lit rim, a soft white glow round it (as in the posters)
      const rm = rng(3);
      const maria: [number, number, number][] = [
        [-0.28, -0.22, 0.26],
        [0.12, -0.34, 0.18],
        [0.1, 0.12, 0.24],
        [-0.36, 0.26, 0.14],
        [0.42, -0.02, 0.12],
      ];
      const craters = Array.from({ length: 14 }, () => {
        const a = rm() * 2 * Math.PI;
        const d = Math.sqrt(rm()) * 0.8;
        return [d * Math.cos(a), d * Math.sin(a), 0.035 + rm() * 0.07] as [number, number, number];
      });
      return (
        <>
          <circle r={r * 2.4} fill="url(#sp-moon-glow)" />
          <circle r={r} fill="url(#sp-moon)" />
          {r >= 5 && maria.map(([x, y, a], k) => <path key={`m${k}`} d={blob(x * r, y * r, a * r, rm, 10)} fill="#8c8c86" opacity={0.45} />)}
          {r >= 8 &&
            craters.map(([x, y, a], k) => (
              <g key={`c${k}`}>
                <circle cx={x * r} cy={y * r} r={a * r} fill="#9d9d97" opacity={0.7} />
                <circle cx={x * r - a * r * 0.18} cy={y * r - a * r * 0.18} r={a * r * 0.78} fill="#b9b9b3" opacity={0.8} />
                <circle cx={x * r} cy={y * r} r={a * r} fill="none" stroke="#f4f4f0" strokeWidth={Math.max(0.35, r * 0.01)} opacity={0.6} />
              </g>
            ))}
          <circle r={r} fill="none" stroke="#ffffff" strokeWidth={Math.max(0.6, r * 0.025)} opacity={0.35} />
          {nightSide(r, light, "#f1f5f9", 0.45)}
        </>
      );
    }
    case "mars": {
      // rusty orange, dark regions and lighter deserts, the great canyon, a white polar cap, a thin pink haze
      const rk = rng(41);
      const dark: [number, number, number][] = [
        [-0.35, 0.05, 0.3],
        [0.05, 0.25, 0.22],
        [0.4, -0.15, 0.2],
        [-0.1, -0.35, 0.18],
        [0.3, 0.5, 0.16],
        [-0.5, 0.45, 0.14],
      ];
      return (
        <>
          <circle r={r * 1.7} fill="url(#sp-glow-mars)" />
          <circle r={r} fill="url(#sp-mars)" />
          {r >= 5 &&
            unitDisc(
              r,
              <>
                {dark.map(([x, y, q], k) => (
                  <path key={`d${k}`} d={blob(x, y, q, rk, 10)} fill="#7a2a10" opacity={0.42} />
                ))}
                {Array.from({ length: 7 }, (_, k) => (
                  <path key={`l${k}`} d={blob(rk() * 1.4 - 0.7, rk() * 1.4 - 0.7, 0.1 + rk() * 0.12, rk, 9)} fill="#f6b07a" opacity={0.3} />
                ))}
                <path d="M-0.55,0.02 Q-0.2,-0.08 0.25,0.06" fill="none" stroke="#5a1c08" strokeWidth={0.04} opacity={0.5} strokeLinecap="round" />
                <path d={blob(0, -0.9, 0.3, rk, 12)} fill="#fff8f2" opacity={0.92} />
                <path d={blob(0, 0.95, 0.18, rk, 10)} fill="#fff1e6" opacity={0.6} />
              </>,
            )}
          {spec}
          {nightSide(r, light, "#fed7aa", 0.75)}
        </>
      );
    }
    case "venus": {
      // a pale golden ball wrapped in swirling clouds, a strong yellow glow
      return (
        <>
          <circle r={r * 1.8} fill="url(#sp-glow-venus)" />
          <circle r={r} fill="url(#sp-venus)" />
          {r >= 5 &&
            unitDisc(
              r,
              <>
                {(
                  [
                    [-0.75, -0.55, "#fff6dc", 0.45, 0.4],
                    [-0.4, -0.22, "#d9a75a", 0.35, 1.3],
                    [-0.05, 0.12, "#fff3d0", 0.45, 2.1],
                    [0.25, 0.42, "#cf9a4c", 0.32, 2.9],
                    [0.55, 0.75, "#fff1cc", 0.4, 3.6],
                  ] as [number, number, string, number, number][]
                ).map(([y1, y2, col, op, ph], k) => (
                  <path key={k} d={wavyBand(y1, y2, 0.07, 4.5, ph)} fill={col} opacity={op} />
                ))}
              </>,
            )}
          {spec}
          {nightSide(r, light, "#fef3c7", 0.75)}
        </>
      );
    }
    case "mercury": {
      // a small grey-brown ball covered with craters
      const rk = rng(23);
      return (
        <>
          <circle r={r * 1.6} fill="url(#sp-glow-mercury)" />
          <circle r={r} fill="url(#sp-mercury)" />
          {r >= 5 &&
            unitDisc(
              r,
              <>
                {Array.from({ length: 4 }, (_, k) => (
                  <path key={`p${k}`} d={blob(rk() * 1.2 - 0.6, rk() * 1.2 - 0.6, 0.2 + rk() * 0.15, rk, 10)} fill="#7d7066" opacity={0.35} />
                ))}
                {Array.from({ length: 18 }, (_, k) => {
                  const a = rk() * 2 * Math.PI;
                  const d = Math.sqrt(rk()) * 0.85;
                  const q = 0.04 + rk() * 0.08;
                  const x = d * Math.cos(a);
                  const y = d * Math.sin(a);
                  return (
                    <g key={`c${k}`}>
                      <circle cx={x} cy={y} r={q} fill="#7a6e64" opacity={0.6} />
                      <circle cx={x - q * 0.2} cy={y - q * 0.2} r={q * 0.75} fill="#b3a598" opacity={0.7} />
                    </g>
                  );
                })}
              </>,
            )}
          {nightSide(r, light, "#e7e5e4", 0.75)}
        </>
      );
    }
    case "jupiter": {
      // cream and brown cloud belts with wavy edges, the Great Red Spot, small white storms
      const rk = rng(5);
      return (
        <>
          <circle r={r * 1.6} fill="url(#sp-glow-jupiter)" />
          <circle r={r} fill="url(#sp-jupiter)" />
          {unitDisc(
            r,
            <>
              {(
                [
                  [-1.05, -0.74, "#9c6b45", 0.5],
                  [-0.6, -0.4, "#a8714a", 0.7],
                  [-0.32, -0.2, "#f3e2c4", 0.55],
                  [-0.12, 0.06, "#b98153", 0.65],
                  [0.14, 0.3, "#93603c", 0.7],
                  [0.4, 0.52, "#f1dcb8", 0.5],
                  [0.62, 0.82, "#a8774e", 0.55],
                ] as [number, number, string, number][]
              ).map(([y1, y2, col, op], k) => (
                <path key={k} d={wavyBand(y1, y2, 0.025, 11, k * 1.7)} fill={col} opacity={op} />
              ))}
              <ellipse cx={0.3} cy={0.38} rx={0.2} ry={0.1} fill="#e9b28c" opacity={0.85} />
              <ellipse cx={0.3} cy={0.38} rx={0.15} ry={0.07} fill="#c4512b" opacity={0.9} />
              {Array.from({ length: 4 }, (_, k) => (
                <ellipse key={`w${k}`} cx={rk() * 1.2 - 0.6} cy={k % 2 ? -0.47 : 0.6} rx={0.05} ry={0.025} fill="#fbf3e4" opacity={0.75} />
              ))}
            </>,
          )}
          {spec}
          {nightSide(r, light, "#fde7c8", 0.75)}
        </>
      );
    }
    case "saturn": {
      // pale golden belts, and its rings: the wide bright B ring, the Cassini division, the A ring, the faint C ring
      const rings: [number, number, string, number][] = [
        [1.32, 0.16, "#8d7a55", 0.45],
        [1.62, 0.36, "#e8d6a6", 0.85],
        [1.86, 0.08, "#c9b07a", 0.7],
        [2.06, 0.22, "#d8c391", 0.75],
        [2.22, 0.06, "#bda673", 0.5],
      ];
      const k = 0.34;
      const ring = (front: boolean) =>
        rings.map(([R, w, col, op], i) => (
          <path key={`${front}${i}`} d={`M${-r * R},0 A${r * R},${r * R * k} 0 0 ${front ? 0 : 1} ${r * R},0`} fill="none" stroke={col} strokeWidth={Math.max(0.6, r * w)} opacity={op} />
        ));
      return (
        <g transform="rotate(-16)">
          <circle r={r * 1.5} fill="url(#sp-glow-saturn)" />
          {ring(false)}
          <circle r={r} fill="url(#sp-saturn)" />
          {unitDisc(
            r,
            <>
              {(
                [
                  [-0.9, -0.62, "#b8955a", 0.45],
                  [-0.45, -0.3, "#c9a866", 0.5],
                  [-0.12, 0.04, "#f6e7c0", 0.5],
                  [0.2, 0.36, "#bf9d5f", 0.5],
                  [0.55, 0.75, "#a98a52", 0.45],
                ] as [number, number, string, number][]
              ).map(([y1, y2, col, op], i) => (
                <path key={i} d={wavyBand(y1, y2, 0.015, 8, i)} fill={col} opacity={op} />
              ))}
            </>,
          )}
          {nightSide(r, light, "#fef3c7", 0.75)}
          {ring(true)}
        </g>
      );
    }
    default:
      return <circle r={r} fill="url(#sp-moon)" />;
  }
}

/** A satellite at c, as the posters draw one: a silver box with a band of gold foil, two long solar-panel wings on booms, a
 *  large white dish turned towards the planet (`toward`: the screen angle from it to the planet, degrees), a small dish and
 *  an antenna; k its size (about 58·k px from wing tip to wing tip) */
export function drawSatellite(c: Vec, toward: number, k = 1): ReactNode {
  // a wing: a long panel seen a little in perspective (its far end slightly narrower), its cells and frame
  const wing = (x0: number, x1: number, key: string) => {
    const far = Math.abs(x1) > Math.abs(x0) ? x1 : x0;
    const near = far === x1 ? x0 : x1;
    const top = (x: number) => (x === far ? -7.5 : -6);
    const bot = (x: number) => (x === far ? 2.5 : 4);
    const pts = [
      [near, top(near)],
      [far, top(far)],
      [far, bot(far)],
      [near, bot(near)],
    ];
    const cells: ReactNode[] = [];
    for (let i = 1; i < 6; i++) {
      const x = near + ((far - near) * i) / 6;
      const f = i / 6;
      cells.push(<line key={i} x1={x} y1={-6 - 1.5 * f} x2={x} y2={4 - 1.5 * f} stroke="#9cc0ff" strokeWidth={0.45} opacity={0.55} />);
    }
    return (
      <g key={key}>
        <path d={`M${pts.map((q) => q.join(",")).join("L")}Z`} fill="url(#sp-panel)" stroke="#bcd4ff" strokeWidth={0.7} strokeLinejoin="round" />
        {cells}
        <line x1={near} y1={-1} x2={far} y2={-2.5} stroke="#9cc0ff" strokeWidth={0.45} opacity={0.55} />
        <path d={`M${near},${top(near) + 0.8}L${far},${top(far) + 0.8}`} stroke="#ffffff" strokeWidth={0.6} opacity={0.25} />
      </g>
    );
  };
  return (
    <g transform={`translate(${c.x.toFixed(1)},${c.y.toFixed(1)}) rotate(${(toward - 90).toFixed(1)}) scale(${(0.62 * k).toFixed(3)})`}>
      <circle r={30} fill="url(#sp-star)" opacity={0.12} />
      {/* the booms and the wings */}
      <line x1={-8} y1={-1} x2={-17} y2={-1} stroke="#cbd5e1" strokeWidth={1.4} />
      <line x1={11} y1={-3} x2={19} y2={-3} stroke="#94a3b8" strokeWidth={1.4} />
      {wing(-17, -47, "l")}
      {wing(19, 49, "r")}
      {/* the body: front, top and side faces, a band of gold foil */}
      <path d="M-8,-8 L-4,-12 L12,-12 L8,-8 Z" fill="#f8fafc" stroke="#94a3b8" strokeWidth={0.5} strokeLinejoin="round" />
      <path d="M8,-8 L12,-12 L12,4 L8,8 Z" fill="#64748b" stroke="#475569" strokeWidth={0.5} strokeLinejoin="round" />
      <rect x={-8} y={-8} width={16} height={16} fill="url(#sp-sat-body)" stroke="#64748b" strokeWidth={0.5} />
      <rect x={-8} y={1} width={16} height={4} fill="url(#sp-foil)" opacity={0.95} />
      <path d="M8,1 L12,-3 L12,1 L8,5 Z" fill="#a8741c" />
      <line x1={-5} y1={-5} x2={5} y2={-5} stroke="#ffffff" strokeWidth={0.6} opacity={0.6} />
      {/* the small dish and the antenna on top */}
      <line x1={-3} y1={-12} x2={-6} y2={-16} stroke="#cbd5e1" strokeWidth={0.9} />
      <ellipse cx={-7} cy={-17} rx={4.2} ry={1.7} fill="url(#sp-dish)" stroke="#94a3b8" strokeWidth={0.5} transform="rotate(-25 -7 -17)" />
      <line x1={6} y1={-12} x2={6} y2={-20} stroke="#e2e8f0" strokeWidth={0.7} />
      <circle cx={6} cy={-20.5} r={1.1} fill="#f87171" />
      {/* the large dish, towards the planet: its bowl, its white rim, the feed in front of it */}
      <rect x={-1.6} y={8} width={3.2} height={3} fill="#94a3b8" />
      <path d="M-11,15 Q0,7 11,15 Z" fill="#cbd5e1" stroke="#94a3b8" strokeWidth={0.5} />
      <ellipse cx={0} cy={15} rx={11} ry={3} fill="url(#sp-dish)" stroke="#94a3b8" strokeWidth={0.6} />
      <path d="M-8,15.8 L0,21 L8,15.8" fill="none" stroke="#cbd5e1" strokeWidth={0.6} />
      <circle cx={0} cy={21} r={1.2} fill="#e2e8f0" stroke="#64748b" strokeWidth={0.4} />
    </g>
  );
}

/** a name on a thin leader line, up and to the right of an object of radius r at c (or to the left) */
export function nameTag(c: Vec, r: number, text: string, left = false, color = "#e2e8f0"): { node: ReactNode; box: { x0: number; y0: number; x1: number; y1: number } } {
  const sx = left ? -1 : 1;
  const p1 = { x: c.x + sx * (r + 2) * 0.72, y: c.y - (r + 2) * 0.72 };
  const p2 = { x: p1.x + sx * 12, y: p1.y - 12 };
  const p3 = { x: p2.x + sx * 10, y: p2.y };
  const w = text.length * 7.2 + 4;
  const tx = p3.x + sx * 4;
  const node = (
    <g pointerEvents="none">
      <path d={`M${p1.x.toFixed(1)},${p1.y.toFixed(1)}L${p2.x.toFixed(1)},${p2.y.toFixed(1)}L${p3.x.toFixed(1)},${p3.y.toFixed(1)}`} fill="none" stroke={color} strokeWidth={0.8} opacity={0.7} />
      <circle cx={p1.x} cy={p1.y} r={1.4} fill={color} opacity={0.8} />
      <text x={tx} y={p3.y + 4} textAnchor={left ? "end" : "start"} fontFamily="Segoe UI, Tahoma, sans-serif" fontSize={11} fontWeight={600} letterSpacing={1.1} fill={color} paintOrder="stroke" stroke="rgba(2,6,20,0.7)" strokeWidth={3}>
        {text}
      </text>
    </g>
  );
  const x0 = left ? tx - w : tx;
  return { node, box: { x0: x0 - 2, y0: p3.y - 9, x1: x0 + w + 2, y1: p3.y + 6 } };
}

/** A trail along screen points: a soft glow under a bright line (the path already travelled) */
export function glowPath(d: string, color: string, key: string): ReactNode {
  return (
    <g key={key}>
      <path d={d} fill="none" stroke={color} strokeWidth={7} opacity={0.1} strokeLinejoin="round" strokeLinecap="round" />
      <path d={d} fill="none" stroke={color} strokeWidth={3.2} opacity={0.18} strokeLinejoin="round" strokeLinecap="round" />
      <path d={d} fill="none" stroke={color} strokeWidth={2} opacity={0.95} strokeDasharray={ORBIT_DASH} strokeLinejoin="round" strokeLinecap="round" />
    </g>
  );
}

/** the dashes of an orbit (as the posters draw them: long dashes) */
export const ORBIT_DASH = "11 7";

/** An orbit as the posters draw it: long dashes in its colour (the part still to come dimmer), the plane inside it shaded */
export function orbitLine(d: string, color: string, key: string, dim = false): ReactNode {
  return <path key={key} d={d} fill="none" stroke={color} strokeWidth={dim ? 1.6 : 2} strokeDasharray={ORBIT_DASH} strokeLinecap="round" opacity={dim ? 0.5 : 0.85} />;
}

/** the plane of a closed orbit: a faint wash of its colour inside it */
export function orbitPlane(pts: Vec[], color: string, key: string): ReactNode {
  return <path key={key} d={`M${pts.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join("L")}Z`} fill={color} opacity={0.07} stroke="none" />;
}

/** the first turn of a path that comes back to where it started (an orbit), or null (it never closes) */
export function firstLap(all: Vec[]): Vec[] | null {
  let run = 0;
  let seg = 0;
  for (let i = 1; i < all.length; i++) {
    const L = Math.hypot(all[i].x - all[i - 1].x, all[i].y - all[i - 1].y);
    run += L;
    seg = Math.max(seg, L);
    if (run > 120 && Math.hypot(all[i].x - all[0].x, all[i].y - all[0].y) < Math.max(6, seg * 1.5)) return all.slice(0, i + 1);
  }
  return null;
}

/** small arrowheads along a path (screen points), one about every `every` px, pointing the way it goes */
export function pathArrows(all: Vec[], color: string, key: string, every = 170, most = 8): ReactNode {
  // an orbit gone round several times: the arrows on its first turn only (else they pile up on the same places)
  const pts = firstLap(all) ?? all;
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  if (total < 60) return null;
  const n = Math.max(1, Math.min(most, Math.floor(total / every)));
  const step = total / n;
  const out: ReactNode[] = [];
  let next = step / 2;
  let run = 0;
  for (let i = 1; i < pts.length && out.length < n; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const L = Math.hypot(b.x - a.x, b.y - a.y);
    while (L > 0 && run + L >= next && out.length < n) {
      const f = (next - run) / L;
      const x = a.x + (b.x - a.x) * f;
      const y = a.y + (b.y - a.y) * f;
      const ang = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
      out.push(<path key={out.length} d="M-6,-5 L5,0 L-6,5 L-3.2,0 Z" fill={color} stroke="rgba(2,6,20,0.5)" strokeWidth={0.6} opacity={0.95} transform={`translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${ang.toFixed(1)})`} />);
      next += step;
    }
    run += L;
  }
  return <g key={key}>{out}</g>;
}

// ---------- the terrestrial frame: the scene seen turning with the Earth ----------

/** The run seen from a frame that turns with the Earth (centre O, ω = 2π / sidereal day): every position turned back by
 *  ω·t, the velocities relative to the turning frame (v′ = v − ω × r), the forces turned with them */
export function rotatingSim(sim: Sim, omega: number): Sim {
  const turn = (x: number, y: number, a: number): [number, number] => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  const get = (i: number, b: number, f: number) => {
    const a = -omega * i * sim.dt;
    if (f === BF.x || f === BF.y) {
      const p = turn(sim.get(i, b, BF.x), sim.get(i, b, BF.y), a);
      return f === BF.x ? p[0] : p[1];
    }
    if (f === BF.vx || f === BF.vy) {
      const p = turn(sim.get(i, b, BF.x), sim.get(i, b, BF.y), a);
      const v = turn(sim.get(i, b, BF.vx), sim.get(i, b, BF.vy), a);
      return f === BF.vx ? v[0] + omega * p[1] : v[1] - omega * p[0];
    }
    if (f === BF.ax || f === BF.ay) {
      const q = turn(sim.get(i, b, BF.ax), sim.get(i, b, BF.ay), a);
      return f === BF.ax ? q[0] : q[1];
    }
    return sim.get(i, b, f);
  };
  return new Proxy(sim, {
    get(target, prop) {
      if (prop === "get") return get;
      if (prop === "posAt")
        return (i: number, id: string) => {
          const b = target.bodyIndex(id);
          return b < 0 ? target.posAt(i, id) : { x: get(i, b, BF.x), y: get(i, b, BF.y) };
        };
      if (prop === "forcesAt")
        return (i: number) => {
          const a = -omega * i * target.dt;
          return target.forcesAt(i).map((list) =>
            list.map((f) => {
              const [x, y] = turn(f.x, f.y, a);
              return { ...f, x, y };
            }),
          );
        };
      if (prop === "surfaceOf") return () => null;
      const v = Reflect.get(target, prop, target);
      return typeof v === "function" ? v.bind(target) : v;
    },
  });
}
