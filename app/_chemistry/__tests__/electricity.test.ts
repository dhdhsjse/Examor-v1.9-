import { describe, expect, it } from "vitest";
import type { Item } from "../core/bench";
import { bridged, electrodeMass, F, solve, type Wire } from "../core/circuit";
import { conductivity } from "../core/measure";
import { pourFromRecipe, RECIPES } from "../core/reagents";
import { settle } from "../core/reactions";
import { createLabStore, readBench } from "../core/store";

// Step 11: the Daniell cell (its emf by Nernst, the current it gives, Faraday at its electrodes), electrolysis (only past
// the decomposition voltage), the conductance measured with an AC generator, the wires.

const sol = (id: string, mL: number, C: number) => settle(pourFromRecipe(RECIPES[id], mL, C));

/** two half-cells joined by a salt bridge: zinc in zinc sulfate, copper in copper(II) sulfate */
const daniell = (bridge = true, Czn = 0.1, Ccu = 0.1): Item[] => [
  { id: "b1", kind: "beaker-100", rel: { t: "table", x: 0 }, content: sol("znso4", 50, Czn) },
  { id: "b2", kind: "beaker-100", rel: { t: "table", x: 130 }, content: sol("cuso4", 50, Ccu) },
  { id: "zn", kind: "zinc-strip", rel: { t: "in", target: "b1", dx: -12 } },
  { id: "cu", kind: "copper-strip", rel: { t: "in", target: "b2", dx: 12 } },
  ...(bridge ? [{ id: "sb", kind: "salt-bridge", rel: { t: "in" as const, target: "b1", dx: 65 } }] : []),
];
const meter = (kind: string, x = 300): Item => ({ id: "m", kind, rel: { t: "table", x } });
const w = (a: string, ta: string, b: string, tb: string): Wire => ({ a: { id: a, term: ta }, b: { id: b, term: tb } });

describe("the Daniell cell", () => {
  it("a voltmeter (+ to copper, COM to zinc) reads E = 1.10 V; reversed, −1.10 V; without the bridge, 0", () => {
    const items = [...daniell(), meter("voltmeter")];
    expect(bridged(items)).toEqual([["b1", "b2"]]);
    expect(solve(items, [w("m", "+", "cu", "t"), w("m", "com", "zn", "t")]).meters.m).toBeCloseTo(1.1, 2);
    expect(solve(items, [w("m", "+", "zn", "t"), w("m", "com", "cu", "t")]).meters.m).toBeCloseTo(-1.1, 2);
    expect(solve([...daniell(false), meter("voltmeter")], [w("m", "+", "cu", "t"), w("m", "com", "zn", "t")]).meters.m).toBeCloseTo(0, 3);
  });
  it("Nernst: more copper ions, a little more; more zinc ions, a little less", () => {
    const e = (Czn: number, Ccu: number) =>
      solve([...daniell(true, Czn, Ccu), meter("voltmeter")], [w("m", "+", "cu", "t"), w("m", "com", "zn", "t")]).meters.m;
    expect(e(0.1, 1) - e(0.1, 0.1)).toBeCloseTo(0.0296, 3);
    expect(e(1, 0.1)).toBeLessThan(e(0.1, 0.1));
  });
  it("delivering current through an ammeter: zinc goes into solution, copper deposits, Q = I·Δt = 2F·n", () => {
    const items = [...daniell(), meter("ammeter")];
    const wires = [w("m", "+", "cu", "t"), w("m", "com", "zn", "t")];
    const I0 = solve(items, wires).meters.m;
    // current leaves the cell at copper (its + pole) and enters the ammeter's +... the ammeter reads it going + → COM
    expect(I0).toBeGreaterThan(0.005);
    const s = createLabStore();
    s.actions.load({ items, wires });
    s.actions.setTimeScale(100);
    s.actions.play();
    for (let k = 0; k < 90; k++) s.actions.advanceReal(0.4); // 3600 s
    const get = (id: string) => s.getSnapshot().bench.items.find((i) => i.id === id)!;
    const dCu = electrodeMass(get("cu")) - 5;
    const dZn = 5 - electrodeMass(get("zn"));
    expect(dCu).toBeGreaterThan(0);
    expect(dZn / 65.38).toBeCloseTo(dCu / 63.55, 8);
    // about I·t/(2F) moles (the current falls a little as the ions change)
    expect(dCu / 63.55).toBeGreaterThan(((I0 * 3600) / (2 * F)) * 0.9);
    expect(dCu / 63.55).toBeLessThan(((I0 * 3600) / (2 * F)) * 1.05);
    expect(get("b1").content!.solutes["Zn2+"]).toBeGreaterThan(0.005);
  });
});

