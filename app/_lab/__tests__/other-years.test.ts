import { describe, expect, it } from "vitest";
import { BF, Sim, axesFrame, quantity } from "../engine";
import { circleOf, collisionTheory, hangingOf, pinLaunch, pucksOf, pullOf, setCircle, setHanging, setPucks, setSlide, setSpringBlock, slideOf, slideState, slideTheory, springOf, springState, studyOf } from "../edit";
import { motionDefaults, motionEquations } from "../exporter";
import { READY_MADE } from "../presets";
import type { Experiment } from "../types";

// 4AM, 1AS and 2AS studied as the others: O fixed where the lesson puts it, the run against the lesson.

const g = 9.8;
const run = (key: string, patch: (e: Experiment) => Experiment = (e) => e) => {
  const e0 = READY_MADE.find((r) => r.key === key)!.build();
  e0.readyMade = key;
  const e = pinLaunch(patch(e0));
  const sim = new Sim(e);
  sim.runTo(e.duration);
  return { e, sim };
};
const force = (sim: Sim, i: number, bi: number, kind: string) => {
  let x = 0;
  let y = 0;
  for (const f of sim.forcesAt(i)[bi])
    if (f.kind === kind) {
      x += f.x;
      y += f.y;
    }
  return { x, y, size: Math.hypot(x, y) };
};
const speed = (sim: Sim, i: number, bi: number) => Math.hypot(sim.get(i, bi, BF.vx), sim.get(i, bi, BF.vy));

describe("4AM", () => {
  it("the mass hanging from a spring: at rest T = P, same line, opposite; l = l₀ + m·g/k; O at the mass", () => {
    const { e, sim } = run("hanging-equilibrium", (x) => setHanging(x, { mass: 0.3, k: 25 }));
    const s = hangingOf(e)!;
    expect(studyOf(e)).toBe("hanging-equilibrium");
    expect([e.display.axes.x, e.display.axes.y]).toEqual([s.mass.x, s.mass.y]);
    const bi = sim.bodyIndex(s.mass.id);
    const k = sim.n - 1;
    const T = force(sim, k, bi, "tension");
    expect(T.size).toBeCloseTo(0.3 * g, 9);
    expect(T.x).toBeCloseTo(0, 12);
    expect(T.y).toBeGreaterThan(0);
    expect(speed(sim, k, bi)).toBeLessThan(1e-9);
    expect(s.support.y - sim.get(k, bi, BF.y)).toBeCloseTo(s.spring.l0 + (0.3 * g) / 25, 9);
    expect(motionDefaults(e)).toEqual(["y", "v", "a", "Ep"]);
  });

  it("pulling a block: F ≤ μs·m·g it stays (f = F); F > μs·m·g it slides with a = (F − μ·m·g)/m", () => {
    const held = run("friction-pull");
    const s = pullOf(held.e)!;
    const bi = held.sim.bodyIndex(s.block.id);
    expect(speed(held.sim, held.sim.n - 1, bi)).toBeLessThan(1e-9);
    expect(force(held.sim, 10, bi, "friction").size).toBeCloseTo(s.force.F, 9);
    const pulled = run("friction-pull", (x) => ({ ...x, elements: x.elements.map((el) => (el.kind === "force" ? { ...el, F: 2 } : el)) }));
    const m = s.block.mass;
    expect(pulled.sim.get(500, bi, BF.ax)).toBeCloseTo((2 - s.table.mu * m * g) / m, 9);
    expect(force(pulled.sim, 500, bi, "friction").size).toBeCloseTo(s.table.mu * m * g, 9);
  });
});

