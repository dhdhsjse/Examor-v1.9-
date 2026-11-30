// The solid bodies of every piece on the bench, in mm (x along the row, y up from the table, z toward the viewer): what
// the pieces are made of, so that two pieces never cross each other. The 3D models are built to these sizes.
//  - Glassware is a stack of rings turned from its inner profile (core/vessel.ts) plus the glass: what is inside it (a
//    probe in a beaker, a burette's tip in a flask's neck) touches nothing, what goes through its wall crosses it.
//  - Bottles, probes, rods are solid cylinders; stands, clamps and devices are boxes.

import { CLAMP, specOf, STAND, type Spec } from "../catalog/glass";
import type { Item, Pose } from "./bench";
import { brimOf, holdsLiquid, innerR, levelAt } from "./vessel";

/** the glass's thickness, mm */
export const WALL = 1.3;

export type Body =
  /** a vertical cylinder; hollow (a ring) when `ri` is given: inside the ring is free */
  | { t: "cyl"; x: number; z: number; y0: number; y1: number; r: number; ri?: number }
  | { t: "box"; x0: number; x1: number; y0: number; y1: number; z0: number; z1: number };

/** how deep a box-shaped piece is (front to back), mm */
export function depthOfBox(s: Spec): number {
  switch (s.family) {
    case "stirrer":
    case "hotPlate":
      return Math.min(170, s.w * 0.85);
    case "logger":
      return 90;
    case "balance":
      return 150;
    case "bath":
    case "trough":
      return 160;
    case "syringe":
      return 46;
    case "pressure":
    case "migration":
      return 40;
    case "meter":
      return 70;
    case "supply":
      return 120;
    case "rack":
      return 60;
    case "holder":
      return 16;
    default:
      return Math.min(Math.max(s.w * 0.7, 12), 140);
  }
}

/** the test-tube holder's handle, toward the hand (the viewer), mm */
export const HOLDER_HANDLE = 110;

/** a stand's base, front to back, mm */
export const STAND_DEPTH = 150;

/** a clamp's arm ends here (from the rod), before the jaws round something of radius g */
export const clampArmEnd = (g: number) => CLAMP.reach - g - 10;

const cyl = (x: number, z: number, y0: number, y1: number, r: number, ri?: number): Body => ({ t: "cyl", x, z, y0, y1, r, ...(ri ? { ri } : {}) });
const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Body => ({
  t: "box",
  x0: Math.min(x0, x1),
  x1: Math.max(x0, x1),
  y0,
  y1,
  z0: Math.min(z0, z1),
  z1: Math.max(z0, z1),
});

const ringCache = new Map<string, { y0: number; y1: number; r: number; ri: number }[]>();

/** a turned piece's rings in its own frame (from its bottom): the glass round its inside, solid under its floor */
function rings(kind: string): { y0: number; y1: number; r: number; ri: number }[] {
  const hit = ringCache.get(kind);
  if (hit) return hit;
  const s = specOf(kind);
  const floor = levelAt(kind, 0);
  const top = levelAt(kind, brimOf(kind));
  const open = !!s.opening;
  const step = s.h > 250 ? 10 : 5;
  const R = (y: number) => innerR(kind, Math.min(top, Math.max(y, floor)));
  const out: { y0: number; y1: number; r: number; ri: number }[] = [];
  // (under its floor it is solid glass; a tube open at its tip is open all the way down)
  for (let y = 0; y < s.h - 1e-6; y += step) {
    const y1 = Math.min(s.h, y + step);
    const samples = [y, (y + y1) / 2, y1].map(R);
    const r = Math.max(...samples) + WALL;
    const inside = y >= floor - 1e-6 || floor < 0.05;
    const ri = open && inside ? Math.min(...samples) : 0;
    const last = out[out.length - 1];
    if (last && Math.abs(last.r - r) < 0.05 && Math.abs(last.ri - ri) < 0.05) last.y1 = y1;
    else out.push({ y0: y, y1, r, ri });
  }
  ringCache.set(kind, out);
  return out;
}

/** The bodies of a piece at its pose and depth (z). `gripR`: what a clamp holds (its jaws close round it); `inverted`: a
 *  tube or a cylinder standing upside down in a water trough. */
