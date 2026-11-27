import { specOf, type Spec } from "../catalog/glass";

// The inside of each piece of glassware: its inner radius at every height (mm from its bottom), from which the volume up to
// any level is computed (and back). The graduations are drawn where those volumes are, and what the glassware can be read to
// (its precision) is the school's: a beaker only roughly, a cylinder to half a division, a burette to 0.05 mL, a volumetric
// flask or pipette only "at the mark" or not.

interface Profile {
  /** the inner bottom, mm */
  floor: number;
  /** the brim, mm */
  top: number;
  /** inner radius at height y, mm */
  r: (y: number) => number;
}

function profile(s: Spec): Profile | null {
  const h = s.h;
  switch (s.family) {
    case "beaker":
      return { floor: 1.5, top: h, r: () => s.w / 2 - 1.5 };
    case "erlenmeyer": {
      const R0 = s.w / 2 - 2.5;
      const rn = (s.shape?.neck ?? 30) / 2 - 1.5;
      const coneTop = h - (s.shape?.neckH ?? 35);
      return {
        floor: 2,
        top: h,
        r: (y) => (y < coneTop ? R0 - ((R0 - rn) * y) / coneTop : rn),
      };
    }
    case "volumetric": {
      const B = (s.shape?.bulb ?? 60) / 2;
      const R = B - 1.2;
      const cy = B * 0.95;
      const nr = (s.shape?.neck ?? 14) / 2 - 1.5;
      const yJoin = cy + Math.sqrt(R * R - nr * nr);
      return {
        floor: 1.5,
        top: h,
        r: (y) => (y < yJoin ? Math.sqrt(Math.max(0, R * R - (y - cy) ** 2)) : nr),
      };
    }
    case "round": {
      const B = s.shape?.r ?? 42;
      const R = B - 1.5;
      const nr = (s.shape?.neck ?? 28) / 2 - 1.5;
      const yJoin = B + Math.sqrt(R * R - nr * nr);
      return {
        floor: 1.5,
        top: h,
        r: (y) => (y < yJoin ? Math.sqrt(Math.max(0, R * R - (y - B) ** 2)) : nr),
      };
    }
    case "cylinder":
      return { floor: 9, top: h, r: () => (s.shape?.d ?? 24) / 2 - 1.3 };
    case "tube":
      return {
        floor: 1.2,
        top: h,
        r: (y) => (y < 8 ? Math.sqrt(Math.max(0, 6.8 * 6.8 - (8 - y) ** 2)) : 6.8),
      };
    case "burette":
      return {
        floor: 0,
        top: h - 3,
        r: (y) => (y < 22 ? 0.7 : y < 88 ? 1.2 : y < 100 ? 1 : y < 110 ? 1.2 + ((y - 100) / 10) * (BURETTE_R - 1.2) : BURETTE_R),
      };
    case "pipetteVol": {
      const lb = h * 0.38;
      const bh = s.shape?.bulbH ?? 90;
      const a = (s.shape?.bulb ?? 16) / 2 - 1;
      const cy = lb + bh / 2;
      return {
        floor: 0,
        top: h,
        r: (y) => (y < 12 ? 0.6 : Math.max(1.4, Math.abs(y - cy) < bh / 2 ? a * Math.sqrt(1 - ((y - cy) / (bh / 2)) ** 2) : 0)),
      };
    }
    case "pipetteGrad":
      return {
        floor: 0,
        top: h,
        r: (y) => (y < 15 ? 0.6 + (3 * y) / 15 : 3.6),
      };
    case "sepFunnel": {
      // a pear: a cone up from the stopcock's bore, its shoulder round, then the neck (where its stopper goes)
      const y0 = 108;
      const y1 = h - 30;
      const R = s.w / 2 - 2;
      const rn = s.opening?.r ?? 10;
      const um = 0.78;
      return {
        floor: 100,
        top: h,
        r: (y) => {
          if (y < y0) return 1.5;
          if (y >= y1) return rn;
          const u = (y - y0) / (y1 - y0);
          if (u < um) return 2 + ((R - 2) * u) / um;
          const t = (u - um) / (1 - um);
          return rn + (R - rn) * Math.sqrt(Math.max(0, 1 - t * t));
        },
      };
    }
    case "migration":
      // the drop on the paper (a drop or two; more runs off)
      return { floor: 12, top: 14, r: () => 5 };
    case "boat":
      // a shallow tray, wider at the top
      return { floor: 1, top: h, r: (y) => s.w / 2 - 10 + y };
    default:
      return null;
  }
}