describe("1AS", () => {
  it("collision: the speeds after as the lesson finds them, m·v kept, Δ(m₁v₁) = −Δ(m₂v₂)", () => {
    for (const [m2, bounce] of [
      [0.1, true],
      [0.3, true],
      [0.3, false],
    ] as const) {
      const { e, sim } = run("collision-airtable", (x) => ({ ...setPucks(x, { m2 }), bounce: { ...x.bounce, on: bounce } }));
      const s = pucksOf(e)!;
      const ia = sim.bodyIndex(s.a.id);
      const ib = sim.bodyIndex(s.b.id);
      const th = collisionTheory(s.a.mass, s.b.mass, 0.4, 0, bounce ? e.bounce.e : 0);
      const last = sim.n - 1;
      expect(sim.get(last, ia, BF.vx)).toBeCloseTo(th.u1, 6);
      expect(sim.get(last, ib, BF.vx)).toBeCloseTo(th.u2, 6);
      expect(s.a.mass * (sim.get(last, ia, BF.vx) - 0.4)).toBeCloseTo(-s.b.mass * sim.get(last, ib, BF.vx), 6);
    }
  });

  it("inertia: equal distances in equal times, in a straight line", () => {
    const { e, sim } = run("inertia-airtable");
    const bi = 0;
    const step = Math.round(e.display.tau / sim.dt);
    const d = (k: number) => Math.hypot(sim.get((k + 1) * step, bi, BF.x) - sim.get(k * step, bi, BF.x), sim.get((k + 1) * step, bi, BF.y) - sim.get(k * step, bi, BF.y));
    for (let k = 1; (k + 1) * step < sim.n; k++) expect(d(k)).toBeCloseTo(d(0), 9);
    expect(d(0)).toBeCloseTo(0.32 * e.display.tau, 9);
    expect(motionDefaults(e)).toEqual(["x", "y", "vx", "vy"]);
  });

  it("the puck on a string: r and v constant, T = 2πr/v, tension m·v²/r towards O; x = r·cos(ω·t)", () => {
    const { e, sim } = run("circular-airtable", (x) => setCircle(x, { r: 0.3, v: 1 }));
    const s = circleOf(e)!;
    const bi = sim.bodyIndex(s.puck.id);
    for (let k = 0; k < sim.n; k += 500) {
      expect(Math.hypot(sim.get(k, bi, BF.x), sim.get(k, bi, BF.y))).toBeCloseTo(0.3, 6);
      expect(speed(sim, k, bi)).toBeCloseTo(1, 6);
      expect(force(sim, k, bi, "tension").size).toBeCloseTo((s.puck.mass * 1) / 0.3, 4);
    }
    const kT = sim.frameIndex((2 * Math.PI * 0.3) / 1);
    expect(sim.get(kT, bi, BF.x)).toBeCloseTo(0.3, 3);
    expect(motionEquations(e, sim, s.puck.id)?.x).toMatch(/^x = 0\.3·cos\(3\.333·t/);
  });
});

describe("2AS", () => {
  it("the block down the incline: v_B, Ep lost = m·g·h, ΔEm = W(f) = −μ·m·g·cosα·d; it stops on the bench after v_B²/(2μ′g)", () => {
    const { e, sim } = run("incline-friction", (x) => setSlide(x, { angle: 35, d: 0.45 }));
    const s = slideOf(e)!;
    const st = slideState(e)!;
    const th = slideTheory(e)!;
    expect(st.d).toBeCloseTo(0.45, 9);
    const bi = sim.bodyIndex(s.block.id);
    const fr = axesFrame(e);
    const q = (k: number, w: "Ec" | "Ep" | "Em" | "v") => quantity(sim, e, fr, k, bi, w);
    let k1 = -1;
    for (let k = 1; k < sim.n; k++)
      if (sim.surfaceOf(k - 1, bi)?.id === s.incline.id && sim.surfaceOf(k, bi)?.id !== s.incline.id) {
        k1 = k - 1;
        break;
      }
    expect(k1).toBeGreaterThan(0);
    const al = (35 * Math.PI) / 180;
    // the last frame on the incline is up to one step before the foot
    expect(Math.abs(q(k1, "v") - th.vB)).toBeLessThan(th.a1 * sim.dt * 2);
    const dAlong = (sim.get(k1, bi, BF.x) - sim.get(0, bi, BF.x)) / Math.cos(al);
    expect(q(0, "Ep") - q(k1, "Ep")).toBeCloseTo(s.block.mass * g * dAlong * Math.sin(al), 9);
    expect(q(k1, "Em") - q(0, "Em")).toBeCloseTo(-s.incline.mu * s.block.mass * g * Math.cos(al) * dAlong, 9);
    let kS = -1;
    for (let k = k1 + 1; k < sim.n; k++)
      if (q(k, "v") < 1e-6) {
        kS = k;
        break;
      }
    expect(kS).toBeGreaterThan(0);
    // from where it lands on the bench (its centre, half its thickness past the foot)
    expect(Math.abs(sim.get(kS, bi, BF.x) - sim.get(k1 + 1, bi, BF.x) - th.d2)).toBeLessThan(0.002);
    expect(q(kS, "Ep")).toBeCloseTo(0, 9);
  });

  it("the horizontal spring: T₀ = 2π√(m/k), amplitude x₀, Em kept; x = x₀·cos(ω₀·t)", () => {
    const { e, sim } = run("spring-energy", (x) => setSpringBlock(x, { mass: 0.3, k: 30, x0: 0.08 }));
    const s = springOf(e)!;
    expect(springState(e)!.x0).toBeCloseTo(0.08, 9);
    expect(e.display.axes.x).toBeCloseTo(s.wall.x + s.spring.l0, 12);
    const bi = sim.bodyIndex(s.block.id);
    const fr = axesFrame(e);
    const T0 = 2 * Math.PI * Math.sqrt(0.3 / 30);
    const k = sim.frameIndex(T0);
    expect(quantity(sim, e, fr, k, bi, "x")).toBeCloseTo(0.08, 4);
    expect(quantity(sim, e, fr, sim.frameIndex(T0 / 2), bi, "x")).toBeCloseTo(-0.08, 4);
    const em0 = quantity(sim, e, fr, 0, bi, "Em");
    expect(em0).toBeCloseTo(0.5 * 30 * 0.08 * 0.08, 9);
    for (let i = 0; i < sim.n; i += 97) expect(Math.abs(quantity(sim, e, fr, i, bi, "Em") - em0) / em0).toBeLessThan(1e-4);
    expect(motionEquations(e, sim, s.block.id)?.x).toBe("x = 0.08·cos(10·t)");
  });
});
