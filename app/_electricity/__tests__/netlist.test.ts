import { describe, expect, it } from "vitest";
import type { Drawing, Part, Wire } from "../core/doc";
import { readDoc } from "../core/library";
import { benchComponents, drawnComponents, sameCircuit } from "../core/netlist";
import { benchStore, edit } from "../core/store";
import { placeSymbols, routeNets } from "../schematic/layout";

const part = (id: string, kind: string, extra: Partial<Part> = {}): Part => ({ id, kind, label: id, x: 0, z: 0, rot: 0, props: {}, state: {}, ...extra });
let n = 0;
const w = (a: string, b: string): Wire => ({ id: `w${n++}`, a, b, color: "#000" });
const sym = (id: string, kind: string) => ({ id, kind, x: 0, y: 0, rot: 0 as const });
const line = (a: string, ta: 0 | 1, b: string, tb: 0 | 1) => ({ id: `l${n++}`, a: { sym: a, term: ta }, b: { sym: b, term: tb } });

// bench: battery → switch → lamp → battery
const parts = [part("G", "battery"), part("K", "switch"), part("L", "lamp")];
const wires = [w("G:+", "K:a"), w("K:b", "L:a"), w("L:b", "G:-")];

describe("schematic check", () => {
  it("a drawing of the same loop matches, in any order and either way round for lamps and switches", () => {
    // battery terms: 0 = −, 1 = +
    const d: Drawing = {
      symbols: [sym("b", "battery"), sym("l", "lamp"), sym("k", "switch")],
      lines: [line("b", 1, "k", 1), line("k", 0, "l", 1), line("l", 0, "b", 0)],
    };
    expect(sameCircuit(benchComponents({ parts, wires }), drawnComponents(d))).toBe(true);
  });

  it("lamp and switch swapped in the loop is drawn as another circuit", () => {
    const d: Drawing = {
      symbols: [sym("b", "battery"), sym("l", "lamp"), sym("k", "switch")],
      lines: [line("b", 1, "l", 1), line("l", 0, "k", 0), line("k", 1, "b", 0)],
    };
    expect(sameCircuit(benchComponents({ parts, wires }), drawnComponents(d))).toBe(false);
  });

  it("a missing lamp, an extra lamp or a parallel lamp does not match", () => {
    const loop2: Drawing = { symbols: [sym("b", "battery"), sym("k", "switch")], lines: [line("b", 1, "k", 0), line("k", 1, "b", 0)] };
    expect(sameCircuit(benchComponents({ parts, wires }), drawnComponents(loop2))).toBe(false);
    const parallel: Drawing = {
      symbols: [sym("b", "battery"), sym("l", "lamp"), sym("k", "switch")],
      lines: [line("b", 1, "l", 0), line("l", 1, "b", 0), line("b", 1, "k", 0), line("k", 1, "b", 0)],
    };
    expect(sameCircuit(benchComponents({ parts, wires }), drawnComponents(parallel))).toBe(false);
  });

  it("an LED drawn the wrong way round does not match", () => {
    const bparts = [part("G", "battery"), part("bb", "breadboard"), part("D", "led", { host: "bb", col: 6, row: "d" })];
    const bw = [w("G:+", "bb:h6.a"), w("bb:h7.a", "G:-")];
    const ok: Drawing = { symbols: [sym("b", "battery"), sym("d", "led")], lines: [line("b", 1, "d", 0), line("d", 1, "b", 0)] };
    const wrong: Drawing = { symbols: [sym("b", "battery"), sym("d", "led")], lines: [line("b", 1, "d", 1), line("d", 0, "b", 0)] };
    expect(sameCircuit(benchComponents({ parts: bparts, wires: bw }), drawnComponents(ok))).toBe(true);
    expect(sameCircuit(benchComponents({ parts: bparts, wires: bw }), drawnComponents(wrong))).toBe(false);
  });

  it("parts joined only to each other, with no source, are left out", () => {
    const more = [...parts, part("bb", "breadboard"), part("R", "resistor", { host: "bb", col: 2, row: "b" }), part("D", "led", { host: "bb", col: 6, row: "d" })];
    const d: Drawing = {
      symbols: [sym("b", "battery"), sym("l", "lamp"), sym("k", "switch")],
      lines: [line("b", 1, "k", 0), line("k", 1, "l", 0), line("l", 1, "b", 0)],
    };
    expect(sameCircuit(benchComponents({ parts: more, wires }), drawnComponents(d))).toBe(true);
  });

  it("parts lying unconnected on the bench are left out", () => {
    const more = [...parts, part("L9", "lamp")];
    const d: Drawing = {
      symbols: [sym("b", "battery"), sym("l", "lamp"), sym("k", "switch")],
      lines: [line("b", 1, "k", 0), line("k", 1, "l", 0), line("l", 1, "b", 0)],
    };
    expect(sameCircuit(benchComponents({ parts: more, wires }), drawnComponents(d))).toBe(true);
  });
});

