import { describe, expect, it } from "vitest";
import { BF, QUANTITIES, Sim, axesFrame, quantity } from "../engine";
import { KEPLER_SETS, ellipseState, orbitPeriod, setEllipse, setKepler } from "../edit";
import { limitSpeed, tableCells } from "../exporter";
import { READY_MADE, blankExperiment, newBody } from "../presets";
import { G_CONST } from "../scenes";
import type { Body, Experiment } from "../types";

// What the exercises of the Bac 2023 preparation pack (unit 2, mechanics) needed that the Lab did not have: the air around
// one object (a vacuum tube, two balls of different sizes), an object let go at a moment, the graphs exams draw to get
// a straight line (x = f(t²), ln a = f(t), v² = f(1/r)), the friction f(t), and the Sun and Saturn as central bodies.

const build = (key: string) => {
  const e = READY_MADE.find((r) => r.key === key)!.build();
  e.readyMade = key;
  return e;
};
const bodies = (e: Experiment) => e.elements.filter((x): x is Body => x.kind === "body");
/** the first moment the object is back on something (its speed along y stops changing like a fall): the landing */
const landing = (sim: Sim, bi: number) => {
  for (let k = 1; k < sim.n; k++) if (sim.get(k, bi, BF.c) >= 0 && sim.get(k - 1, bi, BF.c) < 0) return k * sim.dt;
  return -1;
};

describe("the air around one object", () => {
  it("the vacuum tube and the air tube: A lands after √(2h/g) = 0.40 s, B after 1.1 s, B nears (m − ρV)g/k", () => {
    const e = build("vacuum-tube");
    const sim = new Sim(e);
    sim.runTo(e.duration, 2e6);
    const [A, B] = bodies(e);
    const tA = landing(sim, sim.bodyIndex(A.id));
    const tB = landing(sim, sim.bodyIndex(B.id));
    expect(tA).toBeGreaterThan(0.39);
    expect(tA).toBeLessThan(0.41);
    expect(tB).toBeGreaterThan(1.05);
    expect(tB).toBeLessThan(1.15);
    // A feels neither the air's friction nor its thrust: a = g until it lands
    const ia = sim.bodyIndex(A.id);
    expect(Math.abs(sim.get(100, ia, BF.ay) + e.g)).toBeLessThan(1e-9);
    expect(limitSpeed(e, A)).toBeNull();
    const vl = limitSpeed(e, B)!;
    const V = B.mass / B.density;
    expect(Math.abs(vl - ((B.mass - 1.3 * V) * e.g) / 0.0766)).toBeLessThan(1e-9);
  });

  it("two balls of the same material: each its own k = ¼·ρ·S, its own v_lim = √(m·g·(1 − ρ/ρs)/k); a against v² is a line", () => {
    const e = build("two-balls");
    const sim = new Sim(e);
    sim.runTo(e.duration, 2e6);
    const [b1, b2] = bodies(e);
    const fr = axesFrame(e);
    for (const b of [b1, b2]) {
      const bi = sim.bodyIndex(b.id);
      const vl = Math.sqrt((b.mass * e.g * (1 - 1.3 / b.density)) / b.airK!);
      expect(Math.abs(limitSpeed(e, b)! / vl - 1)).toBeLessThan(1e-9);
      // after 8 s both are at their limit speed
      const v = quantity(sim, e, fr, sim.frameIndex(8), bi, "v");
      expect(Math.abs(v / vl - 1)).toBeLessThan(0.01);
      // a = g' − (k/m)·v²: a straight line against v²
      const k1 = sim.frameIndex(0.5);
      const k2 = sim.frameIndex(1.5);
      const slope = (quantity(sim, e, fr, k2, bi, "a") - quantity(sim, e, fr, k1, bi, "a")) / (quantity(sim, e, fr, k2, bi, "v2") - quantity(sim, e, fr, k1, bi, "v2"));
      expect(Math.abs(slope / (-b.airK! / b.mass) - 1)).toBeLessThan(0.01);
    }
    expect(limitSpeed(e, b2)!).toBeGreaterThan(limitSpeed(e, b1)! * 1.3);
  });
});

