import { describe, expect, it } from "vitest";
import { BF, Sim } from "../engine";
import { dragHandle, moveMany, removeElements, withGroups } from "../edit";
import { halfH, inclineTop, onSegment, surfaces } from "../geom";
import { followSurfaces, jointsOf, keepJoined, linkSurfaces, regroupTracks, surfaceEnds, unlinkSurface, withGroupsNotTracks } from "../links";
import { blankExperiment, newBody } from "../presets";
import type { Body, Element, Experiment, Floor, Incline } from "../types";

// Surfaces linked into one track: ends snapped together, moved together, joints kept when one changes, and an object goes
// from one to the next with its speed.

const g = 9.8;
const world = (els: Element[], duration = 2): Experiment => ({ ...blankExperiment("bench"), elements: els, duration });
const floor = (id: string, x: number, y: number, length: number, group?: string): Floor => ({ id, kind: "floor", x, y, length, mu: 0, muS: 0, group });
const point = (x: number, y: number, v0: number, v0Angle = 0): Body => ({ ...newBody("ball", x, y, "bench"), id: "b1", point: true, mass: 0.2, v0, v0Angle });
const run = (exp: Experiment) => {
  const sim = new Sim(exp);
  sim.runTo(exp.duration, 1e8);
  return sim;
};
const get = (exp: Experiment, id: string) => exp.elements.find((e) => e.id === id)!;

