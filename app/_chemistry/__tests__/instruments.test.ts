import { describe, expect, it } from "vitest";
import { massOf } from "../catalog/glass";
import type { Item } from "../core/bench";
import { concentration, emptyContent, mix, type Content } from "../core/contents";
import { balanceReading, dippedIn, readSensor } from "../core/instruments";
import { conductivity, contentMass, phOf } from "../core/measure";
import { pour, type Wet } from "../core/pour";
import { pourFromRecipe, RECIPES } from "../core/reagents";
import { createLabStore, readBench } from "../core/store";
import { layout } from "../core/bench";

// Step 3: what the instruments read (pH by charge balance, σ by Kohlrausch, G of the cell), only when dipped in the liquid;
// the balance and its tare; solids weighed and dissolved; cables; recording over time and point by point.

const sol = (id: string, C: number, mL = 100): Content => pourFromRecipe(RECIPES[id], mL, C);

describe("pH (acid–base solved at once)", () => {
  it("the textbook values", () => {
    expect(phOf(pourFromRecipe(RECIPES.water, 100))!).toBeCloseTo(7, 2);
    expect(phOf(sol("hcl", 0.1))!).toBeCloseTo(1, 2);
    expect(phOf(sol("hcl", 0.01))!).toBeCloseTo(2, 2);
    expect(phOf(sol("naoh", 0.01))!).toBeCloseTo(12, 2);
    expect(phOf(sol("ethanoic", 0.1))!).toBeCloseTo(2.88, 1);
    expect(phOf(sol("sodium-ethanoate", 0.1))!).toBeCloseTo(8.88, 1);
    expect(phOf(sol("ammonia", 0.1))!).toBeCloseTo(11.12, 1);
  });
  it("equal amounts of HCl and NaOH: 7; a buffer of ethanoic acid and ethanoate: pKa", () => {
    expect(phOf(mix(sol("hcl", 0.1, 20), sol("naoh", 0.1, 20)))!).toBeCloseTo(7, 1);
    expect(phOf(mix(sol("ethanoic", 0.1, 20), sol("sodium-ethanoate", 0.1, 20)))!).toBeCloseTo(4.76, 2);
  });
  it("no water, no pH", () => {
    expect(phOf(pourFromRecipe(RECIPES.ethanol, 50))).toBeNull();
  });
});

describe("conductivity", () => {
  it("σ = Σ λ·[X]: 0.10 mol/L NaCl → 1.264 S/m; 0.010 mol/L KCl → 0.150 S/m", () => {
    expect(conductivity(sol("nacl", 0.1))!).toBeCloseTo(1.264, 3);
    expect(conductivity(sol("kcl", 0.01))!).toBeCloseTo(0.1498, 4);
  });
  it("is proportional to the concentration (the calibration line; water itself conducts a very little)", () => {
    const k = conductivity(sol("nacl", 0.01))! / 0.01;
    for (const C of [0.001, 0.002, 0.005]) expect(Math.abs(conductivity(sol("nacl", C))! / C / k - 1)).toBeLessThan(0.001);
  });
  it("HCl and NaOH mixed: the ions left, not the ions poured", () => {
    const mixed = mix(sol("hcl", 0.1, 50), sol("naoh", 0.1, 50));
    expect(conductivity(mixed)!).toBeCloseTo(0.05 * (5.01 + 7.63) * 1e-3 * 1000, 3);
  });
});

/** a beaker of 0.10 mol/L NaCl with the sensors dipped in it, a logger, a balance */
const bench = (): Item[] => [
  {
    id: "k",
    kind: "beaker-250",
    rel: { t: "table", x: 0 },
    content: sol("nacl", 0.1, 150),
  },
  { id: "p", kind: "cond-probe", rel: { t: "in", target: "k" } },
  { id: "lg", kind: "logger", rel: { t: "table", x: 300 } },
  { id: "bal", kind: "balance", rel: { t: "table", x: 600 } },
];

describe("sensors", () => {
  it("read only when their sensing part is under the liquid", () => {
    const items = bench();
    expect(readSensor(items, "p")!).toBeCloseTo(1.264, 3);
    const little = items.map((i) => (i.id === "k" ? { ...i, content: sol("nacl", 0.1, 5) } : i));
    expect(dippedIn(little, layout(little), "p")!.under).toBe(false);
    expect(readSensor(little, "p")).toBeNull();
    const out = items.map((i) => (i.id === "p" ? { ...i, rel: { t: "lying" as const, x: 900 } } : i));
    expect(readSensor(out, "p")).toBeNull();
  });
  it("the cell's G = σ·S/L (in mS); a thermometer reads the liquid, else the room", () => {
    const items: Item[] = [
      ...bench(),
      {
        id: "c",
        kind: "cond-cell",
        rel: { t: "in", target: "k" },
        cell: { S: 2, L: 0.5 },
      },
    ];
    // (two things in one beaker: the probe is taken out first)
    const cellOnly = items.filter((i) => i.id !== "p");
    expect(readSensor(cellOnly, "c")!).toBeCloseTo(1.264 * (2e-4 / 0.5e-2) * 1000, 2);
    const warm = cellOnly.map((i) => (i.id === "k" ? { ...i, content: { ...i.content!, T: 40 } } : i));
    const th: Item[] = [...warm.filter((i) => i.id !== "c"), { id: "t", kind: "thermometer", rel: { t: "in", target: "k" } }];
    expect(readSensor(th, "t")).toBe(40);
    expect(readSensor([{ id: "t", kind: "thermometer", rel: { t: "lying", x: 0 } }], "t")).toBe(25);
  });
});

