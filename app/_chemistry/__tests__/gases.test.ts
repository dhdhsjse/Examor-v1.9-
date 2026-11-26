import { describe, expect, it } from "vitest";
import type { Item } from "../core/bench";
import { mix, type Content } from "../core/contents";
import { collected, headspace, P0, R } from "../core/gas";
import { balanceReading, readSensor } from "../core/instruments";
import { pourFromRecipe, RECIPES } from "../core/reagents";
import { settle } from "../core/reactions";
import { createLabStore, readBench } from "../core/store";

// Step 6: solids react at their surface (powder faster than chips, stirring helps); the gases leave the liquid and go where
// the container lets them: the air, the gas syringe, a tube over water, or the closed space over the liquid (its pressure
// rises; past a limit the stopper pops out).

const acid = (C: number, mL: number) => pourFromRecipe(RECIPES.hcl, mL, C);
const withSolid = (c: Content, solid: string, g: number): Content => ({ ...c, solids: { ...(c.solids ?? {}), [solid]: g } });
const run = (items: Item[]) => {
  const s = createLabStore();
  s.actions.load({ items });
  s.actions.setTimeScale(100);
  return s;
};
type Store = ReturnType<typeof run>;
const item = (s: Store, id: string) => s.getSnapshot().bench.items.find((i) => i.id === id)!;
const play = (s: Store, seconds: number, after?: () => void) => {
  s.actions.play();
  for (let left = seconds; left > 1e-9; left -= 40) {
    s.actions.advanceReal(Math.min(40, left) / 100);
    after?.();
  }
  s.actions.pause();
};
const Vm = (R * 298.15) / P0; // m³/mol at 25 °C

describe("solids at their surface", () => {
  it("magnesium in hydrochloric acid: it is used up, Mg2+ appears, the dihydrogen leaves (bubbles while it goes)", () => {
    const s = run([{ id: "b", kind: "beaker-100", rel: { t: "table", x: 0 }, content: withSolid(acid(0.5, 50), "magnesium", 0.05) }]);
    play(s, 30);
    expect(item(s, "b").fizz).toBeGreaterThan(0);
    play(s, 900);
    const c = item(s, "b").content!;
    expect(c.solids?.magnesium ?? 0).toBe(0);
    expect(c.solutes["Mg2+"]).toBeCloseTo(0.05 / 24.31, 6);
    expect(c.reactions).toContain("mg-acid");
    expect(item(s, "b").gas).toBeUndefined(); // open: it went into the air
  });
  it("nothing happens while the clock is paused", () => {
    const s = run([{ id: "b", kind: "beaker-100", rel: { t: "table", x: 0 }, content: withSolid(acid(0.5, 50), "magnesium", 0.05) }]);
    s.actions.advanceReal(5);
    expect(item(s, "b").content!.solids!.magnesium).toBe(0.05);
  });
  it("marble powder reacts much faster than chips of the same mass; stirring speeds it up", () => {
    const one = (solid: string, stirred = false) => {
      const items: Item[] = stirred
        ? [
            { id: "st", kind: "stirrer", rel: { t: "table", x: 0 }, device: { on: true } },
            { id: "b", kind: "beaker-100", rel: { t: "on", target: "st", dx: 0 }, content: withSolid(acid(1, 50), solid, 1) },
          ]
        : [{ id: "b", kind: "beaker-100", rel: { t: "table", x: 0 }, content: withSolid(acid(1, 50), solid, 1) }];
      const s = run(items);
      play(s, 20);
      return 1 - (item(s, "b").content!.solids?.[solid] ?? 0); // g used
    };
    const chips = one("marble-chips");
    expect(one("marble-powder")).toBeGreaterThan(4 * chips);
    expect(one("marble-chips", true)).toBeGreaterThan(1.3 * chips);
  });
  it("on a balance, an open beaker loses the mass of the carbon dioxide that leaves", () => {
    const s = run([
      { id: "bal", kind: "balance", rel: { t: "table", x: 0 } },
      { id: "b", kind: "beaker-100", rel: { t: "on", target: "bal", dx: 0 }, content: withSolid(acid(1, 50), "marble-powder", 0.5) },
    ]);
    // (the same beaker of acid alone, beside it: the little water that evaporates meanwhile)
    const control = run([
      { id: "bal", kind: "balance", rel: { t: "table", x: 0 } },
      { id: "b", kind: "beaker-100", rel: { t: "on", target: "bal", dx: 0 }, content: acid(1, 50) },
    ]);
    const m0 = balanceReading(s.getSnapshot().bench.items, "bal");
    const c0 = balanceReading(control.getSnapshot().bench.items, "bal");
    play(s, 1200);
    play(control, 1200);
    expect(item(s, "b").content!.solids?.["marble-powder"] ?? 0).toBe(0);
    const water = c0 - balanceReading(control.getSnapshot().bench.items, "bal");
    expect(water).toBeGreaterThan(0);
    expect(water).toBeLessThan(0.1);
    expect(m0 - balanceReading(s.getSnapshot().bench.items, "bal") - water).toBeCloseTo((0.5 / 100.09) * 44.01, 2);
  });
  it("zinc in copper(II) sulfate: copper deposits, the copper ions go, zinc ions come", () => {
    const s = run([
      { id: "b", kind: "beaker-100", rel: { t: "table", x: 0 }, content: withSolid(pourFromRecipe(RECIPES.cuso4, 50, 0.1), "zinc-granules", 1) },
    ]);
    play(s, 600);
    const c = item(s, "b").content!;
    expect(c.solids?.["copper-turnings"] ?? 0).toBeGreaterThan(0.05);
    expect(c.solutes["Zn2+"]).toBeGreaterThan(0.001);
    expect(c.solutes["Cu2+"]).toBeLessThan(0.005 - 0.001);
    expect(c.reactions).toContain("zn-cu");
  });
  it("copper does not react with hydrochloric acid", () => {
    const s = run([{ id: "b", kind: "beaker-100", rel: { t: "table", x: 0 }, content: withSolid(acid(1, 50), "copper-turnings", 1) }]);
    play(s, 300);
    expect(item(s, "b").content!.solids!["copper-turnings"]).toBe(1);
  });
});