describe("surfaces linked together", () => {
  it("floor → incline (foot on the floor's end): the object climbs it with its speed, up to v²/(2g)", () => {
    const inc: Incline = { id: "i1", kind: "incline", x: 0, y: 0, base: 1, angle: 30, rising: "right", mu: 0, muS: 0 };
    const v0 = 2;
    const sim = run(world([floor("f1", -1, 0, 1), inc, point(-0.5, 0, v0)], 1.2));
    let top = 0;
    for (let i = 0; i < sim.n; i++) top = Math.max(top, sim.get(i, 0, BF.y));
    expect(top).toBeCloseTo((v0 * v0) / (2 * g), 3);
  });

  it("incline → flat at its top: it goes on along the flat with v² = v₀² − 2gh instead of flying off and stopping", () => {
    const inc: Incline = { id: "i1", kind: "incline", x: 0, y: 0, base: 0.4, angle: 20, rising: "right", mu: 0, muS: 0 };
    const [, top] = inclineTop(inc);
    const v0 = 3;
    const sim = run(world([floor("f1", -1, 0, 1), inc, floor("f2", top.x, top.y, 2), point(-0.5, 0, v0)], 0.8));
    const last = sim.n - 1;
    expect(sim.get(last, 0, BF.c)).toBe(2); // on the upper flat
    expect(sim.get(last, 0, BF.y)).toBeCloseTo(top.y, 9);
    expect(Math.hypot(sim.get(last, 0, BF.vx), sim.get(last, 0, BF.vy))).toBeCloseTo(Math.sqrt(v0 * v0 - 2 * g * top.y), 3);
  });

  it("dragging a surface: its end snaps onto another surface's end and the two are linked (one group)", () => {
    const e = world([floor("f1", -1, 0, 1), floor("f2", 0.5, 0.3, 0.6)]);
    // f2's left end brought 1 cm away from f1's right end (0, 0)
    const out = moveMany(e, ["f2"], { x: -0.5 + 0.007, y: -0.3 - 0.004 }, 0.05);
    const f2 = get(out, "f2") as Floor;
    expect(f2.x).toBeCloseTo(0, 12);
    expect(f2.y).toBeCloseTo(0, 12);
    const j = jointsOf(out);
    expect(j).toHaveLength(1);
    expect(j[0].linked).toBe(true);
    // far away: no snap, no link
    const far = moveMany(e, ["f2"], { x: -0.3, y: 0 }, 0.05);
    expect(jointsOf(far)).toHaveLength(0);
    expect(get(far, "f2").group).toBeUndefined();
    // the whole track moves together afterwards
    const moved = moveMany(out, withGroups(out, ["f1"]), { x: 0.2, y: 0.1 }, 0);
    expect((get(moved, "f2") as Floor).x).toBeCloseTo(0.2, 12);
  });

  it("changing a linked surface keeps the joints: a steeper incline lifts the flat at its top", () => {
    const inc: Incline = { id: "i1", kind: "incline", x: 0, y: 0, base: 0.4, angle: 20, rising: "right", mu: 0, muS: 0, group: "g1" };
    const [, top] = inclineTop(inc);
    const e = world([floor("f1", -1, 0, 1, "g1"), inc, floor("f2", top.x, top.y, 1, "g1")]);
    const steeper = keepJoined(e, dragHandle(e, "i1", "top", { x: 0.4, y: 0.3 }, 0.01, 0.01));
    const [, top2] = inclineTop(get(steeper, "i1") as Incline);
    expect(top2.y).toBeGreaterThan(top.y);
    const f2 = get(steeper, "f2") as Floor;
    expect(f2.x).toBeCloseTo(top2.x, 12);
    expect(f2.y).toBeCloseTo(top2.y, 12);
    // the bench at the foot did not move
    expect((get(steeper, "f1") as Floor).x).toBe(-1);
  });

  it("Link the surfaces: puts them end to end in the order picked; Unlink and deleting a middle piece split the track", () => {
    const e = world([floor("f1", -1, 0, 1), { id: "c1", kind: "curve", shape: "quarter", x: 0.8, y: 0.9, r: 0.3, turn: 180, inside: true, mu: 0, muS: 0 }, floor("f3", 2, 1, 0.5)]);
    const linked = linkSurfaces(e, ["f1", "c1", "f3"]);
    const joints = jointsOf(linked);
    expect(joints).toHaveLength(2);
    expect(joints.every((j) => j.linked)).toBe(true);
    // a piece of a track is picked alone
    expect(withGroupsNotTracks(linked, ["c1"], withGroups)).toEqual(["c1"]);
    const un = unlinkSurface(linked, "f3");
    expect(get(un, "f3").group).toBeUndefined();
    expect(get(un, "f1").group).toBe(get(un, "c1").group);
    const g0 = get(linked, "c1").group;
    const cut = regroupTracks(removeElements(linked, ["c1"]), [g0]);
    expect(get(cut, "f1").group).toBeUndefined();
    expect(get(cut, "f3").group).toBeUndefined();
    // ends of every kind of surface
    expect(surfaceEnds(get(linked, "c1"))).toHaveLength(2);
  });

  it("objects resting on surfaces go with them: a track moved, an incline made steeper; others stay", () => {
    const inc: Incline = { id: "i1", kind: "incline", x: 0, y: 0.2, base: 0.4, angle: 20, rising: "right", mu: 0, muS: 0, group: "g1" };
    const [, top] = inclineTop(inc);
    const base = world([floor("G", -3, 0, 6), floor("f1", -1, 0.2, 1, "g1"), inc, floor("f2", top.x, top.y, 1, "g1")]);
    const block = newBody("block", 0, 0, "bench");
    // a block on the bench part of the track, one on the incline, one on the ground
    const segs = surfaces(base.elements);
    const put = (b: Body, id: string, along: number): Body => {
      const sg = segs.find((x) => x.id === id)!;
      const f = onSegment(sg.a, halfH(b), sg);
      const p = { x: sg.a.x + f.t.x * along + f.n.x * halfH(b), y: sg.a.y + f.t.y * along + f.n.y * halfH(b) };
      return { ...b, x: p.x, y: p.y };
    };
    const onBench = { ...put(block, "f1", 0.5), id: "B1" };
    const onSlope = { ...put(block, "i1", 0.2), id: "B2" };
    const onGround = { ...put(block, "G", 2), id: "B3" };
    const e = { ...base, elements: [...base.elements, onBench, onSlope, onGround] };
    // the whole track lifted by 10 cm
    const lifted = followSurfaces(e, moveMany(e, withGroups(e, ["f1"]), { x: 0, y: 0.1 }, 0));
    expect((get(lifted, "B1") as Body).y).toBeCloseTo(onBench.y + 0.1, 12);
    expect((get(lifted, "B2") as Body).y).toBeCloseTo(onSlope.y + 0.1, 12);
    expect((get(lifted, "B3") as Body).y).toBe(onGround.y);
    // the incline made steeper: the block on it stays on it, at the same distance along the slope
    const steep = followSurfaces(e, dragHandle(e, "i1", "top", { x: 0.4, y: 0.5 }, 0.01, 0.01));
    const b2 = get(steep, "B2") as Body;
    const sg = surfaces(steep.elements).find((x) => x.id === "i1")!;
    const f = onSegment({ x: b2.x, y: b2.y }, halfH(b2), sg);
    expect(f.gap).toBeCloseTo(0, 9);
    expect(f.along).toBeCloseTo(0.2, 9);
    // an object dragged itself goes where it is put
    const dragged = followSurfaces(e, moveMany(e, ["B1"], { x: 0, y: 0.3 }, 0));
    expect((get(dragged, "B1") as Body).y).toBeCloseTo(onBench.y + 0.3, 12);
  });
});
