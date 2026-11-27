import { describe, expect, it } from "vitest";
import { Sim } from "../engine";
import { motionEquations, motionPicture } from "../exporter";
import { READY_MADE } from "../presets";
import type { LabWindow } from "../types";

// The four graphs x, y, vx, vy against t: their equations and the picture exported for a sheet.

const throwAt45 = (air = false) => {
  const e = READY_MADE.find((r) => r.key === "projectile")!.build();
  e.air.on = air;
  const sim = new Sim(e);
  sim.runTo(10);
  const ball = e.elements.find((x) => x.kind === "body")!;
  return { e, sim, ball };
};
const win: LabWindow = { id: "w", type: "motion", x: 0, y: 0, w: 640, h: 480 };

describe("motion graphs", () => {
  it("the equations of a throw without air, written as an exam writes them", () => {
    const { e, sim, ball } = throwAt45();
    const eq = motionEquations(e, sim, ball.id)!;
    expect([eq.x, eq.y, eq.vx, eq.vy]).toEqual(["x = 14.14·t", "y = −4.9·t² + 14.14·t", "vₓ = 14.14", "vᵧ = −9.8·t + 14.14"]);
    // a projectile turns back: no straight line for its speed
    expect(eq.v).toBeUndefined();
  });

  it("no equations when the air slows the ball (the acceleration changes)", () => {
    const { e, sim, ball } = throwAt45(true);
    expect(motionEquations(e, sim, ball.id)).toBeNull();
  });

  it("the picture: four graph papers two by two, each named, with its equation", () => {
    const { e, sim } = throwAt45();
    const pic = motionPicture(e, sim, sim.n - 1, win, false)!;
    expect(pic.w).toBeGreaterThan(400);
    expect((pic.svg.match(/<svg /g) ?? []).length).toBe(5);
    for (const s of ["x (m)", "y (m)", "vₓ (m/s)", "vᵧ (m/s)", "y = −4.9·t² + 14.14·t"]) expect(pic.svg).toContain(s);
    // the equations can be left out (Σ off in the window)
    expect(motionPicture(e, sim, sim.n - 1, { ...win, fit: false }, false)!.svg).not.toContain("14.14·t");
  });
});
