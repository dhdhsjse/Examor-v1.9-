import { G_CONST, SCENES } from "./scenes";
import { add, dot, endPoint, halfH, halfW, len, mul, onSegment, placeOn, rad, ropePath, sub, surfaces, v, wrapAlong, type Segment } from "./geom";
import type { AppliedForce, Body, Element, Experiment, LiveChange, Planet, Pulley, Rope, Spring, Tank, Target, Vec, VectorKind, Wall } from "./types";

// The Lab's own physics engine, limited to what the program needs.
// Time moves in small fixed steps (1 ms on the bench). At each step the forces on each body are added up, Newton's second law
// gives the acceleration, then speed and position are updated (velocity Verlet: exact when the acceleration is constant, so free
// fall gives ½gt² exactly, and steady for springs, pendulums and orbits). Ropes are kept at their length (their tension is
// solved each step), bodies on a surface slide along it with static and kinetic friction.
// Every step is recorded; the table, graphs, chronophotography and replay all read the record. The display speed never changes
// the calculation, and the same setup always gives the same numbers.

export interface ForceVec {
  kind: VectorKind;
  x: number;
  y: number;
  /** element the force comes from (a rope, a spring, an applied force), to tell several of a kind apart */
  src?: string;
}

/** What is recorded per body per step. */
export const BF = { x: 0, y: 1, vx: 2, vy: 3, ax: 4, ay: 5, c: 6, stopped: 7 } as const;
const BS = 8;

interface Epoch {
  from: number; // first frame this epoch applies to
  g: number;
  air: Experiment["air"];
  bounce: Experiment["bounce"];
  els: Map<string, Element>;
  bodies: Body[];
  forces: AppliedForce[];
  springs: Spring[];
  planets: Planet[];
  tanks: Tank[];
}

interface RopeInfo {
  rope: Rope;
  pulley?: Pulley;
  ia: number; // body index of each end, or -1 for a fixed point
  ib: number;
  L0: number;
}

export class Sim {
  readonly dt: number;
  /** the end of the run: the longest run, or the moment of the impact when the run stops there */
  maxT: number;
  readonly stopOnLanding: boolean;
  /** an object that lands stays where it lands (the exercises on the range) */
  private readonly stay: boolean;
  /** where and when the run stopped on the ground (exact time, between two frames); `on`: the surface or wall it hit
   *  (its id), `face`: "top" (landed on a surface), "side" (against the face of a wall) */
  impact: { t: number; body: number; x: number; y: number; vx: number; vy: number; on?: string; face?: "top" | "side" } | null = null;
  readonly gravity: boolean;
  readonly bodyIds: string[];
  readonly ropeIds: string[];
  readonly stride: number;
  data: Float64Array;
  n = 0;
  /** largest speed, acceleration and force met so far (automatic vector scales) */
  vmax = 0;
  amax = 0;
  marks: { t: number; index: number; change: LiveChange }[] = [];
  /** moments two objects met */
  impacts: { t: number; a: string; b: string }[] = [];
  private now = 0;

  private epochs: Epoch[] = [];
  private segs: Segment[];
  /** for each surface, the surface met at its start and at its end (their ends meet: a track), and which end of it */
  private joins: { start?: { seg: number; atStart: boolean }; end?: { seg: number; atStart: boolean } }[];
  private walls: Wall[];
  private ropes: RopeInfo[];
  private pending: LiveChange[];
  /** the objects held until a moment, let go then with their v₀ (sorted by time once the bodies are read) */
  private releases: { t: number; id: string; vx: number; vy: number }[] = [];
  private index = new Map<string, number>();
  // current state
  private x: Float64Array;
  private y: Float64Array;
  private vx: Float64Array;
  private vy: Float64Array;
  private ax: Float64Array;
  private ay: Float64Array;
  private c: Int32Array;
  private airSteps: Int32Array;
  private T: Float64Array;
  private stuck: Uint8Array;
  private leaving: Uint8Array;
  /** stopped for good: against a pulley, or landed on a planet (it keeps the surface it was on, for the drawing) */
  private stopped: Uint8Array;
  /** an object went on to another surface in this step: its acceleration is the new surface's */
  private switched = false;

  constructor(exp: Experiment) {
    const scene = SCENES[exp.scene];
    this.dt = exp.dt !== undefined && exp.dt > 0 ? exp.dt : scene.dt;
    // a run that stops at the impact goes on until it (thrown from a cliff the flight can outlast the duration set);
    // two minutes at most, for a throw that never comes down
    this.maxT = exp.stopOnLanding ? Math.max(exp.duration, 120) : exp.duration;
    this.stopOnLanding = !!exp.stopOnLanding;
    // (the studies of the range saved before the choice existed keep their landing point)
    this.stay = exp.landing === "stay" || exp.readyMade === "angles" || exp.readyMade === "ramp";
    this.gravity = scene.gravity;
    const els = exp.elements;
    const bodies = els.filter((e): e is Body => e.kind === "body");
    this.bodyIds = bodies.map((b) => b.id);
    bodies.forEach((b, i) => this.index.set(b.id, i));
    this.segs = surfaces(els);
    this.joins = joinsOf(this.segs, 1e-6 * (exp.scene === "outdoors" ? 10 : exp.scene === "space" ? 1e6 : 1));
    // a target standing up is a board in the way: the ball stops on it (or bounces back) like on a thin wall
    this.walls = els.flatMap((e): Wall[] => (e.kind === "wall" ? [e] : e.kind === "target" && e.vertical ? [{ id: e.id, kind: "wall", x: e.x, y: e.y, height: e.width, side: "left" }] : []));
    const byId = new Map(els.map((e) => [e.id, e] as const));

    const nb = bodies.length;
    this.x = new Float64Array(nb);
    this.y = new Float64Array(nb);
    this.vx = new Float64Array(nb);
    this.vy = new Float64Array(nb);
    this.ax = new Float64Array(nb);
    this.ay = new Float64Array(nb);
    this.c = new Int32Array(nb).fill(-1);
    this.airSteps = new Int32Array(nb).fill(1 << 20);
    this.stuck = new Uint8Array(nb);
    this.leaving = new Uint8Array(nb);
    this.stopped = new Uint8Array(nb);

    bodies.forEach((b, i) => {
      this.x[i] = b.x;
      this.y[i] = b.y;
      if (b.fixed) return;
      // held until it is let go: at rest where it is until then, its v₀ given at the release
      const held = b.releaseAt !== undefined && b.releaseAt > 0;
      this.vx[i] = held ? 0 : b.v0 * Math.cos(rad(b.v0Angle));
      this.vy[i] = held ? 0 : b.v0 * Math.sin(rad(b.v0Angle));
      if (held) this.releases.push({ t: b.releaseAt!, id: b.id, vx: b.v0 * Math.cos(rad(b.v0Angle)), vy: b.v0 * Math.sin(rad(b.v0Angle)) });
      // On a surface at the start?
      const d = halfH(b);
      let best = -1;
      let bestGap = Infinity;
      this.segs.forEach((s, si) => {
        const { gap, along } = onSegment(v(b.x, b.y), d, s);
        if (along >= -1e-9 && along <= s.length + 1e-9 && Math.abs(gap) < Math.max(1e-4, 0.03 * d) && Math.abs(gap) < bestGap) {
          best = si;
          bestGap = Math.abs(gap);
        }
      });
      if (best >= 0) {
        const s = this.segs[best];
        const p = placeOn(s, onSegment(v(b.x, b.y), d, s).along, d);
        this.x[i] = p.x;
        this.y[i] = p.y;
        this.c[i] = best;
        this.airSteps[i] = 0;
        const f = onSegment(p, d, s);
        const vt = this.vx[i] * f.t.x + this.vy[i] * f.t.y;
        // A launch away from the surface leaves it at once.
        const vn = this.vx[i] * f.n.x + this.vy[i] * f.n.y;
        if (vn > 1e-9) this.c[i] = -1;
        else {
          this.vx[i] = vt * f.t.x;
          this.vy[i] = vt * f.t.y;
        }
      }
    });

    this.ropes = [];
    for (const e of els) {
      if (e.kind !== "rope" || !e.a.id || !e.b.id || !byId.has(e.a.id) || !byId.has(e.b.id)) continue;
      const pulley = e.via ? (byId.get(e.via) as Pulley | undefined) : undefined;
      const info: RopeInfo = { rope: e, pulley: pulley?.kind === "pulley" ? pulley : undefined, ia: this.index.get(e.a.id) ?? -1, ib: this.index.get(e.b.id) ?? -1, L0: 0 };
      const A = this.endPos(e.a, byId);
      const B = this.endPos(e.b, byId);
      if (!A || !B) continue;
      info.L0 = ropePath(A, B, info.pulley).L;
      this.ropes.push(info);
    }
    this.ropeIds = this.ropes.map((r) => r.rope.id);
    this.T = new Float64Array(this.ropes.length);

    this.stride = 1 + BS * nb + this.ropes.length;
    this.data = new Float64Array(this.stride * 1024);
    this.pending = [...exp.changes].filter((c) => c.t > 0).sort((a, b) => a.t - b.t);
    this.releases.sort((a, b) => a.t - b.t);
    const first = makeEpoch(exp, 0);
    // a held object stays put (as a fixed one) until its release
    for (const r of this.releases) {
      const el = first.els.get(r.id);
      if (el?.kind === "body") el.fixed = true;
    }
    this.epochs.push(first);
    this.evaluate(this.vx, this.vy, this.epochs[0]);
    this.record(0);
  }

