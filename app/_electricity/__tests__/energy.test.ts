import { describe, expect, it } from "vitest";
import { CALORIMETER, HOIST, ROOM, WATER_C, heatOf, hoistEnergies, stepEnergy, temperatureOf } from "../catalog/energy";
import { defOf } from "../catalog/parts";
import { READY_LEVELS } from "../catalog/ready";
import type { Part, Wire } from "../core/doc";
import { readDoc } from "../core/library";
import { solve } from "../core/solver";

const part = (id: string, kind: string, props: Part["props"] = {}): Part => ({ id, kind, label: id, x: 0, z: 0, rot: 0, props, state: { ...defOf(kind)?.initial } });
let n = 0;
const w = (a: string, b: string): Wire => ({ id: `w${n++}`, a, b, color: "#000" });
const run = (parts: Part[], wires: Wire[], seconds: number) => {
  const s = solve(parts, wires);
  let sim = {};
  for (let k = 0; k < seconds * 2; k++) sim = stepEnergy(parts, (id) => s.el.get(id)?.p ?? 0, sim, 0.5);
  return { sim, s };
};

describe("2AS: the Joule effect", () => {
  it("the heat given is Q = R·I²·Δt, and the water warms by about Q / (m·c + C)", () => {
    const parts = [part("G", "supply", { volts: 6, ilim: 2 }), part("C", "calorimeter", { ohms: 10, water: 200 })];
    const { sim, s } = run(parts, [w("G:+", "C:b"), w("C:a", "G:-")], 300);
    const i = s.el.get("C")!.i;
    const q = 10 * i * i * 300;
    expect(heatOf(sim, "C")).toBeCloseTo(q, 0);
    const ideal = q / (0.2 * WATER_C + CALORIMETER.capacity);
    const rise = temperatureOf(sim, "C") - ROOM;
    // a little less than ideal: the calorimeter loses a little to the room
    expect(rise).toBeLessThan(ideal);
    expect(rise).toBeGreaterThan(0.9 * ideal);
  });
  it("twice the current heats four times as fast", () => {
    const rise = (volts: number) => {
      const parts = [part("G", "supply", { volts, ilim: 2 }), part("C", "calorimeter", { ohms: 10, water: 400 })];
      return temperatureOf(run(parts, [w("G:+", "C:b"), w("C:a", "G:-")], 60).sim, "C") - ROOM;
    };
    expect(rise(8) / rise(4)).toBeCloseTo(4, 1);
  });
});

describe("2AS: energy chain", () => {
  it("the motor lifts the load; the load gets only part of the electrical energy", () => {
    const parts = [part("G", "supply", { volts: 6, ilim: 2 }), part("M", "hoist", { mass: 500 })];
    const { sim } = run(parts, [w("G:+", "M:b"), w("M:a", "G:-")], 0.5);
    const e = hoistEnergies(parts[1], sim);
    expect(e.ep).toBeGreaterThan(0);
    expect(e.ep / e.we).toBeCloseTo(HOIST.efficiency, 2);
  });
  it("it stops at the top of the mast", () => {
    const parts = [part("G", "supply", { volts: 6, ilim: 2 }), part("M", "hoist", { mass: 100 })];
    const { sim } = run(parts, [w("G:+", "M:b"), w("M:a", "G:-")], 60);
    expect(hoistEnergies(parts[1], sim).ep).toBeCloseTo(0.1 * HOIST.g * HOIST.top, 6);
  });
});

describe("data with time", () => {
  it("a recorded row keeps its bench time", () => {
    const d = readDoc({ benchId: "t", parts: [], data: { rows: [{ id: "r", t: 12.5, v: {} }, { id: "s", v: {} }], x: null, y: null } });
    expect(d.data.rows[0].t).toBe(12.5);
    expect(d.data.rows[1].t).toBeUndefined();
  });
  it("ready benches are listed from 1AM to 3AS", () => {
    expect(READY_LEVELS.slice(0, 4)).toEqual(["1AM", "2AM", "3AM", "4AM"]);
    expect(READY_LEVELS.indexOf("1AS")).toBeLessThan(READY_LEVELS.indexOf("2AS"));
  });
});
