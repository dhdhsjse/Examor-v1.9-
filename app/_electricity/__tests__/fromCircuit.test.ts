import { describe, expect, it } from "vitest";
import type { CircuitComponent, CircuitWire } from "@/app/_lib/circuit/types";
import { benchFromCircuit, circuitNodes, parseValue } from "../core/fromCircuit";
import { reader, solve } from "../core/solver";

const comp = (id: string, type: CircuitComponent["type"], x: number, y: number, rotation = 0, value = "", label = ""): CircuitComponent => ({
  id,
  type,
  x,
  y,
  rotation,
  label,
  value,
});
const wire = (id: string, ...points: number[]): CircuitWire => ({ id, points });

// a loop drawn as in a textbook: the battery standing on the left (+ at the bottom), R on top, the lamp standing on the right,
// the ammeter at the bottom; the voltmeter across the lamp, joined to the loop's wires in a T
const components = [
  comp("E", "battery", 100, 200, 90, "6 V", "E"),
  comp("R", "resistor", 200, 100, 0, "10 Ω", "R"),
  comp("L", "lamp", 300, 200, 90),
  comp("A", "ammeter", 200, 300),
  comp("V", "voltmeter", 380, 200, 90),
];
const wires = [
  wire("w1", 100, 160, 100, 100, 160, 100),
  wire("w2", 240, 100, 300, 100, 300, 160),
  wire("w3", 300, 240, 300, 300, 240, 300),
  wire("w4", 160, 300, 100, 300, 100, 240),
  wire("w5", 380, 160, 380, 120, 300, 120),
  wire("w6", 380, 240, 380, 280, 300, 280),
];

describe("2D circuit → bench", () => {
  it("reads values with their prefixes", () => {
    expect(parseValue("10 kΩ")).toBe(10000);
    expect(parseValue("4,7 μF")).toBeCloseTo(4.7e-6);
    expect(parseValue("100 mH")).toBeCloseTo(0.1);
    expect(parseValue("6 V")).toBe(6);
    expect(parseValue("")).toBeNull();
  });

  it("finds the nodes, T junctions included", () => {
    const nodes = circuitNodes({ components, wires });
    expect(nodes).toHaveLength(4);
    expect(nodes.map((n) => n.length).sort()).toEqual([2, 2, 3, 3]);
  });

  it("makes the modules, the cables and a working circuit with meters the right way round", () => {
    const doc = benchFromCircuit({ components, wires });
    expect(doc.parts.map((p) => p.kind).sort()).toEqual(["ammeter", "lamp", "resistorModule", "supply", "voltmeter"]);
    expect(doc.parts.find((p) => p.kind === "supply")?.props.volts).toBe(6);
    expect(doc.parts.find((p) => p.kind === "resistorModule")?.props.ohms).toBe(10);
    expect(doc.parts.find((p) => p.kind === "lamp")?.props.rating).toBe("6V");
    expect(doc.parts.find((p) => p.kind === "supply")?.label).toBe("E");
    // 4 nodes of 2, 2, 3, 3 terminals: 1 + 1 + 2 + 2 cables
    expect(doc.wires).toHaveLength(6);
    // no two plates on top of each other
    for (const a of doc.parts)
      for (const b of doc.parts) if (a !== b) expect(Math.abs(a.x - b.x) >= 9 || Math.abs(a.z - b.z) >= 8).toBe(true);
    const sol = solve(doc.parts, doc.wires);
    const am = doc.parts.find((p) => p.kind === "ammeter")!;
    const vm = doc.parts.find((p) => p.kind === "voltmeter")!;
    expect(reader(sol, am.id)("")!.i).toBeGreaterThan(0.05);
    expect(reader(sol, vm.id)("")!.u).toBeGreaterThan(1);
    // and the schematic keeps the drawing's places
    expect(Object.keys(doc.schematic)).toHaveLength(5);
  });
});
