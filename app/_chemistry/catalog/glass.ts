// What the bench needs to know about each component it can hold (step 1: the glassware, the stand and its clamps): its shape
// family (how it is drawn), its size in mm (real proportions: a burette really is ~60 cm next to a 250 mL beaker), whether it
// stands by itself, where a clamp may grip it, its opening (what can go into it), and what it can go into.
// Heights are measured up from the item's bottom (b), widths across its axis.

import { DROPPERS, RECIPES, WASH_BOTTLE } from "../core/reagents";
import { SOLIDS } from "../core/solids";

export type Family =
  | "beaker"
  | "erlenmeyer"
  | "volumetric"
  | "round"
  | "cylinder"
  | "pipetteVol"
  | "pipetteGrad"
  | "burette"
  | "tube"
  | "rack"
  | "funnel"
  | "stand"
  | "clamp"
  | "hotPlate"
  | "stirrer"
  | "bath"
  | "bottle"
  | "washBottle"
  | "probe"
  | "cell"
  | "thermometer"
  | "logger"
  | "balance"
  | "jar"
  | "boat"
  | "dropper"
  | "stopper"
  | "syringe"
  | "trough"
  | "pressure"
  | "strip"
  | "splint"
  | "mantle"
  | "condenser"
  | "electrode"
  | "bridge"
  | "meter"
  | "supply"
  | "distill"
  | "sepFunnel"
  | "burner"
  | "tripod"
  | "holder"
  | "rod"
  | "migration"
  | "loop";

/** what a sensor measures: conductivity σ, conductance G, pH, temperature, gas pressure */
export type Sensor = "sigma" | "G" | "pH" | "T" | "P";

export interface Opening {
  /** inner radius at the top, mm */
  r: number;
  /** height of the inner bottom above the item's bottom, mm */
  floor: number;
}

export interface Spec {
  family: Family;
  /** widest width, mm */
  w: number;
  /** height, mm (for the clamp: its length, along the arm) */
  h: number;
  /** nominal volume, mL (glassware) */
  capacity?: number;
  /** stands by itself on a flat surface; otherwise it lies down when left on the table */
  stands: boolean;
  /** a clamp can grip it between these heights (mm from its bottom), at this radius */
  grip?: { from: number; to: number; r: number };
  /** it can receive things through its top */
  opening?: Opening;
  /** it can go into an opening: the radius of the part that goes in, and how deep it goes (funnel: its stem, resting on the
   *  rim; pipette: down to near the floor) */
  insert?: { r: number; mode: "stem" | "toFloor" | "stopper" | "mouth" | "bridge"; depth?: number };
  /** shape details for the drawing */
  shape?: Record<string, number>;
  /** what stays on the glass when it is emptied, mL (it is never quite dry again) */
  film?: number;
  /** a stock that is poured from and never runs out (a reagent bottle, the wash bottle, a solid's jar) */
  source?: boolean;
  /** a sensor: what it measures, and how high from its tip its sensing part goes (it must be under the liquid) */
  sensor?: Sensor;
  sense?: number;
  /** the mass of the empty piece, g (for the balance) */
  mass?: number;
}

/** a surface things stand on: from/to (mm from the item's axis, toward the side it faces) and its height */
export interface Surface {
  from: number;
  to: number;
  h: number;
}

