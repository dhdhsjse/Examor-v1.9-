import { describe, expect, it } from "vitest";
import { BF, Sim } from "../engine";
import { connectClick, placeTool, type ConnectState } from "../edit";
import { blankExperiment } from "../presets";
import type { AppliedForce, Body, Element, Experiment, Pulley } from "../types";

// The friction of the surfaces, against the textbook: f = μ·N while it slides (against the motion), up to μs·N while it holds
// (f equal and opposite to what pulls it along), N from the forces across the surface (a force pulling up lightens it), and
// an object that lands without bouncing slides on, slowed by the friction.

const tol = 0.01;
const empty = (elements: Element[]): Experiment => ({ ...blankExperiment("bench"), elements, air: { on: false, model: "linear", k: 0 } });
const put = (e: Experiment, tool: string, x: number, y: number) => {
  const r = placeTool(e, tool, { x, y }, null, tol);
  return { e: r.exp, id: r.select![0] };
};
const patch = (e: Experiment, id: string, p: Partial<Body>): Experiment => ({ ...e, elements: e.elements.map((x) => (x.id === id && x.kind === "body" ? { ...x, ...p } : x)) });
const rad = (d: number) => (d * Math.PI) / 180;

function run(e: Experiment, T: number) {
  const sim = new Sim({ ...e, duration: T });
  sim.runTo(T);
  return sim;
}
const at = (sim: Sim, k: number, id: string) => {
  const i = sim.bodyIndex(id);
  const f = sim.forcesAt(k)[i];
  const one = (kind: string) => f.filter((x) => x.kind === kind).reduce((s, x) => ({ x: s.x + x.x, y: s.y + x.y }), { x: 0, y: 0 });
  return { x: sim.get(k, i, BF.x), y: sim.get(k, i, BF.y), vx: sim.get(k, i, BF.vx), vy: sim.get(k, i, BF.vy), ax: sim.get(k, i, BF.ax), ay: sim.get(k, i, BF.ay), f: one("friction"), R: one("reaction") };
};
/** a block of the bench (0.5 kg, 6 cm high) put on an incline of angle α rising to the right, d along it from its foot */
const onIncline = (alpha: number, mu: number, muS: number, d: number) => {
  const a = rad(alpha);
  const inc: Element = { id: "I", kind: "incline", x: 0, y: 0, base: 1.5, angle: alpha, rising: "right", mu, muS };
  return put(empty([inc, { id: "G", kind: "floor", x: -3, y: 0, length: 3, mu: 0, muS: 0 }]), "body:block", d * Math.cos(a) - 0.031 * Math.sin(a), d * Math.sin(a) + 0.031 * Math.cos(a));
};

