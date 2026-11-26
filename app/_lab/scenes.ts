import type { ElementKind, BodyShape, SceneKind, VectorKind, VectorStyle } from "./types";

// Each scene type is only values (view, scale, units, step, defaults), so a new scene type is a new entry here.
/** surfaces already made, placed as floors and walls */
export type SurfaceTool = "ground" | "road" | "table" | "brick-wall" | "building" | "cliff";
/** curved tracks: a loop or a sphere, a bowl or a dome, a curved ramp */
export type CurveTool = "circle" | "semicircle" | "quarter";

export interface SceneDef {
  kind: SceneKind;
  name: string;
  view: "side" | "top";
  pxPerM: number; // screen pixels per metre at zoom 1
  dt: number; // engine step, s
  rates: number[]; // playback speeds offered (1 = real time)
  rate: number; // default speed
  tau: number; // default chronophotography interval
  duration: number; // default longest run
  gravity: boolean; // uniform weight in the plane of the scene
  friction: number; // default friction coefficient of new surfaces
  lengthUnit: "m" | "km";
  gridStep: number; // m, the major grid line (millimetre-paper look: 10 minor lines inside)
  /** the pieces of the toolbox: the elements, the objects by shape, and the surfaces the studies use (ground, road, table,
   *  brick wall, building, cliff: floors and walls already made) */
  tools: (ElementKind | `body:${BodyShape}` | SurfaceTool | CurveTool)[];
}

export const SCENES: Record<SceneKind, SceneDef> = {
  bench: {
    kind: "bench",
    name: "Lab bench",
    view: "side",
    pxPerM: 420,
    dt: 0.001,
    rates: [1, 0.5, 0.25, 0.1],
    rate: 1,
    tau: 0.04,
    duration: 20,
    gravity: true,
    friction: 0.2,
    lengthUnit: "m",
    gridStep: 0.1,
    tools: ["body:block", "body:slider", "body:ball", "body:cart", "body:mass", "floor", "incline", "circle", "semicircle", "quarter", "wall", "ground", "table", "brick-wall", "target", "tank", "pulley", "support", "rope", "spring", "force", "stopwatch", "ruler", "dynamometer", "protractor"],
  },
  airtable: {
    kind: "airtable",
    name: "Air table",
    view: "top",
    pxPerM: 600,
    dt: 0.001,
    rates: [1, 0.5, 0.25, 0.1],
    rate: 1,
    tau: 0.04,
    duration: 20,
    gravity: false,
    friction: 0,
    lengthUnit: "m",
    gridStep: 0.1,
    tools: ["body:puck", "wall", "support", "rope", "spring", "force", "stopwatch", "ruler", "dynamometer", "protractor"],
  },
  outdoors: {
    kind: "outdoors",
    name: "Outdoors",
    view: "side",
    pxPerM: 9,
    dt: 0.001,
    rates: [1, 0.5, 0.25, 2, 5],
    rate: 1,
    tau: 0.2,
    duration: 60,
    gravity: true,
    friction: 0.3,
    lengthUnit: "m",
    gridStep: 10,
    tools: ["body:ball", "body:block", "body:slider", "body:cart", "floor", "incline", "circle", "semicircle", "quarter", "wall", "ground", "road", "table", "brick-wall", "building", "cliff", "target", "support", "force", "stopwatch", "ruler", "protractor"],
  },
  space: {
    kind: "space",
    name: "Space",
    view: "side",
    pxPerM: 1.6e-5,
    dt: 1,
    rates: [60, 300, 600, 1200, 3600, 7200],
    rate: 600,
    tau: 300,
    duration: 3 * 3600,
    gravity: false,
    friction: 0,
    lengthUnit: "km",
    gridStep: 1e6,
    tools: ["planet", "body:ball", "force", "stopwatch"],
  },
};

export const G_CONST = 6.674e-11;

/** The smallest zoom of a scene: Space goes out to the whole Solar System (Mars' orbit), the others to 2 % */
export const minZoom = (scene: SceneKind) => (scene === "space" ? 1e-5 : 0.02);

/** Default colours and textbook labels (Algerian notation). The teacher can change them per experiment. */
export const VECTOR_DEFAULTS: Record<VectorKind, VectorStyle> = {
  weight: { color: "#e04e1b", label: "P" },
  reaction: { color: "#1f7ad6", label: "R" },
  tension: { color: "#2a8c3e", label: "T" },
  friction: { color: "#8b45c9", label: "f" },
  buoyancy: { color: "#0f9a94", label: "π" },
  applied: { color: "#8a5a2b", label: "F" },
  drag: { color: "#6b7280", label: "f" },
  gravity: { color: "#e04e1b", label: "F" },
  velocity: { color: "#111111", label: "v" },
  acceleration: { color: "#d0219a", label: "a" },
};

export const LEVELS = ["1AM", "2AM", "3AM", "4AM", "1AS", "2AS", "3AS"];
