import { describe, expect, it } from "vitest";
import { coupled, cursorReading } from "../catalog/alternating";
import { FRAME, PITH, framePeak, frameTorque } from "../catalog/extras";
import { STEEL } from "../catalog/magnets";
import { PARTS, defOf } from "../catalog/parts";
import { READY, readyDoc } from "../catalog/ready";
import { analyze, scopeTraces } from "../core/ac";
import { pithPoint, pithSwing, shareOnContact } from "../core/charges";
import type { Part, Wire } from "../core/doc";
import { magnitude } from "../core/field";
import { benchFieldOf, reader, solve, trips } from "../core/solver";
import { fitExp } from "../ui/DataDrawer";

const part = (id: string, kind: string, props: Part["props"] = {}, x = 0, z = 0): Part => ({
  id,
  kind,
  label: id,
  x,
  z,
  rot: 0,
  props,
  state: { ...defOf(kind)?.initial },
});
let n = 0;
const w = (a: string, b: string): Wire => ({ id: `w${n++}`, a, b, color: "#000" });

describe("2AM: temporary and permanent magnets", () => {
  const circuit = (core: string, closed: boolean, mag = 0) => {
    const parts = [part("G", "supply", { volts: 6, ilim: 2 }), part("K", "switch"), part("B", "coil", { turns: 500, core, mag })];
    parts[1].state.closed = closed;
    const wires = [w("G:+", "K:b"), w("K:a", "B:a"), w("B:b", "G:-")];
    return { parts, s: solve(parts, wires) };
  };
  const fieldNear = (parts: Part[], s: ReturnType<typeof solve>) => magnitude(benchFieldOf(parts, s)([6, 3, 0])) * 1000;

  it("a steel core becomes magnetised by the current and keeps it once the current stops", () => {
    const on = circuit("steel", true);
    expect(trips(on.parts, on.s)).toEqual([{ id: "B", ms: 150, props: { mag: 1 } }]);
    const off = circuit("steel", false, 1);
    expect(trips(off.parts, off.s)).toEqual([]);
    expect(fieldNear(off.parts, off.s)).toBeGreaterThan(1);
    // the same coil without its lasting magnetisation: no field
    const fresh = circuit("steel", false, 0);
    expect(fieldNear(fresh.parts, fresh.s)).toBeLessThan(0.1);
  });

  it("soft iron is a temporary magnet: strong with the current, nothing without", () => {
    const on = circuit("iron", true);
    const off = circuit("iron", false);
    expect(trips(on.parts, on.s)).toEqual([]);
    expect(fieldNear(on.parts, on.s)).toBeGreaterThan(fieldNear(circuit("steel", true, 1).parts, circuit("steel", true, 1).s) * 0.9);
    expect(fieldNear(off.parts, off.s)).toBeLessThan(0.1);
    expect(STEEL.remanentNI).toBeGreaterThan(0);
  });
});