describe("automatic schematic", () => {
  it("places every symbol without overlaps and draws each net", () => {
    const placed = placeSymbols({ parts, schematic: {} });
    expect(placed).toHaveLength(3);
    for (let i = 0; i < placed.length; i++)
      for (let j = i + 1; j < placed.length; j++) expect(Math.abs(placed[i].x - placed[j].x) >= 60 || Math.abs(placed[i].y - placed[j].y) >= 40).toBe(true);
    const nets = routeNets({ parts, wires }, placed);
    expect(nets).toHaveLength(3);
    for (const net of nets) for (const p of net.paths) for (let k = 1; k < p.length; k++) expect(p[k].x === p[k - 1].x || p[k].y === p[k - 1].y).toBe(true);
  });

  it("a symbol the user moved stays where it was put", () => {
    const placed = placeSymbols({ parts, schematic: { L: { x: 500, y: 500, rot: 1 } } });
    expect(placed.find((s) => s.id === "L")).toMatchObject({ x: 500, y: 500, rot: 1 });
  });
});

describe("saving and undo", () => {
  it("reads back a bench and drops what cannot be", () => {
    const d = readDoc({
      benchId: "b1",
      title: "T",
      parts: [part("G", "battery"), { id: "x", kind: "unknown" }, part("D", "led", { host: "gone", col: 1, row: "a" })],
      wires: [w("G:+", "G:-"), w("G:+", "x:a")],
      drawing: { symbols: [sym("s", "lamp")], lines: [line("s", 0, "nope", 1)] },
    });
    expect(d.parts.map((p) => p.id)).toEqual(["G"]);
    expect(d.wires).toHaveLength(1);
    expect(d.drawing.symbols).toHaveLength(1);
    expect(d.drawing.lines).toHaveLength(0);
  });

  it("undo and redo; a drag is one step", () => {
    benchStore.load(readDoc({ benchId: "u", parts: [part("G", "battery")] }));
    benchStore.change((d) => edit.addPart(d, part("L", "lamp")));
    benchStore.begin();
    for (let x = 1; x <= 5; x++) benchStore.live((d) => edit.movePart(d, "L", { x }));
    benchStore.end();
    expect(benchStore.get().doc.parts.find((p) => p.id === "L")!.x).toBe(5);
    benchStore.undo();
    expect(benchStore.get().doc.parts.find((p) => p.id === "L")!.x).toBe(0);
    benchStore.undo();
    expect(benchStore.get().doc.parts.map((p) => p.id)).toEqual(["G"]);
    benchStore.redo();
    benchStore.redo();
    expect(benchStore.get().doc.parts.find((p) => p.id === "L")!.x).toBe(5);
  });

  it("removing a breadboard removes its parts and their cables", () => {
    const d0 = readDoc({
      benchId: "r",
      parts: [part("G", "battery"), part("bb", "breadboard"), part("R", "resistor", { host: "bb", col: 2, row: "b" })],
      wires: [w("G:+", "bb:h2.a")],
    });
    const d1 = edit.removeParts(d0, ["bb"]);
    expect(d1.parts.map((p) => p.id)).toEqual(["G"]);
    expect(d1.wires).toHaveLength(0);
  });
});
