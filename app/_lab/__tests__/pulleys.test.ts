import { describe, expect, it } from "vitest";
import { BF, Sim } from "../engine";
import { moveMany, placeTool } from "../edit";
import { followSurfaces } from "../links";
import { READY_MADE, blankExperiment, newBody } from "../presets";
import { hostOf } from "../pulleys";
import type { Element, Experiment, Pulley } from "../types";

// A pulley is held by what it is put near (the edge of a table, the top of an incline or of a wall, a support) and goes with
// it; anywhere else it is fixed in the air, and a rope over it works the same (Atwood's machine).

const empty = (elements: Element[] = []): Experiment => ({ ...blankExperiment("bench"), elements });
const table: Element = { id: "T", kind: "floor", x: -0.6, y: 0.3, length: 0.6, mu: 0, muS: 0 };
const pulleyOf = (e: Experiment) => e.elements.find((x): x is Pulley => x.kind === "pulley")!;
const tol = 0.02;

describe("what holds a pulley", () => {
  it("put near the edge of a table: just past the edge, its top ¾ r above the table, held by it", () => {
    const { exp } = placeTool(empty([table]), "pulley", { x: 0.03, y: 0.27 }, null, tol);
    const p = pulleyOf(exp);
    expect(p.mount).toEqual({ id: "T" });
    expect(p.x).toBeCloseTo(0 + 1.1 * p.r, 9);
    expect(p.y + p.r).toBeCloseTo(0.3 + 0.75 * p.r, 9);
    expect(hostOf(exp, p)!.at).toEqual({ x: 0, y: 0.3 });
  });

  it("put away from everything: fixed in the air where it was put", () => {
    const { exp } = placeTool(empty([table]), "pulley", { x: 0.5, y: 0.8 }, null, tol);
    const p = pulleyOf(exp);
    expect(p.mount).toBe("air");
    expect([p.x, p.y]).toEqual([0.5, 0.8]);
    expect(hostOf(exp, p)).toBeNull();
  });

  it("dragged off the table it is fixed in the air; dragged back to the edge it is held again", () => {
    const { exp } = placeTool(empty([table]), "pulley", { x: 0.03, y: 0.27 }, null, tol);
    const id = pulleyOf(exp).id;
    const away = moveMany(exp, [id], { x: 0.4, y: 0.4 }, tol);
    expect(pulleyOf(away).mount).toBe("air");
    const back = moveMany(away, [id], { x: -0.4, y: -0.4 }, tol);
    expect(pulleyOf(back).mount).toEqual({ id: "T" });
  });

  it("the table moved: the pulley held by it goes with it, one fixed in the air stays", () => {
    let exp = placeTool(empty([table]), "pulley", { x: 0.03, y: 0.27 }, null, tol).exp;
    exp = placeTool(exp, "pulley", { x: 0.5, y: 0.8 }, null, tol).exp;
    const [held, air] = exp.elements.filter((x): x is Pulley => x.kind === "pulley");
    const after = followSurfaces(exp, moveMany(exp, ["T"], { x: 0.2, y: -0.1 }, tol));
    const h2 = after.elements.find((x) => x.id === held.id) as Pulley;
    const a2 = after.elements.find((x) => x.id === air.id) as Pulley;
    expect(h2.x).toBeCloseTo(held.x + 0.2, 9);
    expect(h2.y).toBeCloseTo(held.y - 0.1, 9);
    expect(a2).toBe(air);
  });

  it("the table made longer: the pulley stays on its edge", () => {
    const exp = placeTool(empty([table]), "pulley", { x: 0.03, y: 0.27 }, null, tol).exp;
    const p = pulleyOf(exp);
    const longer = { ...exp, elements: exp.elements.map((e) => (e.id === "T" ? { ...e, length: 0.9 } : e)) };
    const q = pulleyOf(followSurfaces(exp, longer));
    expect(q.x).toBeCloseTo(p.x + 0.3, 9);
    expect(q.y).toBeCloseTo(p.y, 9);
  });

  it("the incline steeper: the pulley at its top goes up with the top", () => {
    const inc: Element = { id: "I", kind: "incline", x: 0, y: 0, base: 0.5, angle: 30, rising: "right", mu: 0, muS: 0 };
    const exp = placeTool(empty([inc]), "pulley", { x: 0.52, y: 0.29 }, null, tol).exp;
    const p = pulleyOf(exp);
    expect(p.mount).toEqual({ id: "I" });
    const top = (a: number) => 0.5 * Math.tan((a * Math.PI) / 180);
    const steep = followSurfaces(exp, { ...exp, elements: exp.elements.map((e) => (e.id === "I" ? { ...e, angle: 40 } : e)) });
    expect(pulleyOf(steep).y - p.y).toBeCloseTo(top(40) - top(30), 9);
  });

  it("a pulley saved before the choice existed (the block, the table and the pulley study) still goes with its table", () => {
    const exp = READY_MADE.find((r) => r.key === "table-pulley")!.build();
    const p = pulleyOf(exp);
    expect(p.mount).toBeUndefined();
    const t = exp.elements.find((e) => e.kind === "floor" && hostOf(exp, p)?.host.id === e.id)!;
    const q = pulleyOf(followSurfaces(exp, moveMany(exp, [t.id], { x: 0.1, y: 0 }, 0)));
    expect(q.x).toBeCloseTo(p.x + 0.1, 9);
  });
});

describe("a pulley fixed in the air", () => {
  it("Atwood's machine: a = (m₁ − m₂)·g/(m₁ + m₂), the heavier one goes down", () => {
    const p: Pulley = { id: "P", kind: "pulley", x: 0, y: 0.6, r: 0.025, mount: "air" };
    const a = { ...newBody("mass", -0.025, 0.2, "bench", "A"), id: "A", mass: 0.3 };
    const b = { ...newBody("mass", 0.025, 0.2, "bench", "B"), id: "B", mass: 0.2 };
    const rope: Element = { id: "R", kind: "rope", a: { id: "A", ox: 0, oy: 0 }, b: { id: "B", ox: 0, oy: 0 }, via: "P" };
    const e0 = empty([p, a, b, rope]);
    const exp: Experiment = { ...e0, air: { ...e0.air, on: false }, duration: 0.3 };
    const sim = new Sim(exp);
    sim.runTo(0.3);
    const k = sim.n - 1;
    const t = k * sim.dt;
    const acc = ((0.3 - 0.2) * exp.g) / 0.5;
    expect(sim.get(k, sim.bodyIndex("A"), BF.vy)).toBeCloseTo(-acc * t, 2);
    expect(sim.get(k, sim.bodyIndex("B"), BF.vy)).toBeCloseTo(acc * t, 2);
  });
});