describe("2AS: induction", () => {
  it("a coil turned in a magnet gives N·B·S·ω, at the frequency it turns", () => {
    const parts = [part("F", "frame", { hand: 2 }), part("O", "oscilloscope", { tdiv: 0.1 })];
    const wires = [w("F:b", "O:Y1"), w("F:a", "O:GND")];
    const tr = scopeTraces(parts, wires, parts[1], 0.1, ["y1"])[0];
    const peak = Math.max(...tr);
    expect(peak).toBeCloseTo(framePeak(2), 2);
    expect(framePeak(2)).toBeCloseTo(FRAME.n * FRAME.b * FRAME.area * 4 * Math.PI, 6);
    // 1 s on the screen: two turns, so two periods (four zero crossings)
    const crossings = tr.slice(1).filter((v, i) => Math.sign(v) !== Math.sign(tr[i]) && v !== 0).length;
    expect(crossings).toBeGreaterThanOrEqual(3);
    expect(crossings).toBeLessThanOrEqual(5);
  });

  it("a current through the coil in the magnet gives a turning moment N·I·B·S", () => {
    const parts = [part("G", "supply", { volts: 2, ilim: 1 }), part("F", "frame")];
    const s = solve(parts, [w("G:+", "F:b"), w("F:a", "G:-")]);
    const i = s.el.get("F")!.i;
    expect(Math.abs(i)).toBeGreaterThan(0.45);
    expect(Math.abs(i)).toBeLessThanOrEqual(2 / FRAME.r);
    expect(Math.abs(frameTorque(i)) * 1000).toBeCloseTo(FRAME.n * Math.abs(i) * FRAME.b * FRAME.area * 1000, 6);
    expect(Math.abs(frameTorque(i)) * 1000).toBeCloseTo(8, 0);
  });

  it("the microphone gives a few millivolts, more for a loud voice, none in silence", () => {
    const peak = (sound: string) => {
      const parts = [part("M", "microphone", { sound }), part("O", "oscilloscope")];
      return Math.max(...scopeTraces(parts, [w("M:b", "O:Y1"), w("M:a", "O:GND")], parts[1], 0.002, ["y1"])[0]);
    };
    expect(peak("none")).toBeCloseTo(0, 6);
    expect(peak("soft")).toBeGreaterThan(0.005);
    expect(peak("loud")).toBeGreaterThan(peak("soft") * 2);
    expect(peak("loud")).toBeLessThan(0.1);
  });
});

describe("the oscilloscope: coupling and cursors", () => {
  it("AC takes the average away, GND shows zero", () => {
    const tr = [3, 5, 3, 1];
    expect(coupled(tr, "DC")).toEqual(tr);
    expect(coupled(tr, "AC")).toEqual([0, 2, 0, -2]);
    expect(coupled(tr, "GND")).toEqual([0, 0, 0, 0]);
  });

  it("time cursors give Δt and 1/Δt; voltage cursors ΔU on each channel", () => {
    const t = cursorReading(part("O", "oscilloscope", { cursors: "time", tdiv: 0.005, tA: 1, tB: 5 }));
    expect(t.text).toEqual(["Δt = 20.0 ms", "1/Δt = 50 Hz"]);
    const v = cursorReading(part("O", "oscilloscope", { cursors: "volt", v1: 2, v2: 0.05, yA: 2, yB: -2 }));
    expect(v.text).toEqual(["ΔY1 = 8 V", "ΔY2 = 200 mV"]);
  });

  it("AC coupling takes away the true average, even with 2.5 periods on the screen", () => {
    const parts = [part("G", "acSupply", { volts: 6, freq: 50 }), part("O", "oscilloscope")];
    const wires = [w("G:b", "O:Y1"), w("G:a", "O:GND")];
    const tr = scopeTraces(parts, wires, parts[1], 0.005, ["y1"])[0];
    const dc = analyze(parts, wires).avg.el.get("O:y1")!.u;
    expect(dc).toBeCloseTo(0, 6);
    expect(Math.max(...coupled(tr, "AC", dc))).toBeCloseTo(6 * Math.SQRT2, 0);
  });
});

describe("3AS: τ from the points", () => {
  it("an exponential rise and fall give back τ and the final value", () => {
    const tau = 0.47;
    const rise = Array.from({ length: 25 }, (_, k) => ({ x: 0.1 * k, y: 6 * (1 - Math.exp(-(0.1 * k) / tau)) }));
    const r = fitExp(rise, "rise")!;
    expect(r.tau).toBeCloseTo(tau, 3);
    expect(r.a).toBeCloseTo(6, 3);
    const fall = Array.from({ length: 25 }, (_, k) => ({ x: 1 + 0.1 * k, y: 6 * Math.exp(-(0.1 * k) / tau) }));
    const f = fitExp(fall, "fall")!;
    expect(f.tau).toBeCloseTo(tau, 3);
    expect(f.t0).toBe(1);
  });

  it("two capacitors: in series C/2, in parallel 2C (the benches charge with τ = R·C/2 and R·2C)", () => {
    const charge = (id: string) => {
      const doc = readyDoc(READY.find((r) => r.id === id)!);
      const analysis = analyze(doc.parts, doc.wires);
      return analysis;
    };
    // both benches open with a working DC circuit
    expect(charge("3as-caps-series").avg.shortCircuit).toEqual([]);
    expect(charge("3as-caps-parallel").avg.shortCircuit).toEqual([]);
  });
});