describe("the friction of the surfaces", () => {
  const floor: Element = { id: "F", kind: "floor", x: -2, y: 0, length: 4, mu: 0.2, muS: 0.3 };
  const g = empty([]).g;
  const m = 0.5;

  it("sliding on a rough floor: f = μ·m·g against the motion, a = −μ·g, it stops after v₀²/(2μg)", () => {
    const { e, id } = put(empty([floor]), "body:block", -1, 0.03);
    const sim = run(patch(e, id, { v0: 2, v0Angle: 0 }), 1.5);
    const s0 = at(sim, 0, id);
    expect(s0.f.x).toBeCloseTo(-0.2 * m * g, 9);
    expect(s0.R.y).toBeCloseTo(m * g, 9);
    expect(s0.ax).toBeCloseTo(-0.2 * g, 9);
    const end = at(sim, sim.n - 1, id);
    expect(end.vx).toBe(0);
    expect(end.x - -1).toBeCloseTo(4 / (2 * 0.2 * g), 3);
    // at rest with nothing pulling it: no friction
    expect(end.f.x).toBe(0);
  });

  it("pulled by F = 3 N: a = (F − μ·m·g)/m; at 30° up, N = m·g − F·sin θ and a = (F·cos θ − μ·N)/m", () => {
    const { e, id } = put(empty([floor]), "body:block", -1, 0.03);
    const q = placeTool(e, "force", { x: -1, y: 0.03 }, id, tol).exp;
    const pull = (F: number, angle: number) => ({ ...q, elements: q.elements.map((x) => (x.kind === "force" ? ({ ...x, F, angle } as AppliedForce) : x)) });
    let s = at(run(pull(3, 0), 0.2), 100, id);
    expect(s.ax).toBeCloseTo((3 - 0.2 * m * g) / m, 6);
    s = at(run(pull(3, 30), 0.2), 100, id);
    const N = m * g - 3 * Math.sin(rad(30));
    expect(s.R.y).toBeCloseTo(N, 6);
    expect(s.f.x).toBeCloseTo(-0.2 * N, 6);
    expect(s.ax).toBeCloseTo((3 * Math.cos(rad(30)) - 0.2 * N) / m, 6);
  });

  it("pushed by 1 N, less than μs·m·g: it holds, f = −1 N", () => {
    const { e, id } = put(empty([floor]), "body:block", -1, 0.03);
    const q = placeTool(e, "force", { x: -1, y: 0.03 }, id, tol).exp;
    const sim = run({ ...q, elements: q.elements.map((x) => (x.kind === "force" ? ({ ...x, F: 1, angle: 0 } as AppliedForce) : x)) }, 0.3);
    const s = at(sim, sim.n - 1, id);
    expect(s.x).toBe(-1);
    expect(s.f.x).toBeCloseTo(-1, 9);
  });

  it("let go on an incline steeper than μs: a = g(sin α − μ cos α) down it", () => {
    const { e, id } = onIncline(30, 0.2, 0.3, 0.5);
    const s = at(run(e, 0.2), 100, id);
    const a = rad(30);
    expect(Math.hypot(s.ax, s.ay)).toBeCloseTo(g * (Math.sin(a) - 0.2 * Math.cos(a)), 6);
    expect(Math.hypot(s.f.x, s.f.y)).toBeCloseTo(0.2 * m * g * Math.cos(a), 6);
    // up the incline (against the motion down it)
    expect(s.f.x).toBeGreaterThan(0);
  });

  it("on an incline where tan α < μs: it holds, f = m·g·sin α up the slope", () => {
    const { e, id } = onIncline(20, 0.4, 0.5, 0.5);
    const sim = run(e, 0.3);
    const s = at(sim, sim.n - 1, id);
    expect(s.vx).toBe(0);
    expect(Math.hypot(s.f.x, s.f.y)).toBeCloseTo(m * g * Math.sin(rad(20)), 9);
    expect(s.f.y).toBeGreaterThan(0);
  });

  it("launched up the incline: slowed by g(sin α + μ cos α), stops at v₀/that, then slides back at g(sin α − μ cos α)", () => {
    const a = rad(30);
    const { e, id } = onIncline(30, 0.2, 0.3, 0.2);
    const sim = run(patch(e, id, { v0: 2, v0Angle: 30 }), 0.8);
    const up = g * (Math.sin(a) + 0.2 * Math.cos(a));
    const down = g * (Math.sin(a) - 0.2 * Math.cos(a));
    const s1 = at(sim, 100, id);
    expect(Math.hypot(s1.ax, s1.ay)).toBeCloseTo(up, 6);
    expect(s1.f.x).toBeLessThan(0);
    // the turn: the first frame going down
    let k = 1;
    while (k < sim.n && at(sim, k, id).vx > 0) k++;
    expect(k * sim.dt).toBeCloseTo(2 / up, 2);
    const s2 = at(sim, k + 50, id);
    expect(Math.hypot(s2.ax, s2.ay)).toBeCloseTo(down, 6);
    expect(s2.f.x).toBeGreaterThan(0);
  });

  it("a block on a rough table pulled by a hanging mass: a = (m₂ − μ·m₁)g/(m₁ + m₂); too light, it holds", () => {
    const build = (m2: number) => {
      let t = empty([
        { id: "T", kind: "floor", x: -0.6, y: 0, length: 1, mu: 0.2, muS: 0.25 },
        { id: "G", kind: "floor", x: -3, y: -0.8, length: 6, mu: 0, muS: 0 },
      ]);
      let s = put(t, "body:block", 0, 0.031);
      t = s.e;
      const blk = s.id;
      s = put(t, "pulley", 0.42, 0);
      t = s.e;
      const pul = s.id;
      const P = t.elements.find((x) => x.id === pul) as Pulley;
      s = put(t, "body:mass", P.x + P.r, -0.3);
      t = patch(s.e, s.id, { mass: m2 });
      let st: ConnectState | null = { kind: "rope" };
      for (const id of [blk, pul, s.id]) {
        const c = connectClick(t, st!, { x: 0, y: 0 }, id);
        t = c.exp;
        st = c.state;
      }
      return { t, blk };
    };
    let { t, blk } = build(0.2);
    let s = at(run(t, 0.2), 100, blk);
    expect(s.ax).toBeCloseTo(((0.2 - 0.2 * m) * g) / (m + 0.2), 4);
    expect(s.f.x).toBeCloseTo(-0.2 * m * g, 6);
    ({ t, blk } = build(0.1));
    const sim = run(t, 0.3);
    s = at(sim, sim.n - 1, blk);
    expect(s.x).toBe(0);
    expect(s.f.x).toBeCloseTo(-0.1 * g, 4);
  });

  it("a spring on a rough table: half a swing about μ·m·g/k, then it holds (inside μs·m·g/k)", () => {
    const { e, id } = put(empty([floor]), "body:block", 0.1, 0.03);
    const k = 20;
    const t: Experiment = {
      ...e,
      elements: [...e.elements, { id: "W", kind: "wall", x: -0.3, y: 0, height: 0.2, side: "left" }, { id: "K", kind: "spring", a: { id: "W", ox: 0, oy: 0.03 }, b: { id, ox: 0, oy: 0 }, k, l0: 0.3 }],
    };
    const sim = run(t, 1.5);
    const xc = (0.2 * m * g) / k;
    const end = at(sim, sim.n - 1, id);
    expect(end.x).toBeCloseTo(2 * xc - 0.1, 3);
    expect(Math.abs(end.x)).toBeLessThan((0.3 * m * g) / k);
  });

  it("an object that lands without bouncing slides on: its speed along the ground less μ·|vn|, then slowed by μ·g", () => {
    const { e, id } = put(empty([floor]), "body:block", -1, 0.3);
    const sim = run(patch(e, id, { v0: 2, v0Angle: 0 }), 1.5);
    const fall = 0.3 - 0.03;
    const vn = Math.sqrt(2 * g * fall);
    const vt = 2 - 0.2 * vn;
    const xLand = -1 + 2 * Math.sqrt((2 * fall) / g);
    const end = at(sim, sim.n - 1, id);
    expect(end.x).toBeCloseTo(xLand + (vt * vt) / (2 * 0.2 * g), 2);
  });

  it("the studies of the range keep the landing point: it stays where it lands", () => {
    const { e, id } = put(empty([floor]), "body:block", -1, 0.3);
    const sim = run({ ...patch(e, id, { v0: 2, v0Angle: 0 }), landing: "stay" }, 1);
    const xLand = -1 + 2 * Math.sqrt((2 * 0.27) / g);
    expect(at(sim, sim.n - 1, id).x).toBeCloseTo(xLand, 2);
  });
});