const beaker = (w: number, h: number, capacity: number): Spec => ({
  family: "beaker",
  w,
  h,
  capacity,
  stands: true,
  opening: { r: w / 2 - 2, floor: 3 },
  film: 0.5,
});
const erlen = (w: number, h: number, neck: number, neckH: number, capacity: number): Spec => ({
  family: "erlenmeyer",
  w,
  h,
  capacity,
  stands: true,
  grip: { from: h - neckH + 4, to: h - 3, r: neck / 2 },
  opening: { r: neck / 2 - 2, floor: 3 },
  shape: { neck, neckH },
  film: 0.5,
});
const volumetric = (bulb: number, h: number, neck: number, capacity: number): Spec => ({
  family: "volumetric",
  w: bulb,
  h,
  capacity,
  stands: true,
  grip: { from: bulb + 10, to: h - 5, r: neck / 2 },
  opening: { r: neck / 2 - 1.5, floor: 3 },
  shape: { bulb, neck },
  film: 0.5,
});
const cylinder = (d: number, h: number, foot: number, capacity: number): Spec => ({
  family: "cylinder",
  w: foot,
  h,
  capacity,
  stands: true,
  grip: { from: h * 0.4, to: h - 10, r: d / 2 },
  opening: { r: d / 2 - 1.5, floor: 10 },
  shape: { d, foot },
  film: d > 20 ? 0.4 : 0.1,
});
const pipetteVol = (h: number, bulb: number, bulbH: number, capacity: number): Spec => ({
  family: "pipetteVol",
  w: bulb,
  h,
  capacity,
  stands: false,
  grip: { from: h * 0.62, to: h - 15, r: 3.5 },
  insert: { r: 2.5, mode: "toFloor" },
  shape: { bulb, bulbH },
  film: 0.05,
});

