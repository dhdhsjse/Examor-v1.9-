import { describe, expect, it } from "vitest";
import { BF, Sim } from "../engine";
import { READY_MADE, blankExperiment, newBody } from "../presets";
import type { Body, Element } from "../types";

const g = 9.8;
const build = (key: string) => READY_MADE.find((r) => r.key === key)!.build();
const at = (sim: Sim, t: number, b: number, f: number) => sim.get(sim.frameIndex(t), b, f);

describe("Lab engine: collisions, brakes, timed forces", () => {
  it("two equal pucks in an elastic collision swap their velocities", () => {
    const e = build("collision-airtable");
    const sim = new Sim(e);
    sim.runTo(2.5);
    expect(at(sim, 2.4, 0, BF.vx)).toBeCloseTo(0, 6);
    expect(at(sim, 2.4, 1, BF.vx)).toBeCloseTo(0.4, 6);
    expect(sim.impacts).toHaveLength(1);
  });

  it("with bounces off they go on together and momentum is kept", () => {
    const e = build("collision-airtable");
    e.bounce.on = false;
    (e.elements.filter((x) => x.kind === "body")[1] as Body).mass = 0.3;
    const sim = new Sim(e);
    sim.runTo(2.5);
    const v = (0.1 * 0.4) / (0.1 + 0.3);
    expect(at(sim, 2.4, 0, BF.vx)).toBeCloseTo(v, 6);
    expect(at(sim, 2.4, 1, BF.vx)).toBeCloseTo(v, 6);
  });

  it("braking car: reaction distance v·t, then v²/(2μg)", () => {
    const e = build("braking");
    const sim = new Sim(e);
    sim.runTo(6);
    expect(at(sim, 0.99, 0, BF.vx)).toBeCloseTo(20, 6);
    const x0 = (e.elements.find((x) => x.kind === "body") as Body).x;
    const mu = (e.elements.find((x) => x.kind === "floor") as { mu: number }).mu;
    expect(at(sim, 6, 0, BF.x) - x0).toBeCloseTo(20 * 1 + (20 * 20) / (2 * mu * g), 4);
    expect(at(sim, 6, 0, BF.vx)).toBe(0);
  });

  it("a car at constant speed keeps it (no friction while rolling)", () => {
    const e = build("uniform-road");
    const sim = new Sim(e);
    sim.runTo(5);
    expect(at(sim, 5, 0, BF.vx)).toBeCloseTo((e.elements.find((x) => x.kind === "body") as Body).v0, 9);
  });

  it("a push that lasts 0.5 s: uniform acceleration, then constant speed", () => {
    const e = blankExperiment("airtable");
    const p = newBody("puck", 0, 0, "airtable");
    e.elements.push(p, { id: "F1", kind: "force", body: p.id, label: "F", F: 0.2, angle: 0, from: 0, until: 0.5 });
    const sim = new Sim(e);
    sim.runTo(2);
    expect(at(sim, 0.25, 0, BF.ax)).toBeCloseTo(2, 6);
    expect(at(sim, 1.5, 0, BF.vx)).toBeCloseTo(1, 6);
    expect(at(sim, 1.5, 0, BF.ax)).toBe(0);
  });

  it("a mass hanging from a spring at its equilibrium stays there: T = P", () => {
    const e = build("hanging-equilibrium");
    const sim = new Sim(e);
    sim.runTo(2);
    const y0 = (e.elements.find((x) => x.kind === "body") as Body).y;
    expect(at(sim, 2, 0, BF.y)).toBeCloseTo(y0, 6);
    const f = sim.forcesAt(sim.frameIndex(2))[0];
    expect(f.find((x) => x.kind === "tension")!.y).toBeCloseTo(0.2 * g, 6);
  });

  it("friction holds the pulled block, then lets it go when F is raised live", () => {
    const e = build("friction-pull");
    const force = e.elements.find((x) => x.kind === "force") as Extract<Element, { kind: "force" }>;
    e.changes = [{ t: 1, target: force.id, prop: "F", from: 1, to: 2 }];
    const sim = new Sim(e);
    sim.runTo(2);
    expect(at(sim, 0.9, 0, BF.vx)).toBe(0);
    expect(sim.forcesAt(sim.frameIndex(0.5))[0].find((x) => x.kind === "friction")!.x).toBeCloseTo(-1, 6);
    expect(at(sim, 2, 0, BF.vx)).toBeCloseTo(((2 - 0.2 * 0.5 * g) / 0.5) * 1, 2);
  });
});

describe("projectile: launch point and axes held at O", () => {
  it("puts the thrown object and the axes back at (0, 0) whatever moved them", async () => {
    const { pinLaunch } = await import("../edit");
    const { READY_MADE } = await import("../presets");
    const e = READY_MADE.find((r) => r.key === "projectile")!.build();
    e.readyMade = "projectile";
    const moved = { ...e, elements: e.elements.map((x) => (x.kind === "body" ? { ...x, x: 4, y: 2 } : x)), display: { ...e.display, axes: { on: true, x: 3, y: 1, angle: 20 } } };
    const p = pinLaunch(moved);
    const b = p.elements.find((x) => x.kind === "body")!;
    expect([b.x, b.y]).toEqual([0, 0]);
    expect(p.display.axes).toEqual({ on: true, x: 0, y: 0, angle: 0 });
    // nothing to put back: the same experiment
    expect(pinLaunch(p)).toBe(p);
    // other experiments are left alone
    const free = { ...moved, readyMade: undefined };
    expect(pinLaunch(free)).toBe(free);
  });
});