export function bodiesOf(it: Item, p: Pose, z: number, o: { gripR?: number; inverted?: boolean } = {}): Body[] {
  const gripR = o.gripR;
  const s = specOf(it.kind);
  const f = s.family;
  const { x, b } = p;
  const d = p.dir;

  // lying on the table: the space it takes, as a box along the row
  // (a test-tube holder put down rests flat, as it is held)
  if (p.lying && f !== "holder") return [box(x - s.h / 2, x + s.h / 2, b, b + s.w, z - s.w / 2, z + s.w / 2)];

  if (f === "stand") {
    return [
      box(x + d * STAND.baseFrom, x + d * STAND.baseTo, b, b + STAND.baseH, z - STAND_DEPTH / 2, z + STAND_DEPTH / 2),
      cyl(x, z, b + STAND.baseH, b + STAND.rodTop, STAND.rodR),
    ];
  }
  if (f === "clamp") {
    const g = gripR ?? 8;
    const end = clampArmEnd(g);
    const hb = CLAMP.bossW / 2;
    const jh = CLAMP.jawsH / 2;
    return [
      // the boss round the rod, its screw at the back
      box(x - hb, x + hb, b - CLAMP.bossH / 2, b + CLAMP.bossH / 2, z - hb - 18, z + hb),
      // the arm
      box(x + d * hb, x + d * end, b - 4, b + 4, z - 4, z + 4),
      // the jaws' back, then a jaw on each side of what it holds
      box(x + d * (end - 3), x + d * (end + 3), b - jh, b + jh, z - g - 8, z + g + 8),
      box(x + d * end, x + d * (end + g + 12), b - jh, b + jh, z + g + 3, z + g + 7),
      box(x + d * end, x + d * (end + g + 12), b - jh, b + jh, z - g - 7, z - g - 3),
    ];
  }
  if (holdsLiquid(it.kind) && f !== "migration") {
    const inverted = !!o.inverted;
    const out: Body[] = rings(it.kind).map((r) =>
      inverted ? cyl(x, z, b + s.h - r.y1, b + s.h - r.y0, r.r) : cyl(x, z, b + r.y0, b + r.y1, r.r, r.ri || undefined),
    );
    // a round-bottom flask's cork ring
    if (f === "round" && !inverted) out.push(cyl(x, z, b, b + 8, 28));
    // a graduated cylinder's foot
    if (f === "cylinder") {
      const foot = (s.shape?.foot ?? s.w) / 2;
      out.push(inverted ? cyl(x, z, b + s.h - 9, b + s.h, foot) : cyl(x, z, b, b + 9, foot));
    }
    // a stopcock: its body across (a red cap at one end), its big knob at the other
    if (f === "burette" || f === "sepFunnel") {
      const y = f === "burette" ? 94 : 95;
      out.push(box(x - 17.5, x + 13, b + y - 5.6, b + y + 5.6, z - 5.6, z + 5.6), box(x + 13, x + 21, b + y - 10, b + y + 10, z - 10, z + 10));
    }
    return out;
  }
  switch (f) {
    case "bottle":
      return [cyl(x, z, b, b + s.h * 0.79, s.w / 2), cyl(x, z, b + s.h * 0.79, b + s.h, (s.w / 2) * 0.44)];
    case "dropper":
      return [cyl(x, z, b, b + s.h * 0.7, s.w / 2), cyl(x, z, b + s.h * 0.7, b + s.h, (s.w / 2) * 0.42)];
    case "washBottle":
    case "jar":
    case "probe":
    case "cell":
    case "thermometer":
    case "rod":
    case "loop":
    case "splint":
    case "strip":
    case "stopper":
    case "condenser":
      return [cyl(x, z, b, b + s.h, s.w / 2)];
    case "electrode":
      // a flat strip (or two rods side by side), its face to the viewer
      return [box(x - s.w / 2, x + s.w / 2, b, b + s.h, z - 1, z + 1)];
    case "funnel":
      return [cyl(x, z, b, b + 45, 4), cyl(x, z, b + 45, b + s.h, s.w / 2)];
    case "mantle":
      return [cyl(x, z, b, b + 38, s.w / 2), cyl(x, z, b + 38, b + s.h, s.w / 2, 50)];
    case "burner":
      return [cyl(x, z, b, b + 12, s.w / 2), cyl(x, z, b + 12, b + s.h, 10)];
    case "tripod": {
      const leg = s.w * 0.45;
      return [
        box(x - s.w / 2, x + s.w / 2, b + s.h - 4, b + s.h, z - s.w / 2, z + s.w / 2),
        ...[90, 210, 330].map((deg) => cyl(x + leg * Math.cos((deg * Math.PI) / 180), z - leg * Math.sin((deg * Math.PI) / 180), b, b + s.h - 4, 3)),
      ];
    }
    case "bath":
    case "trough": {
      // open boxes: a floor and four walls; what stands inside touches nothing
      const D = depthOfBox(s);
      const t = 6;
      const [x0, x1, z0, z1] = [x - s.w / 2, x + s.w / 2, z - D / 2, z + D / 2];
      return [
        box(x0, x1, b, b + t, z0, z1),
        box(x0, x0 + t, b, b + s.h, z0, z1),
        box(x1 - t, x1, b, b + s.h, z0, z1),
        box(x0, x1, b, b + s.h, z0, z0 + t),
        box(x0, x1, b, b + s.h, z1 - t, z1),
      ];
    }
    case "holder": {
      // its jaw, then its handle toward the viewer
      const D = depthOfBox(s);
      return [
        box(x - s.w / 2, x + s.w / 2, b, b + s.h, z - D / 2 - 2, z + D / 2),
        box(x - 5, x + 5, b + s.h / 2 - 3.5, b + s.h / 2 + 3.5, z + D / 2, z + D / 2 + HOLDER_HANDLE),
      ];
    }
    case "bridge": {
      const leg = s.w / 2 - 8;
      return [cyl(x - leg, z, b, b + s.h, 4), cyl(x + leg, z, b, b + s.h, 4), box(x - leg - 4, x + leg + 4, b + s.h - 8, b + s.h, z - 4, z + 4)];
    }
    case "distill": {
      // the still head (its thermometer above), then the condenser slanting down to the outlet
      const out: Body[] = [cyl(x, z, b, b + 118, 8), cyl(x, z, b + 118, b + 170, 2.5)];
      const a = { x: 40, y: 82 };
      const e = { x: 248, y: 14 };
      const n = 12;
      for (let k = 0; k < n; k++) {
        const u0 = k / n;
        const u1 = (k + 1) / n;
        const px0 = a.x + (e.x - a.x) * u0;
        const px1 = a.x + (e.x - a.x) * u1;
        const py0 = a.y + (e.y - a.y) * u0;
        const py1 = a.y + (e.y - a.y) * u1;
        out.push(box(x + px0, x + px1, b + Math.min(py0, py1) - 11, b + Math.max(py0, py1) + 11, z - 11, z + 11));
      }
      return out;
    }
    default: {
      // a box-shaped piece (a stirrer, a logger, a balance, a supply…)
      const D = depthOfBox(s);
      return [box(x - s.w / 2, x + s.w / 2, b, b + s.h, z - D / 2, z + D / 2)];
    }
  }
}
