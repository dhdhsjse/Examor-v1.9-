import { describe, expect, it } from "vitest";
import { Sim, axesFrame, quantity } from "../engine";
import { STUDIES, pinLaunch } from "../edit";
import { READY_MADE } from "../presets";

// The axes and the origin can be hidden in every studied experiment: they stay hidden, and O still gives every measure.

describe("axes hidden", () => {
  for (const key of STUDIES)
    it(key, () => {
      const e0 = READY_MADE.find((r) => r.key === key)!.build();
      e0.readyMade = key;
      const shown = pinLaunch(e0);
      const hidden = pinLaunch({ ...shown, display: { ...shown.display, axes: { ...shown.display.axes, on: false } } });
      expect(hidden.display.axes.on).toBe(false);
      expect(axesFrame(hidden).origin).toEqual(axesFrame(shown).origin);
      const sim = new Sim(shown);
      sim.runTo(Math.min(shown.duration, 1));
      const i = sim.n - 1;
      for (const q of ["x", "y", "Ep"] as const) expect(quantity(sim, hidden, axesFrame(hidden), i, 0, q)).toBeCloseTo(quantity(sim, shown, axesFrame(shown), i, 0, q), 9);
    });
});
