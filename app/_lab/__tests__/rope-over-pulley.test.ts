import { describe, expect, it } from "vitest";
import { BF, Sim } from "../engine";
import { connectClick, placeTool, type ConnectState } from "../edit";
import { endPoint, inclineTop } from "../geom";
import { blankExperiment } from "../presets";
import type { Body, Element, Experiment, Pulley, Rope } from "../types";

// A rope put over a pulley with the rope tool, the objects tied the way the textbook draws them: the block on the table by its
// face, the rope parallel to the table; the hanging mass under the side of the pulley, the rope vertical. Then the motion is
// the textbook's, whatever the order of the clicks.

const tol = 0.01;
const empty = (elements: Element[]): Experiment => ({ ...blankExperiment("bench"), elements, air: { on: false, model: "linear", k: 0 } });

function tie(e: Experiment, ids: string[]): Experiment {
  let st: ConnectState | null = { kind: "rope" };
  for (const id of ids) {
    const r = connectClick(e, st!, { x: 0, y: 0 }, id);
    e = r.exp;
    st = r.state;
  }
  return e;
}
const put = (e: Experiment, tool: string, x: number, y: number) => {
  const r = placeTool(e, tool, { x, y }, null, tol);
  return { e: r.exp, id: r.select![0] };
};
const el = <T extends Element>(e: Experiment, id: string) => e.elements.find((x) => x.id === id) as T;
const ropeOf = (e: Experiment) => e.elements.find((x): x is Rope => x.kind === "rope")!;
const byId = (e: Experiment) => new Map(e.elements.map((x) => [x.id, x] as const));

function accel(e: Experiment, id: string, T = 0.1) {
  const sim = new Sim({ ...e, duration: T });
  sim.runTo(T);
  const k = sim.n - 1;
  const i = sim.bodyIndex(id);
  return { x: sim.get(k, i, BF.ax), y: sim.get(k, i, BF.ay) };
}