  // ---------- reading the record ----------
  get t() {
    return (this.n - 1) * this.dt;
  }
  get done() {
    return this.t >= this.maxT - this.dt / 2;
  }
  frameIndex(t: number) {
    return Math.max(0, Math.min(this.n - 1, Math.round(t / this.dt)));
  }
  get(i: number, body: number, f: number) {
    return this.data[i * this.stride + 1 + body * BS + f];
  }
  tension(i: number, rope: number) {
    return this.data[i * this.stride + 1 + this.bodyIds.length * BS + rope];
  }
  bodyIndex(id: string) {
    return this.index.get(id) ?? -1;
  }
  ropeIndex(id: string) {
    return this.ropeIds.indexOf(id);
  }
  ropeRest(r: number) {
    return this.ropes[r]?.L0 ?? 0;
  }
  epochAt(i: number): Epoch {
    let e = this.epochs[0];
    for (const ep of this.epochs) if (ep.from <= i) e = ep;
    return e;
  }
  surfaceOf(i: number, body: number): Segment | null {
    const c = this.get(i, body, BF.c);
    return c >= 0 ? this.segs[c] : null;
  }

  /** Position of a body or of any element's anchor at frame i. */
  posAt(i: number, id: string): Vec | null {
    const bi = this.index.get(id);
    if (bi !== undefined) return v(this.get(i, bi, BF.x), this.get(i, bi, BF.y));
    return null;
  }

  /** The forces on every body at frame i (recomputed from the record: forces are not stored). */
  forcesAt(i: number): ForceVec[][] {
    const nb = this.bodyIds.length;
    const sx = new Float64Array(nb);
    const sy = new Float64Array(nb);
    const svx = new Float64Array(nb);
    const svy = new Float64Array(nb);
    const keep = { x: this.x, y: this.y, c: this.c, T: this.T, ax: this.ax, ay: this.ay, stuck: this.stuck, leaving: this.leaving, stopped: this.stopped };
    const c = new Int32Array(nb);
    const stopped = new Uint8Array(nb);
    for (let b = 0; b < nb; b++) {
      sx[b] = this.get(i, b, BF.x);
      sy[b] = this.get(i, b, BF.y);
      svx[b] = this.get(i, b, BF.vx);
      svy[b] = this.get(i, b, BF.vy);
      c[b] = this.get(i, b, BF.c);
      stopped[b] = this.get(i, b, BF.stopped);
    }
    const T = new Float64Array(this.ropes.length);
    for (let r = 0; r < T.length; r++) T[r] = this.tension(i, r);
    this.x = sx;
    this.y = sy;
    this.c = c;
    this.stopped = stopped;
    this.T = T;
    this.ax = new Float64Array(nb);
    this.ay = new Float64Array(nb);
    this.stuck = new Uint8Array(nb);
    this.leaving = new Uint8Array(nb);
    const out: ForceVec[][] = Array.from({ length: nb }, () => []);
    const nowKept = this.now;
    this.now = i * this.dt;
    try {
      this.evaluate(svx, svy, this.epochAt(i), out);
    } finally {
      Object.assign(this, keep);
      this.now = nowKept;
    }
    return out;
  }

  // ---------- running ----------
  /** Computes up to time t (or the longest run). Returns false when there is more to do than `budget` steps allow now. */
  runTo(t: number, budget = 200000): boolean {
    let steps = 0;
    // (the end can come earlier while it runs: the impact when the run stops there)
    while (this.t < Math.min(t, this.maxT) - this.dt / 2) {
      if (steps++ >= budget) return false;
      this.step();
    }
    return true;
  }

  private endPos(end: Rope["a"], byId: Map<string, Element>): Vec | null {
    return endPoint(end, byId, (id) => {
      const bi = this.index.get(id);
      return bi === undefined ? null : v(this.x[bi], this.y[bi]);
    });
  }

  private record(i: number) {
    const need = (i + 1) * this.stride;
    if (need > this.data.length) {
      const grown = new Float64Array(Math.max(need, this.data.length * 2));
      grown.set(this.data);
      this.data = grown;
    }
    const o = i * this.stride;
    this.data[o] = i * this.dt;
    for (let b = 0; b < this.bodyIds.length; b++) {
      const p = o + 1 + b * BS;
      this.data[p] = this.x[b];
      this.data[p + 1] = this.y[b];
      this.data[p + 2] = this.vx[b];
      this.data[p + 3] = this.vy[b];
      this.data[p + 4] = this.ax[b];
      this.data[p + 5] = this.ay[b];
      this.data[p + 6] = this.c[b];
      this.data[p + 7] = this.stopped[b];
      this.vmax = Math.max(this.vmax, Math.hypot(this.vx[b], this.vy[b]));
      this.amax = Math.max(this.amax, Math.hypot(this.ax[b], this.ay[b]));
    }
    const tp = o + 1 + this.bodyIds.length * BS;
    for (let r = 0; r < this.ropes.length; r++) this.data[tp + r] = this.T[r];
    this.n = i + 1;
  }

