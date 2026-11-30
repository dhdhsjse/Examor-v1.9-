// Examor Lab: the model of an experiment (what is saved). Kept apart from the exam model on purpose:
// the Lab is a separate section of the app (see the "Examor Lab: section description" doc).
// World units: metres, kilograms, seconds, newtons. y points UP (the scene drawing flips it).

import type { InkMark } from "@/app/_lib/ink/marks";

export type SceneKind = "bench" | "airtable" | "outdoors" | "space";
/** Realistic (in one of two styles) or exam (black line drawing, point masses). */
export type Look = "real" | "exam";
export type RealStyle = "flat" | "hand";

export type Vec = { x: number; y: number };

/** "slider": a small block made to slide on curved tracks (its underside takes the curve of the arc it is on) */
export type BodyShape = "block" | "ball" | "cart" | "mass" | "puck" | "slider";
export type ElementKind =
  | "body"
  | "floor"
  | "incline"
  | "curve"
  | "wall"
  | "tank"
  | "pulley"
  | "support"
  | "planet"
  | "rope"
  | "spring"
  | "force"
  | "stopwatch"
  | "ruler"
  | "dynamometer"
  | "protractor"
  | "target";

/** What can be drawn on or next to a body. Each one is switched on or off per body. */
export type OverlayKey =
  | "weight"
  | "reaction"
  | "friction"
  | "tension"
  | "drag"
  | "buoyancy"
  | "applied"
  | "gravity"
  | "velocity"
  | "acceleration"
  | "components"
  | "trajectory"
  | "chrono"
  | "values"
  | "energy";

export interface Body {
  id: string;
  group?: string; // elements moved and copied together
  kind: "body";
  shape: BodyShape;
  label: string; // "S", "S'"… shown as (S) in the exam look
  x: number; // centre
  y: number;
  w: number; // size (a ball uses w as its diameter)
  h: number;
  mass: number; // kg
  density: number; // kg/m³, for Archimedes' thrust in a tank
  fixed: boolean;
  v0: number; // initial speed, m/s
  v0Angle: number; // degrees from +x, counter-clockwise
  show: Partial<Record<OverlayKey, boolean>>;
  /** On wheels: it rolls without the surface's sliding friction (only its rolling friction, rollMu), until its brakes lock. */
  rolling?: boolean;
  /** The rolling friction of a body on wheels: f = μr·N against the motion (and it holds while what pulls it along is at most
   *  μr·N). Missing = 0 (the carts made before it existed, the car of the studies whose speed is kept). */
  rollMu?: number;
  /** The friction given as a force (N), as the exercises give it: f of this size against the motion while it moves on a
   *  surface (whatever the surface, its wheels), and it holds while what pulls it along is at most f. Missing: from μ. */
  frictionN?: number;
  /** The moment the brakes lock (s): from then on the surface's friction slows it. Missing = never. */
  brakeAt?: number;
  /** Held where it is until this moment (s), then let go with its v₀ (the cheese the knives drop, a load the hook lets go).
   *  Missing = free from the start. */
  releaseAt?: number;
  /** No air around it (a tube emptied of air): no air friction and no Archimedes' thrust of the air on it. */
  vacuum?: boolean;
  /** Its own air friction coefficient k (same law as the experiment's air, k·v or k·v²): two balls of different sizes
   *  falling side by side. Missing = the experiment's k. */
  airK?: number;
  /** Letter of its chronophotography points (M₀, M₁…). Missing = "M". */
  chronoName?: string;
  /** A material point: no size (drawn as a dot, it lands when the point itself reaches the ground, it bumps into nothing),
   * only its mass counts. Its shape, width and height are kept for when it becomes a solid again. */
  point?: boolean;
  /** In Space: what it is drawn as in the cinematic look (a satellite, the Moon, a planet). Missing: from what it turns round. */
  sprite?: SpaceSprite;
}

/** What an object of Space is drawn as */
export type SpaceSprite = "satellite" | "moon" | "earth" | "mars" | "venus" | "mercury" | "jupiter";

export interface Floor {
  id: string;
  group?: string; // elements moved and copied together
  kind: "floor";
  x: number; // left end of the top surface
  y: number;
  length: number;
  mu: number; // kinetic friction coefficient
  muS: number; // static friction coefficient
  bench?: boolean; // drawn as the lab bench (wooden table) in the realistic look
  ground?: "grass" | "road"; // outdoors: how the ground is drawn
  /** the table the projectile is thrown from (it ends just behind O) */
  launch?: boolean;
}

export interface Incline {
  id: string;
  group?: string; // elements moved and copied together
  kind: "incline";
  x: number; // left corner of the base
  y: number;
  base: number; // horizontal length
  angle: number; // degrees
  rising: "right" | "left";
  mu: number;
  muS: number;
}

/** A curved track: an arc of a circle of centre (x, y) and radius r. Objects move along its inside (a bowl, a loop, a ramp
 *  curving up) or its outside (a dome, a ball on a sphere); the other side is the solid (hatched in the exam look). */