export const SPECS: Readonly<Record<string, Spec>> = {
  "beaker-100": beaker(52, 72, 100),
  "beaker-250": beaker(70, 95, 250),
  "beaker-500": beaker(86, 120, 500),
  "erlenmeyer-100": erlen(70, 110, 24, 30, 100),
  "erlenmeyer-250": erlen(84, 140, 34, 38, 250),
  "volumetric-50": volumetric(47.5, 150, 12, 50),
  "volumetric-100": volumetric(59.3, 180, 14, 100),
  "volumetric-250": volumetric(79.6, 235, 16, 250),
  "volumetric-1000": volumetric(124.9, 330, 22, 1000),
  "round-250": {
    family: "round",
    w: 84,
    h: 134,
    capacity: 250,
    stands: true, // on its cork ring
    grip: { from: 92, to: 130, r: 14 },
    opening: { r: 12, floor: 3 },
    shape: { r: 42, neck: 28 },
    film: 0.5,
  },
  "cylinder-10": cylinder(14, 150, 40, 10),
  "cylinder-50": cylinder(24, 205, 56, 50),
  "cylinder-100": cylinder(30, 255, 70, 100),
  "pipette-5": pipetteVol(330, 12.1, 70, 5),
  "pipette-10": pipetteVol(380, 15.5, 90, 10),
  "pipette-20": pipetteVol(420, 19.9, 110, 20),
  "pipette-grad-10": {
    family: "pipetteGrad",
    w: 9.5,
    h: 340,
    capacity: 10,
    stands: false,
    grip: { from: 220, to: 325, r: 4.75 },
    insert: { r: 2.5, mode: "toFloor" },
    film: 0.05,
  },
  "burette-25": {
    family: "burette",
    w: 30,
    h: 600,
    capacity: 25,
    stands: false,
    grip: { from: 160, to: 585, r: 6.5 },
    opening: { r: 4.5, floor: 100 },
    shape: { d: 12 },
    film: 0.1,
  },
  "test-tube": {
    family: "tube",
    w: 16,
    h: 150,
    stands: false,
    grip: { from: 55, to: 140, r: 8.5 },
    opening: { r: 6.5, floor: 2 },
    film: 0.1,
  },
  "tube-rack": {
    family: "rack",
    w: 190,
    h: 75,
    stands: true,
    shape: { slots: 6 },
  },
  // the separating funnel: a pear, its neck at the top (for a stopper), a stopcock over its stem; held in a clamp by its neck
  "separating-funnel": {
    family: "sepFunnel",
    w: 74,
    h: 315,
    capacity: 250,
    stands: false,
    grip: { from: 288, to: 311, r: 11.5 },
    opening: { r: 10, floor: 100 },
    film: 0.3,
    mass: 140,
  },
  funnel: {
    family: "funnel",
    w: 72,
    h: 115,
    stands: false,
    grip: { from: 40, to: 62, r: 4 },
    insert: { r: 4, mode: "stem", depth: 32 },
  },
  stand: { family: "stand", w: 220, h: 640, stands: true },
  clamp: { family: "clamp", w: 28, h: 160, stands: true },
  [WASH_BOTTLE]: {
    family: "washBottle",
    w: 66,
    h: 175,
    stands: true,
    source: true,
  },
  // instruments
  "cond-probe": {
    family: "probe",
    w: 16,
    h: 180,
    stands: false,
    grip: { from: 100, to: 172, r: 8 },
    insert: { r: 7, mode: "toFloor" },
    sensor: "sigma",
    sense: 18,
    mass: 60,
  },
  "ph-probe": {
    family: "probe",
    w: 14,
    h: 175,
    stands: false,
    grip: { from: 100, to: 168, r: 7 },
    insert: { r: 6, mode: "toFloor" },
    sensor: "pH",
    sense: 12,
    mass: 55,
  },
  "cond-cell": {
    family: "cell",
    w: 30,
    h: 150,
    stands: false,
    grip: { from: 90, to: 145, r: 10 },
    insert: { r: 14, mode: "toFloor" },
    sensor: "G",
    sense: 30,
    mass: 70,
  },
  thermometer: {
    family: "thermometer",
    w: 8,
    h: 260,
    stands: false,
    grip: { from: 120, to: 250, r: 4 },
    insert: { r: 3, mode: "toFloor" },
    sensor: "T",
    sense: 15,
    mass: 20,
  },
  logger: { family: "logger", w: 150, h: 100, stands: true, mass: 400 },
  // what heats, cools and stirs: glassware stands on them
  "hot-plate": { family: "hotPlate", w: 170, h: 42, stands: true },
  stirrer: { family: "stirrer", w: 200, h: 46, stands: true },
  "water-bath": { family: "bath", w: 240, h: 120, stands: true },
  "ice-bath": { family: "bath", w: 240, h: 100, stands: true },
  balance: { family: "balance", w: 200, h: 56, stands: true },
  // gases: stoppers (their holes take delivery tubes), the gas syringe, the water trough (a tube or a graduated cylinder
  // stands upside down in it, full of water), the pressure sensor
  "stopper-0": { family: "stopper", w: 30, h: 24, stands: true, insert: { r: 3, mode: "stopper" }, mass: 15 },
  "stopper-1": { family: "stopper", w: 30, h: 24, stands: true, insert: { r: 3, mode: "stopper" }, mass: 15 },
  "stopper-2": { family: "stopper", w: 30, h: 24, stands: true, insert: { r: 3, mode: "stopper" }, mass: 15 },
  "gas-syringe": { family: "syringe", w: 350, h: 46, stands: true, mass: 180 },
  "water-trough": { family: "trough", w: 260, h: 95, stands: true, mass: 600 },
  "pressure-sensor": { family: "pressure", w: 48, h: 66, stands: true, sensor: "P", mass: 90 },
  // tests and organic chemistry: a strip of pH paper dipped in, a wooden splint held at a mouth, the heating mantle under a
  // round-bottom flask, the reflux condenser in its neck
  "ph-paper": { family: "strip", w: 10, h: 80, stands: false, insert: { r: 2.5, mode: "toFloor" }, sense: 10, mass: 0.1 },
  splint: { family: "splint", w: 6, h: 160, stands: false, insert: { r: 2, mode: "mouth" }, mass: 2 },
  "heating-mantle": { family: "mantle", w: 160, h: 80, stands: true, mass: 1500 },
  // the Bunsen burner (its flame over its tube: yellow with the air hole shut, blue and hotter with it open) and the tripod
  // with its wire gauze that glassware stands on over it (the burner goes under it, between its legs)
  burner: { family: "burner", w: 64, h: 110, stands: true, mass: 600 },
  tripod: { family: "tripod", w: 130, h: 175, stands: true, mass: 500 },
  // the wooden test-tube holder: it grips a test tube and stays where it is let go, as held in the hand (over a flame); the
  // glass rod: it stands in a container, to stir with
  tongs: { family: "holder", w: 24, h: 16, stands: false, mass: 30 },
  // 2AS: ion migration: a strip of wet filter paper on a glass plate, a clip at each end (wired to the DC supply); a drop put
  // in its middle (it holds only a drop)
  "migration-strip": { family: "migration", w: 220, h: 16, stands: true, mass: 60 },
  // flame tests: a wire loop on a handle; dipped into a solution it takes some up, held in a flame it colours it
  "wire-loop": { family: "loop", w: 8, h: 180, stands: false, insert: { r: 2, mode: "toFloor" }, mass: 10 },
  "glass-rod": { family: "rod", w: 6, h: 250, stands: false, insert: { r: 3, mode: "toFloor" }, mass: 15 },
  // electricity: electrodes (they go into a beaker, several in one), the salt bridge (its legs in two beakers), the meters,
  // the DC supply and the low-voltage AC generator
  "zinc-strip": { family: "electrode", w: 12, h: 140, stands: false, insert: { r: 2, mode: "toFloor" }, sense: 20, mass: 5 },
  "copper-strip": { family: "electrode", w: 12, h: 140, stands: false, insert: { r: 2, mode: "toFloor" }, sense: 20, mass: 5 },
  "graphite-electrodes": { family: "electrode", w: 10, h: 150, stands: false, insert: { r: 2, mode: "toFloor" }, sense: 20, mass: 10 },
  "salt-bridge": { family: "bridge", w: 150, h: 110, stands: false, insert: { r: 4, mode: "bridge" }, mass: 30 },
  voltmeter: { family: "meter", w: 110, h: 80, stands: true, mass: 300 },
  ammeter: { family: "meter", w: 110, h: 80, stands: true, mass: 300 },
  "dc-supply": { family: "supply", w: 160, h: 80, stands: true, mass: 1200 },
  "ac-generator": { family: "supply", w: 160, h: 80, stands: true, mass: 1200 },
  // the distillation set-up: a still head (its thermometer at the vapour outlet) and a slanting condenser, in a flask's neck;
  // the distillate drips from its outlet into what stands under it
  distillation: {
    family: "distill",
    w: 40,
    h: 150,
    stands: false,
    insert: { r: 9, mode: "stem", depth: 25 },
    sensor: "T",
    mass: 400,
  },
  condenser: {
    family: "condenser",
    w: 36,
    h: 320,
    stands: false,
    grip: { from: 120, to: 300, r: 13 },
    insert: { r: 9, mode: "stem", depth: 30 },
    mass: 250,
  },
  "weighing-boat": {
    family: "boat",
    w: 64,
    h: 12,
    stands: true,
    opening: { r: 28, floor: 1 },
    mass: 2,
  },
  "watch-glass": {
    family: "boat",
    w: 80,
    h: 10,
    stands: true,
    opening: { r: 36, floor: 1 },
    mass: 25,
  },
  // the indicators' dropper bottles
  ...Object.fromEntries(
    Object.keys(DROPPERS).map((id) => [
      id,
      {
        family: "dropper",
        w: 34,
        h: 92,
        stands: true,
        source: true,
      } satisfies Spec,
    ]),
  ),
  // the solids' jars
  ...Object.fromEntries(
    Object.keys(SOLIDS)
      .filter((id) => !SOLIDS[id].made)
      .map((id) => [
        id,
        {
          family: "jar",
          w: 64,
          h: 90,
          stands: true,
          source: true,
        } satisfies Spec,
      ]),
  ),
  // every bottle of the shelf's reagents that pours (step 2: the liquids; solids, indicators and tests come later)
  ...Object.fromEntries(
    Object.keys(RECIPES).map((id) => [
      id,
      {
        family: "bottle",
        w: 68,
        h: 150,
        stands: true,
        source: true,
      } satisfies Spec,
    ]),
  ),
};

