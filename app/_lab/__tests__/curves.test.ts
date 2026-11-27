import { describe, expect, it } from "vitest";
import { BF, Sim } from "../engine";
import { dragHandle, handlesOf, moveElement, placeTool } from "../edit";
import { curveLow } from "../geom";
import { blankExperiment, newBody } from "../presets";
import type { Body, Curve, Element, Experiment } from "../types";

// Curved surfaces (circle, semicircle, quarter circle): a body follows the arc, the reaction gives the centripetal part
// N = m(g·cosθ ± v²/r), it leaves a dome or the top of a loop when N would have to pull, and passes smoothly to the ground.

const g = 9.8;

function world(els: Element[], duration = 4): Experiment {
  const e = blankExperiment("bench");
  return { ...e, elements: els, duration };
}

function curve(p: Partial<Curve>): Curve {
  return { id: "c1", kind: "curve", shape: "semicircle", x: 0, y: 0.5, r: 0.5, turn: 180, inside: true, mu: 0, muS: 0, ...p };
}

function point(x: number, y: number, v0 = 0, v0Angle = 0): Body {
  const b = newBody("ball", x, y, "bench");
  return { ...b, id: "b1", point: true, mass: 0.2, v0, v0Angle };
}

const run = (exp: Experiment) => {
  const sim = new Sim(exp);
  sim.runTo(exp.duration, 1e8);
  return sim;
};
const at = (sim: Sim, i: number) => ({ x: sim.get(i, 0, BF.x), y: sim.get(i, 0, BF.y), v: Math.hypot(sim.get(i, 0, BF.vx), sim.get(i, 0, BF.vy)), c: sim.get(i, 0, BF.c) });

