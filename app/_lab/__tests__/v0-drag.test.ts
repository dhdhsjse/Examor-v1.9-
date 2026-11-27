import { describe, expect, it } from "vitest";
import { Sim } from "../engine";
import { placeTool } from "../edit";
import { blankExperiment } from "../presets";
import { TYPICAL_SPEED, vectorScales } from "../SceneSvg";
import type { SceneKind } from "../types";

// v⃗₀ is drawn by its tip from a body at rest: before Play nothing moves (no speed recorded, every v0 at 0), so the velocity
// scale is that of a speed typical of the scene, not 1 cm ↔ 10⁻⁹ m/s (a drag of a few centimetres then gave v0 = 0).

const CM = 96 / 2.54;

describe("drawing v⃗₀ from a body at rest", () => {
  for (const scene of ["bench", "airtable", "outdoors", "space"] as SceneKind[])
    it(scene, () => {
      const e0 = blankExperiment(scene);
      const tool = scene === "airtable" ? "body:puck" : "body:ball";
      const { exp } = placeTool(e0, tool, { x: 0, y: 1 }, null, 0);
      const sim = new Sim(exp);
      expect(sim.vmax).toBe(0);
      const sc = vectorScales(exp, sim, 0);
      // a drag of 3 cm on the screen gives a speed of the scene's order, not 0
      const v = (3 * CM) / sc.pxPerV0;
      expect(v).toBeGreaterThan(TYPICAL_SPEED[scene] / 4);
      expect(v).toBeLessThan(TYPICAL_SPEED[scene] * 4);
    });
});