export type CurveShape = "circle" | "semicircle" | "quarter";
export interface Curve {
  id: string;
  group?: string; // elements moved and copied together
  kind: "curve";
  shape: CurveShape;
  x: number; // centre
  y: number;
  r: number;
  /** where the arc starts, degrees counter-clockwise from +x (0, 90, 180 or 270); it runs 360°, 180° or 90° from there.
   *  Semicircle 180 = the lower half (a bowl), 0 = the upper half (a dome); quarter 180 = the lower-left quarter. */
  turn: number;
  /** the objects move on the inside of the arc (true) or on its outside */
  inside: boolean;
  mu: number;
  muS: number;
}

export interface Wall {
  id: string;
  group?: string; // elements moved and copied together
  kind: "wall";
  x: number;
  y: number; // bottom
  height: number;
  side: "left" | "right"; // which side the hatching is on (the wall's back)
  /** A wall with a thickness (m): a block from x to x + thick (a brick wall, a building), its top a surface objects land on.
   *  Missing or 0 = a thin wall at x. */
  thick?: number;
  /** the cliff the projectile is thrown from (it ends just behind O) */
  launch?: boolean;
  /** drawn as rock (a cliff) or as a building (a facade with windows) instead of bricks */
  look?: "rock" | "building";
}

/** A zone marked on the ground (from x to x + width): does the projectile land in it? Nothing collides with it. */
export interface Target {
  id: string;
  group?: string; // elements moved and copied together
  kind: "target";
  x: number; // its near end (the smaller x); standing up: where it stands
  y: number; // the ground it lies on; standing up: its bottom
  width: number; // its size: along the ground, or from its bottom up when it stands
  /** a board standing up (a target on a wall, a panel): the ball hits it at a height, or goes over or under it */
  vertical?: boolean;
}

export interface Tank {
  id: string;
  group?: string; // elements moved and copied together
  kind: "tank";
  x: number; // left of the inside
  y: number; // bottom of the inside
  w: number;
  h: number; // height of the glass
  level: number; // liquid height
  rho: number; // liquid density, kg/m³
  k: number; // fluid friction coefficient (N·s/m)
}

export interface Pulley {
  id: string;
  group?: string; // elements moved and copied together
  kind: "pulley";
  x: number;
  y: number;
  r: number;
  /** what holds it: an element (the end of a table, the top of an incline or of a wall, a support), which it goes with, or
   *  "air": fixed in the air. Missing (made before the choice existed): the nearest of those within reach. */
  mount?: { id: string } | "air";
}

export interface Support {
  id: string;
  group?: string; // elements moved and copied together
  kind: "support";
  x: number;
  y: number;
}

export interface Planet {
  id: string;
  group?: string; // elements moved and copied together
  kind: "planet";
  label: string;
  x: number;
  y: number;
  r: number; // m
  M: number; // kg
}

/** One end of a rope or a spring: an element (its anchor point plus an offset) or a free point (an incomplete setup). */
export interface End {
  id?: string;
  ox: number;
  oy: number;
}

export interface Rope {
  id: string;
  group?: string; // elements moved and copied together
  kind: "rope";
  a: End;
  b: End;
  via?: string; // a pulley the rope passes over
}

export interface Spring {
  id: string;
  group?: string; // elements moved and copied together
  kind: "spring";
  a: End;
  b: End;
  k: number; // N/m
  l0: number; // natural length, m
}

export interface AppliedForce {
  id: string;
  group?: string; // elements moved and copied together
  kind: "force";
  body: string;
  label: string;
  F: number; // N
  angle: number; // degrees from +x
  from?: number; // acts only from this moment (s)…
  until?: number; // …until this one (a short push). Missing = always.
}

/** An instrument exists as an object in the scene and as a readout in the Instruments window: either can be hidden. */
export interface InstrumentFlags {
  hidden?: boolean; // not drawn in the scene
  noReadout?: boolean; // not listed in the Instruments window
}

export interface Stopwatch extends InstrumentFlags {
  id: string;
  group?: string; // elements moved and copied together
  kind: "stopwatch";
  x: number;
  y: number;
}

/** A spring scale read on a rope or a spring: it shows the tension. */
export interface Dynamometer extends InstrumentFlags {
  id: string;
  group?: string; // elements moved and copied together
  kind: "dynamometer";
  x: number;
  y: number;
  target?: string; // the rope or spring it reads
}

export interface Protractor extends InstrumentFlags {
  id: string;
  group?: string; // elements moved and copied together
  kind: "protractor";
  x: number;
  y: number;
  angle: number; // where its moving arm points, degrees
}

export interface Ruler extends InstrumentFlags {
  id: string;
  group?: string; // elements moved and copied together
  kind: "ruler";
  x: number;
  y: number;
  length: number;
  angle: number;
}

export type Element =
  | Body
  | Floor
  | Incline
  | Curve
  | Wall
  | Tank
  | Pulley
  | Support
  | Planet
  | Rope
  | Spring
  | AppliedForce
  | Stopwatch
  | Ruler
  | Dynamometer
  | Protractor
  | Target;

