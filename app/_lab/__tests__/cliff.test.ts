import { describe, expect, it } from "vitest";
import { Sim } from "../engine";
import { launchFrom, setLaunch, type LaunchFrom } from "../edit";
import { READY_MADE } from "../presets";
import type { Body } from "../types";

// The projectile thrown from a table or a cliff h high, O at the launch point and the ground at y = −h:
// t = (v₀sinα + √(v₀²sin²α + 2gh)) / g, x = v₀cosα·t.

const g = 9.8;
const throwFrom = (from: LaunchFrom, h: number, v0: number, angle: number) => {
  let e = READY_MADE.find((r) => r.key === "projectile")!.build();
  e.readyMade = "projectile";
  const b = e.elements.find((x): x is Body => x.kind === "body")!;
  b.v0 = v0;
  b.v0Angle = angle;
  e.duration = 20;
  e = setLaunch(e, from, h);
  const sim = new Sim(e);
  sim.runTo(20);
  return { e, sim };
};
const theory = (h: number, v0: number, angle: number) => {
  const a = (angle * Math.PI) / 180;
  const t = (v0 * Math.sin(a) + Math.sqrt((v0 * Math.sin(a)) ** 2 + 2 * g * h)) / g;
  return { t, x: v0 * Math.cos(a) * t };
};

describe("projectile thrown from a height", () => {
  it("from a cliff 20 m high at 45°: lands on the ground at y = −h, at the time and distance of the formula", () => {
    const { e, sim } = throwFrom("cliff", 20, 20, 45);
    expect(launchFrom(e)).toEqual({ from: "cliff", h: 20 });
    const th = theory(20, 20, 45);
    expect(sim.impact!.y).toBeCloseTo(-20, 9);
    expect(sim.impact!.t).toBeCloseTo(th.t, 6);
    expect(sim.impact!.x).toBeCloseTo(th.x, 5);
  });

  it("straight across from a table 1 m high: t = √(2h/g), x = v₀·t", () => {
    const { sim } = throwFrom("table", 1, 3, 0);
    expect(sim.impact!.t).toBeCloseTo(Math.sqrt(2 / g), 6);
    expect(sim.impact!.x).toBeCloseTo(3 * Math.sqrt(2 / g), 5);
  });

  it("thrown downwards from the cliff: it starts in the air, not along the cliff top", () => {
    const { sim } = throwFrom("cliff", 20, 10, -30);
    const th = theory(20, 10, -30);
    expect(sim.impact!.t).toBeCloseTo(th.t, 6);
    expect(sim.impact!.x).toBeCloseTo(th.x, 5);
  });

  it("thrown backwards it comes down on the cliff top, at the launch level", () => {
    const { e, sim } = throwFrom("cliff", 20, 5, 135);
    const cliff = e.elements.find((x) => x.kind === "wall" && x.launch)!;
    expect(sim.impact!.on).toBe(cliff.id);
    expect(sim.impact!.y).toBeCloseTo(0, 9);
    expect(sim.impact!.x).toBeCloseTo(-(5 * 5) / g, 5);
  });

  it("back to the ground: the support goes and the ground comes back to y = 0", () => {
    const { e } = throwFrom("cliff", 20, 20, 45);
    const back = setLaunch(e, "ground", 0);
    expect(launchFrom(back)).toEqual({ from: "ground", h: 0 });
    expect(back.elements.some((x) => (x.kind === "wall" || x.kind === "floor") && x.launch)).toBe(false);
  });
});
