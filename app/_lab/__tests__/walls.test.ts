import { describe, expect, it } from "vitest";
import { Sim, targetOutcome, wallOutcome } from "../engine";
import { READY_MADE, uid } from "../presets";
import type { Experiment, Target, Wall } from "../types";

// The projectile with a wall or a building in its way, against the trajectory y = x·tanα − g·x² / (2v₀²cos²α).
// The preset throws at v₀ = 20 m/s, α = 45°, g = 9.8: y = x − 0.0245·x², range 40.816 m.

const g = 9.8;
const yAt = (x: number) => x - (g * x * x) / (2 * 20 * 20 * 0.5);
const withWall = (w: Partial<Wall>): { e: Experiment; w: Wall } => {
  const e = READY_MADE.find((r) => r.key === "projectile")!.build();
  e.duration = 10;
  const wall: Wall = { id: uid("w"), kind: "wall", x: 20, y: 0, height: 3, side: "right", ...w };
  e.elements.push(wall);
  return { e, w: wall };
};
const run = (e: Experiment) => {
  const sim = new Sim(e);
  sim.runTo(10);
  return sim;
};

describe("projectile and walls", () => {
  it("goes over a wall lower than the trajectory: by y(x) − h, and lands at the usual range", () => {
    const { e, w } = withWall({ x: 20, height: 10 });
    const sim = run(e);
    const out = wallOutcome(sim, 0, w);
    expect(out.kind).toBe("over");
    if (out.kind === "over") expect(out.gap).toBeCloseTo(yAt(20) - 10, 4);
    expect(sim.impact!.on).not.toBe(w.id);
    expect(sim.impact!.x).toBeCloseTo((20 * 20) / g, 5);
  });

  it("hits a higher wall on its face at y(x), at t = x / (v₀cosα), and the run stops there", () => {
    const { e, w } = withWall({ x: 20, height: 11 });
    const sim = run(e);
    expect(sim.impact!.on).toBe(w.id);
    expect(sim.impact!.face).toBe("side");
    expect(sim.impact!.x).toBeCloseTo(20, 9);
    expect(sim.impact!.y).toBeCloseTo(yAt(20), 4);
    expect(sim.impact!.t).toBeCloseTo(20 / (20 * Math.SQRT1_2), 6);
    const out = wallOutcome(sim, 0, w);
    expect(out.kind).toBe("hits");
    if (out.kind === "hits") expect(out.under).toBeCloseTo(11 - yAt(20), 4);
    expect(sim.maxT).toBeLessThan(2);
  });

  it("lands on the roof of a building where y(x) = h", () => {
    const { e, w } = withWall({ x: 30, height: 5, thick: 20 });
    const sim = run(e);
    const xr = (1 + Math.sqrt(1 - 4 * 0.0245 * 5)) / (2 * 0.0245);
    expect(sim.impact!.on).toBe(w.id);
    expect(sim.impact!.face).toBe("top");
    expect(sim.impact!.x).toBeCloseTo(xr, 5);
    expect(sim.impact!.y).toBeCloseTo(5, 9);
    expect(wallOutcome(sim, 0, w).kind).toBe("onTop");
  });

  it("over a wide building the closest pass is at its far corner when the ball is coming down there", () => {
    const { e, w } = withWall({ x: 25, height: 4, thick: 10 });
    const sim = run(e);
    const out = wallOutcome(sim, 0, w);
    expect(out.kind).toBe("over");
    if (out.kind === "over") {
      expect(out.x).toBe(35);
      expect(out.gap).toBeCloseTo(yAt(35) - 4, 4);
    }
  });

  it("does not reach a wall beyond the range: lands that much before it", () => {
    const { e, w } = withWall({ x: 50, height: 3 });
    const sim = run(e);
    const out = wallOutcome(sim, 0, w);
    expect(out.kind).toBe("short");
    if (out.kind === "short") expect(out.short).toBeCloseTo(50 - (20 * 20) / g, 5);
  });

  const range = (20 * 20) / g;
  const target = (x: number, width: number, wall?: Partial<Wall>) => {
    const { e } = withWall(wall ?? { x: 500, height: 1 });
    const tg: Target = { id: uid("t"), kind: "target", x, y: 0, width };
    e.elements.push(tg);
    return targetOutcome(run(e), 0, tg);
  };

  it("a target zone: in it (and how far from its centre), short of it, past it", () => {
    const inside = target(range - 1, 3);
    expect(inside.kind).toBe("in");
    if (inside.kind === "in") expect(inside.off).toBeCloseTo(-0.5, 5);
    const short = target(range + 2, 3);
    expect(short.kind).toBe("short");
    if (short.kind === "short") expect(short.d).toBeCloseTo(2, 5);
    const long = target(range - 6, 3);
    expect(long.kind).toBe("long");
    if (long.kind === "long") expect(long.d).toBeCloseTo(3, 5);
  });

  it("a target behind a wall the ball hits: it does not come down on the ground", () => {
    expect(target(range - 1, 3, { x: 20, height: 11 }).kind).toBe("elsewhere");
  });
});