  private step() {
    const dt = this.dt;
    const i = this.n; // the frame being computed
    const tNew = i * dt;
    this.now = tNew;
    // Live changes that fall in this step start a new epoch.
    // A value that jumps at this very moment (a live change, brakes locking, a push starting or ending): the step up to it is
    // made with the acceleration from before, not the average of before and after.
    let jump = false;
    const tOld = tNew - dt;
    const crosses = (t?: number) => t !== undefined && t > tOld + 1e-12 && t <= tNew + 1e-12;
    while (this.pending.length && this.pending[0].t <= tNew + 1e-12) {
      jump = true;
      const ch = this.pending.shift()!;
      const prev = this.epochs[this.epochs.length - 1];
      const ep = cloneEpoch(prev, i);
      applyChange(ep, ch);
      this.epochs.push(ep);
      this.marks.push({ t: ch.t, index: i, change: ch });
    }
    // objects let go in this step: free from now on, with their v₀, their acceleration the one they have once free
    let released = false;
    while (this.releases.length && this.releases[0].t <= tNew + 1e-12) {
      const r = this.releases.shift()!;
      const ep = cloneEpoch(this.epochs[this.epochs.length - 1], i);
      const el = ep.els.get(r.id);
      if (el?.kind === "body") el.fixed = false;
      this.epochs.push(ep);
      const b = this.index.get(r.id);
      if (b !== undefined) {
        this.vx[b] = r.vx;
        this.vy[b] = r.vy;
      }
      released = true;
    }
    if (released) {
      jump = true;
      this.evaluate(this.vx, this.vy, this.epochs[this.epochs.length - 1]);
    }
    const P = this.epochs[this.epochs.length - 1];
    const nb = this.bodyIds.length;
    if (P.bodies.some((b) => crosses(b.brakeAt)) || P.forces.some((f) => crosses(f.from) || crosses(f.until))) jump = true;
    const ax0 = Float64Array.from(this.ax);
    const ay0 = Float64Array.from(this.ay);
    const x0 = Float64Array.from(this.x);
    const y0 = Float64Array.from(this.y);
    const c0 = Int32Array.from(this.c);
    const vx0 = Float64Array.from(this.vx);
    const vy0 = Float64Array.from(this.vy);
    const pvx = new Float64Array(nb);
    const pvy = new Float64Array(nb);

    for (let b = 0; b < nb; b++) {
      if (P.bodies[b].fixed || this.stopped[b]) {
        pvx[b] = pvy[b] = 0;
        continue;
      }
      this.x[b] += this.vx[b] * dt + 0.5 * this.ax[b] * dt * dt;
      this.y[b] += this.vy[b] * dt + 0.5 * this.ay[b] * dt * dt;
      pvx[b] = this.vx[b] + this.ax[b] * dt;
      pvy[b] = this.vy[b] + this.ay[b] * dt;
      const ci = this.c[b];
      if (ci >= 0) {
        // stay on the surface (no drift across it; on a curved one, back on the circle)
        const s = this.segs[ci];
        const d = halfH(P.bodies[b]);
        const tOld = onSegment(v(x0[b], y0[b]), d, s).t;
        const p = placeOn(s, wrapAlong(s, onSegment(v(this.x[b], this.y[b]), d, s).along), d);
        this.x[b] = p.x;
        this.y[b] = p.y;
        const ft = onSegment(p, d, s).t;
        let vt = pvx[b] * ft.x + pvy[b] * ft.y;
        // on a rough surface a body coming to rest stops there: the prediction must not cross zero
        // (friction would turn round with it and the body would creep on forever)
        const vtNow = this.vx[b] * tOld.x + this.vy[b] * tOld.y;
        if (vtNow !== 0 && Math.sign(vt) !== Math.sign(vtNow) && this.rough(b, P, s)) vt = 0;
        pvx[b] = vt * ft.x;
        pvy[b] = vt * ft.y;
      }
    }

    this.evaluate(pvx, pvy, P);

    for (let b = 0; b < nb; b++) {
      if (P.bodies[b].fixed || this.stopped[b]) {
        this.vx[b] = this.vy[b] = this.ax[b] = this.ay[b] = 0;
        continue;
      }
      this.vx[b] = vx0[b] + (jump ? ax0[b] : 0.5 * (ax0[b] + this.ax[b])) * dt;
      this.vy[b] = vy0[b] + (jump ? ay0[b] : 0.5 * (ay0[b] + this.ay[b])) * dt;
      const ci = this.c[b];
      if (ci >= 0) {
        const s = this.segs[ci];
        const d = halfH(P.bodies[b]);
        const f = onSegment(v(this.x[b], this.y[b]), d, s);
        let vt = this.vx[b] * f.t.x + this.vy[b] * f.t.y;
        const t0 = c0[b] === ci ? onSegment(v(x0[b], y0[b]), d, s).t : f.t;
        const vt0 = vx0[b] * t0.x + vy0[b] * t0.y;
        // Friction never makes a body turn back on its own: it stops, then static friction decides.
        if (this.stuck[b] || (this.rough(b, P, s) && vt0 !== 0 && Math.sign(vt) !== Math.sign(vt0))) vt = 0;
        this.vx[b] = vt * f.t.x;
        this.vy[b] = vt * f.t.y;
        if (!this.leaving[b] && (f.along < 0 || f.along > s.length) && this.carryOn(b, P, ci, f.along)) {
          // on to the next surface of the track
        } else if (this.leaving[b] || f.along < 0 || f.along > s.length) {
          this.c[b] = -1;
          this.airSteps[b] = 0;
        } else this.passOn(b, P);
      }
    }

    if (this.stopOnLanding && this.hitGround(P, i, x0, y0, vx0, vy0)) return;
    const landed = this.collide(P);
    const met = this.bodyIds.length > 1 && this.bodiesMeet(P);
    // (a force that depends on the speed, the air's or a liquid's: the acceleration recorded is the one of the final speed of the
    // step, so a = ΣF/m exactly with the forces drawn on this frame, not the one of the speed predicted halfway)
    if (this.pulleyStops(P) || landed || met || this.switched || P.air.on || P.tanks.length > 0) this.evaluate(this.vx, this.vy, P);
    this.switched = false;
    for (let b = 0; b < nb; b++) if (this.c[b] === -1) this.airSteps[b]++;
    this.record(i);
    // (a landing that started below the ground line, a solid whose centre is on it: the run stops where it came down)
    if (this.stopOnLanding)
      for (let b = 0; b < nb; b++)
        if (c0[b] === -1 && this.c[b] >= 0 && !P.bodies[b].fixed) {
          this.maxT = i * dt;
          this.impact = { t: i * dt, body: b, x: this.x[b], y: this.y[b], vx: this.vx[b], vy: this.vy[b] };
          break;
        }
  }

  /** The run stops at the impact: the step that crosses the ground is cut where it crosses it (the motion is a parabola over
   * one step, so the straight cut is exact to the micrometre), and that point is the last frame, with the velocity it reaches
   * the ground with (not the zero of a body at rest). */
  private hitGround(P: Epoch, i: number, x0: Float64Array, y0: Float64Array, vx0: Float64Array, vy0: Float64Array): boolean {
    for (let b = 0; b < this.bodyIds.length; b++) {
      const body = P.bodies[b];
      if (body.fixed || this.stopped[b] || this.c[b] !== -1) continue;
      const d = 0; // the run stops when the centre reaches the ground (the impact of the centre G, for a solid too)
      // the first thing met in this step: a surface reached from above, or the face of a wall (the centre too)
      let best: { f: number; p: Vec; on: string; face: "top" | "side" } | null = null;
      for (const s of this.segs) {
        const before = onSegment(v(x0[b], y0[b]), d, s);
        const after = onSegment(v(this.x[b], this.y[b]), d, s);
        if (!(before.gap >= -1e-9 && after.gap < 0)) continue;
        const f = before.gap / (before.gap - after.gap);
        const along = before.along + f * (after.along - before.along);
        if (along < 0 || along > s.length) continue;
        if (!best || f < best.f) best = { f, p: placeOn(s, along, d), on: s.id, face: "top" };
      }
      const dx = this.x[b] - x0[b];
      if (Math.abs(dx) > 1e-12)
        for (const w of this.walls) {
          // the face it comes to: the near one, going right; the far one (x + thickness), going left
          const X = dx > 0 ? w.x : w.x + (w.thick ?? 0);
          if (!(dx > 0 ? x0[b] <= X + 1e-12 && this.x[b] > X : x0[b] >= X - 1e-12 && this.x[b] < X)) continue;
          const f = (X - x0[b]) / dx;
          const y = y0[b] + f * (this.y[b] - y0[b]);
          if (y < w.y - 1e-9 || y > w.y + w.height + 1e-9) continue;
          if (!best || f < best.f) best = { f, p: v(X, y), on: w.id, face: "side" };
        }
      if (!best) continue;
      const { f, p } = best;
      this.x[b] = p.x;
      this.y[b] = p.y;
      this.vx[b] = vx0[b] + f * (this.vx[b] - vx0[b]);
      this.vy[b] = vy0[b] + f * (this.vy[b] - vy0[b]);
      // the acceleration at the moment of the impact (with the speed it arrives with), still in the air
      this.evaluate(this.vx, this.vy, P);
      this.record(i);
      this.maxT = i * this.dt;
      this.impact = { t: (i - 1 + f) * this.dt, body: b, x: p.x, y: p.y, vx: this.vx[b], vy: this.vy[b], on: best.on, face: best.face };
      return true;
    }
    return false;
  }

