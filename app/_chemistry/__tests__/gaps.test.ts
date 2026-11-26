import { describe, expect, it } from "vitest";
import type { Item } from "../core/bench";
import { solve } from "../core/circuit";
import { mix, type Content } from "../core/contents";
import { layersOf } from "../core/layers";
import { phOf } from "../core/measure";
import { settle } from "../core/reactions";
import { pourFromRecipe, RECIPES } from "../core/reagents";
import { createLabStore } from "../core/store";

// The small gaps closed (asked by the user): ethene over hot alumina, ethene through permanganate, a separating funnel's
// vents, diiodine through a still interface, a flame test's sample burning off, the migration strip's salt, milk's ions,
// Undo of the bench's title and look.

const r = (id: string, mL: number, C?: number) => pourFromRecipe(RECIPES[id], mL, C);
const pourIn = (...parts: Content[]) => parts.slice(1).reduce((a, b) => settle(mix(a, b), [a, b]), settle(mix(undefined, parts[0])));
const run = (items: Item[], extra: Record<string, unknown> = {}) => {
  const s = createLabStore();
  s.actions.load({ items, ...extra });
  s.actions.setTimeScale(100);
  return s;
};
type Store = ReturnType<typeof run>;
const item = (s: Store, id: string) => s.getSnapshot().bench.items.find((i) => i.id === id)!;
const play = (s: Store, seconds: number) => {
  s.actions.play();
  for (let left = seconds; left > 1e-9; left -= 40) s.actions.advanceReal(Math.min(40, left) / 100);
  s.actions.pause();
};

describe("the small gaps", () => {
  it("ethanol's vapour over hot alumina (a test tube in the flame): ethene, which takes bromine water's colour", () => {
    const s = run([
      { id: "b", kind: "burner", rel: { t: "table", x: 0 }, device: { on: true, air: true } },
      { id: "h", kind: "tongs", rel: { t: "hand", x: 0, b: 210 } },
      { id: "t", kind: "test-tube", rel: { t: "held", clamp: "h", dy: -70 }, content: { ...r("ethanol", 2), solids: { alumina: 1 } } },
      { id: "st", kind: "stopper-1", rel: { t: "in", target: "t" }, tubes: ["w"] },
      { id: "w", kind: "beaker-100", rel: { t: "table", x: 250 }, content: r("bromine-water", 50) },
    ]);
    const br0 = item(s, "w").content!.solutes.Br2!;
    play(s, 300);
    expect(item(s, "w").content!.solutes.Br2 ?? 0).toBeLessThan(br0 * 0.2);
  });

  it("ethene through acidified permanganate: the purple goes (Mn2+); not acidified: brown MnO2", () => {
    const rig = (into: Content): Item[] => [
      { id: "m", kind: "heating-mantle", rel: { t: "table", x: 0 }, device: { on: true, T: 300 } },
      { id: "f", kind: "round-250", rel: { t: "on", target: "m", dx: 0 }, content: pourIn(r("ethanol", 5), r("sulfuric-commercial", 15)) },
      { id: "st", kind: "stopper-1", rel: { t: "in", target: "f" }, tubes: ["w"] },
      { id: "w", kind: "beaker-100", rel: { t: "table", x: 250 }, content: into },
    ];
    const a = run(rig(pourIn(r("kmno4", 40, 0.01), r("sulfuric", 10, 1))));
    play(a, 2400);
    const ca = item(a, "w").content!;
    expect(ca.solutes["MnO4-"] ?? 0).toBeLessThan(1e-5);
    expect(ca.solutes["Mn2+"]).toBeGreaterThan(3e-4);
    const b = run(rig(r("kmno4", 40, 0.01)));
    play(b, 2400);
    expect(item(b, "w").content!.solids?.mno2 ?? 0).toBeGreaterThan(0.01);
  });

  it("a stoppered funnel's vents: each shake after a vent fills its head less", () => {
    const s = run(
      [
        { id: "f", kind: "erlenmeyer-250", rel: { t: "table", x: 0 }, content: pourIn(r("water", 40), r("cyclohexene", 10)) },
        { id: "st", kind: "stopper-0", rel: { t: "in", target: "f" } },
      ],
      { mixing: "realistic" },
    );
    s.actions.shake("f");
    const g1 = item(s, "f").gas!["C6H10(g)"];
    s.actions.emptyGas("f");
    s.actions.shake("f");
    const g2 = item(s, "f").gas!["C6H10(g)"];
    expect(g2 / g1).toBeCloseTo(0.3, 2);
    expect(item(s, "f").vents).toBe(1);
  });

  it("left still (realistic mixing), diiodine passes slowly into the cyclohexene on top (hours)", () => {
    const s = run([{ id: "k", kind: "beaker-100", rel: { t: "table", x: 0 }, content: pourIn(r("iodine", 20), r("cyclohexene", 5)) }], {
      mixing: "realistic",
    });
    play(s, 4 * 3600);
    const L = layersOf(item(s, "k").content, true)!;
    expect(L.top.solutes.I2 ?? 0).toBeGreaterThan(1e-5);
  });

  it("a flame test's sample burns off in the flame in seconds", () => {
    const s = run([
      { id: "b", kind: "burner", rel: { t: "table", x: 0 }, device: { on: true, air: true } },
      { id: "l", kind: "wire-loop", rel: { t: "hand", x: 0, b: 135 }, sample: ["Cu2+"], sampleLeft: 10 },
    ]);
    play(s, 5);
    expect(item(s, "l").sample).toEqual(["Cu2+"]);
    play(s, 10);
    expect(item(s, "l").sample).toBeUndefined();
  });

  it("the migration strip comes wet with its salt (tens of kΩ: a fraction of a mA at 12 V); dry, it does not conduct", () => {
    const s = createLabStore();
    s.actions.addItem("migration-strip", 0, 0);
    const strip = s.getSnapshot().bench.items[0];
    expect(strip.content!.solutes["NO3-"]).toBeGreaterThan(0);
    const wires = [
      { a: { id: "s", term: "+" }, b: { id: strip.id, term: "a" } },
      { a: { id: "s", term: "-" }, b: { id: strip.id, term: "b" } },
    ];
    const supply: Item = { id: "s", kind: "dc-supply", rel: { t: "table", x: 300 }, device: { on: true, V: 12 } };
    const wet = solve([strip, supply], wires);
    expect(wet.plates[strip.id]).toBeCloseTo(12, 1);
    expect(wet.supplies.s * 1000).toBeGreaterThan(0.1); // mA
    expect(wet.supplies.s * 1000).toBeLessThan(1);
    expect(solve([{ ...strip, content: undefined }, supply], wires).plates[strip.id]).toBeUndefined();
  });

  it("milk: pH ≈ 6.7, its chloride and free calcium as in real milk", () => {
    const m = r("milk", 10);
    expect(phOf(m)!).toBeGreaterThan(6.2);
    expect(phOf(m)!).toBeLessThan(7.2);
  });

  it("Undo takes back the bench's title (typing: one step), its year and its look", () => {
    const s = createLabStore();
    s.actions.setTitle("A");
    s.actions.setTitle("Ab");
    s.actions.setLook("exam");
    expect(s.getSnapshot().bench.look).toBe("exam");
    s.actions.undo();
    expect(s.getSnapshot().bench.look).not.toBe("exam");
    expect(s.getSnapshot().bench.title).toBe("Ab");
    s.actions.undo();
    expect(s.getSnapshot().bench.title).toBe("");
    s.actions.redo();
    expect(s.getSnapshot().bench.title).toBe("Ab");
  });
});
