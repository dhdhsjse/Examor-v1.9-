import { describe, expect, it } from "vitest";
import { LAMP_BLOW } from "../catalog/parts";
import { T_RATED, depletion, diodeDefaults, glowOf, resistorBands, solveDiode, solveLamp, solveResistor } from "../study/dc";

const says = (ohms: number, n: 2 | 3) => resistorBands(ohms, n).map((b) => `${b.name}:${b.says}`);

describe("study of parts: resistor, lamp, diode", () => {
  it("reads values as colour bands (4 bands ±5 %, 5 bands ±1 %)", () => {
    expect(says(220, 2)).toEqual(["red:2", "red:2", "brown:×10¹", "gold:±5 %"]);
    expect(says(4700, 2)).toEqual(["yellow:4", "violet:7", "red:×10²", "gold:±5 %"]);
    expect(says(10, 2)).toEqual(["brown:1", "black:0", "black:×10⁰", "gold:±5 %"]);
    expect(says(220, 3)).toEqual(["red:2", "red:2", "black:0", "black:×10⁰", "brown:±1 %"]);
    expect(says(47, 3)).toEqual(["yellow:4", "violet:7", "black:0", "gold:×0.1", "brown:±1 %"]);
  });

  it("a resistor follows U = R·I and warns above its power rating", () => {
    const s = solveResistor({ model: "carbon", ohms: 220, e: 6 });
    expect(s.i).toBeCloseTo(6 / 220);
    expect(s.p).toBeCloseTo(36 / 220);
    expect(s.heat).toBeLessThan(1);
    expect(solveResistor({ model: "carbon", ohms: 220, e: 12 }).heat).toBeGreaterThan(1);
    expect(solveResistor({ model: "wirewound", ohms: 220, e: 12 }).heat).toBeLessThan(1);
  });

  it("the filament: rated current at the rated voltage, more than proportional below (cold = smaller R)", () => {
    const at6 = solveLamp("6V", 6);
    expect(at6.i).toBeCloseTo(0.2, 3);
    expect(at6.t).toBeCloseTo(T_RATED, -1);
    const at3 = solveLamp("6V", 3);
    expect(at3.i).toBeGreaterThan(0.1);
    expect(at3.r).toBeLessThan(at6.r);
    // cold, about a fourteenth of its hot resistance
    expect(at6.r / at6.r0).toBeCloseTo((T_RATED / 293) ** 1.2, 1);
    // it burns out above the bench's limit: LAMP_BLOW × its rated power
    expect(solveLamp("6V", 9).burns).toBe(false);
    const hot = solveLamp("6V", 11);
    expect(hot.burns).toBe(true);
    expect(hot.p).toBeGreaterThan(1.2 * LAMP_BLOW * 0.98);
  });

  it("glows from dark to white with the temperature", () => {
    expect(glowOf(600).light).toBe(0);
    expect(glowOf(1500).light).toBeGreaterThan(0);
    expect(glowOf(T_RATED).light).toBeCloseTo(1);
  });

  it("the diode conducts forward above its threshold and blocks in reverse", () => {
    const si = { ...diodeDefaults(), model: "junction" as const, e: 3, r: 220 };
    const f = solveDiode(si);
    expect(f.u).toBeGreaterThan(0.6);
    expect(f.u).toBeLessThan(0.7);
    expect(f.i).toBeCloseTo((3 - f.u) / 220, 6);
    expect(f.on).toBe(true);
    const r = solveDiode({ ...si, e: -3 });
    expect(Math.abs(r.i)).toBeLessThan(1e-6);
    expect(r.u).toBeCloseTo(-3, 3);
    expect(solveDiode({ ...si, e: 0.4 }).on).toBe(false);
    // a red LED: about 1.9 V; too much current destroys it
    const led = solveDiode({ ...si, model: "led", color: "red", e: 5 });
    expect(led.u).toBeGreaterThan(1.8);
    expect(led.u).toBeLessThan(2);
    expect(solveDiode({ ...si, model: "led", color: "red", e: 12, r: 47 }).burns).toBe(true);
    // the depletion zone: narrower forward, wider in reverse
    expect(depletion(0.5)).toBeLessThan(depletion(0));
    expect(depletion(-3)).toBeGreaterThan(depletion(0));
  });
});