  /** Landing on surfaces, hitting walls, landing on a planet. Returns true when a velocity changed. */
  private collide(P: Epoch): boolean {
    let hit = false;
    const nb = this.bodyIds.length;
    for (let b = 0; b < nb; b++) {
      const body = P.bodies[b];
      if (body.fixed || this.stopped[b] || this.c[b] !== -1) continue;
      const d = halfH(body);
      const c = v(this.x[b], this.y[b]);
      const vel = v(this.vx[b], this.vy[b]);
      // a run that stops at the impact lets a solid come down until its centre reaches the ground (hitGround ends it there)
      const dLand = this.stopOnLanding ? 0 : d;
      for (let si = 0; si < this.segs.length; si++) {
        const s = this.segs[si];
        const { gap, along } = onSegment(c, dLand, s);
        // how far below the surface a landing can be found: half the object, or one step of its motion (a point has no size)
        const reach = Math.max(1.5 * dLand, 3 * len(vel) * this.dt + 1e-6);
        if (along < 0 || along > s.length || gap >= 0 || gap < -reach) continue;
        const fr = onSegment(c, dLand, s);
        const vn = dot(vel, fr.n);
        if (vn >= 0) continue;
        hit = true;
        const p = placeOn(s, along, dLand);
        this.x[b] = p.x;
        this.y[b] = p.y;
        const vt = dot(vel, fr.t);
        // Coming straight off a neighbouring surface (the foot of an incline): it carries on along the new one, its speed kept
        // (a smooth junction, as the lessons take it: v at the foot is the speed on the bench).
        if (this.airSteps[b] < Math.max(3, Math.round(0.03 / this.dt))) {
          this.setV(b, mul(fr.t, (vt < 0 ? -1 : 1) * len(vel)));
          this.c[b] = si;
        } else if (P.bounce.on && -vn * P.bounce.e > 0.05) {
          const out = add(vel, mul(fr.n, -(1 + P.bounce.e) * vn));
          this.setV(b, out);
        } else {
          // it does not bounce: the speed across the surface is gone, the speed along it is kept but for what the friction takes
          // during the impact (Coulomb: an impulse at most μ times the normal one, μ·m·|vn|); then it slides on with the friction
          // (a friction given as a force takes nothing in an instant: its impulse is f·dt)
          const cut = this.stay && !P.bounce.on ? Infinity : P.bodies[b].frictionN !== undefined ? 0 : this.grip(b, P, s).mu * -vn;
          this.setV(b, mul(fr.t, Math.sign(vt) * Math.max(0, Math.abs(vt) - cut)));
          this.c[b] = si;
        }
        this.airSteps[b] = 0;
        break;
      }
      // walls
      const hw = halfW(body);
      for (const w of this.walls) {
        if (this.y[b] - d >= w.y + w.height - 1e-9 || this.y[b] + d <= w.y) continue;
        // a thick wall: the face on the body's side
        const th = w.thick ?? 0;
        const left = this.x[b] < w.x + th / 2;
        const X = left ? w.x : w.x + th;
        const pen = left ? this.x[b] + hw - X : X - (this.x[b] - hw);
        const into = left ? this.vx[b] > 0 : this.vx[b] < 0;
        if (pen <= 0 || pen > Math.max(2 * hw, 3 * Math.abs(this.vx[b]) * this.dt + 1e-6) || !into) continue;
        hit = true;
        this.x[b] = left ? X - hw : X + hw;
        this.vx[b] = P.bounce.on ? -this.vx[b] * P.bounce.e : 0;
      }
      // planets
      for (const pl of P.planets) {
        const r = len(sub(v(this.x[b], this.y[b]), v(pl.x, pl.y)));
        if (r < pl.r + d) {
          hit = true;
          this.stopped[b] = 1;
          this.vx[b] = this.vy[b] = 0;
        }
      }
    }
    return hit;
  }

  /** Is there a friction between this body and the surface (it stops a body coming to rest, not turning it back) */
  private rough(b: number, P: Epoch, s: Segment): boolean {
    const fN = P.bodies[b].frictionN;
    return fN !== undefined ? fN > 0 : this.grip(b, P, s).mu > 0;
  }

  /** Friction between a body and a surface now: none for a body on wheels until its brakes lock. */
  private grip(b: number, P: Epoch, s: Segment): { mu: number; muS: number } {
    const body = P.bodies[b];
    // on wheels: only its rolling friction, until the brakes lock (then the surface's sliding friction)
    if (body.rolling && !(body.brakeAt !== undefined && this.now >= body.brakeAt - 1e-12)) return body.rollMu ? { mu: body.rollMu, muS: body.rollMu } : NO_GRIP;
    return fric(P, s);
  }

  /** Two objects meeting: they bounce with the coefficient e, or (bounces off) go on together. Momentum is kept. */
  private bodiesMeet(P: Epoch): boolean {
    let hit = false;
    const nb = this.bodyIds.length;
    const e = P.bounce.on ? P.bounce.e : 0;
    for (let a = 0; a < nb; a++) {
      for (let b = a + 1; b < nb; b++) {
        const A = P.bodies[a];
        const B = P.bodies[b];
        const freeA = !A.fixed && !this.stopped[a];
        const freeB = !B.fixed && !this.stopped[b];
        if (!freeA && !freeB) continue;
        const dx = this.x[b] - this.x[a];
        const dy = this.y[b] - this.y[a];
        let nx = 0;
        let ny = 0;
        let pen = 0;
        const roundA = A.shape === "ball" || A.shape === "puck";
        const roundB = B.shape === "ball" || B.shape === "puck";
        if (roundA && roundB) {
          const d = Math.hypot(dx, dy);
          pen = halfW(A) + halfW(B) - d;
          if (pen <= 0 || d < 1e-12) continue;
          nx = dx / d;
          ny = dy / d;
        } else {
          const ox = halfW(A) + halfW(B) - Math.abs(dx);
          const oy = halfH(A) + halfH(B) - Math.abs(dy);
          if (ox <= 0 || oy <= 0) continue;
          if (ox < oy) {
            nx = Math.sign(dx) || 1;
            pen = ox;
          } else {
            ny = Math.sign(dy) || 1;
            pen = oy;
          }
        }
        const wa = freeA ? 1 / A.mass : 0;
        const wb = freeB ? 1 / B.mass : 0;
        const vn = (this.vx[b] - this.vx[a]) * nx + (this.vy[b] - this.vy[a]) * ny;
        // push them apart, the lighter one more
        this.x[a] -= (nx * pen * wa) / (wa + wb);
        this.y[a] -= (ny * pen * wa) / (wa + wb);
        this.x[b] += (nx * pen * wb) / (wa + wb);
        this.y[b] += (ny * pen * wb) / (wa + wb);
        if (vn >= 0) continue;
        hit = true;
        const j = (-(1 + e) * vn) / (wa + wb);
        this.vx[a] -= j * wa * nx;
        this.vy[a] -= j * wa * ny;
        this.vx[b] += j * wb * nx;
        this.vy[b] += j * wb * ny;
        this.impacts.push({ t: this.now, a: A.id, b: B.id });
        for (const k of [a, b]) {
          const ci = this.c[k];
          if (ci < 0) continue;
          const tk = onSegment(v(this.x[k], this.y[k]), halfH(P.bodies[k]), this.segs[ci]).t;
          const vt = this.vx[k] * tk.x + this.vy[k] * tk.y;
          this.vx[k] = vt * tk.x;
          this.vy[k] = vt * tk.y;
        }
      }
    }
    return hit;
  }