/** an Erlenmeyer flask with acid and magnesium, its stopper, and what the stopper's tube leads to */
const closedFlask = (g: number, C: number, to: Item[], stopper = "stopper-1"): Item[] => [
  { id: "f", kind: "erlenmeyer-250", rel: { t: "table", x: 0 }, content: withSolid(acid(C, 50), "magnesium", g) },
  { id: "s", kind: stopper, rel: { t: "in", target: "f" }, tubes: to.map((t) => t.id) },
  ...to,
];

describe("gases", () => {
  it("a stoppered flask and a pressure sensor: ΔP·V = n·R·T for the dihydrogen made", () => {
    const s = run(closedFlask(0.02, 0.5, [{ id: "p", kind: "pressure-sensor", rel: { t: "table", x: 200 } }]));
    expect(readSensor(s.getSnapshot().bench.items, "p")).toBeCloseTo(P0 / 100, 6);
    play(s, 900);
    const items = s.getSnapshot().bench.items;
    const f = item(s, "f");
    expect(f.content!.solids?.magnesium ?? 0).toBe(0);
    const dP = readSensor(items, "p")! * 100 - P0;
    const n = (dP * headspace(f) * 1e-6) / (R * (f.content!.T + 273.15));
    expect(n).toBeCloseTo(0.02 / 24.31, 6);
    expect(f.gas?.H2).toBeCloseTo(0.02 / 24.31, 8);
  });
  it("a closed flask on a balance keeps its mass", () => {
    const s = run([
      { id: "bal", kind: "balance", rel: { t: "table", x: -300 } },
      ...closedFlask(0.02, 0.5, [{ id: "p", kind: "pressure-sensor", rel: { t: "table", x: 200 } }]),
    ]);
    s.actions.drop([{ id: "f", x: -300, b: 60 }]);
    expect(item(s, "f").rel).toMatchObject({ t: "on", target: "bal" });
    const m0 = balanceReading(s.getSnapshot().bench.items, "bal");
    play(s, 600);
    expect(balanceReading(s.getSnapshot().bench.items, "bal")).toBeCloseTo(m0, 3);
  });
  it("too much gas in a closed flask: the stopper pops out (an event), the gas goes", () => {
    const s = run(closedFlask(0.2, 1, [{ id: "p", kind: "pressure-sensor", rel: { t: "table", x: 200 } }]));
    play(s, 900);
    expect(item(s, "s").rel.t).toBe("lying");
    expect(s.getSnapshot().bench.events.some((e) => e.type === "popped")).toBe(true);
    // (it flies from the flask's mouth: where from is kept for the drawing)
    expect(item(s, "s").popFrom).toMatchObject({ x: 0, b: 140 });
    expect(readSensor(s.getSnapshot().bench.items, "p")).toBeCloseTo(P0 / 100, 6);
  });
  it("a stopper with a free hole lets the gas out", () => {
    const s = run(closedFlask(0.02, 0.5, [{ id: "p", kind: "pressure-sensor", rel: { t: "table", x: 200 } }], "stopper-2"));
    play(s, 300);
    expect(readSensor(s.getSnapshot().bench.items, "p")).toBeCloseTo(P0 / 100, 6);
  });
  it("the gas syringe collects V = n·Vm", () => {
    const s = run(closedFlask(0.05, 0.5, [{ id: "g", kind: "gas-syringe", rel: { t: "table", x: 300 } }]));
    play(s, 900);
    expect(collected(item(s, "g"))).toBeCloseTo((0.05 / 24.31) * Vm * 1e6, 1);
    s.actions.emptyGas("g");
    expect(collected(item(s, "g"))).toBe(0);
  });
  it("a graduated cylinder upside down in a water trough collects the gas over water", () => {
    const s = run([
      { id: "w", kind: "water-trough", rel: { t: "table", x: 300 } },
      { id: "c", kind: "cylinder-100", rel: { t: "on", target: "w", dx: 40 } },
      { id: "f", kind: "erlenmeyer-100", rel: { t: "table", x: 0 }, content: withSolid(acid(1, 30), "zinc-granules", 0.1) },
      { id: "s", kind: "stopper-1", rel: { t: "in", target: "f" }, tubes: ["c"] },
    ]);
    play(s, 2400);
    expect(item(s, "f").content!.solids?.["zinc-granules"] ?? 0).toBe(0);
    expect(collected(item(s, "c"))).toBeCloseTo((0.1 / 65.38) * Vm * 1e6, 1);
    // taken out of the trough: its gas is gone
    s.actions.drop([{ id: "c", x: 700, b: 0 }]);
    expect(item(s, "c").gas).toBeUndefined();
  });
  it("sodium hydrogen carbonate and ethanoic acid: the carbon dioxide reaches the syringe (about n·Vm)", () => {
    const n = 0.21 / 84.01;
    const c = settle(mix(pourFromRecipe(RECIPES.ethanoic, 30, 1), withSolid({ liquids: {}, solutes: {}, T: 25 }, "nahco3", 0.21)));
    const s = run([
      { id: "f", kind: "erlenmeyer-100", rel: { t: "table", x: 0 }, content: c },
      { id: "s", kind: "stopper-1", rel: { t: "in", target: "f" }, tubes: ["g"] },
      { id: "g", kind: "gas-syringe", rel: { t: "table", x: 300 } },
    ]);
    play(s, 300);
    const V = collected(item(s, "g"));
    expect(V).toBeGreaterThan(n * Vm * 1e6 * 0.9);
    expect(V).toBeLessThan(n * Vm * 1e6);
  });
  it("hydrogen peroxide with iron(III) ions gives dioxygen (into the syringe)", () => {
    const c = pourFromRecipe(RECIPES.h2o2, 20, 0.2);
    // iron(III) chloride as sold: acidified (in neutral water Fe(OH)3 would precipitate)
    c.solutes["Fe3+"] = 0.0002;
    c.solutes["H3O+"] = 0.0005;
    c.solutes["Cl-"] = 0.0011;
    const s = run([
      { id: "f", kind: "erlenmeyer-100", rel: { t: "table", x: 0 }, content: c },
      { id: "s", kind: "stopper-1", rel: { t: "in", target: "f" }, tubes: ["g"] },
      { id: "g", kind: "gas-syringe", rel: { t: "table", x: 300 } },
    ]);
    play(s, 1200);
    expect(item(s, "g").gas?.O2).toBeGreaterThan(0.0015);
  });
  it("taking the stopper out lets the gas out", () => {
    const s = run(closedFlask(0.02, 0.5, [{ id: "p", kind: "pressure-sensor", rel: { t: "table", x: 200 } }]));
    play(s, 600);
    expect(item(s, "f").gas).toBeDefined();
    s.actions.drop([{ id: "s", x: 500, b: 0 }]);
    expect(item(s, "f").gas).toBeUndefined();
    expect(readSensor(s.getSnapshot().bench.items, "p")).toBeCloseTo(P0 / 100, 6);
  });
});

