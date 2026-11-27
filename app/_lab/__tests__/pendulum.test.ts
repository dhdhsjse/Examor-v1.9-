import { describe, expect, it } from "vitest";
import { BF, QTY_UNIT, Sim, pendulumAngle, quantity, axesFrame } from "../engine";
import { pendulumOf, pendulumState, pinLaunch, setPendulum, studyOf } from "../edit";
import { motionDefaults, motionEquations } from "../exporter";
import { READY_MADE } from "../presets";
import type { Experiment } from "../types";

// The pendulum studied as the projectile and the fall: O at the rest position, the pivot l above, its conditions set by hand.

const g = 9.8;
const pendulum = (patch: (e: Experiment) => Experiment = (e) => e) => {
  const e0 = READY_MADE.find((r) => r.key === "pendulum")!.build();
  e0.readyMade = "pendulum";
  const e = pinLaunch(patch(e0));
  const sim = new Sim(e);
  sim.runTo(e.duration);
  return { e, sim };
};
const zeros = (e: Experiment, sim: Sim) => {
  const p = pendulumOf(e)!;
  const th = (i: number) => pendulumAngle(e, p.body.id, sim.get(i, 0, BF.x), sim.get(i, 0, BF.y));
  const out: number[] = [];
  for (let i = 1; i < sim.n; i++) {
    const a = th(i - 1);
    const b = th(i);
    if ((a > 0 && b <= 0) || (a < 0 && b >= 0)) out.push((i - 1 + a / (a - b)) * sim.dt);
  }
  return out;
};

describe("the pendulum studied", () => {
  it("a study with O at the rest position and the pivot l above; no stop, the run as long as set", () => {
    const { e, sim } = pendulum();
    expect(studyOf(e)).toBe("pendulum");
    const p = pendulumOf(e)!;
    expect([p.support.x, p.support.y]).toEqual([0, 0.5]);
    expect(pendulumState(e)!.l).toBeCloseTo(0.5, 12);
    expect(pendulumState(e)!.th0).toBeCloseTo(20, 9);
    expect(e.stopOnLanding).toBeFalsy();
    expect(sim.t).toBeCloseTo(10, 6);
    // θ(0) = 20° in rad, as a quantity of the graphs
    expect(quantity(sim, e, axesFrame(e), 0, 0, "th")).toBeCloseTo((20 * Math.PI) / 180, 12);
    expect(QTY_UNIT.th).toBe("rad");
  });

  it("a longer rope, a small angle: T ≈ 2π√(l/g); the lowest point is O and Ep = 0 there", () => {
    const { e, sim } = pendulum((x) => setPendulum(x, 1.2, 5));
    const z = zeros(e, sim);
    const T = (2 * (z[z.length - 1] - z[0])) / (z.length - 1);
    const T0 = 2 * Math.PI * Math.sqrt(1.2 / g);
    const th = (5 * Math.PI) / 180;
    expect(Math.abs(T - T0 * (1 + th * th / 16)) / T0).toBeLessThan(0.001);
    // at the bottom (θ = 0) the ball is at O
    const i = Math.round(z[0] / sim.dt);
    expect(Math.abs(sim.get(i, 0, BF.x))).toBeLessThan(0.002);
    expect(Math.abs(sim.get(i, 0, BF.y))).toBeLessThan(1e-4);
  });

  it("dragging the ball sets l and θ₀ and the pendulum is put back with O at the rest position", () => {
    const { e } = pendulum((x) => ({ ...x, elements: x.elements.map((b) => (b.kind === "body" ? { ...b, x: 0.3, y: 0.1 } : b)) }));
    const p = pendulumOf(e)!;
    const st = pendulumState(e)!;
    // the ball 0.3 to the right and 0.4 under the pivot (0.5 − 0.1): l = 0.5, θ₀ = atan(0.3/0.4)
    expect(st.l).toBeCloseTo(0.5, 9);
    expect(st.th0).toBeCloseTo((Math.atan2(0.3, 0.4) * 180) / Math.PI, 9);
    expect(p.support.y).toBeCloseTo(st.l, 12);
  });

  it("let go without air: its equation θ ≈ θ₀·cos(ω₀·t); the graphs θ, Ec, Ep, Em; Em kept", () => {
    const { e, sim } = pendulum();
    const p = pendulumOf(e)!;
    expect(motionEquations(e, sim, p.body.id)).toEqual({ th: `θ ≈ 0.3491·cos(${(+Math.sqrt(g / 0.5).toPrecision(4)).toString()}·t)` });
    expect(motionDefaults(e)).toEqual(["th", "Ec", "Ep", "Em"]);
    const fr = axesFrame(e);
    const em0 = quantity(sim, e, fr, 0, 0, "Em");
    for (let i = 0; i < sim.n; i += 500) expect(quantity(sim, e, fr, i, 0, "Em")).toBeCloseTo(em0, 4);
  });

  it("with the air the swing dies down (and no equation)", () => {
    const { e, sim } = pendulum((x) => ({ ...x, air: { on: true, model: "linear", k: 0.05 } }));
    const p = pendulumOf(e)!;
    expect(motionEquations(e, sim, p.body.id)).toBeNull();
    const th = (i: number) => Math.abs(pendulumAngle(e, p.body.id, sim.get(i, 0, BF.x), sim.get(i, 0, BF.y)));
    let late = 0;
    for (let i = sim.n - 2000; i < sim.n; i++) late = Math.max(late, th(i));
    expect(late).toBeLessThan(0.5 * th(0));
  });
});