  /** A body pulled up to a pulley stops against it (and so does what hangs on the other end). */
  private pulleyStops(P: Epoch): boolean {
    let hit = false;
    for (const r of this.ropes) {
      if (!r.pulley) continue;
      const ends = [r.ia, r.ib].filter((b) => b >= 0);
      const close = ends.some((b) => {
        const d = Math.hypot(this.x[b] - r.pulley!.x, this.y[b] - r.pulley!.y);
        return d < r.pulley!.r + halfW(P.bodies[b]) + 0.002;
      });
      if (!close) continue;
      for (const b of ends) {
        if (this.stopped[b]) continue;
        hit = true;
        this.stopped[b] = 1;
        this.vx[b] = this.vy[b] = 0;
      }
    }
    return hit;
  }

  /** The end of a surface reached where another one starts (surfaces linked into a track): the body goes on along the next one
   *  with its speed, if the track turns by less than 60 degrees there (a smooth junction). Then, as everywhere, it leaves the
   *  surface if the reaction would have to pull (the top of a dome). */
  private carryOn(b: number, P: Epoch, ci: number, along: number): boolean {
    const s = this.segs[ci];
    const atEnd = along > s.length;
    const j = atEnd ? this.joins[ci].end : this.joins[ci].start;
    if (!j) return false;
    const d = halfH(P.bodies[b]);
    const over = atEnd ? along - s.length : -along;
    const tOld = onSegment(v(this.x[b], this.y[b]), d, s).t;
    const s2 = this.segs[j.seg];
    const along2 = Math.max(0, Math.min(s2.length, j.atStart ? over : s2.length - over));
    const p = placeOn(s2, along2, d);
    const f2 = onSegment(p, d, s2);
    if (Math.abs(dot(tOld, f2.t)) < 0.5) return false;
    // put back on the next surface it is a little higher or lower than where the step took it: the speed pays for that
    // height (the energy stays what it was)
    const v2 = this.vx[b] ** 2 + this.vy[b] ** 2 - (this.gravity ? 2 * P.g * (p.y - this.y[b]) : 0);
    const speed = Math.sqrt(Math.max(0, v2));
    this.x[b] = p.x;
    this.y[b] = p.y;
    this.setV(b, mul(f2.t, (j.atStart ? 1 : -1) * speed));
    this.c[b] = j.seg;
    this.switched = true;
    return true;
  }

  /** Where two surfaces meet (the ground and the foot of a quarter circle, a bench and the foot of an incline), a body sliding
   *  on one runs into the other: it carries on along that one with its speed kept (a smooth junction, as the lessons take it).
   *  Only a surface that goes on in nearly the same direction (less than 60 degrees of turn) takes it over. */
  private passOn(b: number, P: Epoch) {
    const ci = this.c[b];
    if (ci < 0) return;
    const d = halfH(P.bodies[b]);
    const c = v(this.x[b], this.y[b]);
    const vel = v(this.vx[b], this.vy[b]);
    const speed = len(vel);
    if (speed < 1e-9) return;
    const now = onSegment(c, d, this.segs[ci]);
    const tNow = now.t;
    // the point it touches with (a block's underside, a ball's bottom): it is that point that runs into the other surface
    const touch = sub(c, mul(now.n, d));
    const reach = Math.max(1e-6, 3 * speed * this.dt);
    for (let si = 0; si < this.segs.length; si++) {
      if (si === ci) continue;
      const s = this.segs[si];
      const f = onSegment(touch, 0, s);
      if (f.along < 0 || f.along > s.length || f.gap >= -1e-9 || f.gap < -reach) continue;
      if (dot(vel, f.n) >= 0 || Math.abs(dot(tNow, f.t)) < 0.5) continue;
      const p = placeOn(s, f.along, d);
      this.x[b] = p.x;
      this.y[b] = p.y;
      const ft = onSegment(p, d, s).t;
      this.setV(b, mul(ft, (dot(vel, ft) < 0 ? -1 : 1) * speed));
      this.c[b] = si;
      this.switched = true;
      return;
    }
  }

  private setV(b: number, vel: Vec) {
    this.vx[b] = vel.x;
    this.vy[b] = vel.y;
  }