/** a 25 mL burette's inner radius, mm: 16.2 mm of tube per mL, as drawn */
export const BURETTE_R = 4.43;
const STEP = 0.25;

interface Table {
  p: Profile;
  /** cumulative volume, mL, at floor + i·STEP */
  v: number[];
}
const tables = new Map<string, Table | null>();

function table(kind: string): Table | null {
  if (tables.has(kind)) return tables.get(kind)!;
  const p = profile(specOf(kind));
  let t: Table | null = null;
  if (p) {
    const v = [0];
    for (let y = p.floor; y < p.top; y += STEP) {
      const r = p.r(y + STEP / 2);
      v.push(v[v.length - 1] + (Math.PI * r * r * STEP) / 1000);
    }
    t = { p, v };
  }
  tables.set(kind, t);
  return t;
}

/** whether it holds liquid (glassware with an inside; not a bottle, a funnel or a rack) */
export const holdsLiquid = (kind: string) => table(kind) !== null;

/** the volume up to a level (mm from the item's bottom), mL */
export function volumeAt(kind: string, y: number): number {
  const t = table(kind);
  if (!t) return 0;
  const i = (y - t.p.floor) / STEP;
  if (i <= 0) return 0;
  if (i >= t.v.length - 1) return t.v[t.v.length - 1];
  const k = Math.floor(i);
  return t.v[k] + (t.v[k + 1] - t.v[k]) * (i - k);
}

/** the level a volume reaches, mm from the item's bottom (the brim when it is more than it holds) */
export function levelAt(kind: string, mL: number): number {
  const t = table(kind);
  if (!t || mL <= 0) return t ? t.p.floor : 0;
  const v = t.v;
  if (mL >= v[v.length - 1]) return t.p.top;
  let lo = 0;
  let hi = v.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (v[mid] < mL) lo = mid;
    else hi = mid;
  }
  return t.p.floor + (lo + (mL - v[lo]) / (v[hi] - v[lo])) * STEP;
}

/** what it holds to the brim, mL */
export const brimOf = (kind: string): number => {
  const t = table(kind);
  return t ? t.v[t.v.length - 1] : 0;
};

/** the inner radius at a height (for drawing the liquid) */
export const innerR = (kind: string, y: number) => table(kind)?.p.r(y) ?? 0;

// ---- Graduations and reading ----

export interface Mark {
  /** the volume the mark stands for, mL (for a burette or a graduated pipette: the volume inside at that mark) */
  mL: number;
  /** what is written next to it, if anything */
  text?: string;
  long?: boolean;
}

/** the heights of the zero of a burette and of a graduated pipette (mm from the bottom), and their scale's length */
const scaleOf = (kind: string): { zero: number; per: number } | null => {
  const s = specOf(kind);
  if (s.family === "burette") return { zero: s.h - 25, per: 1 };
  if (s.family === "pipetteGrad") return { zero: s.h - 28, per: 1 };
  return null;
};