/** what is let out through a stopcock at its bottom: the burette, the separating funnel */
export const hasStopcock = (kind: string) => {
  const f = SPECS[kind]?.family;
  return f === "burette" || f === "sepFunnel";
};

/** the burner's flame: how high it reaches over its tube (mm) and how hot it heats (°C), with the air hole shut (a yellow,
 *  sooty flame) or open (blue, hotter) */
export const FLAME = { yellow: { h: 80, T: 450 }, blue: { h: 55, T: 650 } } as const;
export const flameOf = (air: boolean | undefined) => (air ? FLAME.blue : FLAME.yellow);

/** the components that can be put on the bench in this step */
export const isPlaceable = (kind: string) => kind in SPECS;
export const specOf = (kind: string): Spec => {
  const s = SPECS[kind];
  if (!s) throw new Error(`Unknown component "${kind}"`);
  return s;
};

// ---- The stand and its clamps ----

/** the stand's base plate (mm, from the rod's axis, toward the clamp side): a surface things stand on */
export const STAND = {
  baseFrom: -45,
  baseTo: 175,
  baseH: 14,
  rodR: 5,
  rodTop: 640,
  clampMin: 60,
  clampMax: 615,
} as const;
/** a clamp: its boss on the rod, its arm, its jaws (the jaws' centre is `reach` from the rod's axis) */
export const CLAMP = { reach: 125, bossW: 26, bossH: 22, jawsH: 30 } as const;