  /** Accelerations (and rope tensions) for positions this.x/y and the given velocities. With `out`, also lists every force. */
  private evaluate(VX: Float64Array, VY: Float64Array, P: Epoch, out?: ForceVec[][]) {
    const nb = this.bodyIds.length;
    const fx = new Float64Array(nb);
    const fy = new Float64Array(nb);
    const push = (b: number, kind: VectorKind, x: number, y: number, src?: string) => {
      fx[b] += x;
      fy[b] += y;
      out?.[b].push({ kind, x, y, src });
    };
    const pos = (id: string) => {
      const bi = this.index.get(id);
      return bi === undefined ? null : v(this.x[bi], this.y[bi]);
    };
    const active = (b: number) => !P.bodies[b].fixed && !this.stopped[b];

    for (let b = 0; b < nb; b++) {
      if (!active(b)) continue;
      const body = P.bodies[b];
      const m = body.mass;
      if (this.gravity) push(b, "weight", 0, -m * P.g);
      for (const pl of P.planets) {
        const d = sub(v(pl.x, pl.y), v(this.x[b], this.y[b]));
        const r = len(d);
        if (r > 1e-6) {
          const F = (G_CONST * pl.M * m) / (r * r);
          push(b, "gravity", (F * d.x) / r, (F * d.y) / r, pl.id);
        }
      }
      for (const f of P.forces) if (f.body === body.id && this.now >= (f.from ?? -Infinity) - 1e-12 && this.now < (f.until ?? Infinity) - 1e-12) push(b, "applied", f.F * Math.cos(rad(f.angle)), f.F * Math.sin(rad(f.angle)), f.id);
      let submerged = 0;
      const hh = halfH(body);
      for (const tk of P.tanks) {
        if (this.x[b] < tk.x || this.x[b] > tk.x + tk.w) continue;
        const top = tk.y + tk.level;
        const frac = hh > 0 ? Math.max(0, Math.min(1, (top - (this.y[b] - hh)) / (2 * hh))) : this.y[b] < top ? 1 : 0;
        if (frac <= 0) continue;
        submerged = frac;
        const V = m / Math.max(1, body.density);
        if (this.gravity) push(b, "buoyancy", 0, tk.rho * V * frac * P.g, tk.id);
        if (tk.k > 0) push(b, "drag", -tk.k * frac * VX[b], -tk.k * frac * VY[b], tk.id);
      }
      // Archimedes' thrust of the air (out of any liquid); none in a vacuum
      if (!body.vacuum && submerged === 0 && (P.air.rho ?? 0) > 0 && this.gravity) push(b, "buoyancy", 0, (P.air.rho ?? 0) * (m / Math.max(1e-6, body.density)) * P.g, "air");
      // the air's friction: the object's own k when it has one (two balls of different sizes side by side)
      const airK = body.airK ?? P.air.k;
      if (!body.vacuum && P.air.on && airK > 0 && submerged === 0) {
        const sp = Math.hypot(VX[b], VY[b]);
        const k = P.air.model === "linear" ? airK : airK * sp;
        if (sp > 0) push(b, "drag", -k * VX[b], -k * VY[b], "air");
      }
    }
    // springs
    for (const sp of P.springs) {
      if (!sp.a.id || !sp.b.id) continue;
      const A = endPoint(sp.a, P.els, pos);
      const B = endPoint(sp.b, P.els, pos);
      if (!A || !B) continue;
      const d = sub(B, A);
      const L = len(d);
      if (L < 1e-9) continue;
      const u = mul(d, 1 / L);
      const F = sp.k * (L - sp.l0); // > 0: stretched, pulls the ends together
      const ia = this.index.get(sp.a.id);
      const ib = this.index.get(sp.b.id);
      if (ia !== undefined && active(ia)) push(ia, "tension", F * u.x, F * u.y, sp.id);
      if (ib !== undefined && active(ib)) push(ib, "tension", -F * u.x, -F * u.y, sp.id);
    }

    // ropes: geometry now, tension solved below
    const rg = this.ropes.map((r) => {
      const A = endPoint(r.rope.a, P.els, pos);
      const B = endPoint(r.rope.b, P.els, pos);
      if (!A || !B) return null;
      const path = ropePath(A, B, r.pulley);
      const va = r.ia >= 0 && active(r.ia) ? v(VX[r.ia], VY[r.ia]) : v(0, 0);
      const vb = r.ib >= 0 && active(r.ib) ? v(VX[r.ib], VY[r.ib]) : v(0, 0);
      const Ldot = -(dot(path.uA, va) + dot(path.uB, vb));
      // curvature: a straight part turning about its fixed end lengthens like v⊥²/l
      let C = 0;
      if (path.straight) {
        const w = sub(vb, va);
        const wl = dot(w, path.uA);
        C = path.L > 1e-9 ? (dot(w, w) - wl * wl) / path.L : 0;
      } else {
        const pa = dot(va, path.uA);
        const pb = dot(vb, path.uB);
        if (path.lA > 1e-9) C += (dot(va, va) - pa * pa) / path.lA;
        if (path.lB > 1e-9) C += (dot(vb, vb) - pb * pb) / path.lB;
      }
      const w0 = 0.2 / this.dt; // keeps the length exact without shaking (Baumgarte)
      const target = -(2 * w0 * Ldot + w0 * w0 * (path.L - r.L0));
      return { path, C, target, taut: path.L >= r.L0 - 1e-4 };
    });

    const unlock = new Uint8Array(nb);
    const R = new Float64Array(nb);
    const fr = new Float64Array(nb);
    this.stuck.fill(0);
    this.leaving.fill(0);
    for (let r = 0; r < this.ropes.length; r++) if (!rg[r]?.taut) this.T[r] = 0;

    const bodyPass = () => {
      for (let b = 0; b < nb; b++) {
        if (!active(b)) {
          this.ax[b] = this.ay[b] = 0;
          continue;
        }
        const m = P.bodies[b].mass;
        let Fx = fx[b];
        let Fy = fy[b];
        for (let r = 0; r < this.ropes.length; r++) {
          const g = rg[r];
          if (!g || this.T[r] === 0) continue;
          if (this.ropes[r].ia === b) {
            Fx += this.T[r] * g.path.uA.x;
            Fy += this.T[r] * g.path.uA.y;
          }
          if (this.ropes[r].ib === b) {
            Fx += this.T[r] * g.path.uB.x;
            Fy += this.T[r] * g.path.uB.y;
          }
        }
        const ci = this.c[b];
        this.stuck[b] = 0;
        this.leaving[b] = 0;
        R[b] = 0;
        fr[b] = 0;
        if (ci >= 0) {
          const s = this.segs[ci];
          const f = onSegment(v(this.x[b], this.y[b]), halfH(P.bodies[b]), s);
          const Fn = Fx * f.n.x + Fy * f.n.y;
          const Ft = Fx * f.t.x + Fy * f.t.y;
          const vt = VX[b] * f.t.x + VY[b] * f.t.y;
          // on a curved surface the reaction also gives the centripetal part: N = m·k·v² − Fn (inside a loop it presses
          // harder, on a dome less); when it would have to pull, the body leaves the surface
          const an = f.k * vt * vt;
          const N = m * an - Fn;
          if (N < -1e-12) {
            this.leaving[b] = 1;
            this.ax[b] = Fx / m;
            this.ay[b] = Fy / m;
            continue;
          }
          R[b] = N;
          // the friction: μ·N (μs·N at most at rest), or the force f the exercise gives (the same at rest and moving)
          const fN = P.bodies[b].frictionN;
          const kinetic = fN !== undefined ? Math.max(0, fN) : this.grip(b, P, s).mu * N;
          const hold = fN !== undefined ? Math.max(0, fN) : this.grip(b, P, s).muS * N;
          if (Math.abs(vt) < 1e-9) {
            if (!unlock[b] && Math.abs(Ft) <= hold + 1e-12) {
              this.stuck[b] = 1;
              fr[b] = -Ft;
            } else {
              unlock[b] = 1;
              fr[b] = -Math.sign(Ft) * Math.min(kinetic, Math.abs(Ft));
            }
          } else fr[b] = -Math.sign(vt) * kinetic;
          const at = (Ft + fr[b]) / m;
          this.ax[b] = at * f.t.x + an * f.n.x;
          this.ay[b] = at * f.t.y + an * f.n.y;
        } else {
          this.ax[b] = Fx / m;
          this.ay[b] = Fy / m;
        }
      }
    };

    const iters = this.ropes.length ? 10 + 4 * this.ropes.length : 1;
    for (let it = 0; it < iters; it++) {
      bodyPass();
      if (!this.ropes.length) break;
      for (let r = 0; r < this.ropes.length; r++) {
        const g = rg[r];
        if (!g || !g.taut) continue;
        const info = this.ropes[r];
        let Ldd = g.C;
        let den = 0;
        const endTerm = (bi: number, u: Vec) => {
          if (bi < 0 || !active(bi)) return;
          Ldd -= u.x * this.ax[bi] + u.y * this.ay[bi];
          if (this.stuck[bi]) return;
          const m = P.bodies[bi].mass;
          const ci = this.c[bi];
          if (ci >= 0 && !this.leaving[bi]) {
            const ut = dot(u, onSegment(v(this.x[bi], this.y[bi]), halfH(P.bodies[bi]), this.segs[ci]).t);
            den += (ut * ut) / m;
          } else den += 1 / m;
        };
        endTerm(info.ia, g.path.uA);
        endTerm(info.ib, g.path.uB);
        if (den < 1e-12) continue;
        this.T[r] = Math.max(0, this.T[r] + (Ldd - g.target) / den);
      }
    }
    if (this.ropes.length) bodyPass();

    if (out) {
      for (let r = 0; r < this.ropes.length; r++) {
        const g = rg[r];
        if (!g || this.T[r] <= 0) continue;
        const info = this.ropes[r];
        if (info.ia >= 0 && active(info.ia)) out[info.ia].push({ kind: "tension", x: this.T[r] * g.path.uA.x, y: this.T[r] * g.path.uA.y, src: info.rope.id });
        if (info.ib >= 0 && active(info.ib)) out[info.ib].push({ kind: "tension", x: this.T[r] * g.path.uB.x, y: this.T[r] * g.path.uB.y, src: info.rope.id });
      }
      for (let b = 0; b < nb; b++) {
        const ci = this.c[b];
        if (ci < 0 || !active(b) || this.leaving[b]) continue;
        const s = this.segs[ci];
        const f = onSegment(v(this.x[b], this.y[b]), halfH(P.bodies[b]), s);
        out[b].push({ kind: "reaction", x: R[b] * f.n.x, y: R[b] * f.n.y, src: s.id });
        if (Math.abs(fr[b]) > 1e-9) out[b].push({ kind: "friction", x: fr[b] * f.t.x, y: fr[b] * f.t.y, src: s.id });
      }
    }
  }
}

const NO_GRIP = { mu: 0, muS: 0 };

/** Surfaces whose ends meet (within tol): for each one, what is at its start and at its end. A whole circle has no ends. */
function joinsOf(segs: Segment[], tol: number) {
  const ends = (s: Segment) => (s.arc?.closed ? [] : [s.a, s.b]);
  return segs.map((s, i) => {
    const out: { start?: { seg: number; atStart: boolean }; end?: { seg: number; atStart: boolean } } = {};
    ends(s).forEach((p, k) => {
      for (let j = 0; j < segs.length; j++) {
        if (j === i) continue;
        const e2 = ends(segs[j]);
        const m = e2.findIndex((q) => Math.hypot(q.x - p.x, q.y - p.y) <= tol);
        if (m < 0) continue;
        out[k === 0 ? "start" : "end"] = { seg: j, atStart: m === 0 };
        break;
      }
    });
    return out;
  });
}

/** Friction of a surface as it is now (it can change while the experiment runs). */
function fric(P: Epoch, s: Segment): { mu: number; muS: number } {
  const e = P.els.get(s.id);
  return e && (e.kind === "floor" || e.kind === "incline" || e.kind === "curve") ? e : s;
}

