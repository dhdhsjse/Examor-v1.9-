import { describe, expect, it } from "vitest";
import { BF, Sim } from "../engine";
import { ROADS, brakingTheory, carOf, fitView, pinLaunch, setCar, studyOf } from "../edit";
import { motionDefaults, motionEquations } from "../exporter";
import { READY_MADE } from "../presets";
import { SCENES } from "../scenes";
import type { Experiment } from "../types";

// 3AM: the car at constant speed and the braking car, studied as the others: O where the car starts, the road-safety lesson.

const g = 9.8;
const car = (key: string, patch: (e: Experiment) => Experiment = (e) => e) => {
  const e0 = READY_MADE.find((r) => r.key === key)!.build();
  e0.readyMade = key;
  const e = pinLaunch(patch(e0));
  const sim = new Sim(e);
  sim.runTo(e.duration);
  const s = carOf(e)!;
  return { e, sim, s, bi: sim.bodyIndex(s.car.id) };
};
const stopFrame = (sim: Sim, bi: number, from: number) => {
  for (let k = from; k < sim.n; k++) if (Math.hypot(sim.get(k, bi, BF.vx), sim.get(k, bi, BF.vy)) < 1e-6) return k;
  return -1;
};

describe("the car at constant speed", () => {
  it("a study with O at the car's start; equal distances v·τ in equal times; x = v·t, v constant", () => {
    const { e, sim, s, bi } = car("uniform-road");
    expect(studyOf(e)).toBe("uniform-road");
    expect([e.display.axes.x, e.display.axes.y]).toEqual([s.car.x, s.car.y]);
    expect(motionDefaults(e)).toEqual(["x", "v", "a", "Ec"]);
    const step = Math.round(e.display.tau / sim.dt);
    for (let k = 1; k * step < sim.n; k++) expect(sim.get(k * step, bi, BF.x) - sim.get((k - 1) * step, bi, BF.x)).toBeCloseTo(s.car.v0 * e.display.tau, 9);
    const eq = motionEquations(e, sim, s.car.id)!;
    expect(eq.x).toBe("x = 10·t");
    expect(eq.v).toBe("v = 10");
  });

  it("the speed set in the conditions; the view takes in the whole drive", () => {
    const { e, sim, bi } = car("uniform-road", (x) => setCar(x, { v0: 15 }));
    expect(sim.get(sim.n - 1, bi, BF.x)).toBeCloseTo(15 * e.duration, 6);
    const v = fitView(e, 1200, 700, 90, 324);
    const base = SCENES.outdoors.pxPerM;
    expect(v.zoom).toBeGreaterThan(0);
    // the start and the end of the drive are both inside the free part of the scene
    for (const x of [0, 15 * e.duration]) expect(Math.abs((x - v.cx) * base * v.zoom)).toBeLessThan(600);
  });
});

describe("the braking car", () => {
  it("d_R = v₀·t_R, then a = μ·g: d_F = v₀²/(2μg), d_A = d_R + d_F, it stops at t_R + v₀/(μg)", () => {
    const { e, sim, bi } = car("braking");
    expect(studyOf(e)).toBe("braking");
    const th = brakingTheory(e)!;
    expect(th.mu).toBe(ROADS.dry);
    const kB = sim.frameIndex(th.tR);
    expect(sim.get(kB, bi, BF.x)).toBeCloseTo(th.dR, 9);
    expect(sim.get(kB + 200, bi, BF.ax)).toBeCloseTo(-th.mu * g, 9);
    const kS = stopFrame(sim, bi, kB + 1);
    expect(Math.abs(kS * sim.dt - th.tStop)).toBeLessThan(2 * sim.dt);
    expect(sim.get(kS, bi, BF.x)).toBeCloseTo(th.dA, 3);
    expect(sim.get(kS, bi, BF.x) - sim.get(kB, bi, BF.x)).toBeCloseTo(th.dF, 3);
  });

  it("a wet road, a slower driver, a heavier car: the distances follow the lesson, the mass changes nothing; the run lasts until it stops", () => {
    const { e, sim, bi } = car("braking", (x) => setCar(x, { mu: ROADS.wet, tR: 1.5, v0: 90 / 3.6, mass: 2000 }));
    const th = brakingTheory(e)!;
    expect(th.dR).toBeCloseTo(25 * 1.5, 9);
    expect(th.dF).toBeCloseTo((25 * 25) / (2 * 0.4 * g), 9);
    expect(e.duration).toBeGreaterThan(th.tStop);
    const kS = stopFrame(sim, bi, sim.frameIndex(th.tR) + 1);
    expect(sim.get(kS, bi, BF.x)).toBeCloseTo(th.dA, 3);
    const light = car("braking", (x) => setCar(x, { mu: ROADS.wet, tR: 1.5, v0: 90 / 3.6, mass: 500 }));
    expect(light.sim.get(kS, light.bi, BF.x)).toBeCloseTo(sim.get(kS, bi, BF.x), 9);
  });
});