describe("the friction of a cart (on wheels)", () => {
  const floor: Element = { id: "F", kind: "floor", x: -2, y: 0, length: 4, mu: 0.3, muS: 0.4 };
  const g = empty([]).g;

  it("a new cart has a rolling friction: f = μr·N against the motion (not the surface's μ), a = −μr·g", () => {
    const { e, id } = put(empty([floor]), "body:cart", -1, 0.035);
    const cart = e.elements.find((x): x is Body => x.id === id)!;
    expect(cart.rolling).toBe(true);
    expect(cart.rollMu).toBe(0.02);
    const sim = run(patch(e, id, { v0: 1, v0Angle: 0 }), 0.5);
    const s = at(sim, 100, id);
    expect(s.ax).toBeCloseTo(-0.02 * g, 6);
    expect(s.f.x).toBeCloseTo(-0.02 * cart.mass * g, 6);
  });

  it("pushed by less than μr·N it stays; by more it rolls, a = (F − μr·m·g)/m", () => {
    const { e, id } = put(empty([floor]), "body:cart", -1, 0.035);
    const m = e.elements.find((x): x is Body => x.id === id)!.mass;
    const q = placeTool(e, "force", { x: -1, y: 0.035 }, id, tol).exp;
    const push = (F: number) => ({ ...q, elements: q.elements.map((x) => (x.kind === "force" ? ({ ...x, F, angle: 0 } as AppliedForce) : x)) });
    const held = run(push(0.05), 0.3);
    expect(at(held, held.n - 1, id).vx).toBe(0);
    expect(at(held, held.n - 1, id).f.x).toBeCloseTo(-0.05, 9);
    expect(at(run(push(1), 0.2), 100, id).ax).toBeCloseTo((1 - 0.02 * m * g) / m, 6);
  });

  it("without wheels it slides with the surface's friction; with μr = 0 it keeps its speed", () => {
    const { e, id } = put(empty([floor]), "body:cart", -1, 0.035);
    expect(at(run(patch(e, id, { v0: 1, rolling: false }), 0.2), 100, id).ax).toBeCloseTo(-0.3 * g, 6);
    expect(at(run(patch(e, id, { v0: 1, rollMu: 0 }), 0.2), 100, id).ax).toBe(0);
  });

  it("brakes locked at t₁: rolling friction before, the surface's μ after", () => {
    const { e, id } = put(empty([floor]), "body:cart", -1, 0.035);
    const sim = run(patch(e, id, { v0: 2, brakeAt: 0.2 }), 0.4);
    expect(at(sim, 100, id).ax).toBeCloseTo(-0.02 * g, 6);
    expect(at(sim, 300, id).ax).toBeCloseTo(-0.3 * g, 6);
  });
});