describe("curved surfaces", () => {
  it("bowl (semicircle, inside, smooth): let go from the rim, it reaches the other rim; R = 3·m·g at the bottom; energy kept", () => {
    const r = 0.5;
    const c = curve({ r, x: 0, y: r });
    // just under the left rim, on the arc
    const th = (180.5 * Math.PI) / 180;
    const b = point(r * Math.cos(th), r + r * Math.sin(th));
    const sim = run(world([c, b], 2));
    let maxX = -Infinity;
    let bottom = { i: 0, y: Infinity };
    let emErr = 0;
    const em0 = g * at(sim, 0).y;
    for (let i = 0; i < sim.n; i++) {
      const s = at(sim, i);
      expect(s.c).toBe(0); // always on the bowl
      expect(Math.hypot(s.x, s.y - r)).toBeCloseTo(r, 6);
      maxX = Math.max(maxX, s.x);
      if (s.y < bottom.y) bottom = { i, y: s.y };
      emErr = Math.max(emErr, Math.abs(0.5 * s.v * s.v + g * s.y - em0));
    }
    expect(maxX).toBeGreaterThan(r * 0.995);
    expect(emErr / em0).toBeLessThan(2e-3);
    const R = sim.forcesAt(bottom.i)[0].find((f) => f.kind === "reaction")!;
    const v2 = at(sim, bottom.i).v ** 2;
    expect(R.y).toBeCloseTo(0.2 * (g + v2 / r), 3);
    expect(R.y / (0.2 * g)).toBeCloseTo(3, 1);
  });

  it("dome (semicircle, outside): from rest at the top it leaves where cos θ = 2/3", () => {
    const r = 0.5;
    const c = curve({ r, x: 0, y: 0, turn: 0, inside: false });
    const b = point(0, r, 0.01, 0);
    const sim = run(world([c, b], 2));
    let leave = -1;
    for (let i = 1; i < sim.n; i++)
      if (at(sim, i).c === -1) {
        leave = i;
        break;
      }
    expect(leave).toBeGreaterThan(0);
    const s = at(sim, leave);
    expect(s.y / r).toBeCloseTo(2 / 3, 2);
    // then it flies off the dome (outside the circle)
    expect(Math.hypot(at(sim, leave + 100).x, at(sim, leave + 100).y)).toBeGreaterThan(r);
  });

  it("loop (circle, inside): goes round when v² ≥ 5·g·r at the bottom, falls off below that", () => {
    const r = 0.3;
    const c = curve({ shape: "circle", r, x: 0, y: r });
    const vMin = Math.sqrt(5 * g * r);
    const fast = run(world([c, point(0, 0, vMin * 1.03, 0)], 1.2));
    let topI = -1;
    for (let i = 0; i < fast.n; i++) {
      expect(at(fast, i).c).toBe(0);
      if (topI < 0 && at(fast, i).y > 2 * r - 1e-4) topI = i;
    }
    expect(topI).toBeGreaterThan(0);
    // at the top: N = m(v²/r − g), pointing down
    const R = fast.forcesAt(topI)[0].find((f) => f.kind === "reaction")!;
    const v2 = at(fast, topI).v ** 2;
    expect(R.y).toBeCloseTo(-0.2 * (v2 / r - g), 2);
    const slow = run(world([c, point(0, 0, vMin * 0.9, 0)], 1.2));
    let off = -1;
    for (let i = 0; i < slow.n; i++)
      if (at(slow, i).c === -1) {
        off = i;
        break;
      }
    expect(off).toBeGreaterThan(0);
    expect(at(slow, off).y).toBeGreaterThan(r); // in the upper half
    expect(at(slow, off).y).toBeLessThan(2 * r - 1e-3);
  });

  it("quarter circle on the ground: down the ramp, on the ground at √(2·g·r); back from the ground it climbs to v²/(2g)", () => {
    const r = 0.4;
    const ground: Element = { id: "f1", kind: "floor", x: -2, y: 0, length: 4, mu: 0, muS: 0 };
    const q = curve({ shape: "quarter", r, x: 0, y: r, turn: 180 });
    // from the top end of the ramp (just below it, on the arc)
    const th = (180.5 * Math.PI) / 180;
    const sim = run(world([ground, q, point(r * Math.cos(th), r + r * Math.sin(th))], 0.8));
    const end = at(sim, sim.n - 1);
    expect(end.c).toBe(0); // on the ground (the first surface)
    expect(end.y).toBeCloseTo(0, 6);
    expect(end.v).toBeCloseTo(Math.sqrt(2 * g * r * (1 - Math.sin(0.5 * Math.PI / 180))), 2);
    // running left along the ground into the foot of the ramp
    const v0 = 2;
    const back = run(world([ground, q, point(0.5, 0, v0, 180)], 1));
    let top = 0;
    for (let i = 0; i < back.n; i++) top = Math.max(top, at(back, i).y);
    expect(top).toBeCloseTo((v0 * v0) / (2 * g), 3);
  });

  it("friction on a curve: f = μ·R with R taking the speed into account", () => {
    const r = 0.5;
    const c = curve({ r, x: 0, y: r, mu: 0.2, muS: 0.3 });
    const th = (200 * Math.PI) / 180;
    const sim = run(world([c, point(r * Math.cos(th), r + r * Math.sin(th))], 0.5));
    const i = Math.round(0.25 / sim.dt);
    const F = sim.forcesAt(i)[0];
    const R = F.find((f) => f.kind === "reaction")!;
    const f = F.find((x) => x.kind === "friction")!;
    expect(Math.hypot(f.x, f.y)).toBeCloseTo(0.2 * Math.hypot(R.x, R.y), 6);
    // the radial balance: R − m·g·cos(angle from the bottom) = m·v²/r
    const s = at(sim, i);
    const cos = (r - s.y) / r;
    expect(Math.hypot(R.x, R.y) - 0.2 * g * cos).toBeCloseTo((0.2 * s.v * s.v) / r, 3);
  });

  it("placed from the toolbox on the bench: its lowest point on the bench; the handle keeps it there; it snaps down when moved", () => {
    const e = blankExperiment("bench");
    for (const tool of ["circle", "semicircle", "quarter"]) {
      const r = placeTool(e, tool, { x: 0, y: 0.3 }, null, 0.01);
      const c = r.exp.elements.find((x) => x.id === r.select?.[0]) as Curve;
      expect(c.kind).toBe("curve");
      expect(c.shape).toBe(tool);
      expect(curveLow(c).y).toBeCloseTo(0, 9);
      const h = handlesOf(c, r.exp, 0.001, 0.01)[0];
      const big = dragHandle(r.exp, c.id, h.key, { x: h.p.x * 1.5 - c.x * 0.5, y: h.p.y * 1.5 - c.y * 0.5 }, 0.01, 0.01).elements.find((x) => x.id === c.id) as Curve;
      expect(big.r).toBeGreaterThan(c.r * 1.2);
      expect(curveLow(big).y).toBeCloseTo(0, 9);
      const moved = moveElement(r.exp, c.id, { x: c.x + 0.1, y: c.y + 0.005 }, 0.01).elements.find((x) => x.id === c.id) as Curve;
      expect(curveLow(moved).y).toBeCloseTo(0, 9);
    }
  });

  it("slider block: placed from the toolbox, it slides in a bowl on the track (its centre h/2 inside the arc), energy kept", () => {
    const e = blankExperiment("bench");
    const placed = placeTool(e, "semicircle", { x: 0, y: 0.3 }, null, 0.01);
    const c = placed.exp.elements.find((x) => x.id === placed.select?.[0]) as Curve;
    const th = (200 * Math.PI) / 180;
    const p0 = { x: c.x + c.r * Math.cos(th), y: c.y + c.r * Math.sin(th) };
    const r2 = placeTool(placed.exp, "body:slider", p0, null, 0.05);
    const s0 = r2.exp.elements.find((x) => x.id === r2.select?.[0]) as Body;
    expect(s0.shape).toBe("slider");
    const exp = { ...r2.exp, duration: 1.5 };
    const sim = run(exp);
    const bi = sim.bodyIndex(s0.id);
    const em = (i: number) => 0.5 * (sim.get(i, bi, BF.vx) ** 2 + sim.get(i, bi, BF.vy) ** 2) + g * sim.get(i, bi, BF.y);
    for (let i = 0; i < sim.n; i += 10) {
      expect(sim.surfaceOf(i, bi)?.id).toBe(c.id);
      expect(Math.hypot(sim.get(i, bi, BF.x) - c.x, sim.get(i, bi, BF.y) - c.y)).toBeCloseTo(c.r - s0.h / 2, 6);
      expect(Math.abs(em(i) - em(0))).toBeLessThan(2e-3 * Math.abs(em(0)) + 1e-3);
    }
  });
});
