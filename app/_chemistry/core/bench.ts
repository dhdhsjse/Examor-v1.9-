import { CLAMP, INVERTED_LIFT, RACK, STAND, SPECS, STOPPER, specOf, surfaceOf, type Spec } from "../catalog/glass";
import { readContent, type Content } from "./contents";
import { innerR, levelAt } from "./vessel";
import type { LoggerData } from "./instruments";
import { SPECIES } from "./species";
import { QUANTITIES, type Answer } from "./answers";

// The bench's contents and how they rest: pure functions, no React. World units are mm; x to the right, heights (b) up from
// the table's top. Every item rests somewhere (its relation); where it is drawn (its pose) follows from that, so moving a
// stand moves its clamps, what they hold and what stands on its base.
//   on the table · lying on the table (what cannot stand) · on a stand's base · a clamp on a stand's rod · held by a clamp ·
//   in a test-tube rack's slot · in an opening (a funnel's stem in a neck, a pipette down into a container)
// Gravity: whatever is let go falls straight down onto what is under it.

export type Rel =
  | { t: "table"; x: number }
  | { t: "lying"; x: number }
  | { t: "on"; target: string; dx: number }
  | { t: "mounted"; stand: string; h: number }
  | { t: "held"; clamp: string; dy: number }
  | { t: "slot"; rack: string; slot: number }
  | { t: "in"; target: string; dx?: number }
  /** held in the hand (the test-tube holder): it stays where it was let go */
  | { t: "hand"; x: number; b: number };

export interface Item {
  id: string;
  /** the shelf item it is (beaker-250, stand…) */
  kind: string;
  rel: Rel;
  locked?: boolean;
  /** a stand whose clamps reach to the left */
  flip?: boolean;
  /** what it holds (glassware) */
  content?: Content;
  /** a reagent bottle's label: its concentration (mol/L), or unknown (C = ?) */
  bottle?: { C?: number; unknown?: boolean };
  /** a conductance cell's plates: area S (cm²) and distance L (cm) */
  cell?: { S: number; L: number };
  /** a balance's tare, g */
  tare?: number;
  /** a data logger's settings and recordings */
  logger?: LoggerData;
  /** a hot plate, a water bath or a stirrer: on or off, its set temperature (°C); a supply: its voltage (V) */
  device?: { on: boolean; T?: number; V?: number; air?: boolean };
  /** a stopper: the delivery tubes in its holes, by what each one leads to (a pressure sensor, the gas syringe, a tube upside
   *  down in a water trough, a liquid it bubbles into) */
  tubes?: string[];
  /** the gas it holds, mol (beyond the air): the closed space over a stoppered liquid, the gas syringe, a tube over water */
  gas?: Record<string, number>;
  /** gas bubbling in it while the clock runs, mol/s (worked out at each moment; not saved) */
  fizz?: number;
  /** what gas bubbles out of it (the most of), while it does */
  fizzGas?: string;
  /** vapour leaving its liquid into the air while the clock runs, mL of liquid/s (worked out at each moment; not saved) */
  steam?: number;
  /** boiling under what sends its vapour back (a reflux condenser, a stopper) while the clock runs (not saved) */
  refluxing?: boolean;
  /** a wire loop: the metal ions it took up (flame tests), and for how long more (s) they colour a flame */
  sample?: string[];
  sampleLeft?: number;
  /** a stoppered container: how many times it was vented since it was stoppered (each shake after fills its head less) */
  vents?: number;
  /** an ion-migration strip: the voltage across it (from clip a to clip b) times the time it was on, V·s (how far its
   *  coloured ions have moved) */
  migration?: number;
  /** a stopper that just popped out: where it was (its container's mouth, mm) and when (ms, the wall clock), for its flight
   *  (not saved) */
  popFrom?: { x: number; b: number; at: number };
  /** a stopper: the gas going through each of its delivery tubes (by what the tube leads to), mol/s, while the clock runs
   *  (not saved) */
  flowing?: Record<string, number>;
  /** gas a reaction gives off escaping from its mouth into the air while the clock runs, mol/s, and which gas (the most
   *  of) (worked out at each moment; not saved) */
  escaping?: number;
  escapingGas?: string;
  /** a wooden splint: burning, glowing, or out */
  splint?: "lit" | "glowing" | "out";
  /** a strip of pH paper: the pH whose colour it took (once dipped) */
  paper?: number;
  /** an electrode: its own metal left, g, and what has deposited on it (g by metal) */
  electrode?: { g?: number; coat?: Record<string, number> };
  /** a container: the student's own calculations about it (step 8) */
  answers?: Answer[];
}