describe("the friction given as a force (N)", () => {
  const floor: Element = { id: "F", kind: "floor", x: -2, y: 0, length: 4, mu: 0.3, muS: 0.4 };
  const g = empty([]).g;

  it("sliding: f = the force given, against the motion, whatever μ; a = −f/m, it stops after m·v₀²/(2f)", () => {
    const { e, id } = put(empty([floor]), "body:block", -1, 0.03);
    const m = 0.5;
    const sim = run(patch(e, id, { v0: 2, frictionN: 0.4 }), 3);
    const s = at(sim, 100, id);
    expect(s.f.x).toBeCloseTo(-0.4, 9);
    expect(s.ax).toBeCloseTo(-0.4 / m, 9);
    const end = at(sim, sim.n - 1, id);
    expect(end.vx).toBe(0);
    expect(end.x - -1).toBeCloseTo((m * 4) / (2 * 0.4), 3);
  });

  it("the same on an incline (not μ·N): going down, a = g·sin α − f/m; held while m·g·sin α ≤ f", () => {
    const a = rad(30);
    let { e, id } = onIncline(30, 0.3, 0.4, 0.5);
    let s = at(run(patch(e, id, { frictionN: 1 }), 0.2), 100, id);
    expect(Math.hypot(s.ax, s.ay)).toBeCloseTo(g * Math.sin(a) - 1 / 0.5, 6);
    expect(Math.hypot(s.f.x, s.f.y)).toBeCloseTo(1, 9);
    ({ e, id } = onIncline(30, 0, 0, 0.5));
    const sim = run(patch(e, id, { frictionN: 3 }), 0.3);
    s = at(sim, sim.n - 1, id);
    expect(s.vx).toBe(0);
    expect(Math.hypot(s.f.x, s.f.y)).toBeCloseTo(0.5 * g * Math.sin(a), 9);
  });

  it("pulled by F: a = (F − f)/m; by less than f it holds", () => {
    const { e, id } = put(empty([floor]), "body:block", -1, 0.03);
    const q = placeTool(e, "force", { x: -1, y: 0.03 }, id, tol).exp;
    const pull = (F: number) => patch({ ...q, elements: q.elements.map((x) => (x.kind === "force" ? ({ ...x, F, angle: 30 } as AppliedForce) : x)) }, id, { frictionN: 0.5 });
    expect(at(run(pull(3), 0.2), 100, id).ax).toBeCloseTo((3 * Math.cos(rad(30)) - 0.5) / 0.5, 6);
    const held = run(pull(0.5), 0.3);
    expect(at(held, held.n - 1, id).vx).toBe(0);
  });

  it("a cart on wheels with f given: f instead of its rolling friction", () => {
    const { e, id } = put(empty([floor]), "body:cart", -1, 0.035);
    const m = e.elements.find((x): x is Body => x.id === id)!.mass;
    expect(at(run(patch(e, id, { v0: 1, frictionN: 0.2 }), 0.2), 100, id).ax).toBeCloseTo(-0.2 / m, 6);
  });
});