describe("an object let go at a moment", () => {
  it("held at rest until t, then a free fall from there; it lands in the box the belt brings", () => {
    const e = build("belt-drop");
    const sim = new Sim(e);
    sim.runTo(e.duration, 2e6);
    const [box, piece] = bodies(e);
    const ip = sim.bodyIndex(piece.id);
    const ib = sim.bodyIndex(box.id);
    const t0 = piece.releaseAt!;
    // still there just before, falling as ½·g·(t − t₀)² after
    const before = sim.frameIndex(t0 - 0.01);
    expect(sim.get(before, ip, BF.y)).toBeCloseTo(piece.y, 12);
    expect(sim.get(before, ip, BF.vy)).toBe(0);
    const k = sim.frameIndex(t0 + 0.3);
    const tk = k * sim.dt;
    expect(Math.abs(piece.y - sim.get(k, ip, BF.y) - 0.5 * e.g * (tk - t0) ** 2)).toBeLessThan(2e-3);
    // at t = 10 s the box is under it
    const k10 = sim.frameIndex(10);
    expect(Math.abs(sim.get(k10, ib, BF.x) - 0.5)).toBeLessThan(0.01);
    expect(Math.abs(sim.get(k10, ip, BF.x) - sim.get(k10, ib, BF.x))).toBeLessThan(box.w / 2);
  });

  it("let go on an incline it slides from there with a = g·sin α", () => {
    const e = blankExperiment("bench");
    e.elements = [{ id: "inc", kind: "incline", x: -0.5, y: 0, base: 0.8, angle: 30, rising: "left", mu: 0, muS: 0 }];
    const b = newBody("block", 0, 0, "bench");
    const a = (30 * Math.PI) / 180;
    // on the slope, half its height off it
    const along = 0.4;
    b.x = -0.5 + 0.8 - along * Math.cos(a) - (b.h / 2) * Math.sin(a);
    b.y = along * Math.sin(a) + (b.h / 2) * Math.cos(a);
    b.releaseAt = 0.5;
    e.elements.push(b);
    e.duration = 0.8;
    const sim = new Sim(e);
    sim.runTo(0.8, 1e6);
    const bi = sim.bodyIndex(b.id);
    expect(sim.get(sim.frameIndex(0.4), bi, BF.vx)).toBe(0);
    const k = sim.frameIndex(0.7);
    const v = Math.hypot(sim.get(k, bi, BF.vx), sim.get(k, bi, BF.vy));
    expect(Math.abs(v - e.g * Math.sin(a) * (k * sim.dt - 0.5))).toBeLessThan(0.02);
  });
});

describe("the graphs exams draw to get a straight line", () => {
  it("offers t², ln a, f and 1/r", () => {
    for (const q of ["t2", "lna", "f", "invr"]) expect((QUANTITIES as readonly string[]).includes(q)).toBe(true);
  });

  it("a fall with f = k·v: ln a = ln g − (k/m)·t, and f = k·v at every moment", () => {
    const e = blankExperiment("outdoors");
    e.elements = [];
    e.air = { on: true, model: "linear", k: 0.2 };
    const b = newBody("ball", 0, 0, "outdoors");
    b.point = true;
    b.mass = 0.04;
    e.elements.push(b);
    e.duration = 1;
    const sim = new Sim(e);
    sim.runTo(1, 1e6);
    const fr = axesFrame(e);
    const q = (t: number, w: (typeof QUANTITIES)[number]) => quantity(sim, e, fr, sim.frameIndex(t), 0, w);
    expect(Math.abs(q(0, "lna") - Math.log(e.g))).toBeLessThan(1e-6);
    const slope = (q(0.6, "lna") - q(0.2, "lna")) / 0.4;
    expect(Math.abs(slope / (-0.2 / 0.04) - 1)).toBeLessThan(1e-3);
    expect(Math.abs(q(0.5, "f") - 0.2 * q(0.5, "v"))).toBeLessThan(1e-9);
    expect(q(0.5, "t2")).toBeCloseTo(0.25, 9);
  });

  it("a slide down an incline from rest: x = ½·a·t², so x against t² is a line of slope a/2; f = μ·m·g·cos α", () => {
    const e = blankExperiment("bench");
    const a = (14 * Math.PI) / 180;
    e.elements = [{ id: "inc", kind: "incline", x: -0.6, y: 0, base: 1.2, angle: 14, rising: "left", mu: 0.05, muS: 0.06 }];
    const b = newBody("block", 0, 0, "bench");
    b.point = true;
    b.x = 0.6 - 1.1 * Math.cos(a);
    b.y = 1.1 * Math.sin(a);
    e.elements.push(b);
    e.display.axes = { on: true, x: b.x, y: b.y, angle: -14 };
    e.duration = 0.9;
    const sim = new Sim(e);
    sim.runTo(0.9, 1e6);
    const fr = axesFrame(e);
    const q = (t: number, w: (typeof QUANTITIES)[number]) => quantity(sim, e, fr, sim.frameIndex(t), 0, w);
    const acc = e.g * (Math.sin(a) - 0.05 * Math.cos(a));
    const slope = (q(0.8, "x") - q(0.3, "x")) / (q(0.8, "t2") - q(0.3, "t2"));
    expect(Math.abs(slope / (acc / 2) - 1)).toBeLessThan(2e-3);
    expect(Math.abs(q(0.5, "f") / (0.05 * b.mass * e.g * Math.cos(a)) - 1)).toBeLessThan(1e-6);
  });

  it("ln a has no value where a = 0: the table writes —, the graph leaves the point out", () => {
    const e = blankExperiment("bench");
    const b = newBody("block", 0, 0, "bench");
    b.y = b.h / 2;
    e.elements.push(b);
    e.duration = 0.2;
    const sim = new Sim(e);
    sim.runTo(0.2, 1e5);
    const cells = tableCells(e, sim, sim.n - 1, { id: "w", type: "table", x: 0, y: 0, w: 1, h: 1, body: b.id, cols: ["lna"] });
    expect(cells[0][2]).toBe("ln a");
    expect(cells[1][2]).toBe("—");
  });
});