describe("delivery tubes", () => {
  it("one tube a hole (the oldest gives way), one tube to each end; a stoppered or lone container takes none", () => {
    const s = run([
      { id: "f", kind: "erlenmeyer-250", rel: { t: "table", x: 0 } },
      { id: "s", kind: "stopper-1", rel: { t: "in", target: "f" } },
      { id: "f2", kind: "erlenmeyer-250", rel: { t: "table", x: 400 } },
      { id: "s2", kind: "stopper-2", rel: { t: "in", target: "f2" } },
      { id: "p", kind: "pressure-sensor", rel: { t: "table", x: 200 } },
      { id: "g", kind: "gas-syringe", rel: { t: "table", x: 800 } },
      { id: "logger", kind: "logger", rel: { t: "table", x: 1200 } },
    ]);
    s.actions.pipe("s", "p");
    s.actions.pipe("s", "g");
    expect(item(s, "s").tubes).toEqual(["g"]);
    s.actions.pipe("s2", "p");
    s.actions.pipe("s2", "g");
    expect(item(s, "s2").tubes).toEqual(["p", "g"]);
    expect(item(s, "s").tubes).toBeUndefined();
    s.actions.pipe("s", "f"); // its own flask
    s.actions.pipe("s", "logger");
    s.actions.pipe("s", "f2"); // stoppered
    expect(item(s, "s").tubes).toBeUndefined();
    s.actions.unpipe("s2", "p");
    expect(item(s, "s2").tubes).toEqual(["g"]);
  });
  it("tubes and gas are saved with the bench", () => {
    const doc = readBench({
      items: [
        { id: "f", kind: "erlenmeyer-250", rel: { t: "table", x: 0 }, gas: { H2: 0.001, XX: 1 } },
        { id: "s", kind: "stopper-1", rel: { t: "in", target: "f" }, tubes: ["p", "gone"] },
        { id: "p", kind: "pressure-sensor", rel: { t: "table", x: 200 } },
      ],
    });
    expect(doc.items.find((i) => i.id === "s")!.tubes).toEqual(["p"]);
    expect(doc.items.find((i) => i.id === "f")!.gas).toEqual({ H2: 0.001 });
  });
  it("a stopper fits a neck, not a beaker; a stoppered flask is not poured into", () => {
    const s = run([
      { id: "b", kind: "beaker-250", rel: { t: "table", x: 0 }, content: acid(0.1, 50) },
      { id: "f", kind: "erlenmeyer-250", rel: { t: "table", x: 300 }, content: acid(0.1, 50) },
      { id: "s", kind: "stopper-1", rel: { t: "table", x: 600 } },
    ]);
    s.actions.drop([{ id: "s", x: 0, b: 100 }]);
    expect(item(s, "s").rel.t).not.toBe("in");
    s.actions.drop([{ id: "s", x: 300, b: 150 }]);
    expect(item(s, "s").rel).toEqual({ t: "in", target: "f" });
    const before = item(s, "f").content;
    s.actions.beginGesture();
    s.actions.pour("b", "f", 10);
    s.actions.pour("f", "b", 10);
    expect(item(s, "f").content).toEqual(before);
  });
});