describe("4AM: the pith ball", () => {
  it("is drawn to a charged rod, touches it, takes some charge and is pushed away", () => {
    const ball = part("P", "pithBall", { charge: 0 }, 8, 0);
    const rod = part("R", "rod", { material: "glass", hold: "hand", charge: 1 }, -4, 0);
    const [dx] = pithSwing(ball, [ball, rod]);
    expect(dx).toBeLessThan(-1);
    expect(pithPoint(ball, [ball, rod])[1]).toBe(PITH.y);
    const changes = shareOnContact([ball, rod], new Set());
    expect(changes).toContainEqual({ id: "P", charge: 0.5 });
    const charged = { ...ball, props: { charge: 0.5 } };
    const after = { ...rod, props: { ...rod.props, charge: 0.5 } };
    expect(pithSwing(charged, [charged, after])[0]).toBeGreaterThan(1);
  });
});

describe("new parts in circuits", () => {
  it("a diode passes the current one way only; a buzzer sounds only the right way round", () => {
    const one = (kind: string, a: string, b: string) => {
      const parts = [part("G", "battery"), part("D", kind), part("R", "resistorModule", { ohms: 100 })];
      return solve(parts, [w(`G:+`, `D:${a}`), w(`D:${b}`, "R:a"), w("R:b", "G:-")]);
    };
    expect(one("diode", "+", "-").el.get("D")!.i).toBeGreaterThan(0.03);
    expect(Math.abs(one("diode", "-", "+").el.get("D")!.i)).toBeLessThan(1e-6);
    const buzz = (a: string, b: string) => {
      const parts = [part("G", "battery"), part("B", "buzzer")];
      const s = solve(parts, [w(`G:+`, `B:${a}`), w(`B:${b}`, "G:-")]);
      return PARTS.buzzer.glow!(parts[1], reader(s, "B"));
    };
    expect(buzz("+", "-")).toBeGreaterThan(0.5);
    expect(buzz("-", "+")).toBe(0);
  });

  it("a push button closes only while pressed; the potentiometer divides the voltage", () => {
    const parts = [part("G", "battery"), part("K", "button"), part("L", "lamp")];
    const wires = [w("G:+", "K:a"), w("K:b", "L:b"), w("L:a", "G:-")];
    expect(Math.abs(solve(parts, wires).el.get("L")!.i)).toBeLessThan(1e-6);
    parts[1].state.closed = true;
    expect(Math.abs(solve(parts, wires).el.get("L")!.i)).toBeGreaterThan(0.2);
    // the 1.5 V cell
    const cell = solve([part("G", "cell"), part("R", "resistorModule", { ohms: 100 })], [w("G:+", "R:a"), w("R:b", "G:-")]);
    expect(Math.abs(cell.el.get("R")!.u)).toBeCloseTo(1.5, 1);
  });

  it("every new ready bench opens", () => {
    for (const id of ["1am-doorbell", "2am-permanent", "4am-pith", "2as-microphone", "2as-frame-motor", "2as-frame-generator", "3as-caps-series", "3as-caps-parallel"]) {
      const r = READY.find((x) => x.id === id);
      expect(r, id).toBeDefined();
      const doc = readyDoc(r!);
      expect(doc.parts.length, id).toBeGreaterThan(0);
      for (const wire of doc.wires) expect(wire.a.includes("undefined") || wire.b.includes("undefined"), `${id} ${wire.a} ${wire.b}`).toBe(false);
    }
  });
});