function makeEpoch(exp: Experiment, from: number): Epoch {
  const els = new Map<string, Element>(exp.elements.map((e) => [e.id, structuredClone(e)] as const));
  return fillEpoch({ from, g: exp.g, air: { ...exp.air }, bounce: { ...exp.bounce }, els, bodies: [], forces: [], springs: [], planets: [], tanks: [] });
}

function fillEpoch(ep: Epoch): Epoch {
  const all = [...ep.els.values()];
  ep.bodies = all.filter((e): e is Body => e.kind === "body");
  ep.forces = all.filter((e): e is AppliedForce => e.kind === "force");
  ep.springs = all.filter((e): e is Spring => e.kind === "spring");
  ep.planets = all.filter((e): e is Planet => e.kind === "planet");
  ep.tanks = all.filter((e): e is Tank => e.kind === "tank");
  return ep;
}

function cloneEpoch(p: Epoch, from: number): Epoch {
  const els = new Map<string, Element>([...p.els].map(([k, e]) => [k, structuredClone(e)] as const));
  return fillEpoch({ from, g: p.g, air: { ...p.air }, bounce: { ...p.bounce }, els, bodies: [], forces: [], springs: [], planets: [], tanks: [] });
}

/** Values that can change while the experiment runs. Shape and place cannot (the user resets for that). */
export const LIVE_PROPS: Record<string, string[]> = {
  exp: ["g", "airK", "bounceE"],
  body: ["mass", "frictionN"],
  floor: ["mu", "muS"],
  incline: ["mu", "muS"],
  curve: ["mu", "muS"],
  spring: ["k"],
  force: ["F", "angle"],
  tank: ["rho", "k"],
  planet: ["M"],
};

function applyChange(ep: Epoch, ch: LiveChange) {
  if (ch.target === "exp") {
    if (ch.prop === "g") ep.g = ch.to;
    else if (ch.prop === "airK") ep.air.k = ch.to;
    else if (ch.prop === "bounceE") ep.bounce.e = ch.to;
    return;
  }
  const e = ep.els.get(ch.target) as unknown as Record<string, number> | undefined;
  if (e && typeof e[ch.prop] === "number") e[ch.prop] = ch.to;
}

// ---------- quantities for the table, the graphs and the labels ----------

/** The first moment a flight reaches the vertical line x = X (cut inside the step): when, and at what height.
 *  Null when it never gets there in the run computed so far. */
export function crossingAt(sim: Sim, bi: number, X: number): { t: number; y: number } | null {
  for (let i = 1; i < sim.n; i++) {
    const xa = sim.get(i - 1, bi, BF.x);
    const xb = sim.get(i, bi, BF.x);
    if (xa === xb || (xa - X) * (xb - X) > 0) continue;
    const f = (X - xa) / (xb - xa);
    const ya = sim.get(i - 1, bi, BF.y);
    return { t: (i - 1 + f) * sim.dt, y: ya + f * (sim.get(i, bi, BF.y) - ya) };
  }
  return null;
}

/** What a flight does with a wall or a building in its way: goes over it (by `gap` m), hits its face, lands on its top, or
 *  does not get to it (lands `short` m before it). */
export type WallOutcome =
  | { kind: "over"; t: number; gap: number; x: number; top: number }
  | { kind: "hits"; t: number; y: number; under: number }
  | { kind: "onTop"; t: number; x: number }
  | { kind: "short"; short: number }
  | { kind: "unknown" };
export function wallOutcome(sim: Sim, bi: number, w: Wall): WallOutcome {
  const I = sim.impact && sim.impact.body === bi ? sim.impact : null;
  const top = w.y + w.height;
  if (I && I.on === w.id) return I.face === "side" ? { kind: "hits", t: I.t, y: I.y, under: top - I.y } : { kind: "onTop", t: I.t, x: I.x };
  const forward = (sim.get(0, bi, BF.vx) || 1) > 0;
  const th = w.thick ?? 0;
  const near = forward ? w.x : w.x + th;
  const c = crossingAt(sim, bi, near);
  if (c && !(I && I.t < c.t - 1e-9)) {
    // over a wide block the closest pass can be at its far corner (coming down): the smaller of the two
    const far = th > 0 ? crossingAt(sim, bi, forward ? w.x + th : w.x) : null;
    if (far && far.y < c.y) return { kind: "over", t: far.t, gap: far.y - top, x: forward ? w.x + th : w.x, top };
    return { kind: "over", t: c.t, gap: c.y - top, x: near, top };
  }
  if (I) return { kind: "short", short: Math.abs(near - I.x) };
  return { kind: "unknown" };
}

/** Where a flight lands with respect to a target zone on the ground: in it (`off` m from its centre, + further along the
 *  throw), short of it or past it (by `d` m from its nearest end), or not on the ground at all (a wall, a roof).
 *  A target standing up: hit (`off` m from its centre, + above it), passed under or over (`low`, `high`: by `d` m), or not
 *  reached (`short`: the ball comes down `d` m before it). */
export type TargetOutcome =
  | { kind: "in"; off: number }
  | { kind: "short"; d: number }
  | { kind: "long"; d: number }
  | { kind: "low"; d: number }
  | { kind: "high"; d: number }
  | { kind: "elsewhere" }
  | { kind: "unknown" };
export function targetOutcome(sim: Sim, bi: number, tg: Target): TargetOutcome {
  const I = sim.impact && sim.impact.body === bi ? sim.impact : null;
  if (tg.vertical) {
    const lo = tg.y;
    const hi = tg.y + tg.width;
    if (I && I.on === tg.id) return { kind: "in", off: I.y - (lo + hi) / 2 };
    const c = crossingAt(sim, bi, tg.x);
    if (c && !(I && I.t < c.t - 1e-9)) {
      if (c.y >= lo - 1e-9 && c.y <= hi + 1e-9) return { kind: "in", off: c.y - (lo + hi) / 2 };
      return c.y < lo ? { kind: "low", d: lo - c.y } : { kind: "high", d: c.y - hi };
    }
    return I ? { kind: "short", d: Math.abs(tg.x - I.x) } : { kind: "unknown" };
  }
  if (!I) return { kind: "unknown" };
  if (I.face === "side" || Math.abs(I.y - tg.y) > 1e-6) return { kind: "elsewhere" };
  const dir = (sim.get(0, bi, BF.vx) || 1) > 0 ? 1 : -1;
  const a = tg.x;
  const b = tg.x + tg.width;
  if (I.x >= a - 1e-9 && I.x <= b + 1e-9) return { kind: "in", off: (I.x - (a + b) / 2) * dir };
  const nearEnd = dir > 0 ? a : b;
  const farEnd = dir > 0 ? b : a;
  return (I.x - nearEnd) * dir < 0 ? { kind: "short", d: Math.abs(nearEnd - I.x) } : { kind: "long", d: Math.abs(I.x - farEnd) };
}

/** The summit of a flight: the moment vᵧ goes from up to down, found between two frames (with the acceleration of that step,
 * so it is exact for a parabola). Null when the object never goes up in the air. */
export function summitOf(sim: Sim, bi: number): { t: number; x: number; y: number; vx: number } | null {
  for (let i = 1; i < sim.n; i++) {
    const vy0 = sim.get(i - 1, bi, BF.vy);
    const vy1 = sim.get(i, bi, BF.vy);
    if (!(vy0 > 0 && vy1 <= 0) || sim.get(i - 1, bi, BF.c) >= 0 || sim.get(i, bi, BF.c) >= 0) continue;
    const f = vy0 / (vy0 - vy1);
    const h = f * sim.dt;
    const x0 = sim.get(i - 1, bi, BF.x);
    const vx0 = sim.get(i - 1, bi, BF.vx);
    const vx1 = sim.get(i, bi, BF.vx);
    return {
      t: (i - 1 + f) * sim.dt,
      x: x0 + vx0 * h + (0.5 * (vx1 - vx0) * h * h) / sim.dt,
      y: sim.get(i - 1, bi, BF.y) + vy0 * h + (0.5 * (vy1 - vy0) * h * h) / sim.dt,
      vx: vx0 + ((vx1 - vx0) * h) / sim.dt,
    };
  }
  return null;
}

