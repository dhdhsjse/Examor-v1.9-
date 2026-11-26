import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Sim } from "../engine";
import { placeTool } from "../edit";
import { blankExperiment } from "../presets";
import { SceneSvg, vecZoomFactor, vectorScales } from "../SceneSvg";
import type { Experiment } from "../types";

// Zoomed in on an object, its vectors grow with the picture (the teacher explains its forces close up): their length is the
// one their scale says (1 cm ↔ …) at the zoom of the scale, and the arrow of the legend grows with them.

function setup(zoom: number, vecZoom?: number, screen?: boolean): Experiment {
  const e0 = { ...blankExperiment("bench"), air: { on: false, model: "linear" as const, k: 0 } };
  const e = placeTool(e0, "body:block", { x: 0, y: 0.031 }, null, 0.01).exp;
  return { ...e, view: { ...e.view, zoom }, display: { ...e.display, vecZoom, vecLook: { ...e.display.vecLook, screen } } };
}

describe("the vectors when zooming", () => {
  it("zoomed ×2 from the zoom of the scale: twice as long, the scale (1 cm ↔ …) the same", () => {
    const a = setup(1, 1);
    const b = setup(2, 1);
    const sa = vectorScales(a, new Sim(a), 0);
    const sb = vectorScales(b, new Sim(b), 0);
    expect(vecZoomFactor(b)).toBe(2);
    expect(sb.pxPerN).toBeCloseTo(2 * sa.pxPerN, 9);
    expect(sb.pxPerV).toBeCloseTo(2 * sa.pxPerV, 9);
    expect(sb.pxPerA).toBeCloseTo(2 * sa.pxPerA, 9);
    expect(sb.perCm).toEqual(sa.perCm);
  });

  it("no zoom of the scale yet (an experiment saved before), or the old way asked: the same length on the screen", () => {
    expect(vecZoomFactor(setup(3))).toBe(1);
    expect(vecZoomFactor(setup(3, 1, true))).toBe(1);
  });

  it("the legend: “1 cm ↔ …” at the zoom of the scale; zoomed, its arrow grows and stands for the same value", () => {
    const at = (e: Experiment) => renderToStaticMarkup(<SceneSvg exp={e} sim={new Sim(e)} frame={0} W={900} H={600} dark={false} selected={[]} issues={[]} />);
    const per = vectorScales(setup(1, 1), new Sim(setup(1, 1)), 0).perCm.force;
    expect(at(setup(1, 1))).toMatch(/1 cm ↔ [^<]*N/);
    const zoomed = at(setup(2, 1));
    expect(zoomed).not.toMatch(/1 cm ↔/);
    expect(zoomed).toMatch(/↔ [^<]*N/);
    expect(per).toBeGreaterThan(0);
  });
});
