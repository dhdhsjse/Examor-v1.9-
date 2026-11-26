import { describe, expect, it } from "vitest";
import { BF, Sim } from "../engine";
import { craneState, launchFrom, orbitPeriod, parachuteState, pinLaunch, rampOf, rampState, rampTheory, setKepler, setLaunch } from "../edit";
import { limitSpeed } from "../exporter";
import { READY_MADE } from "../presets";
import { G_CONST } from "../scenes";
import type { Body, Experiment } from "../types";

// The experiments drawn from the exams of 3AS, each against its lesson.

const g = 9.8;
const run = (key: string, patch: (e: Experiment) => Experiment = (e) => e) => {
  const e0 = READY_MADE.find((r) => r.key === key)!.build();
  e0.readyMade = key;
  const e = pinLaunch(patch(e0));
  const sim = new Sim(e);
  sim.runTo(e.stopOnLanding ? Math.max(e.duration, 120) : e.duration, 2e6);
  return { e, sim, bodies: e.elements.filter((x): x is Body => x.kind === "body" && !x.fixed) };
};
const planet = (e: Experiment) => e.elements.find((x) => x.kind === "planet") as Extract<Experiment["elements"][number], { kind: "planet" }>;
const turn = (sim: Sim, bi: number) => {
  let prev = Math.atan2(sim.get(0, bi, BF.y), sim.get(0, bi, BF.x));
  let tot = 0;
  for (let k = 1; k < sim.n; k++) {
    const a = Math.atan2(sim.get(k, bi, BF.y), sim.get(k, bi, BF.x));
    let d = a - prev;
    if (d > Math.PI) d -= 2 * Math.PI;
    if (d < -Math.PI) d += 2 * Math.PI;
    tot += d;
    prev = a;
    if (Math.abs(tot) >= 2 * Math.PI) return k * sim.dt;
  }
  return -1;
};

