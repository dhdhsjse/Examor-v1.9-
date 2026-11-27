import { describe, expect, it } from "vitest";
import { BF, Sim } from "../engine";
import { pinLaunch, setTablePulley, studyOf, tablePulleyOf, tablePulleyState } from "../edit";
import { motionDefaults } from "../exporter";
import { READY_MADE } from "../presets";
import type { Experiment } from "../types";

// The block pulled by a hanging mass, studied as the others: O at the block's start, the two phases against the textbook.

const g = 9.8;
const tp = (patch: (e: Experiment) => Experiment = (e) => e) => {
  const e0 = READY_MADE.find((r) => r.key === "table-pulley")!.build();
  e0.readyMade = "table-pulley";
  const e = pinLaunch(patch(e0));
  const sim = new Sim(e);
  sim.runTo(e.duration);
  const s = tablePulleyOf(e)!;
  return { e, sim, s, bi: sim.bodyIndex(s.block.id), hi: sim.bodyIndex(s.hanging.id) };
};
const speed = (sim: Sim, bi: number, i: number) => Math.hypot(sim.get(i, bi, BF.vx), sim.get(i, bi, BF.vy));

describe("the block pulled by a hanging mass", () => {
  it("a study with O at the block's start; graphs x, v, a, Ec", () => {
    const { e, s } = tp();
    expect(studyOf(e)).toBe("table-pulley");
    expect([e.display.axes.x, e.display.axes.y]).toEqual([s.block.x, s.block.y]);
    expect(motionDefaults(e)).toEqual(["x", "v", "a", "Ec"]);
    const st = tablePulleyState(e)!;
    expect(st.h).toBeCloseTo(0.225, 9);
  });

  it("first a = (m′g − μmg)/(m + m′) and T = m′(g − a); the mass reaches the floor at √(2h/a); then a = −μg until it stops", () => {
    const { e, sim, s, bi, hi } = tp();
    const m = s.block.mass;
    const m2 = s.hanging.mass;
    const mu = s.table.mu;
    const a = (m2 * g - mu * m * g) / (m + m2);
    const k = sim.frameIndex(0.3);
    expect(sim.get(k, bi, BF.ax)).toBeCloseTo(a, 9);
    expect(sim.tension(k, sim.ropeIndex(s.rope.id))).toBeCloseTo(m2 * (g - a), 6);
    let k1 = -1;
    for (let i = 1; i < sim.n; i++)
      if (sim.get(i, hi, BF.c) >= 0) {
        k1 = i;
        break;
      }
    const h = tablePulleyState(e)!.h!;
    const t1 = Math.sqrt((2 * h) / a);
    expect(Math.abs(k1 * sim.dt - t1)).toBeLessThan(3 * sim.dt);
    const k2 = k1 + 50;
    expect(sim.get(k2, bi, BF.ax)).toBeCloseTo(-mu * g, 6);
    let kStop = -1;
    for (let i = k1 + 1; i < sim.n; i++)
      if (speed(sim, bi, i) < 1e-6) {
        kStop = i;
        break;
      }
    const v1 = a * t1;
    expect(Math.abs(kStop * sim.dt - (t1 + v1 / (mu * g)))).toBeLessThan(0.01);
    expect(sim.get(kStop, bi, BF.x) - sim.get(0, bi, BF.x)).toBeCloseTo(h + (v1 * v1) / (2 * mu * g), 2);
  });

  it("a hanging mass too light for the friction at rest: nothing moves", () => {
    const { sim, bi } = tp((x) => ({ ...x, elements: x.elements.map((b) => (b.kind === "body" && b.shape === "mass" ? { ...b, mass: 0.05 } : b)) }));
    // m′g = 0.49 N ≤ μs·m·g = 0.15 × 0.4 × 9.8 = 0.588 N
    for (let i = 0; i < sim.n; i += 100) expect(speed(sim, bi, i)).toBeLessThan(1e-9);
  });

  it("the block d from the pulley, the hanging mass h above the floor; O moves with the block's start", () => {
    const { e, s } = tp((x) => setTablePulley(x, 0.4, 0.15));
    const st = tablePulleyState(e)!;
    expect(st.d).toBeCloseTo(0.4, 9);
    expect(st.h).toBeCloseTo(0.15, 9);
    expect([e.display.axes.x, e.display.axes.y]).toEqual([s.block.x, s.block.y]);
  });
});
