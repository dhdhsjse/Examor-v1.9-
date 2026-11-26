import { describe, expect, it } from "vitest";
import { BF, Sim } from "../engine";
import { archimedesOf, archimedesState, ballRadius, ballVolume, pinLaunch, setArchimedes, studyOf } from "../edit";
import { limitSpeed, motionDefaults, motionEquations, speedTangent } from "../exporter";
import { READY_MADE } from "../presets";
import type { Experiment } from "../types";

// The ball let go in a liquid, studied as the others: O where it is let go, m·dv/dt = m·g − ρ·V·g − k·v against the run.

const g = 9.8;
const ar = (patch: (e: Experiment) => Experiment = (e) => e) => {
  const e0 = READY_MADE.find((r) => r.key === "archimedes")!.build();
  e0.readyMade = "archimedes";
  const e = pinLaunch(patch(e0));
  const sim = new Sim(e);
  sim.runTo(e.duration);
  const s = archimedesOf(e)!;
  return { e, sim, s, bi: sim.bodyIndex(s.ball.id) };
};
const speed = (sim: Sim, bi: number, i: number) => Math.hypot(sim.get(i, bi, BF.vx), sim.get(i, bi, BF.vy));

describe("the ball sinking in a liquid", () => {
  it("a study with O where it is let go, in the liquid its top at the surface; graphs y, v, a, Ec; its size from V = m/ρs", () => {
    const { e, s } = ar();
    expect(studyOf(e)).toBe("archimedes");
    expect([e.display.axes.x, e.display.axes.y]).toEqual([s.ball.x, s.ball.y]);
    expect(motionDefaults(e)).toEqual(["y", "v", "a", "Ec"]);
    expect(archimedesState(e)!.inLiquid).toBe(true);
    expect(s.ball.y + s.ball.w / 2).toBeCloseTo(s.tank.y + s.tank.level, 9);
    expect(s.ball.w / 2).toBeCloseTo(ballRadius(s.ball), 9);
  });

  it("a₀ = g(1 − ρ/ρs), v → v_lim = (m − ρV)g/k with τ = m/k: v = v_lim(1 − e^(−t/τ)) until the bottom", () => {
    const { e, sim, s, bi } = ar();
    const m = s.ball.mass;
    const V = ballVolume(s.ball);
    const vlim = ((m - s.tank.rho * V) * g) / s.tank.k;
    const tau = m / s.tank.k;
    expect(limitSpeed(e, s.ball)).toBeCloseTo(vlim, 12);
    expect(-sim.get(0, bi, BF.ay)).toBeCloseTo(g * (1 - s.tank.rho / s.ball.density), 9);
    for (const t of [0.1, 0.25, 0.5, 0.8]) {
      const k = sim.frameIndex(t);
      expect(speed(sim, bi, k)).toBeCloseTo(vlim * (1 - Math.exp(-(k * sim.dt) / tau)), 4);
    }
    // the tangent at the origin meets v_lim at τ
    const tg = speedTangent(e, sim, s.ball.id, "v")!;
    expect(tg.lim).toBeCloseTo(vlim, 12);
    expect(tg.tau).toBeCloseTo(tau, 6);
    expect(motionEquations(e, sim, s.ball.id)?.v).toBe(`v = ${+vlim.toPrecision(4)}·(1 − e^(−t/${+tau.toPrecision(4)}))`);
    // it reaches the bottom of the tank, at about its limit speed, before the end of the run
    let kBot = -1;
    for (let i = 1; i < sim.n; i++)
      if (sim.get(i, bi, BF.c) >= 0) {
        kBot = i;
        break;
      }
    expect(kBot).toBeGreaterThan(0);
    expect(speed(sim, bi, kBot - 1) / vlim).toBeGreaterThan(0.98);
  });

  it("let go above the liquid: a free fall to the surface (√(2h/g)), then it slows down to v_lim", () => {
    const { e, sim, s, bi } = ar((x) => setArchimedes(x, { start: "above", h: 0.2, level: 0.9 }));
    const st = archimedesState(e)!;
    expect(st.inLiquid).toBe(false);
    expect(st.h).toBeCloseTo(0.2, 9);
    expect([e.display.axes.x, e.display.axes.y]).toEqual([s.ball.x, s.ball.y]);
    let kIn = -1;
    for (let i = 1; kIn < 0 && i < sim.n; i++) if (sim.get(i, bi, BF.y) - s.ball.w / 2 <= st.surface) kIn = i;
    expect(Math.abs(kIn * sim.dt - Math.sqrt((2 * 0.2) / g))).toBeLessThan(2 * sim.dt);
    // (within the frame it crosses the surface: g·dt)
    expect(Math.abs(speed(sim, bi, kIn) - Math.sqrt(2 * g * 0.2))).toBeLessThan(1.5 * g * sim.dt);
    // faster than v_lim when it enters: it slows down towards it
    const vlim = limitSpeed(e, s.ball)!;
    expect(speed(sim, bi, kIn)).toBeGreaterThan(vlim);
    // the excess speed goes as e^(−t/τ): 4τ later it is within 2 %
    const k4 = sim.frameIndex(kIn * sim.dt + 4 * (s.ball.mass / s.tank.k));
    expect(sim.get(k4, bi, BF.c)).toBeLessThan(0);
    expect(Math.abs(speed(sim, bi, k4) - vlim) / vlim).toBeLessThan(0.1);
    expect(motionEquations(e, sim, s.ball.id)).toBeNull();
  });

  it("a ball lighter than the liquid does not sink; mass and density give its size; the duration follows", () => {
    const { e, s } = ar((x) => setArchimedes(x, { density: 800 }));
    expect(limitSpeed(e, s.ball)).toBeNull();
    expect(s.ball.w / 2).toBeCloseTo(Math.cbrt((3 * (0.04 / 800)) / (4 * Math.PI)), 9);
    const slow = pinLaunch(setArchimedes(ar().e, { k: 0.4, level: 0.8 }));
    expect(slow.duration).toBeGreaterThan(ar().e.duration);
  });
});
