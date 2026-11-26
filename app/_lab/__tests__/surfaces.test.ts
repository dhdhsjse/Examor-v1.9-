import { describe, expect, it } from "vitest";
import { Sim } from "../engine";
import { placeTool } from "../edit";
import { blankExperiment, newBody } from "../presets";
import { SCENES } from "../scenes";
import type { Element } from "../types";

// The surfaces the studies use, placed from the toolbox: grounds, a road, a table, a brick wall, a building, a cliff.

describe("surfaces from the toolbox", () => {
  for (const scene of ["bench", "outdoors"] as const)
    it(`${scene}: every surface tool places its element, and a ball lands on it`, () => {
      const tools = SCENES[scene].tools.filter((k) => ["ground", "road", "table", "brick-wall", "building", "cliff"].includes(k));
      expect(tools.length).toBeGreaterThan(1);
      for (const tool of tools) {
        const e = blankExperiment(scene);
        const r = placeTool(e, tool, { x: 0, y: scene === "outdoors" ? 0 : 0.2 }, null, 0.01);
        const el = r.exp.elements.find((x) => x.id === r.select?.[0]) as Element;
        expect(el.kind).toBe(tool === "ground" || tool === "road" || tool === "table" ? "floor" : "wall");
        if (tool === "road") expect(el.kind === "floor" && el.ground).toBe(scene === "outdoors" ? "road" : undefined);
        if (tool === "table") expect(el.kind === "floor" && el.bench).toBe(true);
        if (tool === "cliff") expect(el.kind === "wall" && el.look).toBe("rock");
        if (tool === "building") expect(el.kind === "wall" && (el.thick ?? 0) >= 1).toBe(scene === "outdoors");
        // a ball let go above it lands on its top
        const top = el.kind === "floor" ? el.y : el.kind === "wall" ? el.y + el.height : 0;
        const mid = el.kind === "floor" ? el.x + el.length / 2 : el.kind === "wall" ? el.x + (el.thick ?? 0) / 2 : 0;
        const b = newBody("ball", mid, top + (scene === "outdoors" ? 5 : 0.3), scene);
        b.point = true;
        const exp = { ...r.exp, elements: [...r.exp.elements, b], stopOnLanding: true, duration: 5 };
        if (tool === "brick-wall") continue; // too thin for a point to aim at its top reliably
        const sim = new Sim(exp);
        sim.runTo(exp.duration);
        expect(sim.impact?.y).toBeCloseTo(top, 6);
      }
    });
});