/** the test-tube rack's slots (x from the rack's centre) and the height a tube's bottom rests at */
export const RACK = {
  slotXs: [-75, -45, -15, 15, 45, 75] as readonly number[],
  floor: 8,
  slotR: 10,
} as const;

/** a stopper fits necks of these inner radii (mm) and sits this deep in them */
export const STOPPER = { minR: 3, maxR: 16, depth: 14 } as const;
/** a tube or a graduated cylinder upside down in a water trough stands this high over its floor (the delivery tube goes under) */
export const INVERTED_LIFT = 12;
/** the gas syringe: what it holds, mL; its barrel's length for that, mm; its axis's height, mm */
export const SYRINGE = { mL: 100, length: 160, axis: 26 } as const;

/** the empty pieces' masses, g */
const MASS: Readonly<Record<string, number>> = {
  "beaker-100": 50,
  "beaker-250": 100,
  "beaker-500": 170,
  "erlenmeyer-100": 70,
  "erlenmeyer-250": 110,
  "volumetric-50": 45,
  "volumetric-100": 60,
  "volumetric-250": 100,
  "volumetric-1000": 260,
  "round-250": 100,
  "cylinder-10": 30,
  "cylinder-50": 70,
  "cylinder-100": 110,
  "pipette-5": 15,
  "pipette-10": 18,
  "pipette-20": 25,
  "pipette-grad-10": 15,
  "burette-25": 80,
  "test-tube": 10,
  "tube-rack": 150,
  funnel: 40,
  stand: 2000,
  clamp: 250,
};
export const massOf = (kind: string): number =>
  specOf(kind).mass ?? MASS[kind] ?? (specOf(kind).family === "bottle" ? 400 : specOf(kind).family === "jar" ? 200 : 100);

/** the surface a stand's base or a balance's pan offers (null: things do not stand on it) */
export function surfaceOf(kind: string, dir: 1 | -1): Surface | null {
  const s = SPECS[kind];
  if (!s) return null;
  if (s.family === "stand")
    return dir === 1 ? { from: STAND.baseFrom, to: STAND.baseTo, h: STAND.baseH } : { from: -STAND.baseTo, to: -STAND.baseFrom, h: STAND.baseH };
  if (s.family === "balance") return { from: -66, to: 66, h: s.h };
  if (s.family === "hotPlate") return { from: -72, to: 72, h: s.h };
  if (s.family === "stirrer") return { from: -88, to: 88, h: s.h };
  if (s.family === "bath" || s.family === "trough") return { from: -s.w / 2 + 14, to: s.w / 2 - 14, h: 6 }; // its floor, inside its walls
  if (s.family === "mantle") return { from: -45, to: 45, h: 38 }; // down in its bowl
  if (s.family === "tripod") return { from: -55, to: 55, h: s.h }; // its gauze
  return null;
}
