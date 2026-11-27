import { describe, expect, it } from "vitest";
import { Sim } from "../engine";
import { followView, launchFrom, pinLaunch, setFallGround } from "../edit";
import { limitSpeed, motionDefaults, motionEquations, speedTangent } from "../exporter";
import { READY_MADE } from "../presets";
import type { Body, Experiment } from "../types";

// The falling ball: one experiment, with and without the air, a ground h under O or none.

const g = 9.8;
const fall = (patch: (e: Experiment) => Experiment = (e) => e) => {
  const e0 = READY_MADE.find((r) => r.key === "fall")!.build();
  e0.readyMade = "fall";
  const e = pinLaunch(patch(e0));
  const sim = new Sim(e);
  sim.runTo(e.stopOnLanding ? 200 : e.duration);
  const ball = e.elements.find((x): x is Body => x.kind === "body")!;
  return { e, sim, ball };
};

describe("falling ball", () => {
  it("let go 20 m above the ground, no air: t = √(2h/g), v = √(2gh), and the run stops there (the view is free)", () => {
    const { e, sim } = fall();
    expect(e.stopOnLanding).toBe(true);
    expect(e.display.follow).toBeFalsy();
    expect(sim.impact!.t).toBeCloseTo(Math.sqrt((2 * 20) / g), 6);
    expect(Math.hypot(sim.impact!.vx, sim.impact!.vy)).toBeCloseTo(Math.sqrt(2 * g * 20), 5);
  });

  it("its equations: y = −4.9·t², v = 9.8·t, a = 9.8; the graphs y, v, a, Em at first", () => {
    const { e, sim, ball } = fall();
    const eq = motionEquations(e, sim, ball.id)!;
    expect([eq.y, eq.v, eq.a]).toEqual(["y = −4.9·t²", "v = 9.8·t", "a = 9.8"]);
    expect(motionDefaults(e)).toEqual(["y", "v", "a", "Em"]);
  });

  it("thrown down at 5 m/s from 20 m: t = (−v₀ + √(v₀² + 2gh)) / g", () => {
    const { sim } = fall((e) => ({ ...e, elements: e.elements.map((x) => (x.kind === "body" ? { ...x, v0: 5, v0Angle: -90 } : x)) }));
    expect(sim.impact!.t).toBeCloseTo((-5 + Math.sqrt(25 + 2 * g * 20)) / g, 6);
  });

  it("with no ground it falls for the whole duration, and in the air it nears v_lim = √(mg/k)", () => {
    const { e, sim, ball } = fall((x) => setFallGround({ ...x, air: { on: true, model: "quadratic", k: 0.01 }, duration: 10 }, false, 0));
    expect(e.stopOnLanding).toBe(false);
    // with no ground the scene keeps the ball in its middle
    expect(e.display.follow).toBe(true);
    expect(sim.impact).toBeNull();
    expect(sim.t).toBeCloseTo(10, 6);
    const vlim = limitSpeed(e, ball)!;
    expect(vlim).toBeCloseTo(Math.sqrt((0.5 * g) / 0.01), 9);
    const last = sim.n - 1;
    expect(Math.abs(sim.get(last, 0, 3)) / vlim).toBeGreaterThan(0.99);
    // no equations: the acceleration changes
    expect(motionEquations(e, sim, ball.id)).toBeNull();
  });

  it("the ground comes back h under O; the view keeps the ball in the middle", () => {
    const { e, sim } = fall((x) => setFallGround(setFallGround(x, false, 0), true, 35));
    expect(launchFrom(e).h).toBeCloseTo(35, 9);
    expect(e.display.follow).toBeFalsy();
    const mid = Math.floor(sim.n / 2);
    const v = followView(e, sim, mid, 0).view;
    expect(v.cx).toBeCloseTo(0, 9);
    expect(v.cy).toBeCloseTo(sim.get(mid, 0, 1), 9);
  });

  it("the tangent at the origin of v(t): slope g from 0, it meets v_lim at τ = v_lim / g (= m/k for f = k·v)", () => {
    for (const air of [
      { on: true, model: "quadratic" as const, k: 0.01 },
      { on: true, model: "linear" as const, k: 0.1 },
    ]) {
      const { e, sim, ball } = fall((x) => setFallGround({ ...x, air }, false, 0));
      const tg = speedTangent(e, sim, ball.id, "v")!;
      expect(tg.v0).toBeCloseTo(0, 12);
      expect(tg.slope).toBeCloseTo(g, 9);
      const vlim = limitSpeed(e, ball)!;
      expect(tg.lim).toBeCloseTo(vlim, 12);
      expect(tg.tau).toBeCloseTo(vlim / g, 9);
      if (air.model === "linear") expect(tg.tau).toBeCloseTo(ball.mass / air.k, 9);
      // on vᵧ (going down): −v_lim, slope −g
      const ty = speedTangent(e, sim, ball.id, "vy")!;
      expect(ty.slope).toBeCloseTo(-g, 9);
      expect(ty.tau).toBeCloseTo(vlim / g, 9);
    }
    // thrown down at 5 m/s without air: the tangent is the graph itself, v = 5 + 9.8·t
    const { e, sim, ball } = fall((x) => ({ ...x, elements: x.elements.map((b) => (b.kind === "body" ? { ...b, v0: 5, v0Angle: -90 } : b)) }));
    const tg = speedTangent(e, sim, ball.id, "v")!;
    expect(tg.v0).toBeCloseTo(5, 12);
    expect(tg.slope).toBeCloseTo(g, 9);
    expect(tg.tau).toBeNull();
  });
});
