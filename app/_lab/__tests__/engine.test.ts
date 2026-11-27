import { describe, expect, it } from "vitest";
import { BF, Sim, axesFrame, checkSetup, energy, summitOf } from "../engine";
import { READY_MADE, blankExperiment, newBody, uid } from "../presets";
import { setFallGround } from "../edit";
import type { Body, Element, Experiment, Incline } from "../types";

// Every ready-made experiment is checked against its textbook formula.

const g = 9.8;
const build = (key: string) => READY_MADE.find((r) => r.key === key)!.build();
const bodyOf = (e: Experiment, i = 0) => e.elements.filter((x): x is Body => x.kind === "body")[i];
const at = (sim: Sim, t: number, b: number, f: number) => sim.get(sim.frameIndex(t), b, f);

describe("Lab engine against the textbook", () => {
  it("free fall gives y = ½gt² to the displayed decimals", () => {
    // the falling ball let go, no air
    const e = build("fall");
    const sim = new Sim(e);
    sim.runTo(0.4);
    const y0 = bodyOf(e).y;
    for (const t of [0.1, 0.25, 0.4]) {
      expect(at(sim, t, 0, BF.y)).toBeCloseTo(y0 - 0.5 * g * t * t, 6);
      expect(at(sim, t, 0, BF.vy)).toBeCloseTo(-g * t, 6);
    }
  });

  it("block pulled by a hanging mass: a = (m'g − μmg)/(m + m'), T = m'(g − a)", () => {
    const e = build("table-pulley");
    const sim = new Sim(e);
    sim.runTo(0.5);
    const m = 0.4;
    const m2 = 0.1;
    const mu = 0.1;
    const a = (m2 * g - mu * m * g) / (m + m2);
    expect(at(sim, 0.5, 0, BF.vx)).toBeCloseTo(a * 0.5, 4);
    expect(sim.tension(sim.frameIndex(0.5), 0)).toBeCloseTo(m2 * (g - a), 3);
  });

  it("incline and pulley: a = (m'g − mg sinα − μmg cosα)/(m + m')", () => {
    const e = build("incline-pulley");
    const sim = new Sim(e);
    sim.runTo(0.4);
    const al = (25 * Math.PI) / 180;
    const a = (0.4 * g - 0.5 * g * Math.sin(al) - 0.1 * 0.5 * g * Math.cos(al)) / 0.9;
    const v = Math.hypot(at(sim, 0.4, 0, BF.vx), at(sim, 0.4, 0, BF.vy));
    expect(v).toBeCloseTo(a * 0.4, 3);
    expect(at(sim, 0.4, 1, BF.vy)).toBeCloseTo(-a * 0.4, 3);
  });

  it("static friction holds a block on a gentle incline", () => {
    const e = blankExperiment("bench");
    const inc: Incline = { id: uid(), kind: "incline", x: -0.3, y: 0, base: 0.5, angle: 10, rising: "right", mu: 0.2, muS: 0.3 };
    const b = newBody("block", 0, 0, "bench");
    const al = (10 * Math.PI) / 180;
    b.x = -0.3 + 0.2 * Math.cos(al) - 0.03 * Math.sin(al);
    b.y = 0.2 * Math.sin(al) + 0.03 * Math.cos(al);
    e.elements.push(inc, b);
    const sim = new Sim(e);
    sim.runTo(1);
    expect(at(sim, 1, 0, BF.x)).toBeCloseTo(b.x, 9);
    // and it slides when the incline is steep (tan 35° > 0.3)
    inc.angle = 35;
    const a2 = (35 * Math.PI) / 180;
    b.x = -0.3 + 0.2 * Math.cos(a2) - 0.03 * Math.sin(a2);
    b.y = 0.2 * Math.sin(a2) + 0.03 * Math.cos(a2);
    const sim2 = new Sim(e);
    sim2.runTo(0.2);
    const v = Math.hypot(at(sim2, 0.2, 0, BF.vx), at(sim2, 0.2, 0, BF.vy));
    expect(v).toBeCloseTo(g * (Math.sin(a2) - 0.2 * Math.cos(a2)) * 0.2, 4);
  });

  it("a block slowed by friction stops after v₀²/(2μg) and stays at rest", () => {
    const e = blankExperiment("bench");
    const bench = e.elements[0] as Extract<Element, { kind: "floor" }>;
    bench.mu = 0.6;
    bench.muS = 0.7;
    const b = newBody("block", -0.4, 0.03, "bench");
    b.v0 = 1.2;
    e.elements.push(b);
    const sim = new Sim(e);
    sim.runTo(1);
    expect(at(sim, 0.5, 0, BF.vx)).toBe(0);
    expect(at(sim, 1, 0, BF.x) - -0.4).toBeCloseTo((1.2 * 1.2) / (2 * 0.6 * g), 4);
    expect(sim.forcesAt(sim.frameIndex(1))[0].some((f) => f.kind === "friction")).toBe(false);
  });

  it("simple pendulum: period of a 20° swing", () => {
    const e = build("pendulum");
    const sim = new Sim(e);
    sim.runTo(5);
    const xs: number[] = [];
    for (let i = 1; i < sim.n; i++) {
      const a = sim.get(i - 1, 0, BF.x);
      const b = sim.get(i, 0, BF.x);
      if (a > 0 && b <= 0) xs.push((i - 1 + a / (a - b)) * sim.dt);
    }
    const T = (xs[xs.length - 1] - xs[0]) / (xs.length - 1);
    const th = (20 * Math.PI) / 180;
    const T0 = 2 * Math.PI * Math.sqrt(0.5 / g) * (1 + th ** 2 / 16 + (11 * th ** 4) / 3072);
    expect(Math.abs(T - T0) / T0).toBeLessThan(0.003);
    // the rope keeps its length (the pivot is l = 0.5 m above O, the rest position)
    for (let i = 0; i < sim.n; i += 250) expect(Math.hypot(sim.get(i, 0, BF.x), sim.get(i, 0, BF.y) - 0.5)).toBeCloseTo(0.5, 4);
  });

  it("spring and block: T₀ = 2π√(m/k), mechanical energy kept", () => {
    const e = build("spring-energy");
    const sim = new Sim(e);
    sim.runTo(3);
    const xs: number[] = [];
    const x0 = e.display.axes.x;
    for (let i = 1; i < sim.n; i++) {
      const a = sim.get(i - 1, 0, BF.x) - x0;
      const b = sim.get(i, 0, BF.x) - x0;
      if (a > 0 && b <= 0) xs.push((i - 1 + a / (a - b)) * sim.dt);
    }
    const T = (xs[xs.length - 1] - xs[0]) / (xs.length - 1);
    expect(T).toBeCloseTo(2 * Math.PI * Math.sqrt(0.2 / 20), 3);
    const fr = axesFrame(e);
    const e0 = energy(sim, e, fr, 0, 0).em;
    const e1 = energy(sim, e, fr, sim.n - 1, 0).em;
    expect(Math.abs(e1 - e0) / e0).toBeLessThan(1e-3);
  });

  it("projectile (a material point thrown from O): the parabola, the summit and the range v₀²·sin2α/g", () => {
    const e = build("projectile");
    expect(bodyOf(e).point).toBe(true);
    e.duration = 5;
    const sim = new Sim(e);
    sim.runTo(5);
    const t = 1.2;
    const v0 = 20 / Math.SQRT2; // both components at 45°
    expect(at(sim, t, 0, BF.x)).toBeCloseTo(v0 * t, 5);
    expect(at(sim, t, 0, BF.y)).toBeCloseTo(v0 * t - 0.5 * g * t * t, 5);
    // summit: H = v₀²·sin²α/(2g)
    let top = 0;
    for (let i = 0; i < sim.n; i++) top = Math.max(top, sim.get(i, 0, BF.y));
    expect(top).toBeCloseTo((v0 * v0) / (2 * g), 3);
    // the run stops at the impact: on the ground itself (no radius), at the range, after the flight time 2·v₀·sinα/g,
    // with the velocity it reaches the ground with (v₀ₓ, −v₀ᵧ)
    expect(sim.done).toBe(true);
    const tf = (2 * v0) / g;
    expect(sim.impact!.t).toBeCloseTo(tf, 6);
    expect(sim.maxT).toBeLessThan(tf + sim.dt);
    const last = sim.n - 1;
    expect(sim.get(last, 0, BF.y)).toBeCloseTo(0, 9);
    expect(sim.get(last, 0, BF.x)).toBeCloseTo((20 * 20) / g, 5);
    expect(sim.get(last, 0, BF.vx)).toBeCloseTo(v0, 6);
    expect(sim.get(last, 0, BF.vy)).toBeCloseTo(-v0, 5);
    // only its weight during the flight, and still at the impact (no reaction of the ground)
    expect(sim.forcesAt(sim.frameIndex(1))[0].map((f) => f.kind)).toEqual(["weight"]);
    expect(sim.forcesAt(last)[0].map((f) => f.kind)).toEqual(["weight"]);
  });

  it("projectile: the summit S (vᵧ = 0) at t = v₀sinα/g, x = v₀²sin2α/2g, H = v₀²sin²α/2g, for several throws", () => {
    for (const [speed, angle] of [
      [20, 45],
      [15, 60],
      [8, 30],
    ]) {
      const e = build("projectile");
      const b = bodyOf(e);
      b.v0 = speed;
      b.v0Angle = angle;
      e.duration = 10;
      const sim = new Sim(e);
      sim.runTo(10);
      const a = (angle * Math.PI) / 180;
      const s = summitOf(sim, 0)!;
      expect(s.t).toBeCloseTo((speed * Math.sin(a)) / g, 6);
      expect(s.x).toBeCloseTo((speed * speed * Math.sin(2 * a)) / (2 * g), 6);
      expect(s.y).toBeCloseTo((speed * speed * Math.sin(a) ** 2) / (2 * g), 6);
      expect(s.vx).toBeCloseTo(speed * Math.cos(a), 6);
      // and the impact at the range d = v₀²sin2α/g
      expect(sim.impact!.x).toBeCloseTo((speed * speed * Math.sin(2 * a)) / g, 5);
    }
  });

  it("the same throw as a solid ball, its centre on O: the run ends when its centre reaches the ground, at the same range", () => {
    const e = build("projectile");
    const b = bodyOf(e);
    b.point = undefined;
    expect([b.x, b.y]).toEqual([0, 0]);
    e.duration = 5;
    const sim = new Sim(e);
    sim.runTo(5);
    const last = sim.n - 1;
    expect(sim.get(last, 0, BF.y)).toBeCloseTo(0, 9);
    expect(sim.get(last, 0, BF.x)).toBeCloseTo((20 * 20) / g, 5);
    expect(sim.impact!.t).toBeCloseTo((2 * 20) / Math.SQRT2 / g, 6);
    expect(sim.get(last, 0, BF.vy)).toBeCloseTo(-20 / Math.SQRT2, 5);
  });

  it("falling in air reaches v_lim = √(mg/k)", () => {
    // the falling ball in the air (f = k·v²), with no ground: it falls for the whole run
    const e = setFallGround({ ...build("fall"), air: { on: true, model: "quadratic", k: 0.01 }, duration: 12 }, false, 0);
    const sim = new Sim(e);
    sim.runTo(12);
    const b = bodyOf(e);
    const vlim = Math.sqrt((b.mass * g) / e.air.k);
    // v(t) = v_lim·tanh(gt/v_lim), then the steady regime
    expect(Math.abs(at(sim, 4.5, 0, BF.vy))).toBeCloseTo(vlim * Math.tanh((g * 4.5) / vlim), 3);
    expect(Math.abs(at(sim, 6, 0, BF.vy))).toBeCloseTo(vlim * Math.tanh((g * 6) / vlim), 3);
    expect(Math.abs(at(sim, 6, 0, BF.vy)) / vlim).toBeGreaterThan(0.98);
  });

  it("geostationary satellite keeps its orbit radius and a 24 h period", () => {
    const e = build("satellite");
    const sim = new Sim(e);
    const r0 = bodyOf(e).y;
    sim.runTo(2 * Math.PI * Math.sqrt(r0 ** 3 / (6.674e-11 * 5.972e24)) + 100);
    let maxDev = 0;
    for (let i = 0; i < sim.n; i += 10) maxDev = Math.max(maxDev, Math.abs(Math.hypot(sim.get(i, 0, BF.x), sim.get(i, 0, BF.y)) - r0) / r0);
    expect(maxDev).toBeLessThan(1e-3);
    const T = 2 * Math.PI * Math.sqrt(r0 ** 3 / (6.674e-11 * 5.972e24));
    expect(T / 3600).toBeCloseTo(23.93, 1);
    expect(Math.hypot(at(sim, T, 0, BF.x), at(sim, T, 0, BF.y) - r0)).toBeLessThan(r0 * 0.01);
  });

  it("the same setup always gives the same numbers", () => {
    const e = build("incline-pulley");
    const a = new Sim(e);
    const b = new Sim(structuredClone(e));
    a.runTo(1);
    b.runTo(1);
    expect(a.n).toBe(b.n);
    expect(Array.from(a.data.subarray(0, a.n * a.stride))).toEqual(Array.from(b.data.subarray(0, b.n * b.stride)));
  });

  it("a live change is replayed at its moment and marked", () => {
    const e = build("table-pulley");
    const bench = e.elements[0] as Extract<Element, { kind: "floor" }>;
    e.changes = [{ t: 0.3, target: bench.id, prop: "mu", from: 0.1, to: 0.2 }];
    const sim = new Sim(e);
    sim.runTo(0.6);
    expect(sim.marks).toHaveLength(1);
    expect(sim.marks[0].t).toBe(0.3);
    const a1 = (0.1 * g - 0.1 * 0.4 * g) / 0.5;
    const a2 = (0.1 * g - 0.2 * 0.4 * g) / 0.5;
    expect(at(sim, 0.6, 0, BF.vx)).toBeCloseTo(a1 * 0.3 + a2 * 0.3, 3);
  });

  it("all ready-made experiments run without NaN", () => {
    for (const rm of READY_MADE) {
      const e = rm.build();
      const sim = new Sim(e);
      sim.runTo(Math.min(e.duration, rm.scene === "space" ? 3000 : 3));
      const bad = sim.data.subarray(0, sim.n * sim.stride).findIndex((x) => !Number.isFinite(x));
      expect(bad, rm.key).toBe(-1);
      expect(checkSetup(e)).toEqual([]);
    }
  });

  it("marks a rope with a free end", () => {
    const e = blankExperiment("bench");
    const b = newBody("block", 0, 0.03, "bench");
    e.elements.push(b, { id: "r1", kind: "rope", a: { id: b.id, ox: 0, oy: 0 }, b: { ox: 0.3, oy: 0.4 } });
    expect(checkSetup(e).map((p) => p.id)).toContain("r1");
  });
});