describe("from the exams", () => {
  it("Kepler's third law: T²/r³ the same for four satellites, = 4π²/(G·M); Mars too", () => {
    for (const patch of [(x: Experiment) => x, (x: Experiment) => setKepler(x, { planet: "mars" })]) {
      const { e, sim, bodies } = run("kepler", patch);
      const pl = planet(e);
      const ks = bodies.map((b) => {
        const T = turn(sim, sim.bodyIndex(b.id));
        const r = Math.hypot(b.x, b.y);
        expect(Math.abs(T / orbitPeriod(pl.M, r) - 1)).toBeLessThan(2e-3);
        return (T * T) / (r * r * r);
      });
      for (const k of ks) expect(Math.abs(k / ((4 * Math.PI * Math.PI) / (G_CONST * pl.M)) - 1)).toBeLessThan(4e-3);
    }
  });

  it("the ellipse: perigee and apogee as set, r_P·v_P = r_A·v_A, equal areas in τ", () => {
    const { e, sim, bodies } = run("ellipse");
    const pl = planet(e);
    const bi = sim.bodyIndex(bodies[0].id);
    const r = (k: number) => Math.hypot(sim.get(k, bi, BF.x), sim.get(k, bi, BF.y));
    const v = (k: number) => Math.hypot(sim.get(k, bi, BF.vx), sim.get(k, bi, BF.vy));
    let kP = 0;
    let kA = 0;
    for (let k = 0; k < sim.n; k++) {
      if (r(k) < r(kP)) kP = k;
      if (r(k) > r(kA)) kA = k;
    }
    expect(r(kP) - pl.r).toBeCloseTo(300e3, -3);
    expect(Math.abs((r(kA) - pl.r) / 6000e3 - 1)).toBeLessThan(2e-3);
    expect(Math.abs((r(kP) * v(kP)) / (r(kA) * v(kA)) - 1)).toBeLessThan(2e-3);
    const step = Math.round(e.display.tau / sim.dt);
    const area = (k1: number) => {
      let A = 0;
      for (let k = k1; k < Math.min(sim.n - 1, k1 + step); k++) A += Math.abs(sim.get(k, bi, BF.x) * sim.get(k + 1, bi, BF.y) - sim.get(k + 1, bi, BF.x) * sim.get(k, bi, BF.y)) / 2;
      return A;
    };
    expect(Math.abs(area(kP) / area(kA) - 1)).toBeLessThan(3e-3);
  });

  it("the parachutist: v = g·t₁ when it opens, then v_lim = m·g/k; it lands at v_lim", () => {
    const { e, sim, bodies } = run("parachute");
    const st = parachuteState(e)!;
    const bi = sim.bodyIndex(bodies[0].id);
    expect(-sim.get(sim.frameIndex(st.t1), bi, BF.vy)).toBeCloseTo(g * st.t1, 6);
    const vlim = (bodies[0].mass * g) / st.k;
    expect(limitSpeed(e, bodies[0])).toBeCloseTo(vlim, 9);
    expect(Math.abs(sim.impact!.vy)).toBeCloseTo(vlim, 4);
  });

  it("the balloon: a₀ = (Π − P)/m, v_lim = √((Π − P)/k); a falling ball with the air's thrust: a₀ = g·(1 − ρ_air/ρs)", () => {
    const { e, sim, bodies } = run("balloon");
    const b = bodies[0];
    const P = b.mass * g;
    const Pi = 1.29 * (b.mass / b.density) * g;
    const bi = sim.bodyIndex(b.id);
    expect(sim.get(1, bi, BF.ay)).toBeCloseTo((Pi - P) / b.mass, 2);
    expect(sim.get(sim.n - 1, bi, BF.vy)).toBeCloseTo(Math.sqrt((Pi - P) / e.air.k), 4);
    const fall = run("fall", (x) => ({ ...x, air: { ...x.air, rho: 1.29 }, elements: x.elements.map((y) => (y.kind === "body" ? { ...y, density: 50 } : y)) }));
    expect(-fall.sim.get(0, 0, BF.ay)).toBeCloseTo(g * (1 - 1.29 / 50), 9);
  });

  it("the crane: a, then 0, then −a′; the cable's pull m·(g + a), m·g, m·(g − a′)", () => {
    const { e, sim, bodies } = run("crane");
    const st = craneState(e)!;
    const bi = sim.bodyIndex(bodies[0].id);
    const m = bodies[0].mass;
    const a3 = (st.a * st.t1) / st.t3;
    const mid = [st.t1 / 2, st.t1 + st.t2 / 2, st.t1 + st.t2 + st.t3 / 2];
    const want = [st.a, 0, -a3];
    mid.forEach((t, k) => {
      const i = sim.frameIndex(t);
      expect(sim.get(i, bi, BF.ay)).toBeCloseTo(want[k], 6);
      const T = sim.forcesAt(i)[bi].filter((f) => f.kind === "applied").reduce((s, f) => s + f.y, 0);
      expect(T).toBeCloseTo(m * (g + want[k]), 4);
    });
  });

  it("the angles: d = v₀²·sin 2α / g; 15° = 75°, 30° = 60°, 45° the longest", () => {
    const { sim, bodies } = run("angles");
    const d = bodies.map((b) => sim.get(sim.n - 1, sim.bodyIndex(b.id), BF.x));
    bodies.forEach((b, k) => expect(Math.abs(d[k] - (b.v0 * b.v0 * Math.sin((2 * b.v0Angle * Math.PI) / 180)) / g)).toBeLessThan(0.05));
    expect(Math.abs(d[0] - d[4])).toBeLessThan(0.05);
    expect(Math.abs(d[1] - d[3])).toBeLessThan(0.05);
    expect(Math.max(...d)).toBe(d[2]);
  });

  it("the ramp: v_C = √(v_A² − 2gL(sin α + μ cos α)); it lands where a projectile from C lands", () => {
    const { e, sim } = run("ramp");
    const s = rampOf(e)!;
    const st = rampState(e)!;
    const th = rampTheory(e)!;
    const bi = sim.bodyIndex(s.body.id);
    let kC = -1;
    for (let k = 1; k < sim.n; k++)
      if (sim.surfaceOf(k - 1, bi)?.id === s.incline.id && sim.surfaceOf(k, bi)?.id !== s.incline.id) {
        kC = k - 1;
        break;
      }
    expect(Math.abs(Math.hypot(sim.get(kC, bi, BF.vx), sim.get(kC, bi, BF.vy)) - th.vC)).toBeLessThan(0.02);
    expect(Math.abs(sim.get(sim.n - 1, bi, BF.x) - st.top.x - th.xLand)).toBeLessThan(0.1);
  });

  it("the projectile dropped from a helicopter: no support, it lands at v₀·√(2h/g)", () => {
    const { e, sim } = run("projectile", (x) => setLaunch(x, "air", 100));
    expect(launchFrom(e).from).toBe("air");
    expect(e.elements.some((x) => (x.kind === "wall" || x.kind === "floor") && x.launch)).toBe(false);
    const b = e.elements.find((x): x is Body => x.kind === "body")!;
    const vx = b.v0 * Math.cos((b.v0Angle * Math.PI) / 180);
    const vy = b.v0 * Math.sin((b.v0Angle * Math.PI) / 180);
    const t = (vy + Math.sqrt(vy * vy + 2 * g * 100)) / g;
    expect(sim.impact!.x).toBeCloseTo(vx * t, 2);
  });
});