describe("the Sun and Saturn as central bodies", () => {
  const kepler = () => {
    const e = READY_MADE.find((r) => r.key === "kepler")!.build();
    e.readyMade = "kepler";
    return e;
  };

  it("the planets round the Sun: steps of an hour, T²/r³ = 4π²/(G·M_S) for Mercury … Mars, the Earth's year 365 days", () => {
    const e = setKepler(kepler(), { planet: "sun" });
    expect(e.dt).toBe(3600);
    const pl = e.elements.find((x) => x.kind === "planet")!;
    expect(pl.kind === "planet" && pl.label).toBe("Sun");
    const sim = new Sim(e);
    expect(sim.dt).toBe(3600);
    sim.runTo(e.duration, 1e6);
    const M = KEPLER_SETS.sun.M;
    const earth = bodies(e)[2];
    const r = Math.hypot(earth.x, earth.y);
    expect(Math.abs(orbitPeriod(M, r) / 86400 - 365.2)).toBeLessThan(1);
    // the Earth stays on its circle for the whole run
    const bi = sim.bodyIndex(earth.id);
    for (let k = 0; k < sim.n; k += 500) expect(Math.abs(Math.hypot(sim.get(k, bi, BF.x), sim.get(k, bi, BF.y)) / r - 1)).toBeLessThan(1e-4);
    // back to Earth: the scene's own step again
    expect(setKepler(e, { planet: "earth" }).dt).toBeUndefined();
  });

  it("Saturn's moons at the radii of the exam: Dione turns in about 2.7 days", () => {
    const e = setKepler(kepler(), { planet: "saturn" });
    const dione = bodies(e)[3];
    const T = orbitPeriod(KEPLER_SETS.saturn.M, Math.hypot(dione.x, dione.y));
    expect(T / 86400).toBeGreaterThan(2.6);
    expect(T / 86400).toBeLessThan(2.85);
    expect(e.duration).toBeGreaterThan(T);
    expect((4 * Math.PI * Math.PI) / (G_CONST * KEPLER_SETS.saturn.M)).toBeGreaterThan(0);
  });

  it("the Earth's ellipse round the Sun: perihelion 147.1 × 10⁶ km, aphelion 152.1 × 10⁶ km, a year", () => {
    const e0 = READY_MADE.find((r) => r.key === "ellipse")!.build();
    const e = setEllipse(e0, { planet: "sun" });
    const st = ellipseState(e)!;
    expect(st.planet).toBe("sun");
    expect(Math.abs((st.hP + KEPLER_SETS.sun.R) / 1.471e11 - 1)).toBeLessThan(1e-9);
    expect(Math.abs((st.hA + KEPLER_SETS.sun.R) / 1.521e11 - 1)).toBeLessThan(1e-9);
    expect(Math.abs(st.T / 86400 - 365.2)).toBeLessThan(1.5);
    const sim = new Sim(e);
    sim.runTo(e.duration, 1e6);
    const b = bodies(e)[0];
    const bi = sim.bodyIndex(b.id);
    let rMax = 0;
    for (let k = 0; k < sim.n; k++) rMax = Math.max(rMax, Math.hypot(sim.get(k, bi, BF.x), sim.get(k, bi, BF.y)));
    expect(Math.abs(rMax / 1.521e11 - 1)).toBeLessThan(1e-4);
  });
});
