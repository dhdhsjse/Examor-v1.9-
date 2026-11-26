import { describe, expect, it } from "vitest";
import { ALTERNATOR } from "../catalog/alternating";
import { multimeterReading } from "../catalog/instruments";
import { defOf } from "../catalog/parts";
import { analyze, scopeTraces } from "../core/ac";
import { leavesCharge, pivotSwing, shareOnContact } from "../core/charges";
import type { Part, Rot, Wire } from "../core/doc";
import { reader, solve } from "../core/solver";

const part = (id: string, kind: string, props: Part["props"] = {}, x = 0, z = 0, rot: Rot = 0): Part => ({
  id,
  kind,
  label: id,
  x,
  z,
  rot,
  props,
  state: { ...defOf(kind)?.initial },
});
let n = 0;
const w = (a: string, b: string): Wire => ({ id: `w${n++}`, a, b, color: "#000" });

describe("4AM: alternating current", () => {
  const acR = (props: Part["props"] = {}) => {
    const parts = [part("G", "acSupply", { volts: 6, freq: 50, ...props }), part("R", "resistorModule", { ohms: 100 })];
    return { parts, wires: [w("G:b", "R:a"), w("R:b", "G:a")] };
  };
  it("a 6 V~ supply on a resistor: effective current 6 / R, average zero", () => {
    const { parts, wires } = acR();
    const a = analyze(parts, wires);
    expect(a.ac).toBe(true);
    expect(a.slow).toBe(false);
    expect(a.rms.el.get("R")!.i).toBeCloseTo(6 / 100.5, 3);
    expect(Math.abs(a.avg.el.get("R")!.i)).toBeLessThan(1e-6);
    expect(a.rms.el.get("R")!.p).toBeCloseTo((6 / 100.5) ** 2 * 100, 3);
  });
  it("the multimeter: V~ shows the effective voltage, V⎓ shows zero", () => {
    const parts = [part("G", "acSupply", { volts: 6 }), part("X", "multimeter", { dial: "VAC20" })];
    const wires = [w("G:b", "X:V"), w("G:a", "X:COM")];
    const a = analyze(parts, wires);
    expect(multimeterReading(parts[1], reader(a.avg, "X"), reader(a.rms, "X")).text).toBe("6.00");
    const dc = [part("G", "acSupply", { volts: 6 }), part("X", "multimeter", { dial: "V20" })];
    const b = analyze(dc, wires);
    expect(Math.abs(Number(multimeterReading(dc[1], reader(b.avg, "X"), reader(b.rms, "X")).text))).toBeLessThan(0.02);
  });
  it("slow AC is shown live", () => {
    const { parts, wires } = acR({ freq: 1 });
    expect(analyze(parts, wires).slow).toBe(true);
  });
  it("the alternator: the faster it turns, the bigger and the more frequent the voltage", () => {
    const peak = (speed: number) => {
      const parts = [part("G", "alternator", { speed }), part("O", "oscilloscope", { tdiv: 0.5 })];
      const tr = scopeTraces(parts, [w("G:b", "O:Y1"), w("G:a", "O:GND")], parts[1], 0.5, ["y1"])[0];
      return Math.max(...tr);
    };
    expect(peak(2)).toBeCloseTo(ALTERNATOR.kPeak * 2, 1);
    expect(peak(10)).toBeCloseTo(ALTERNATOR.kPeak * 10, 0);
    expect(peak(0)).toBe(0);
  });
  it("the oscilloscope shows the peak voltage and the period", () => {
    const parts = [part("G", "acSupply", { volts: 6, freq: 50 }), part("O", "oscilloscope", { tdiv: 0.005 })];
    const tr = scopeTraces(parts, [w("G:b", "O:Y1"), w("G:a", "O:GND")], parts[1], 0.005, ["y1", "y2"]);
    expect(Math.max(...tr[0])).toBeCloseTo(6 * Math.SQRT2, 1);
    // 50 ms on the screen at 50 Hz: two and a half periods, so 2 or 3 rising crossings
    let rising = 0;
    for (let k = 1; k < tr[0].length; k++) if (tr[0][k - 1] < 0 && tr[0][k] >= 0) rising++;
    expect(rising).toBeGreaterThanOrEqual(2);
    expect(rising).toBeLessThanOrEqual(3);
    // Y2 is not connected: (almost) nothing
    expect(Math.max(...tr[1].map(Math.abs))).toBeLessThan(0.01);
  });
  it("an LED on AC lets the current through one way only", () => {
    const parts = [part("G", "acSupply", { volts: 6, freq: 2 }), part("D", "ledModule")];
    const wires = [w("G:b", "D:+"), w("D:-", "G:a")];
    const on = solve(parts, wires, 0.125).el.get("D")!.i; // positive half
    const off = solve(parts, wires, 0.375).el.get("D")!.i; // negative half
    expect(on).toBeGreaterThan(0.01);
    expect(Math.abs(off)).toBeLessThan(1e-6);
  });
});

describe("4AM: static electricity", () => {
  const rod = (q: number, hold: string, x = 0, z = 0, material = "glass") => part("R", "rod", { material, charge: q, hold }, x, z);
  it("a charged rod held so its end touches the knob gives half its charge, once per touch", () => {
    const es = part("E", "electroscope", { charge: 0 }, 8, 0);
    const touching = new Set<string>();
    // rod 16 cm long, centred at x = 0: its end is at x = 8, at the knob
    expect(shareOnContact([rod(1, "hand"), es], touching)).toEqual([
      { id: "E", charge: 0.5 },
      { id: "R", charge: 0.5 },
    ]);
    // still touching: nothing more
    expect(shareOnContact([rod(0.5, "hand"), { ...es, props: { charge: 0.5 } }], touching)).toEqual([]);
    // a rod lying on the table does not reach the knob
    expect(shareOnContact([rod(1, "table"), es], new Set())).toEqual([]);
  });
  it("influence: a charged rod near the knob spreads the leaves; taken away, they close", () => {
    const es = part("E", "electroscope", { charge: 0 }, 12, 0);
    expect(Math.abs(leavesCharge(es, [es, rod(-1, "hand", 0, 0, "plastic")]))).toBeGreaterThan(0.1);
    expect(leavesCharge(es, [es, rod(-1, "hand", -40, 20, "plastic")])).toBe(0);
  });
  it("on a pivot: unlike charges attract, like charges repel", () => {
    const pivoted = rod(1, "pivot");
    const other = (q: number) => part("O", "rod", { material: "plastic", charge: q, hold: "pivot" }, 10, 6);
    const attract = pivotSwing(pivoted, [pivoted, other(-1)]);
    const repel = pivotSwing(pivoted, [pivoted, other(1)]);
    expect(attract).not.toBe(0);
    expect(Math.sign(attract)).toBe(-Math.sign(repel));
    expect(pivotSwing(pivoted, [pivoted])).toBe(0);
  });
});
