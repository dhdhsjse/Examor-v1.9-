import { describe, expect, it } from "vitest";
import { BF, Sim, axesFrame, quantity } from "../engine";
import { inclinePulleyOf, inclinePulleyState, pinLaunch, setInclinePulley, studyOf } from "../edit";
import { motionDefaults, motionEquations } from "../exporter";
import { rad } from "../geom";
import { READY_MADE } from "../presets";
import type { Experiment } from "../types";

// The incline, the pulley and the hanging mass, studied as the others: O at the block's start, x up the incline, the two
// phases against Newton's second law.

const g = 9.8;
const ip = (patch: (e: Experiment) => Experiment = (e) => e, duration?: number) => {
  const e0 = READY_MADE.find((r) => r.key === "incline-pulley")!.build();
  e0.readyMade = "incline-pulley";
  const e = pinLaunch(patch(e0));
  const sim = new Sim(e);
  sim.runTo(duration ?? e.duration);
  const s = inclinePulleyOf(e)!;
  return { e, sim, s, bi: sim.bodyIndex(s.block.id), hi: sim.bodyIndex(s.hanging.id) };
};
const firstContact = (sim: Sim, bi: number) => {
  for (let i = 1; i < sim.n; i++) if (sim.get(i, bi, BF.c) >= 0) return i;
  return -1;
};

describe("the incline, the pulley and the hanging mass", () => {
  it("a study with O at the block's start, x up the incline; graphs x, v, a, Ec", () => {
    const { e, s } = ip();
    expect(studyOf(e)).toBe("incline-pulley");
    expect([e.display.axes.x, e.display.axes.y, e.display.axes.angle]).toEqual([s.block.x, s.block.y, s.incline.angle]);
    expect(motionDefaults(e)).toEqual(["x", "v", "a", "Ec"]);
    expect(inclinePulleyState(e)!.h).toBeCloseTo(0.25, 9);
  });

  it("up: a = (m′g − mg·sinα − μmg·cosα)/(m + m′), T = m′(g − a); at the floor after √(2h/a); then a₂ = −g(sinα + μcosα)", () => {
    const { e, sim, s, bi, hi } = ip();
    const m = s.block.mass;
    const m2 = s.hanging.mass;
    const mu = s.incline.mu;
    const al = rad(s.incline.angle);
    const a = (m2 * g - m * g * Math.sin(al) - mu * m * g * Math.cos(al)) / (m + m2);
    const fr = axesFrame(e);
    const k = sim.frameIndex(0.3);
    // along the incline (the axes' x), nothing across it
    expect(quantity(sim, e, fr, k, bi, "ax")).toBeCloseTo(a, 9);
    expect(quantity(sim, e, fr, k, bi, "ay")).toBeCloseTo(0, 9);
    expect(sim.tension(k, sim.ropeIndex(s.rope.id))).toBeCloseTo(m2 * (g - a), 6);
    // while the rope pulls: x = ½·a·t² along the incline
    const first = new Sim(e);
    first.runTo(0.4);
    expect(motionEquations(e, first, s.block.id)?.x).toBe(`x = ${+(a / 2).toPrecision(4)}·t²`);
    const k1 = firstContact(sim, hi);
    const h = inclinePulleyState(e)!.h!;
    const t1 = Math.sqrt((2 * h) / a);
    expect(Math.abs(k1 * sim.dt - t1)).toBeLessThan(3 * sim.dt);
    const dec = g * (Math.sin(al) + mu * Math.cos(al));
    expect(quantity(sim, e, fr, k1 + 30, bi, "ax")).toBeCloseTo(-dec, 6);
    let kStop = -1;
    for (let i = k1 + 1; i < sim.n; i++)
      if (Math.abs(quantity(sim, e, fr, i, bi, "vx")) < 1e-6) {
        kStop = i;
        break;
      }
    const v1 = a * t1;
    expect(Math.abs(kStop * sim.dt - (t1 + v1 / dec))).toBeLessThan(0.01);
    expect(quantity(sim, e, fr, kStop, bi, "x")).toBeCloseTo(h + (v1 * v1) / (2 * dec), 2);
  });

  it("down: a light hanging mass, the block slides down at (mg·sinα − m′g − μmg·cosα)/(m + m′)", () => {
    const { e, sim, s, bi } = ip((x) => ({ ...x, elements: x.elements.map((b) => (b.kind === "body" && b.shape === "mass" ? { ...b, mass: 0.05 } : b)) }), 0.4);
    const al = rad(s.incline.angle);
    const m = s.block.mass;
    const m2 = s.hanging.mass;
    const a = -(m * g * Math.sin(al) - m2 * g - s.incline.mu * m * g * Math.cos(al)) / (m + m2);
    expect(quantity(sim, e, axesFrame(e), sim.frameIndex(0.2), bi, "ax")).toBeCloseTo(a, 9);
  });

  it("held by the friction at rest: nothing moves", () => {
    // m′g − mg·sinα = 2.25 − 2.07 = 0.18 N ≤ μs·mg·cosα = 0.67 N
    const { sim, bi } = ip((x) => ({ ...x, elements: x.elements.map((b) => (b.kind === "body" && b.shape === "mass" ? { ...b, mass: 0.23 } : b)) }));
    for (let i = 0; i < sim.n; i += 50) expect(Math.hypot(sim.get(i, bi, BF.vx), sim.get(i, bi, BF.vy))).toBeLessThan(1e-9);
  });

  it("the angle, d and h: the incline keeps its length and its top, the rope stays parallel to it; O follows the block", () => {
    const { e, s } = ip((x) => setInclinePulley(x, { angle: 35, d: 0.3, h: 0.15 }));
    const st = inclinePulleyState(e)!;
    expect(st.angle).toBe(35);
    expect(st.d).toBeCloseTo(0.3, 9);
    expect(st.h).toBeCloseTo(0.15, 9);
    expect(st.L).toBeCloseTo(0.65 / Math.cos(rad(25)), 9);
    // the top of the pulley on the line of the block's centre, along the incline
    const al = rad(35);
    const top = { x: s.pulley.x - s.pulley.r * Math.sin(al), y: s.pulley.y + s.pulley.r * Math.cos(al) };
    const cross = (top.x - s.block.x) * Math.sin(al) - (top.y - s.block.y) * Math.cos(al);
    expect(cross).toBeCloseTo(0, 9);
    expect(s.hanging.x).toBeCloseTo(s.pulley.x + s.pulley.r, 9);
    expect([e.display.axes.x, e.display.axes.y, e.display.axes.angle]).toEqual([s.block.x, s.block.y, 35]);
  });
});
