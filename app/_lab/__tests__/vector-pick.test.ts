import { describe, expect, it } from "vitest";
import { Sim } from "../engine";
import { placeTool } from "../edit";
import { blankExperiment } from "../presets";
import type { Body } from "../types";
import { parseVecId, removeVec, vecId, vecNow } from "../vectors";

// A vector picked on the scene: its id, its value at the frame shown, and Delete (hide it on its object).

describe("picking a vector", () => {
  it("id round trip, the weight and the reaction of a block on the bench, hiding one", () => {
    expect(parseVecId(vecId("b1", "tension", 2))).toEqual({ body: "b1", kind: "tension", n: 2 });
    expect(parseVecId("f1")).toBeNull();
    const e = blankExperiment("bench");
    const r = placeTool(e, "body:block", { x: 0, y: 0.05 }, null, 0.05);
    const b = r.exp.elements.find((x) => x.id === r.select?.[0]) as Body;
    const exp = { ...r.exp, duration: 0.5 };
    const sim = new Sim(exp);
    sim.runTo(0.5);
    const P = vecNow(exp, sim, 10, { body: b.id, kind: "weight", n: 1 })!;
    expect(P.acts).toBe(true);
    expect(P.x).toBeCloseTo(0, 12);
    expect(P.y).toBeCloseTo(-b.mass * exp.g, 9);
    const R = vecNow(exp, sim, 10, { body: b.id, kind: "reaction", n: 1 })!;
    expect(R.y).toBeCloseTo(b.mass * exp.g, 9);
    expect(R.src).toBe(e.elements[0].id); // the bench it stands on
    const v = vecNow(exp, sim, 10, { body: b.id, kind: "velocity", n: 1 })!;
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(0, 9);
    const hidden = removeVec(exp, P);
    expect((hidden.elements.find((x) => x.id === b.id) as Body).show.weight).toBe(false);
    expect((hidden.elements.find((x) => x.id === b.id) as Body).show.reaction).toBe(b.show.reaction);
  });
});
