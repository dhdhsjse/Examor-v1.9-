import { describe, expect, it } from "vitest";
import { LAPLACE, laplaceForce } from "../catalog/magnets";
import { PARTS, defOf } from "../catalog/parts";
import type { Part, Rot, Wire } from "../core/doc";
import { magnitude } from "../core/field";
import { benchComponents } from "../core/netlist";
import { benchFieldOf, reader, solve } from "../core/solver";

const part = (id: string, kind: string, x = 0, z = 0, props: Part["props"] = {}, rot: Rot = 0): Part => ({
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
const compassDeg = (parts: Part[], wires: Wire[], id = "C") => {
  const s = solve(parts, wires);
  const c = parts.find((p) => p.id === id)!;
  return PARTS.compass.reading!(c, reader(s, id), benchFieldOf(parts, s)).value!;
};

describe("magnets and the compass", () => {
  it("far from any magnet the compass points north", () => {
    expect(Math.abs(compassDeg([part("C", "compass", 30, 10)], []))).toBeLessThan(0.5);
  });
  it("beyond a magnet's north pole it points away from it; beyond the south pole, towards it", () => {
    // magnet along x, north at +x: on both sides the field runs along +x (out of N, into S); the Earth adds a little north
    expect(Math.abs(compassDeg([part("M", "barMagnet"), part("C", "compass", 10, 0)], []) - 90)).toBeLessThan(2);
    expect(Math.abs(compassDeg([part("M", "barMagnet"), part("C", "compass", -10, 0)], []) - 90)).toBeLessThan(2);
  });
  it("turning the magnet round turns the compass round", () => {
    expect(Math.abs(compassDeg([part("M", "barMagnet", 0, 0, {}, 2), part("C", "compass", 10, 0)], []) + 90)).toBeLessThan(2);
  });
});

describe("Oersted, the coil, the teslameter", () => {
  // the wire turned along north–south (rot 1), the compass under it
  const oersted = (current: boolean, reversed = false) => {
    const parts = [part("G", "supply", -30, 0, { volts: 6, ilim: 5 }), part("W", "oersted", 0, 0, {}, 1), part("C", "compass", 0, 0)];
    const wires = current ? (reversed ? [w("G:+", "W:b"), w("W:a", "G:-")] : [w("G:+", "W:a"), w("W:b", "G:-")]) : [];
    return compassDeg(parts, wires);
  };
  it("a current in a wire above the compass turns its needle, the other way when reversed", () => {
    expect(Math.abs(oersted(false))).toBeLessThan(0.5);
    const a = oersted(true);
    const b = oersted(true, true);
    expect(Math.abs(a)).toBeGreaterThan(30);
    expect(Math.sign(a)).toBe(-Math.sign(b));
  });
  it("inside a coil: B = μ0·N·I/L, proportional to the current; an iron core makes it much stronger", () => {
    const inside = (volts: number, core = "none") => {
      const parts = [part("G", "supply", -30, 0, { volts, ilim: 5 }), part("B", "coil", 0, 0, { turns: 500, core })];
      const s = solve(parts, [w("G:+", "B:a"), w("B:b", "G:-")]);
      const i = s.el.get("B")!.i;
      return { b: magnitude(benchFieldOf(parts, s)([0, 3, 0])), i };
    };
    const one = inside(2.5);
    expect(one.b).toBeCloseTo((4 * Math.PI * 1e-7 * 500 * one.i) / 0.08, 6);
    const two = inside(5);
    expect(two.b / one.b).toBeCloseTo(two.i / one.i, 3);
    expect(inside(2.5, "iron").b).toBeGreaterThan(20 * one.b);
  });
  it("the teslameter's probe reads the field where its tip is", () => {
    // probe tip 9.5 cm in front (−z) of the meter: put it between the U magnet's poles
    const parts = [part("U", "uMagnet", 0, 0), part("T", "teslameter", 0, 5.7)];
    const s = solve(parts, []);
    const r = PARTS.teslameter.reading!(parts[1], reader(s, "T"), benchFieldOf(parts, s));
    expect(r.unit).toBe("T");
    expect(r.value!).toBeGreaterThan(0.02);
    const far = [part("T", "teslameter", 40, 20)];
    expect(PARTS.teslameter.reading!(far[0], reader(solve(far, []), "T"), benchFieldOf(far, solve(far, []))).value!).toBeLessThan(1e-5);
  });
});

describe("Laplace force", () => {
  const rails = (north: string, reversed = false) => {
    const parts = [part("G", "supply", -30, 0, { volts: 3, ilim: 2 }), part("R", "laplace", 0, 0, { north })];
    const s = solve(parts, reversed ? [w("G:+", "R:b"), w("R:a", "G:-")] : [w("G:+", "R:a"), w("R:b", "G:-")]);
    return { f: laplaceForce(parts[1], reader(s, "R")), i: s.el.get("R")!.i };
  };
  it("F = B·I·L, reversed with the current or with the magnet", () => {
    const a = rails("top");
    expect(Math.abs(a.f)).toBeCloseTo(LAPLACE.b * Math.abs(a.i) * (LAPLACE.rodLength / 100), 6);
    expect(Math.abs(a.i)).toBeCloseTo(2, 3); // the supply holds its 2 A limit
    expect(Math.sign(rails("top", true).f)).toBe(-Math.sign(a.f));
    expect(Math.sign(rails("bottom").f)).toBe(-Math.sign(a.f));
  });
  it("in the schematic the rails and the straight wire are plain wires", () => {
    const parts = [part("G", "battery"), part("R", "laplace"), part("L", "lamp")];
    const comps = benchComponents({ parts, wires: [w("G:+", "R:a"), w("R:b", "L:b"), w("L:a", "G:-")] });
    const g = comps.find((c) => c.id === "G")!;
    const l = comps.find((c) => c.id === "L")!;
    // battery + and the lamp's b are one net through the rails
    expect(g.nets[1]).toBe(l.nets[0] === g.nets[0] ? l.nets[1] : l.nets[0] === g.nets[1] ? l.nets[0] : l.nets[1]);
  });
});