/** A value changed while the experiment runs: replayed at the same moment every time, and marked on graphs and tables. */
export interface LiveChange {
  t: number;
  target: string; // element id, or "exp" for the experiment's variables
  prop: string;
  from: number;
  to: number;
}

export type VectorKind = "weight" | "reaction" | "tension" | "friction" | "buoyancy" | "applied" | "drag" | "gravity" | "velocity" | "acceleration";

export interface VectorStyle {
  color: string;
  label: string;
  hidden?: boolean;
}

/** "motion": the four graphs x, y, vx, vy against t side by side */
export type WindowType = "table" | "graph" | "instruments" | "energy" | "motion";
export interface LabWindow {
  id: string;
  type: WindowType;
  x: number;
  y: number;
  w: number;
  h: number;
  body?: string;
  body2?: string;
  qty?: string;
  xqty?: string; // graph: the quantity along the horizontal axis (missing = time)
  cols?: string[]; // table: the columns shown
  fit?: boolean; // graph: straight line through the points shown (graphs window: the equations)
  tangent?: boolean; // graphs window: the tangent at the origin on a graph of the speed (missing = drawn)
}

export interface Experiment {
  v: 1;
  id: string;
  name: string;
  level: string;
  scene: SceneKind;
  look: Look;
  style: RealStyle;
  g: number;
  /** the air: its resistance (on, f = k·v or k·v²), and its density ρ for Archimedes' thrust Π = ρ·V·g on every object
   *  (V = m / its density; missing or 0 = no thrust) */
  air: { on: boolean; model: "linear" | "quadratic"; k: number; rho?: number };
  bounce: { on: boolean; e: number };
  duration: number; // longest run, s
  /** The engine's time step (s) when the scene's does not suit: planets turning round the Sun take a year, a step of an
   *  hour. Missing = the scene's step. */
  dt?: number;
  elements: Element[];
  changes: LiveChange[];
  display: {
    grid: boolean;
    axes: { on: boolean; x: number; y: number; angle: number };
    /** In a study: the origin O the user put elsewhere than the study's own (its place and the angle of its axes). The study
     *  keeps `axes` at its default O; this one wins for the drawing and every measure. Missing = the default O. */
    origin?: { x: number; y: number; angle: number };
    scale: { auto: boolean; force: number; velocity: number; acceleration: number }; // value per cm
    tau: number; // chronophotography interval, s
    decimals: number;
    plainBg: boolean;
    vectors: Partial<Record<VectorKind, VectorStyle>>;
    windows: LabWindow[];
    rate?: number; // playback speed the experiment opens with
    summit?: boolean; // a flight: the summit S and the height H (missing = shown)
    range?: boolean; // a flight that stops on the ground: the impact point I and the range d = OI (missing = shown)
    /** how the vectors are drawn (missing = normal): line thickness, letter size, their values written by them, the scale legend */
    vecLook?: { width?: "thin" | "normal" | "thick"; text?: "small" | "normal" | "large"; values?: boolean; legend?: boolean; screen?: boolean };
    /** the zoom at which the vectors have the length their scale says (1 cm ↔ …): zoomed in or out from it, they grow and
     *  shrink with the picture (the teacher zooms on an object to explain its forces). Set when the view is fitted; missing =
     *  the zoom as it is (until the first zoom). `vecLook.screen`: the old way, the same length on the screen at any zoom. */
    vecZoom?: number;
    /** the graph paper: squares of a real size in metres (missing = follows the zoom), millimetre lines (missing = on),
     *  how strong it is drawn, the graduations written along the axes */
    gridLook?: { step?: number; minor?: boolean; strength?: "light" | "medium" | "strong"; numbers?: boolean };
    /** the scene keeps the moving object in its middle (the falling ball): the paper, the graduations and the ground move by */
    follow?: boolean;
    /** the names of the chronophotography images, M₀, M₁… (missing = written) */
    chronoNames?: boolean;
    /** the card (aim, what to observe) shown over the scene: only when the teacher turns it on (missing = hidden) */
    cardShown?: boolean;
    /** Space, the Earth at O: the scene seen from the terrestrial frame (turning with the Earth) instead of the geocentric one */
    frame?: "earth";
  };
  view: { cx: number; cy: number; zoom: number };
  card?: { aim: string; observe: string };
  /** The run ends the moment an object in the air reaches the ground (the projectile: the study stops at the impact). */
  stopOnLanding?: boolean;
  /** "stay": an object that lands (without bouncing) stays where it lands, as the exercises on the range take it (the balls
   *  thrown at different angles, the ramp). Missing: it slides on along the surface, its speed along it kept but for what the
   *  friction takes during the impact, then slowed by the friction. */
  landing?: "stay";
  readyMade?: string;
  /** what the teacher drew over the scene with the Draw tool (brush, pencil, highlighter), in metres (missing = nothing) */
  ink?: InkMark[];
}