/** a test tube or a graduated cylinder standing upside down in a water trough (it collects gas over water) */
export function isInverted(items: readonly Item[], it: Item): boolean {
  if (it.rel.t !== "on") return false;
  const fam = SPECS[it.kind]?.family;
  if (fam !== "tube" && fam !== "cylinder") return false;
  const target = it.rel.target;
  return items.find((i) => i.id === target)?.kind === "water-trough";
}

export interface Pose {
  /** the axis (glassware), the rod (stand) or the boss (clamp), mm */
  x: number;
  /** the bottom (the clamp: its centre), mm above the table */
  b: number;
  lying: boolean;
  /** which side a stand's or a clamp's arm reaches to */
  dir: 1 | -1;
}

export interface Box {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

// ---- Poses ----

const parentOf = (r: Rel): string | null =>
  r.t === "on" || r.t === "in" ? r.target : r.t === "mounted" ? r.stand : r.t === "held" ? r.clamp : r.t === "slot" ? r.rack : null;

/** Which items rest on which (parent → children, in the bench's order). */
export function childrenMap(items: readonly Item[]): Map<string, string[]> {
  const m = new Map<string, string[]>();
  const ids = new Set(items.map((i) => i.id));
  for (const i of items) {
    const p = parentOf(i.rel);
    if (p && ids.has(p)) m.set(p, [...(m.get(p) ?? []), i.id]);
  }
  return m;
}

/** An item and everything resting on it, at any depth. */
export function descendants(items: readonly Item[], id: string): string[] {
  const kids = childrenMap(items);
  const out: string[] = [];
  const walk = (p: string) => {
    for (const c of kids.get(p) ?? []) {
      if (out.includes(c)) continue;
      out.push(c);
      walk(c);
    }
  };
  walk(id);
  return out;
}

export interface Override {
  x: number;
  b: number;
  dir?: 1 | -1;
}

/** a stir bar's height, mm: what stands in a liquid on a stirrer (a probe, a rod) stands over it */
export const STIR_BAR_H = 7;

/** a stir bar's length in a container standing on a stirrer, mm: sized to its floor (a 100 mL beaker takes a ~16 mm bar,
 *  30 mm at most) */
export const stirBarLength = (kind: string) => Math.min(30, innerR(kind, levelAt(kind, 0) + 3) * 0.65);

/** whether what goes into a container stands over its stir bar (a probe, a rod, a thermometer… in one on a stirrer, right
 *  above the bar): it is held just over it. Off to the side of the bar, it goes down to the floor (and stays in the liquid). */
function overStirBar(byId: Map<string, Item>, container: string, kind: string, dx: number): boolean {
  const c = byId.get(container);
  if (!c || c.rel.t !== "on") return false;
  const under = byId.get(c.rel.target);
  const s = SPECS[kind];
  if (!under || SPECS[under.kind]?.family !== "stirrer" || !s || !["electrode", "probe", "cell", "rod", "thermometer", "loop"].includes(s.family))
    return false;
  const r = Math.max(s.insert?.r ?? 0, s.w / 2);
  return Math.abs(dx) < stirBarLength(c.kind) / 2 + 1 + r;
}

/** Where every item is drawn. `overrides`: items being dragged, at the given place (their children follow them). */
export function layout(items: readonly Item[], overrides?: ReadonlyMap<string, Override>): Map<string, Pose> {
  const byId = new Map(items.map((i) => [i.id, i]));
  const poses = new Map<string, Pose>();
  const visiting = new Set<string>();

  const pose = (id: string): Pose => {
    const done = poses.get(id);
    if (done) return done;
    const it = byId.get(id)!;
    const spec = SPECS[it.kind];
    const own: 1 | -1 = it.flip ? -1 : 1;
    let p: Pose;
    const ov = overrides?.get(id);
    const parent = parentOf(it.rel);
    if (ov) p = { x: ov.x, b: ov.b, lying: false, dir: ov.dir ?? own };
    else if (visiting.has(id) || (parent && !byId.has(parent))) p = { x: "x" in it.rel ? it.rel.x : 0, b: 0, lying: false, dir: own };
    else {
      visiting.add(id);
      const r = it.rel;
      switch (r.t) {
        case "table":
          p = {
            x: r.x,
            b: spec?.family === "clamp" ? CLAMP.bossH / 2 : 0,
            lying: false,
            dir: own,
          };
          break;
        case "lying":
          p = { x: r.x, b: 0, lying: true, dir: own };
          break;
        case "hand":
          p = { x: r.x, b: r.b, lying: false, dir: own };
          break;
        case "on": {
          const s = pose(r.target);
          const under = byId.get(r.target)!;
          p = {
            x: s.x + r.dx,
            b: s.b + (surfaceOf(under.kind, s.dir)?.h ?? 0) + (isInverted(items, it) ? INVERTED_LIFT : 0),
            lying: false,
            dir: own,
          };
          break;
        }
        case "mounted": {
          const s = pose(r.stand);
          p = { x: s.x, b: s.b + r.h, lying: false, dir: s.dir };
          break;
        }
        case "held": {
          const c = pose(r.clamp);
          // (a test-tube holder grips it where it is; a clamp at the end of its arm)
          const byHolder = specOf(byId.get(r.clamp)!.kind).family === "holder";
          p = {
            x: byHolder ? c.x : c.x + c.dir * CLAMP.reach,
            b: c.b + r.dy,
            lying: false,
            dir: own,
          };
          break;
        }
        case "slot": {
          const k = pose(r.rack);
          p = {
            x: k.x + (RACK.slotXs[r.slot] ?? 0),
            b: k.b + RACK.floor,
            lying: false,
            dir: own,
          };
          break;
        }
        case "in": {
          const c = pose(r.target);
          const target = specOf(byId.get(r.target)!.kind);
          const ins = spec?.insert;
          const b =
            ins?.mode === "stem"
              ? c.b + target.h - (ins.depth ?? 30)
              : ins?.mode === "stopper"
                ? c.b + target.h - STOPPER.depth
                : ins?.mode === "mouth"
                  ? c.b + target.h - 25
                  : c.b + (target.opening?.floor ?? 3) + 3 + (overStirBar(byId, r.target, it.kind, r.dx ?? 0) ? STIR_BAR_H + 2 : 0);
          p = { x: c.x + (r.dx ?? 0), b: ins?.mode === "bridge" ? c.b + target.h - 55 : b, lying: false, dir: own };
          break;
        }
      }
      visiting.delete(id);
    }
    poses.set(id, p);
    return p;
  };

  for (const i of items) pose(i.id);
  return poses;
}

/** The space an item takes, mm (y up). */
export function boxOf(item: Item, p: Pose): Box {
  const s = specOf(item.kind);
  if (s.family === "stand") {
    const a = p.x + p.dir * STAND.baseFrom;
    const c = p.x + p.dir * STAND.baseTo;
    return {
      x0: Math.min(a, c),
      x1: Math.max(a, c),
      y0: p.b,
      y1: p.b + STAND.rodTop,
    };
  }
  if (s.family === "clamp") {
    const a = p.x - p.dir * (CLAMP.bossW / 2 + 6);
    const c = p.x + p.dir * (CLAMP.reach + 16);
    return {
      x0: Math.min(a, c),
      x1: Math.max(a, c),
      y0: p.b - CLAMP.jawsH / 2,
      y1: p.b + CLAMP.jawsH / 2,
    };
  }
  if (p.lying) return { x0: p.x - s.h / 2, x1: p.x + s.h / 2, y0: p.b, y1: p.b + s.w };
  // the distillation set-up reaches out to its side (its condenser)
  if (s.family === "distill") return { x0: p.x - 20, x1: p.x + 270, y0: p.b, y1: p.b + s.h };
  return { x0: p.x - s.w / 2, x1: p.x + s.w / 2, y0: p.b, y1: p.b + s.h };
}

/** The jaws' centre of a clamp at this pose. */
export const jawOf = (p: Pose) => ({ x: p.x + p.dir * CLAMP.reach, b: p.b });

// ---- Letting go: where something lands ----

export interface Ctx {
  items: readonly Item[];
  poses: Map<string, Pose>;
  /** items that cannot be landed on (the ones moving, and what rests on them) */
  skip: ReadonlySet<string>;
}

/** Where an item lands when let go with its bottom at (x, b): the relation it gets. */
export function placeAt(ctx: Ctx, self: { id: string; kind: string }, x: number, b: number): Rel {
  const spec = specOf(self.kind);
  const others = ctx.items.filter((i) => !ctx.skip.has(i.id) && i.id !== self.id);
  const P = (i: Item) => ctx.poses.get(i.id)!;

  // a clamp: onto a stand's rod, at the height it is let go
  if (spec.family === "clamp") {
    let best: { stand: Item; d: number } | null = null;
    for (const s of others) {
      if (specOf(s.kind).family !== "stand") continue;
      const p = P(s);
      const d = Math.abs(x - p.x);
      if (d < 60 && b > p.b + STAND.clampMin - 40 && b < p.b + STAND.clampMax + 40 && (!best || d < best.d)) best = { stand: s, d };
    }
    if (best)
      return {
        t: "mounted",
        stand: best.stand.id,
        h: clampH(b - P(best.stand).b),
      };
    return onSurface(ctx, self, spec, x, others) ?? { t: "table", x };
  }

  // a test tube: into a free slot of a rack
  if (spec.family === "tube") {
    let best: { rack: Item; slot: number; d: number } | null = null;
    for (const k of others) {
      if (specOf(k.kind).family !== "rack") continue;
      const p = P(k);
      if (b < p.b - 20 || b > p.b + specOf(k.kind).h + 80) continue;
      for (let slot = 0; slot < RACK.slotXs.length; slot++) {
        const taken = others.some((o) => o.rel.t === "slot" && o.rel.rack === k.id && o.rel.slot === slot);
        const d = Math.abs(x - (p.x + RACK.slotXs[slot]));
        if (!taken && d < 18 && (!best || d < best.d)) best = { rack: k, slot, d };
      }
    }
    if (best) return { t: "slot", rack: best.rack.id, slot: best.slot };
  }

  // a test tube upside down in a water trough (a graduated cylinder gets there by standing on its floor), or standing in a
  // water bath
  if (spec.family === "tube") {
    for (const k of others) {
      if (k.kind !== "water-trough" && specOf(k.kind).family !== "bath") continue;
      const p = P(k);
      const f = surfaceOf(k.kind, p.dir)!;
      if (x < p.x + f.from + 10 || x > p.x + f.to - 10 || b > p.b + specOf(k.kind).h + 120) continue;
      return { t: "on", target: k.id, dx: round1(x - p.x) };
    }
  }

  // the test-tube holder: held in the hand where it is let go (put down on the table, it lies there)
  if (spec.family === "holder") return b > 12 ? { t: "hand", x: round1(x), b: round1(b) } : { t: "lying", x: round1(x) };

  // into a clamp's jaws (one thing per clamp), gripped where it was let go; a test tube into a test-tube holder's
  if (spec.grip) {
    let best: { clamp: Item; d: number; jb: number } | null = null;
    for (const c of others) {
      const cf = specOf(c.kind).family;
      if (!((cf === "clamp" && c.rel.t === "mounted") || (cf === "holder" && spec.family === "tube" && c.rel.t === "hand"))) continue;
      if (others.some((o) => o.rel.t === "held" && o.rel.clamp === c.id)) continue;
      const j = cf === "holder" ? { x: P(c).x, b: P(c).b } : jawOf(P(c));
      const d = Math.abs(x - j.x);
      if (d < 28 && j.b >= b + spec.grip.from - 15 && j.b <= b + spec.grip.to + 15 && (!best || d < best.d)) best = { clamp: c, d, jb: j.b };
    }
    if (best) {
      const bb = Math.min(Math.max(b, best.jb - spec.grip.to), best.jb - spec.grip.from);
      return { t: "held", clamp: best.clamp.id, dy: round1(bb - best.jb) };
    }
  }

  // into an opening: a funnel's stem in a neck, a pipette down into a container (one thing in each; electrodes, a salt
  // bridge and probes share a wide one, where they are let go)
  if (spec.insert) {
    const shares = (kind: string) => ["electrode", "bridge", "probe", "cell", "rod", "thermometer", "loop"].includes(specOf(kind).family);
    // a salt bridge goes by its left leg
    const at = spec.family === "bridge" ? x - (spec.w / 2 - 8) : x;
    let best: { target: Item; d: number } | null = null;
    for (const c of others) {
      const ts = specOf(c.kind);
      const p = P(c);
      if (!ts.opening || p.lying || ts.opening.r < spec.insert.r + 0.5) continue;
      if (spec.insert.mode === "toFloor" && ts.family === "burette") continue; // a pipette does not go down a burette
      if (spec.insert.mode === "stem" && ts.opening.r > spec.w / 2 - 4) continue; // a funnel in a wide beaker would fall in
      // a stopper fits a neck: not a beaker, a burette or a boat
      if (
        spec.insert.mode === "stopper" &&
        (ts.opening.r > STOPPER.maxR || ts.opening.r < STOPPER.minR || ts.family === "burette" || ts.family === "boat" || isInverted(ctx.items, c))
      )
        continue;
      const inside = others.filter((o) => o.rel.t === "in" && o.rel.target === c.id);
      const room = shares(self.kind) && ts.opening.r >= 15 && inside.length < 3 && inside.every((o) => shares(o.kind));
      if ((inside.length && !room) || isInverted(ctx.items, c)) continue;
      const d = Math.abs(at - p.x);
      if (d < Math.max(ts.opening.r, 10) + 6 && b > p.b + ts.opening.floor - 20 && b < p.b + ts.h + 90 && (!best || d < best.d))
        best = { target: c, d };
    }
    if (best) {
      if (!shares(self.kind)) return { t: "in", target: best.target.id };
      const r = Math.max(0, (specOf(best.target.kind).opening?.r ?? 0) - 6);
      const dx = spec.family === "bridge" ? x - P(best.target).x : Math.max(-r, Math.min(r, x - P(best.target).x));
      return { t: "in", target: best.target.id, dx: round1(dx) };
    }
  }

  // a wire loop not dipped into anything: held in the hand (over a flame), or lying on the table
  if (spec.family === "loop") return b > 12 ? { t: "hand", x: round1(x), b: round1(b) } : { t: "lying", x: round1(x) };
  if (spec.stands) return onSurface(ctx, self, spec, x, others, b) ?? { t: "table", x };
  // what cannot stand lies where it was let go, in front of what stands there
  return { t: "lying", x: round1(x) };
}

const round1 = (v: number) => Math.round(v * 10) / 10;
export const clampH = (h: number) => round1(Math.min(STAND.clampMax, Math.max(STAND.clampMin, h)));

/** a standing item: on the highest surface under it (a stand's base, a balance's pan) that it is not below, else on the
 *  table; moved aside if the spot is taken. Null if no room anywhere near. */
function onSurface(ctx: Ctx, self: { id: string; kind: string }, spec: Spec, x: number, others: Item[], b = 0): Rel | null {
  const own = ctx.items.find((i) => i.id === self.id);
  const foot = footprint(spec, own?.flip ? -1 : 1, false);
  const onBase = !["stand", "rack", "clamp", "balance", "logger", "hotPlate", "bath", "trough", "syringe", "mantle", "tripod"].includes(spec.family); // these only go on the table
  // a magnetic stirrer goes on the table or a stand's base (a titration stirred under the burette), nowhere else
  const fits = (s: Item) => spec.family !== "stirrer" || specOf(s.kind).family === "stand";
  const surfaces = (onBase ? others.filter(fits) : [])
    .map((s) => ({
      s,
      p: ctx.poses.get(s.id)!,
      f: surfaceOf(s.kind, ctx.poses.get(s.id)!.dir),
    }))
    .filter((x) => x.f && !x.p.lying)
    .sort((a, z) => z.p.b + z.f!.h - (a.p.b + a.f!.h));
  for (const { s, p, f } of surfaces) {
    const lo = p.x + f!.from;
    const hi = p.x + f!.to;
    if (x < lo || x > hi || b < p.b + f!.h - 40) continue;
    const fx = freeX(ctx, others, s.id, x, foot, [lo + 0.4 * -foot[0], hi - 0.4 * foot[1]], spec.family);
    if (fx !== null) return { t: "on", target: s.id, dx: round1(fx - p.x) };
  }
  const fx = freeX(ctx, others, null, x, foot, undefined, spec.family);
  return fx === null ? null : { t: "table", x: round1(fx) };
}

/** the space an item takes on a surface, from its x (left, right), mm */
function footprint(spec: Spec, dir: 1 | -1, lying: boolean): [number, number] {
  if (lying) return [-spec.h / 2, spec.h / 2];
  if (spec.family === "stand") return dir === 1 ? [STAND.baseFrom, STAND.baseTo] : [-STAND.baseTo, -STAND.baseFrom];
  if (spec.family === "clamp") {
    const back = CLAMP.bossW / 2 + 6;
    const front = CLAMP.reach + 16;
    return dir === 1 ? [-back, front] : [-front, back];
  }
  return [-spec.w / 2, spec.w / 2];
}

/** the nearest free x to `x` on a surface (the table: `base` null; a stand's base: its id), for something taking `foot` */
function freeX(
  ctx: Ctx,
  others: Item[],
  base: string | null,
  x: number,
  foot: [number, number],
  range?: [number, number],
  family?: string,
): number | null {
  const [lo, hi] = foot;
  const taken: [number, number][] = [];
  // (a burner stands under a tripod, between its legs: the two take no room from each other)
  const passes = (o: Item) => {
    const f = specOf(o.kind).family;
    return (family === "burner" && f === "tripod") || (family === "tripod" && f === "burner");
  };
  for (const o of others) {
    const r = o.rel;
    const p = ctx.poses.get(o.id)!;
    if (passes(o)) continue;
    // (things lying down lie in front: they take no room from what stands)
    const onThis = base === null ? r.t === "table" : r.t === "on" && r.target === base;
    if (!onThis) continue;
    const bx = boxOf(o, p);
    taken.push([bx.x0, bx.x1]);
  }
  if (base !== null && specOf(ctx.items.find((i) => i.id === base)!.kind).family === "stand") {
    const rod = ctx.poses.get(base)!.x;
    taken.push([rod - STAND.rodR, rod + STAND.rodR]);
  }
  const GAP = 2;
  const free = (c: number) => taken.every(([a, z]) => c + hi + GAP <= a || c + lo - GAP >= z) && (!range || (c >= range[0] && c <= range[1]));
  if (free(x)) return x;
  const cands = taken.flatMap(([a, z]) => [a - hi - GAP, z - lo + GAP]).filter(free);
  if (!cands.length) return null;
  return cands.reduce((best, c) => (Math.abs(c - x) < Math.abs(best - x) ? c : best));
}

// ---- Editing the bench (pure: a new list each time) ----

export function nextId(items: readonly Item[]): string {
  let n = 0;
  for (const i of items) {
    const m = /^i(\d+)$/.exec(i.id);
    if (m) n = Math.max(n, Number(m[1]));
  }
  return `i${n + 1}`;
}

/** A new item let go at (x, b). With a stand, its first clamp comes too. */
export function addItem(items: readonly Item[], kind: string, x: number, b: number): { items: Item[]; ids: string[] } {
  specOf(kind);
  const poses = layout(items);
  const id = nextId(items);
  const rel = placeAt({ items, poses, skip: new Set() }, { id, kind }, x, b);
  const added: Item[] = [{ id, kind, rel }];
  if (kind === "stand")
    added.push({
      id: `i${Number(id.slice(1)) + 1}`,
      kind: "clamp",
      rel: { t: "mounted", stand: id, h: 300 },
    });
  return { items: [...items, ...added], ids: added.map((a) => a.id) };
}

export interface Drop {
  id: string;
  x: number;
  b: number;
  /** a clamp slid along its stand's rod: it stays on it, at this height */
  slideOn?: string;
}

/** Items let go where they were dragged to: each one lands (in order); what rests on them comes along. */
export function dropItems(items: readonly Item[], drops: readonly Drop[]): Item[] {
  let out = items.slice();
  drops.forEach((d, k) => {
    const it = out.find((i) => i.id === d.id);
    if (!it || it.locked) return;
    // the ones let go before have landed (obstacles where they are now); this one and the later ones are still in the air
    const air = drops.slice(k);
    const poses = layout(out, new Map(air.map((x) => [x.id, { x: x.x, b: x.b }])));
    const skip = new Set<string>();
    for (const a of air) {
      skip.add(a.id);
      for (const c of descendants(out, a.id)) skip.add(c);
    }
    let rel: Rel;
    if (d.slideOn && out.some((s) => s.id === d.slideOn))
      rel = {
        t: "mounted",
        stand: d.slideOn,
        h: clampH(d.b - layout(out).get(d.slideOn)!.b),
      };
    else rel = placeAt({ items: out, poses, skip }, it, d.x, d.b);
    out = out.map((i) => (i.id === d.id ? { ...i, rel } : i));
  });
  return out;
}

/** Removes the items (not the locked ones). A stand's clamps go with it; whatever rested on what was removed falls. */
export function deleteItems(items: readonly Item[], ids: readonly string[]): Item[] {
  const gone = new Set(ids.filter((id) => !items.find((i) => i.id === id)?.locked));
  for (const i of items) if (i.rel.t === "mounted" && gone.has(i.rel.stand)) gone.add(i.id);
  const poses = layout(items);
  let out = items.filter((i) => !gone.has(i.id));
  const orphans = out.filter((i) => {
    const p = parentOf(i.rel);
    return p !== null && gone.has(p);
  });
  for (const o of orphans) {
    const p = poses.get(o.id)!;
    const now = layout(out);
    const rel = placeAt(
      {
        items: out,
        poses: now,
        skip: new Set([o.id, ...descendants(out, o.id)]),
      },
      o,
      p.x,
      p.b,
    );
    out = out.map((i) => (i.id === o.id ? { ...i, rel } : i));
  }
  return out;
}

/** Copies of the items with what rests on them, let go `dx` mm to the right. Returns the new list and the copies' ids. */
export function duplicateItems(items: readonly Item[], ids: readonly string[], dx = 60): { items: Item[]; ids: string[] } {
  const roots = ids.filter((id) => !ids.some((other) => other !== id && descendants(items, other).includes(id)));
  return pasteItems(items, copyItems(items, roots), dx);
}

/** What Copy keeps: the items with what rests on them, and where they were. */
export interface Clip {
  items: Item[];
  roots: { id: string; x: number; b: number }[];
}

export function copyItems(items: readonly Item[], ids: readonly string[]): Clip {
  const poses = layout(items);
  const keep = new Set<string>();
  const roots: Clip["roots"] = [];
  for (const id of ids) {
    if (!items.some((i) => i.id === id) || keep.has(id)) continue;
    keep.add(id);
    descendants(items, id).forEach((d) => keep.add(d));
    const p = poses.get(id)!;
    roots.push({ id, x: p.x, b: p.b });
  }
  return {
    items: items.filter((i) => keep.has(i.id)).map((i) => structuredClone(i)),
    roots,
  };
}

/** Puts a copy of the clip on the bench, `dx` mm to the right of where it was taken from. */
export function pasteItems(items: readonly Item[], clip: Clip, dx = 60): { items: Item[]; ids: string[] } {
  let out = items.slice();
  const map = new Map<string, string>();
  for (const c of clip.items) {
    const id = nextId(out);
    map.set(c.id, id);
    out = [...out, { id, kind: c.kind, rel: { t: "table", x: 0 } }]; // placeholder, replaced below
  }
  const swap = (r: Rel): Rel => {
    switch (r.t) {
      case "on":
      case "in":
        return { ...r, target: map.get(r.target) ?? r.target };
      case "mounted":
        return { ...r, stand: map.get(r.stand) ?? r.stand };
      case "held":
        return { ...r, clamp: map.get(r.clamp) ?? r.clamp };
      case "slot":
        return { ...r, rack: map.get(r.rack) ?? r.rack };
      default:
        return r;
    }
  };
  const rootIds = new Set(clip.roots.map((r) => r.id));
  out = out.map((i) => {
    const src = clip.items.find((c) => map.get(c.id) === i.id);
    if (!src) return i;
    return {
      ...i,
      rel: rootIds.has(src.id) ? { t: "table", x: 0 } : swap(src.rel),
      ...(src.flip ? { flip: true } : {}),
      ...(src.content ? { content: structuredClone(src.content) } : {}),
      ...(src.bottle ? { bottle: { ...src.bottle } } : {}),
      ...(src.cell ? { cell: { ...src.cell } } : {}),
      ...(src.answers ? { answers: src.answers.map((a) => ({ ...a })) } : {}),
    };
  });
  out = dropItems(
    out,
    clip.roots.map((r) => ({ id: map.get(r.id)!, x: r.x + dx, b: r.b })),
  );
  return { items: out, ids: clip.roots.map((r) => map.get(r.id)!) };
}

// ---- Reading back a saved bench ----

const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const str = (v: unknown): v is string => typeof v === "string" && v.length > 0;

function validRel(r: unknown): Rel | null {
  if (!r || typeof r !== "object") return null;
  const o = r as Record<string, unknown>;
  switch (o.t) {
    case "table":
    case "lying":
      return num(o.x) ? { t: o.t, x: o.x } : null;
    case "on":
      return str(o.target) && num(o.dx) ? { t: "on", target: o.target, dx: o.dx } : null;
    case "mounted":
      return str(o.stand) && num(o.h) ? { t: "mounted", stand: o.stand, h: o.h } : null;
    case "held":
      return str(o.clamp) && num(o.dy) ? { t: "held", clamp: o.clamp, dy: o.dy } : null;
    case "slot":
      return str(o.rack) && num(o.slot) && Number.isInteger(o.slot) && o.slot >= 0 && o.slot < RACK.slotXs.length
        ? { t: "slot", rack: o.rack, slot: o.slot }
        : null;
    case "in":
      return str(o.target) ? { t: "in", target: o.target, ...(num(o.dx) ? { dx: o.dx } : {}) } : null;
    case "hand":
      return num(o.x) && num(o.b) ? { t: "hand", x: o.x, b: Math.max(0, o.b) } : null;
    default:
      return null;
  }
}

function readInstrument(o: Record<string, unknown>): Partial<Item> {
  const out: Partial<Item> = {};
  const c = o.cell as Record<string, unknown> | undefined;
  if (c && num(c.S) && num(c.L) && c.S > 0 && c.L > 0) out.cell = { S: c.S, L: c.L };
  if (num(o.tare)) out.tare = o.tare;
  if (num(o.migration)) out.migration = o.migration;
  if (Array.isArray(o.sample)) {
    const sample = o.sample.filter((x): x is string => typeof x === "string" && x in SPECIES).slice(0, 8);
    if (sample.length) out.sample = sample;
  }
  if (num(o.sampleLeft) && o.sampleLeft > 0) out.sampleLeft = o.sampleLeft;
  if (num(o.vents) && o.vents > 0) out.vents = Math.round(o.vents);
  const d = o.device as Record<string, unknown> | undefined;
  if (d && typeof d === "object" && typeof d.on === "boolean")
    out.device = {
      on: d.on,
      ...(num(d.T) ? { T: Math.min(300, Math.max(0, d.T)) } : {}),
      ...(num(d.V) ? { V: Math.min(12, Math.max(0, d.V)) } : {}),
      ...(typeof d.air === "boolean" ? { air: d.air } : {}),
    };
  const el = o.electrode as Record<string, unknown> | undefined;
  if (el && typeof el === "object") {
    const coat = el.coat && typeof el.coat === "object" ? Object.fromEntries(Object.entries(el.coat).filter(([, g]) => num(g) && g >= 0)) : undefined;
    out.electrode = {
      ...(num(el.g) && el.g >= 0 ? { g: el.g } : {}),
      ...(coat && Object.keys(coat).length ? { coat: coat as Record<string, number> } : {}),
    };
  }
  if (o.splint === "lit" || o.splint === "glowing" || o.splint === "out") out.splint = o.splint;
  if (num(o.paper) && o.paper >= 0 && o.paper <= 14) out.paper = o.paper;
  if (Array.isArray(o.answers)) {
    const answers = o.answers
      .filter((a): a is Answer => !!a && (QUANTITIES as readonly unknown[]).includes(a.q) && typeof a.v === "string")
      .map((a) => ({ q: a.q, v: a.v.slice(0, 40), ...(typeof a.sp === "string" ? { sp: a.sp } : {}) }))
      .slice(0, 30);
    if (answers.length) out.answers = answers;
  }
  if (Array.isArray(o.tubes)) {
    const tubes = o.tubes.filter(str).slice(0, 2);
    if (tubes.length) out.tubes = tubes;
  }
  if (o.gas && typeof o.gas === "object") {
    const gas = Object.fromEntries(
      Object.entries(o.gas as Record<string, unknown>).filter(([id, n]) => SPECIES[id]?.gas && num(n) && n > 0),
    ) as Record<string, number>;
    if (Object.keys(gas).length) out.gas = gas;
  }
  const l = o.logger as Record<string, unknown> | undefined;
  if (l && typeof l === "object") {
    const channels: LoggerData["channels"] = {};
    const ch = (l.channels ?? {}) as Record<string, unknown>;
    for (const port of [1, 2, 3, 4] as const) {
      const x = ch[port] as Record<string, unknown> | undefined;
      if (!x || (x.mode !== "time" && x.mode !== "points")) continue;
      const rows = Array.isArray(x.rows) ? x.rows.filter((r): r is { x: number; y: number } => !!r && num(r.x) && num(r.y)) : [];
      channels[port] = {
        mode: x.mode,
        rows,
        ...(typeof x.xName === "string" ? { xName: x.xName.slice(0, 40) } : {}),
        ...(x.calc && typeof x.calc === "object" && typeof (x.calc as { expr?: unknown }).expr === "string"
          ? {
              calc: {
                name: String((x.calc as { name?: unknown }).name ?? "").slice(0, 40),
                expr: String((x.calc as { expr: string }).expr).slice(0, 120),
              },
            }
          : {}),
      };
    }
    out.logger = {
      interval: num(l.interval) && l.interval > 0 ? l.interval : 5,
      channels,
    };
  }
  return out;
}

/** The items of a saved bench that can be read (unknown components and broken entries are left out; one whose support is
 *  missing lands on the table). */
export function readItems(v: unknown): Item[] {
  if (!Array.isArray(v)) return [];
  const out: Item[] = [];
  const seen = new Set<string>();
  for (const raw of v) {
    if (!raw || typeof raw !== "object") continue;
    const o = raw as Record<string, unknown>;
    if (!str(o.id) || seen.has(o.id) || !str(o.kind) || !(o.kind in SPECS)) continue;
    const rel = validRel(o.rel);
    if (!rel) continue;
    seen.add(o.id);
    const content = readContent(o.content);
    const b = o.bottle && typeof o.bottle === "object" ? (o.bottle as Record<string, unknown>) : null;
    const bottle = b
      ? {
          ...(num(b.C) && b.C > 0 ? { C: b.C } : {}),
          ...(b.unknown === true ? { unknown: true } : {}),
        }
      : null;
    out.push({
      id: o.id,
      kind: o.kind,
      rel,
      ...(o.locked === true ? { locked: true } : {}),
      ...(o.flip === true ? { flip: true } : {}),
      ...(content ? { content } : {}),
      ...(bottle && Object.keys(bottle).length ? { bottle } : {}),
      ...readInstrument(o),
    });
  }
  const ids = new Set(out.map((i) => i.id));
  return out.map((i) => {
    const p = parentOf(i.rel);
    let r: Item = p && !ids.has(p) ? { ...i, rel: { t: "table", x: 0 } } : i;
    if (r.tubes) {
      const tubes = r.tubes.filter((t) => ids.has(t) && t !== r.id);
      r = { ...r, tubes };
      if (!tubes.length) delete r.tubes;
    }
    return r;
  });
}