describe("gas escaping into the air (drawn as wisps)", () => {
  it("from an open beaker: the dihydrogen escapes from its mouth; collected in the syringe: nothing escapes, it goes through the tube", () => {
    const s = run([{ id: "b", kind: "beaker-100", rel: { t: "table", x: 0 }, content: withSolid(acid(0.5, 50), "magnesium", 0.05) }]);
    play(s, 30);
    expect(item(s, "b").escaping).toBeGreaterThan(0);
    expect(item(s, "b").escapingGas).toBe("H2");
    const c = run(closedFlask(0.05, 0.5, [{ id: "g", kind: "gas-syringe", rel: { t: "table", x: 300 } }]));
    play(c, 30);
    expect(item(c, "f").fizz).toBeGreaterThan(0);
    expect(item(c, "f").escaping).toBeUndefined();
    // (it goes through the delivery tube: its bubbles are drawn there)
    expect(item(c, "s").flowing!.g).toBeGreaterThan(0);
    // (and fills the syringe: its puffs are drawn)
    expect(item(c, "g").fizz).toBeGreaterThan(0);
    const p = run(closedFlask(0.05, 0.5, [{ id: "p", kind: "pressure-sensor", rel: { t: "table", x: 300 } }]));
    play(p, 30);
    expect(item(p, "s").flowing).toBeUndefined();
  });
});