describe("the balance and solids", () => {
  it("reads what stands on its pan, glass and contents; tare", () => {
    const items: Item[] = [
      ...bench(),
      {
        id: "b2",
        kind: "beaker-100",
        rel: { t: "on", target: "bal", dx: 0 },
        content: pourFromRecipe(RECIPES.water, 50),
      },
    ];
    expect(balanceReading(items, "bal")).toBeCloseTo(massOf("beaker-100") + 50, 6);
    const tared = items.map((i) => (i.id === "bal" ? { ...i, tare: massOf("beaker-100") } : i));
    expect(balanceReading(tared, "bal")).toBeCloseTo(50, 6);
  });
  it("a solid spooned into a boat is weighed; tipped into water it dissolves into its ions", () => {
    let w: Wet = {
      items: [
        { id: "j", kind: "nacl-solid", rel: { t: "table" as const, x: -200 } },
        {
          id: "bt",
          kind: "weighing-boat",
          rel: { t: "on" as const, target: "bal", dx: 0 },
        },
        { id: "bal", kind: "balance", rel: { t: "table" as const, x: 0 } },
        {
          id: "v",
          kind: "volumetric-100",
          rel: { t: "table" as const, x: 300 },
          content: pourFromRecipe(RECIPES.water, 50),
        },
        { id: "f", kind: "funnel", rel: { t: "in" as const, target: "v" } },
      ] as Item[],
      spills: [],
    };
    w = pour(w, "j", "bt", 0.585);
    expect(balanceReading(w.items, "bal")).toBeCloseTo(massOf("weighing-boat") + 0.585, 6);
    w = pour(w, "bt", "f", 10);
    const flask = w.items.find((i) => i.id === "v")!;
    expect(flask.content!.solids).toBeUndefined();
    expect(concentration(flask.content!, "Na+")).toBeCloseTo(0.01 / 0.05, 3);
    expect(contentMass(flask.content)).toBeCloseTo(50 + 0.585, 3);
  });
  it("marble does not dissolve", () => {
    const c = mix(pourFromRecipe(RECIPES.water, 50), {
      ...emptyContent(),
      solids: { "marble-chips": 2 },
    });
    expect(c.solids).toEqual({ "marble-chips": 2 });
  });
});

describe("the data logger", () => {
  it("a probe plugged into a port is recorded over time while the clock runs, at its interval; Reset clears the run", () => {
    const s = createLabStore();
    s.actions.load({ items: bench() });
    s.actions.connect("p", "lg", 2);
    s.actions.setLoggerInterval("lg", 10);
    s.actions.play();
    s.actions.advanceReal(3); // 30 s at ×10
    const rows = s.getSnapshot().bench.items.find((i) => i.id === "lg")!.logger!.channels[2]!.rows;
    expect(rows.map((r) => r.x)).toEqual([0, 10, 20, 30]);
    expect(rows[0].y).toBeCloseTo(1.264, 3);
    s.actions.reset();
    expect(s.getSnapshot().bench.items.find((i) => i.id === "lg")!.logger!.channels[2]!.rows).toEqual([]);
  });
  it("point by point: each reading with its x, in order of x", () => {
    const s = createLabStore();
    s.actions.load({ items: bench() });
    s.actions.connect("p", "lg", 1);
    s.actions.setChannel("lg", 1, { mode: "points", xName: "C (mol/L)" });
    s.actions.recordPoint("lg", 1, 0.1);
    s.actions.recordPoint("lg", 1, 0.05);
    const ch = s.getSnapshot().bench.items.find((i) => i.id === "lg")!.logger!.channels[1]!;
    expect(ch.xName).toBe("C (mol/L)");
    expect(ch.rows.map((r) => r.x)).toEqual([0.05, 0.1]);
  });
  it("one cable a sensor and a port; deleting the sensor takes its cable; Undo puts it back; saved and read back", () => {
    const s = createLabStore();
    s.actions.load({
      items: [...bench(), { id: "q", kind: "ph-probe", rel: { t: "table", x: 900 } }],
    });
    s.actions.connect("p", "lg", 1);
    s.actions.connect("q", "lg", 1); // the same port: the first cable is unplugged
    expect(s.getSnapshot().bench.cables).toEqual([{ probe: "q", logger: "lg", port: 1 }]);
    s.actions.connect("p", "lg", 3);
    s.actions.select(["q"]);
    s.actions.deleteSelected();
    expect(s.getSnapshot().bench.cables).toEqual([{ probe: "p", logger: "lg", port: 3 }]);
    s.actions.undo();
    expect(s.getSnapshot().bench.cables).toHaveLength(2);
    const back = readBench(JSON.parse(JSON.stringify(s.getSnapshot().bench)));
    expect(back.cables).toHaveLength(2);
    expect(
      readBench({
        items: bench(),
        cables: [{ probe: "p", logger: "gone", port: 1 }],
      }).cables,
    ).toEqual([]);
  });
});
