import { describe, expect, it } from "vitest";
import { Sim, axesFrame, axesOf, quantity } from "../engine";
import { dragHandle, pinLaunch, setOrigin } from "../edit";
import { READY_MADE, blankExperiment, openReadyMade } from "../presets";
import type { Body, Experiment } from "../types";

// The origin O in a study is only a default: the user can put it elsewhere, every measure follows, and the study's own O
// comes back with one click.

const study = (key: string): Experiment => {
  const e = READY_MADE.find((r) => r.key === key)!.build();
  e.readyMade = key;
  return pinLaunch(e);
};

describe("the origin O in a study", () => {
  it("opens at the study's own O; put elsewhere it is kept apart, and the measures are taken from it", () => {
    const e0 = study("projectile");
    expect(e0.display.origin).toBeUndefined();
    const sim = new Sim(e0);
    sim.runTo(0.5, 1e6);
    const k = sim.frameIndex(0.5);
    const x0 = quantity(sim, e0, axesFrame(e0), k, 0, "x");
    const y0 = quantity(sim, e0, axesFrame(e0), k, 0, "y");
    const e = setOrigin(e0, { x: -2, y: -1 });
    expect(e.display.origin).toEqual({ x: -2, y: -1, angle: 0 });
    // the study's default stays where it was
    expect(e.display.axes.x).toBe(e0.display.axes.x);
    expect(axesOf(e).x).toBe(-2);
    expect(quantity(sim, e, axesFrame(e), k, 0, "x")).toBeCloseTo(x0 + 2, 9);
    expect(quantity(sim, e, axesFrame(e), k, 0, "y")).toBeCloseTo(y0 + 1, 9);
  });

  it("the study putting its object back does not move the user's O", () => {
    const e = setOrigin(study("projectile"), { x: 3, y: 4, angle: 30 });
    const moved = { ...e, elements: e.elements.map((x) => (x.kind === "body" ? ({ ...x, x: 1, y: 1 } as Body) : x)) };
    const back = pinLaunch(moved);
    expect(back.display.origin).toEqual({ x: 3, y: 4, angle: 30 });
  });

  it("dragged on the scene: O and the direction of the axes move; dropped back on the default it is the default again", () => {
    const e0 = study("fall");
    const e1 = dragHandle(e0, "axes", "o", { x: 5, y: -3 }, 0, 1e-3);
    expect(e1.display.origin).toMatchObject({ x: 5, y: -3 });
    const e2 = dragHandle(e1, "axes", "r", { x: 5, y: 7 }, 0, 1e-3);
    expect(e2.display.origin?.angle).toBe(90);
    const back = setOrigin(e2, { x: e0.display.axes.x, y: e0.display.axes.y, angle: e0.display.axes.angle });
    expect(back.display.origin).toBeUndefined();
  });

  it("outside a study the axes themselves move, as before", () => {
    const e = setOrigin(blankExperiment("bench"), { x: 0.2, y: 0.1 });
    expect(e.display.origin).toBeUndefined();
    expect(e.display.axes).toMatchObject({ on: true, x: 0.2, y: 0.1 });
  });
});

describe("axes and origin hidden at first", () => {
  it("every ready-made experiment opens with them hidden, and measures from the same O as when they are shown", () => {
    for (const r of READY_MADE) {
      const e = openReadyMade(r, "en");
      expect(e.display.axes.on).toBe(false);
      const shown = { ...e, display: { ...e.display, axes: { ...e.display.axes, on: true } } };
      expect(axesFrame(e)).toEqual(axesFrame(shown));
    }
  });
});