describe("a rope over a pulley, made with the rope tool", () => {
  // the table (no friction), its edge at x = 0.4; the pulley on the edge; the block on the table; the mass beside the pulley
  const table: Element = { id: "T", kind: "floor", x: -0.6, y: 0, length: 1, mu: 0, muS: 0 };
  const floor: Element = { id: "F", kind: "floor", x: -3, y: -0.8, length: 6, mu: 0, muS: 0 };
  let e = empty([table, floor]);
  let r = put(e, "body:block", 0, 0.031);
  e = r.e;
  const block = r.id;
  r = put(e, "pulley", 0.42, 0);
  e = r.e;
  const pulley = r.id;
  const P = el<Pulley>(e, pulley);
  r = put(e, "body:mass", P.x + P.r + 0.01, -0.3);
  e = r.e;
  const mass = r.id;
  const m1 = el<Body>(e, block).mass;
  const m2 = el<Body>(e, mass).mass;
  const a = (m2 * e.g) / (m1 + m2);

  for (const [name, order] of [
    ["block, pulley, mass", [block, pulley, mass]],
    ["mass, pulley, block", [mass, pulley, block]],
    ["pulley, block, mass", [pulley, block, mass]],
  ] as const)
    it(`${name}: the rope parallel to the table and vertical under the pulley, a = m₂g/(m₁ + m₂)`, () => {
      const t = tie(e, [...order]);
      const rope = ropeOf(t);
      expect(rope.via).toBe(pulley);
      const ends = byId(t);
      const atBlock = endPoint(rope.a.id === block ? rope.a : rope.b, ends)!;
      const atMass = endPoint(rope.a.id === mass ? rope.a : rope.b, ends)!;
      const p = el<Pulley>(t, pulley);
      // tied by the face toward the pulley, at the height of the top of the pulley
      expect(atBlock.x).toBeCloseTo(el<Body>(t, block).x + el<Body>(t, block).w / 2, 9);
      expect(atBlock.y).toBeCloseTo(p.y + p.r, 9);
      // hanging straight under the side of the pulley, tied by its top
      expect(atMass.x).toBeCloseTo(p.x + p.r, 9);
      expect(atMass.y).toBeCloseTo(el<Body>(t, mass).y + el<Body>(t, mass).h / 2, 9);
      const ab = accel(t, block);
      const am = accel(t, mass);
      expect(ab.x).toBeCloseTo(a, 3);
      expect(ab.y).toBeCloseTo(0, 6);
      expect(am.y).toBeCloseTo(-a, 3);
      expect(am.x).toBeCloseTo(0, 6);
    });

  it("Atwood's machine on a pulley too small for the two masses: it is made wide enough, and they move straight", () => {
    const small: Pulley = { id: "P", kind: "pulley", x: 0, y: 0.6, r: 0.025, mount: "air" };
    let f = empty([small]);
    let q = put(f, "body:mass", -0.02, 0.3);
    f = q.e;
    const A = q.id;
    q = put(f, "body:mass", 0.03, 0.25);
    f = q.e;
    const B = q.id;
    f = { ...f, elements: f.elements.map((x) => (x.id === A ? { ...x, mass: 0.3 } : x)) };
    const t = tie(f, [A, "P", B]);
    const p = el<Pulley>(t, "P");
    const wA = el<Body>(t, A).w;
    expect(2 * p.r).toBeGreaterThan(wA);
    expect(el<Body>(t, A).x).toBeCloseTo(-p.r, 9);
    expect(el<Body>(t, B).x).toBeCloseTo(p.r, 9);
    const acc = ((0.3 - 0.2) * t.g) / 0.5;
    const aA = accel(t, A);
    expect(aA.y).toBeCloseTo(-acc, 3);
    expect(aA.x).toBeCloseTo(0, 6);
    expect(accel(t, B).y).toBeCloseTo(acc, 3);
  });

  it("on a smooth incline: the rope parallel to the incline, a = (m₂ − m₁ sin α)·g/(m₁ + m₂)", () => {
    let f = empty([{ id: "F", kind: "floor", x: -3, y: -0.8, length: 6, mu: 0, muS: 0 }]);
    f = { ...f, elements: [...f.elements, { id: "I", kind: "incline", x: -0.5, y: 0, base: 0.5, angle: 30, rising: "right", mu: 0, muS: 0 }] };
    const top = inclineTop(el(f, "I"))[1];
    let q = put(f, "pulley", top.x + 0.02, top.y + 0.02);
    f = q.e;
    const pu = q.id;
    expect(el<Pulley>(f, pu).mount).toEqual({ id: "I" });
    // the block half way up, on the incline
    const al = (30 * Math.PI) / 180;
    q = put(f, "body:block", -0.25 + 0.031 * -Math.sin(al), 0.25 * Math.tan(al) + 0.031 * Math.cos(al));
    f = q.e;
    const blk = q.id;
    const P = el<Pulley>(f, pu);
    q = put(f, "body:mass", P.x + P.r, -0.4);
    f = q.e;
    const ms = q.id;
    f = { ...f, elements: f.elements.map((x) => (x.id === ms ? { ...x, mass: 0.5 } : x)) };
    const t = tie(f, [blk, pu, ms]);
    const rope = ropeOf(t);
    const ends = byId(t);
    const atBlock = endPoint(rope.a, ends)!;
    const p = el<Pulley>(t, pu);
    // the straight part from the block to the pulley is along the incline (the tangent point r above its line through the axle)
    const dir = { x: Math.cos(al), y: Math.sin(al) };
    const n = { x: -Math.sin(al), y: Math.cos(al) };
    expect((p.x - atBlock.x) * n.x + (p.y - atBlock.y) * n.y + p.r).toBeCloseTo(0, 9);
    const m1 = el<Body>(t, blk).mass;
    const m2 = 0.5;
    const acc = ((m2 - m1 * Math.sin(al)) * t.g) / (m1 + m2);
    const ab = accel(t, blk);
    expect(ab.x * dir.x + ab.y * dir.y).toBeCloseTo(acc, 3);
    expect(accel(t, ms).y).toBeCloseTo(-acc, 3);
  });
});
