import { describe, expect, it } from "vitest";
import { defOf } from "../catalog/parts";
import type { Part, Wire } from "../core/doc";
import { type ReactiveState, reactiveKeys, solve, stepCircuit } from "../core/solver";

const part = (id: string, kind: string, props: Part["props"] = {}, state: Part["state"] = {}): Part => ({
  id,
  kind,
  label: id,
  x: 0,
  z: 0,
  rot: 0,
  props,
  state: { ...defOf(kind)?.initial, ...state },
});
let n = 0;
const w = (a: string, b: string): Wire => ({ id: `w${n++}`, a, b, color: "#000" });

/** runs the circuit for `seconds` with steps of dt, calling `probe` after each step */
function run(parts: Part[], wires: Wire[], seconds: number, dt: number, probe: (t: number, s: ReturnType<typeof solve>, st: ReactiveState) => void, from: ReactiveState = {}) {
  let state = from;
  let t = 0;
  for (let k = 0; k < Math.round(seconds / dt); k++) {
    const r = stepCircuit(parts, wires, t, dt, state);
    state = r.state;
    t += dt;
    probe(t, r.sol, state);
  }
  return state;
}

describe("3AS: RC", () => {
  // 6 V supply, 1 kΩ, 1 mF: τ = 1 s
  const parts = [part("G", "supply", { volts: 6, ilim: 2 }), part("R", "resistorModule", { ohms: 1000 }), part("C", "capacitor", { farads: 1e-3 })];
  const wires = [w("G:+", "R:a"), w("R:b", "C:a"), w("C:b", "G:-")];
  it("charging: uc = E(1 − e^(−t/τ)), 63 % at t = τ", () => {
    let at1 = 0;
    let at5 = 0;
    run(parts, wires, 5, 0.005, (t, _s, st) => {
      if (Math.abs(t - 1) < 1e-9) at1 = st.C.v;
      if (Math.abs(t - 5) < 1e-9) at5 = st.C.v;
    });
    const E = 6 * (1000 / 1000.05);
    expect(at1).toBeCloseTo(E * (1 - Math.exp(-1)), 2);
    expect(at5 / E).toBeGreaterThan(0.99);
  });
  it("discharging through the resistor: uc = U0·e^(−t/τ)", () => {
    const dis = [part("R", "resistorModule", { ohms: 1000 }), part("C", "capacitor", { farads: 1e-3 })];
    let at1 = 0;
    run(dis, [w("R:a", "C:a"), w("R:b", "C:b")], 1, 0.002, (_t, _s, st) => (at1 = st.C.v), { C: { v: 6, i: 0 } });
    expect(at1).toBeCloseTo(6 * Math.exp(-1), 2);
  });
  it("the circuit as it is: a charged capacitor drives current back through the resistor", () => {
    const dis = [part("R", "resistorModule", { ohms: 1000 }), part("C", "capacitor", { farads: 1e-3 })];
    const s = solve(dis, [w("R:a", "C:a"), w("R:b", "C:b")], 0, { state: { C: { v: 6, i: 0 } } });
    expect(Math.abs(s.el.get("R")!.i)).toBeCloseTo(0.006, 4);
    expect(reactiveKeys(dis)).toEqual(["C"]);
  });
});

describe("3AS: RL", () => {
  it("the current rises to E/(R + r) with τ = L/(R + r)", () => {
    // 6 V, R = 50 Ω, coil 1 H with r = 10 Ω: τ = 1/60 s
    const parts = [part("G", "supply", { volts: 6, ilim: 2 }), part("R", "resistorModule", { ohms: 47 }), part("B", "inductor", { henry: 1, r: 10 })];
    const wires = [w("G:+", "R:a"), w("R:b", "B:a"), w("B:b", "G:-")];
    const total = 47 + 10 + 0.05 + 0.02;
    const tau = 1 / total;
    let atTau = 0;
    const st = run(parts, wires, 10 * tau, tau / 200, (t, _s, s) => {
      if (Math.abs(t - tau) < tau / 400) atTau = s.B.i;
    });
    expect(st.B.i).toBeCloseTo(6 / total, 3);
    expect(atTau / (6 / total)).toBeCloseTo(1 - Math.exp(-1), 2);
  });
});

describe("3AS: RLC oscillations", () => {
  const T0 = 2 * Math.PI * Math.sqrt(1 * 1e-4);
  const crossings = (r: number, neg = 0) => {
    const parts = [part("C", "capacitor", { farads: 1e-4 }), part("B", "inductor", { henry: 1, r }), ...(neg ? [part("N", "negR", { ohms: neg })] : [])];
    const wires = neg ? [w("C:a", "B:a"), w("B:b", "N:a"), w("N:b", "C:b")] : [w("C:a", "B:a"), w("B:b", "C:b")];
    const times: number[] = [];
    let last = 5;
    let peak = 0;
    run(
      parts,
      wires,
      6 * T0,
      T0 / 400,
      (t, _s, st) => {
        if (last > 0 && st.C.v <= 0) times.push(t);
        last = st.C.v;
        if (t > 5 * T0) peak = Math.max(peak, Math.abs(st.C.v));
      },
      { C: { v: 5, i: 0 } },
    );
    return { times, peak };
  };
  it("free oscillations: pseudo-period close to 2π√(LC), the amplitude dies down", () => {
    const { times, peak } = crossings(10);
    const period = (times[times.length - 1] - times[0]) / (times.length - 1);
    expect(period / T0).toBeCloseTo(1, 1);
    expect(peak).toBeLessThan(5);
    expect(peak).toBeGreaterThan(0.1);
  });
  it("maintained: a −R equal to the circuit's resistance keeps the amplitude", () => {
    const { peak } = crossings(10, 10);
    expect(peak).toBeGreaterThan(4.6);
    expect(peak).toBeLessThan(5.4);
  });
});

describe("3AS: signal generator", () => {
  it("square 0/E gives E then 0", () => {
    const parts = [part("G", "gbf", { wave: "square01", freq: 1, amp: 5 }), part("R", "resistorModule", { ohms: 1000 })];
    const wires = [w("G:out", "R:a"), w("R:b", "G:gnd")];
    expect(solve(parts, wires, 0.25).el.get("R")!.u).toBeCloseTo(5 * (1000 / 1050), 3);
    expect(Math.abs(solve(parts, wires, 0.75).el.get("R")!.u)).toBeLessThan(1e-6);
  });
});