// t2, lna, invr and f: the quantities exams plot to get a straight line (x = f(t²), ln a = f(t), v² = f(1/r)) and the
// friction f(t) of a fall in the air
export const QUANTITIES = ["t", "t2", "x", "y", "vx", "vy", "v", "v2", "ax", "ay", "a", "lna", "f", "Ec", "Ep", "Em", "th", "r", "invr"] as const;
export type Quantity = (typeof QUANTITIES)[number];
export const QTY_UNIT: Record<Quantity, string> = { t: "s", t2: "s²", lna: "", f: "N", invr: "m⁻¹", x: "m", y: "m", vx: "m/s", vy: "m/s", v: "m/s", v2: "m²/s²", ax: "m/s²", ay: "m/s²", a: "m/s²", Ec: "J", Ep: "J", Em: "J", th: "rad", r: "m" };
export const QTY_LABEL: Record<Quantity, string> = { t: "t", t2: "t²", lna: "ln a", f: "f", invr: "1/r", x: "x", y: "y", vx: "vx", vy: "vy", v: "v", v2: "v²", ax: "ax", ay: "ay", a: "a", Ec: "Ec", Ep: "Ep", Em: "Em", th: "θ", r: "r" };
/** "v (m/s)", or the name alone for a quantity without a unit (ln a) */
export const qtyTitle = (q: Quantity, names: Record<Quantity, string> = QTY_LABEL, sep = " ") => (QTY_UNIT[q] ? `${names[q]}${sep}(${QTY_UNIT[q]})` : names[q]);

/** The angle θ (rad) of an object hanging from a support by a rope, from the vertical under the support (+ to the right);
 *  0 for an object that does not hang (not a pendulum) */
export function pendulumAngle(exp: Experiment, bodyId: string, x: number, y: number): number {
  for (const e of exp.elements) {
    if (e.kind !== "rope") continue;
    const other = e.a.id === bodyId ? e.b : e.b.id === bodyId ? e.a : null;
    if (!other) continue;
    const el = exp.elements.find((q) => q.id === other.id);
    if (!el || el.kind !== "support") continue;
    return Math.atan2(x - (el.x + other.ox), el.y + other.oy - y);
  }
  return 0;
}

export interface Frame {
  origin: Vec;
  i: Vec;
  j: Vec;
}

/** The axes as they are used: the study's default O, or the one the user put elsewhere */
export function axesOf(exp: Experiment): Experiment["display"]["axes"] {
  const ax = exp.display.axes;
  const o = exp.display.origin;
  return o ? { ...ax, x: o.x, y: o.y, angle: o.angle } : ax;
}

export function axesFrame(exp: Experiment): Frame {
  const ax = axesOf(exp);
  // a ready-made experiment keeps its O for every measure, the axes shown or hidden (they open hidden)
  const use = ax.on || !!exp.readyMade;
  const a = rad(use ? ax.angle : 0);
  return { origin: use ? v(ax.x, ax.y) : v(0, 0), i: v(Math.cos(a), Math.sin(a)), j: v(-Math.sin(a), Math.cos(a)) };
}

export function quantity(sim: Sim, exp: Experiment, frame: Frame, i: number, b: number, q: Quantity): number {
  const p = v(sim.get(i, b, BF.x), sim.get(i, b, BF.y));
  const vel = v(sim.get(i, b, BF.vx), sim.get(i, b, BF.vy));
  const acc = v(sim.get(i, b, BF.ax), sim.get(i, b, BF.ay));
  const rel = sub(p, frame.origin);
  switch (q) {
    case "t":
      return i * sim.dt;
    case "t2":
      return (i * sim.dt) ** 2;
    case "lna": {
      // ln a: only where a > 0 (NaN elsewhere, left out of the graphs)
      const a = len(acc);
      return a > 0 ? Math.log(a) : NaN;
    }
    case "invr": {
      const r = len(rel);
      return r > 0 ? 1 / r : NaN;
    }
    case "f": {
      // the friction on it: the surface's, the air's and a liquid's together (their resultant's size)
      let fx = 0;
      let fy = 0;
      for (const f of sim.forcesAt(i)[b] ?? [])
        if (f.kind === "friction" || f.kind === "drag") {
          fx += f.x;
          fy += f.y;
        }
      return Math.hypot(fx, fy);
    }
    case "th":
      return pendulumAngle(exp, sim.bodyIds[b], p.x, p.y);
    case "r":
      return len(rel);
    case "v2":
      return dot(vel, vel);
    case "x":
      return dot(rel, frame.i);
    case "y":
      return dot(rel, frame.j);
    case "vx":
      return dot(vel, frame.i);
    case "vy":
      return dot(vel, frame.j);
    case "v":
      return len(vel);
    case "ax":
      return dot(acc, frame.i);
    case "ay":
      return dot(acc, frame.j);
    case "a":
      return len(acc);
    default: {
      const en = energy(sim, exp, frame, i, b);
      return q === "Ec" ? en.ec : q === "Ep" ? en.ep : en.em;
    }
  }
}

/** Kinetic, potential (weight, planets, springs with a fixed end) and mechanical energy. Ep = 0 at the origin of the axes. */
export function energy(sim: Sim, exp: Experiment, frame: Frame, i: number, b: number) {
  const ep = sim.epochAt(i);
  const body = ep.bodies[b];
  const m = body.mass;
  const vx = sim.get(i, b, BF.vx);
  const vy = sim.get(i, b, BF.vy);
  const x = sim.get(i, b, BF.x);
  const y = sim.get(i, b, BF.y);
  const ec = 0.5 * m * (vx * vx + vy * vy);
  let pe = 0;
  if (sim.gravity) pe += m * ep.g * (y - frame.origin.y);
  for (const pl of ep.planets) pe -= (G_CONST * pl.M * m) / Math.max(1, Math.hypot(x - pl.x, y - pl.y));
  for (const sp of ep.springs) {
    const mine = sp.a.id === body.id ? sp.b : sp.b.id === body.id ? sp.a : null;
    if (!mine) continue;
    if (mine.id && ep.els.get(mine.id)?.kind === "body") continue; // between two bodies: not counted for one of them
    const A = endPoint(mine, ep.els);
    if (!A) continue;
    const L = Math.hypot(x - A.x, y - A.y);
    pe += 0.5 * sp.k * (L - sp.l0) ** 2;
  }
  return { ec, ep: pe, em: ec + pe };
}

/** Problems that stop a setup from running: they are marked on the scene. */
export function checkSetup(exp: Experiment): { id: string; msg: string }[] {
  const byId = new Map(exp.elements.map((e) => [e.id, e] as const));
  const out: { id: string; msg: string }[] = [];
  for (const e of exp.elements) {
    if (e.kind === "rope" || e.kind === "spring") {
      const name = e.kind === "rope" ? "Rope" : "Spring";
      for (const end of [e.a, e.b]) {
        if (!end.id) out.push({ id: e.id, msg: `${name} with a free end` });
        else if (!byId.has(end.id)) out.push({ id: e.id, msg: `${name} attached to a removed element` });
      }
      if (e.a.id && e.a.id === e.b.id) out.push({ id: e.id, msg: `${name} attached to the same element twice` });
      if (e.kind === "rope" && e.via && byId.get(e.via)?.kind !== "pulley") out.push({ id: e.id, msg: "Rope over a removed pulley" });
      if (e.kind === "rope" && ![e.a, e.b].some((end) => end.id && byId.get(end.id)?.kind === "body")) out.push({ id: e.id, msg: "Rope holding no object" });
    }
    if (e.kind === "force" && byId.get(e.body)?.kind !== "body") out.push({ id: e.id, msg: "Force on no object" });
    if (e.kind === "body" && !(e.mass > 0)) out.push({ id: e.id, msg: "Mass must be more than 0" });
  }
  return out;
}