describe("electrolysis", () => {
  const cell = (V: number): { items: Item[]; wires: Wire[] } => ({
    items: [
      { id: "b", kind: "beaker-100", rel: { t: "table", x: 0 }, content: sol("cuso4", 60, 0.1) },
      { id: "g1", kind: "graphite-electrodes", rel: { t: "in", target: "b", dx: -14 } },
      { id: "g2", kind: "graphite-electrodes", rel: { t: "in", target: "b", dx: 14 } },
      { id: "s", kind: "dc-supply", rel: { t: "table", x: 250 }, device: { on: true, V } },
      { id: "m", kind: "ammeter", rel: { t: "table", x: 450 } },
    ],
    wires: [w("s", "+", "m", "+"), w("m", "com", "g1", "t"), w("g2", "t", "s", "-")],
  });
  it("copper(II) sulfate between graphite rods: nothing below the decomposition voltage; above it, copper on the cathode, dioxygen at the anode", () => {
    const low = cell(0.6);
    expect(Math.abs(solve(low.items, low.wires).meters.m)).toBeLessThan(1e-6);
    const { items, wires } = cell(6);
    const I = solve(items, wires).meters.m;
    expect(I).toBeGreaterThan(0.01);
    const s = createLabStore();
    s.actions.load({ items, wires });
    s.actions.setTimeScale(100);
    s.actions.play();
    for (let k = 0; k < 30; k++) s.actions.advanceReal(0.4); // 1200 s
    const get = (id: string) => s.getSnapshot().bench.items.find((i) => i.id === id)!;
    // g2 is wired to the − pole: the cathode
    expect(get("g2").electrode?.coat?.Cu).toBeGreaterThan(0.002);
    expect(get("g1").electrode?.coat?.Cu ?? 0).toBe(0);
    expect(get("b").fizz).toBeGreaterThan(0);
    expect(get("b").fizzGas).toBe("O2");
  });
});

describe("conductance with an AC generator", () => {
  it("U across the cell and I through it: G = I / U = σ·S / L", () => {
    const c = sol("nacl", 85, 0.01);
    const items: Item[] = [
      { id: "b", kind: "beaker-100", rel: { t: "table", x: 0 }, content: c },
      { id: "cell", kind: "cond-cell", rel: { t: "in", target: "b" }, cell: { S: 1, L: 1 } },
      { id: "g", kind: "ac-generator", rel: { t: "table", x: 250 }, device: { on: true, V: 3 } },
      { id: "a", kind: "ammeter", rel: { t: "table", x: 450 } },
      { id: "v", kind: "voltmeter", rel: { t: "table", x: 600 } },
    ];
    const wires = [w("g", "+", "a", "+"), w("a", "com", "cell", "a"), w("cell", "b", "g", "-"), w("v", "+", "cell", "a"), w("v", "com", "cell", "b")];
    const r = solve(items, wires);
    expect(r.ac).toBe(true);
    expect(r.meters.a / r.meters.v).toBeCloseTo((conductivity(c)! * 1e-4) / 1e-2, 6);
  });
});

describe("wires", () => {
  it("between terminals only, once; saved; going with what they join", () => {
    const s = createLabStore();
    s.actions.load({ items: [...daniell(), meter("voltmeter")] });
    s.actions.wire({ id: "m", term: "+" }, { id: "cu", term: "t" });
    s.actions.wire({ id: "cu", term: "t" }, { id: "m", term: "+" });
    s.actions.wire({ id: "m", term: "x" }, { id: "zn", term: "t" });
    s.actions.wire({ id: "b1", term: "t" }, { id: "zn", term: "t" });
    expect(s.getSnapshot().bench.wires).toHaveLength(1);
    s.actions.wire({ id: "m", term: "com" }, { id: "zn", term: "t" });
    const back = readBench(JSON.parse(JSON.stringify(s.getSnapshot().bench)));
    expect(back.wires).toEqual(s.getSnapshot().bench.wires);
    s.actions.select(["zn"]);
    s.actions.deleteSelected();
    expect(s.getSnapshot().bench.wires).toHaveLength(1);
    s.actions.undo();
    expect(s.getSnapshot().bench.wires).toHaveLength(2);
    s.actions.unwire(0);
    expect(s.getSnapshot().bench.wires).toHaveLength(1);
  });
  it("electrodes and a salt bridge share a beaker, where they are let go; a second pipette does not", () => {
    const s = createLabStore();
    s.actions.load({
      items: [
        { id: "b", kind: "beaker-250", rel: { t: "table", x: 0 } },
        { id: "p", kind: "pipette-10", rel: { t: "lying", x: 400 } },
        { id: "q", kind: "pipette-10", rel: { t: "lying", x: 500 } },
      ],
    });
    s.actions.addItem("zinc-strip", -15, 60);
    s.actions.addItem("copper-strip", 15, 60);
    const its = s.getSnapshot().bench.items;
    const zn = its.find((i) => i.kind === "zinc-strip")!;
    const cu = its.find((i) => i.kind === "copper-strip")!;
    expect(zn.rel).toMatchObject({ t: "in", target: "b", dx: -15 });
    expect(cu.rel).toMatchObject({ t: "in", target: "b", dx: 15 });
    s.actions.drop([{ id: "p", x: 0, b: 60 }]);
    expect(s.getSnapshot().bench.items.find((i) => i.id === "p")!.rel.t).toBe("lying");
  });
});