/** The marks of a piece of glassware, at their volumes. */
export function marksOf(kind: string): Mark[] {
  const s = specOf(kind);
  const cap = s.capacity ?? 0;
  const fmt = (v: number) => String(Math.round(v * 100) / 100);
  switch (s.family) {
    case "beaker":
      return [1, 2, 3, 4, 5].map((k) => ({
        mL: (cap * k) / 5,
        text: fmt((cap * k) / 5),
        long: true,
      }));
    case "erlenmeyer":
      return [1, 2, 3, 4].map((k) => ({
        mL: (cap * k) / 5,
        text: fmt((cap * k) / 5),
        long: true,
      }));
    case "cylinder": {
      const minor = cap <= 10 ? 0.2 : 1;
      const label = cap <= 10 ? 1 : cap <= 50 ? 5 : 10;
      const n = Math.round(cap / minor);
      return Array.from({ length: n }, (_, i) => (i + 1) * minor).map((v) => {
        const big = Math.abs(v / label - Math.round(v / label)) < 1e-6;
        return { mL: v, long: big, text: big ? fmt(v) : undefined };
      });
    }
    case "volumetric":
      return [{ mL: cap, long: true }];
    case "pipetteVol":
      // a pipette delivers its volume: to its line it holds that and the drop that stays in its tip
      return [{ mL: cap + (s.film ?? 0), long: true }];
    case "burette":
    case "pipetteGrad": {
      const sc = scaleOf(kind)!;
      const v0 = volumeAt(kind, sc.zero);
      return Array.from({ length: Math.round(cap * 10) + 1 }, (_, i) => i / 10).map((r) => {
        const whole = Math.abs(r - Math.round(r)) < 1e-6;
        const half = Math.abs(r * 2 - Math.round(r * 2)) < 1e-6;
        return { mL: v0 - r, long: half, text: whole ? fmt(r) : undefined };
      });
    }
    default:
      return [];
  }
}

/** the height of a mark, mm from the bottom */
export const markY = (kind: string, m: Mark) => levelAt(kind, m.mL);

export type Reading =
  | { type: "none" }
  | { type: "approx"; mL: number }
  | { type: "value"; mL: number; decimals: number }
  | { type: "mark"; state: "below" | "at" | "above" }
  | { type: "aboveZero" }
  | { type: "belowScale" };

/** What the glassware shows of a volume, read the way it can be read. */
export function readingOf(kind: string, mL: number): Reading {
  const s = specOf(kind);
  const cap = s.capacity ?? 0;
  const near = (v: number, step: number) => Math.round(v / step) * step;
  switch (s.family) {
    case "beaker":
    case "erlenmeyer":
      return { type: "approx", mL: near(mL, cap / 50) };
    case "round":
    case "sepFunnel":
      return { type: "approx", mL: near(mL, 10) };
    case "tube":
      return { type: "approx", mL: near(mL, 1) };
    case "cylinder": {
      const minor = cap <= 10 ? 0.2 : 1;
      const v = near(mL - (s.film ?? 0) * 0, minor / 2);
      return { type: "value", mL: v, decimals: minor < 1 ? 1 : 1 };
    }
    case "volumetric":
    case "pipetteVol": {
      const d = mL - cap - (s.family === "pipetteVol" ? (s.film ?? 0) : 0);
      return {
        type: "mark",
        state: Math.abs(d) <= 0.05 ? "at" : d < 0 ? "below" : "above",
      };
    }
    case "burette":
    case "pipetteGrad": {
      const sc = scaleOf(kind)!;
      const r = volumeAt(kind, sc.zero) - mL;
      if (r < -0.025) return { type: "aboveZero" };
      if (r > cap + 0.025) return { type: "belowScale" };
      return { type: "value", mL: Math.max(0, near(r, 0.05)), decimals: 2 };
    }
    default:
      return { type: "none" };
  }
}

/** The liquid's outline at a level (mm from the bottom), in the item's own frame (y up is negative), and its surface's
 *  half-width. */
export function liquidShape(kind: string, level: number, from?: number): { d: string; r: number } | null {
  const t = table(kind);
  if (!t || level <= t.p.floor + 0.05) return null;
  const top = Math.min(level, t.p.top);
  // (from a height up: a layer over another)
  const start = Math.max(t.p.floor, Math.min(from ?? t.p.floor, top));
  const ys: number[] = [];
  for (let y = start; y < top; y += 1.5) ys.push(y);
  ys.push(top);
  const f = (v: number) => Math.round(v * 100) / 100;
  const left = ys.map((y) => `${f(-t.p.r(y))} ${f(-y)}`);
  const right = ys
    .slice()
    .reverse()
    .map((y) => `${f(t.p.r(y))} ${f(-y)}`);
  return { d: `M${left.join("L")}L${right.join("L")}Z`, r: t.p.r(top) };
}
