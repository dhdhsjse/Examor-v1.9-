import { describe, expect, it } from "vitest";
import { SPECS } from "../catalog/glass";
import { type Item } from "../core/bench";
import { concentration, liquidAmount, liquidColor, mix, take, volumeOf } from "../core/contents";
import { bottleLabel } from "../core/labels";
import { buretteFlow, layDownSpills, pipetteDeliver, pipetteFill, pour, underTip, type Wet } from "../core/pour";
import { bottleC, pourFromRecipe, RECIPES } from "../core/reagents";
import { createLabStore } from "../core/store";
import { brimOf, levelAt, marksOf, markY, readingOf, volumeAt } from "../core/vessel";

// Step 2: what glassware holds and reads, mixing, pouring (overflow, the mark, narrow necks, spills), the pipette, the burette,
// the film left behind, laying something full down, and the 1AS dilution done on the bench.

describe("glassware: volumes, marks, readings", () => {
  it("level and volume agree both ways; every mark is inside its glass, below the brim", () => {
    for (const kind of Object.keys(SPECS)) {
      const s = SPECS[kind];
      if (!s.capacity) continue;
      const v = s.capacity / 2;
      expect(volumeAt(kind, levelAt(kind, v)), kind).toBeCloseTo(v, 2);
      for (const m of marksOf(kind)) {
        expect(markY(kind, m), `${kind} ${m.mL}`).toBeLessThan(s.h);
        expect(m.mL, kind).toBeLessThanOrEqual(brimOf(kind));
      }
    }
  });
  it("a volumetric flask's mark is on its neck, not in its bulb; a burette is 16.2 mm per mL", () => {
    for (const k of ["volumetric-50", "volumetric-100", "volumetric-250", "volumetric-1000"]) {
      const bulb = SPECS[k].shape!.bulb;
      expect(markY(k, marksOf(k)[0]), k).toBeGreaterThan(bulb * 0.95);
    }
    expect(levelAt("burette-25", 20) - levelAt("burette-25", 10)).toBeCloseTo(162.2, 0);
  });
  it("each reads to its own precision", () => {
    expect(readingOf("beaker-250", 48)).toEqual({ type: "approx", mL: 50 });
    expect(readingOf("cylinder-100", 47.6)).toEqual({
      type: "value",
      mL: 47.5,
      decimals: 1,
    });
    expect(readingOf("volumetric-100", 100.03)).toEqual({
      type: "mark",
      state: "at",
    });
    expect(readingOf("volumetric-100", 100.3)).toEqual({
      type: "mark",
      state: "above",
    });
    const zero = volumeAt("burette-25", SPECS["burette-25"].h - 25);
    expect(readingOf("burette-25", zero - 12.34)).toMatchObject({
      type: "value",
      decimals: 2,
    });
    expect((readingOf("burette-25", zero - 12.34) as { mL: number }).mL).toBeCloseTo(12.35, 9);
    expect(readingOf("burette-25", zero + 1)).toEqual({ type: "aboveZero" });
  });
});

describe("contents", () => {
  it("a bottle gives its solution: n = C·V; a commercial one from P and d; a pure liquid by volume", () => {
    const hcl = pourFromRecipe(RECIPES.hcl, 50, 0.2);
    expect(hcl.liquids.H2O).toBe(50);
    expect(hcl.solutes["H3O+"]).toBeCloseTo(0.01, 12);
    expect(concentration(hcl, "Cl-")).toBeCloseTo(0.2, 12);
    expect(bottleC(RECIPES["hcl-commercial"])).toBeCloseTo(11.97, 2);
    const rcl = pourFromRecipe(RECIPES.rcl, 1);
    expect(liquidAmount(rcl, "RCl") * 1000).toBeCloseTo(9.096, 2);
  });
  it("mixing adds volumes and amounts; taking a part keeps the make-up", () => {
    const a = pourFromRecipe(RECIPES.nacl, 20, 0.1);
    const b = pourFromRecipe(RECIPES.water, 80);
    const m = mix(a, b);
    expect(volumeOf(m)).toBe(100);
    expect(concentration(m, "Na+")).toBeCloseTo(0.02, 12);
    const { part, rest } = take(m, 25);
    expect(volumeOf(part)).toBeCloseTo(25, 12);
    expect(concentration(part, "Na+")).toBeCloseTo(0.02, 12);
    expect(volumeOf(rest)).toBeCloseTo(75, 12);
  });
  it("copper sulfate is blue, permanganate purple, water nearly white", () => {
    const rgb = (c: string) => c.match(/\d+/g)!.map(Number);
    const [r, , b] = rgb(liquidColor(pourFromRecipe(RECIPES.cuso4, 50, 0.1)));
    expect(b).toBeGreaterThan(r + 100);
    const [, g] = rgb(liquidColor(pourFromRecipe(RECIPES.kmno4, 50, 0.02)));
    expect(g).toBeLessThan(10);
    expect(rgb(liquidColor(pourFromRecipe(RECIPES.water, 50)))[0]).toBeGreaterThan(200);
  });
  it("a bottle's label: formula and C, or C = ?", () => {
    expect(bottleLabel({ id: "a", kind: "hcl", rel: { t: "table", x: 0 } })).toEqual(["HCl", "C = 0.10 mol/L"]);
    expect(
      bottleLabel({
        id: "a",
        kind: "kmno4",
        rel: { t: "table", x: 0 },
        bottle: { C: 0.002 },
      }),
    ).toEqual(["KMnO₄", "C = 0.0020 mol/L"]);
    expect(
      bottleLabel({
        id: "a",
        kind: "naoh",
        rel: { t: "table", x: 0 },
        bottle: { unknown: true },
      })[1],
    ).toBe("C = ?");
  });
});

/** a little bench: a bottle of HCl, a 250 mL beaker, a 100 mL volumetric flask, a funnel in it, a 100 mL cylinder */
const bench = (): Item[] => [
  { id: "b", kind: "hcl", rel: { t: "table", x: -200 } },
  { id: "k", kind: "beaker-250", rel: { t: "table", x: 0 } },
  { id: "v", kind: "volumetric-100", rel: { t: "table", x: 150 } },
  { id: "c", kind: "cylinder-100", rel: { t: "table", x: 300 } },
  { id: "w", kind: "wash-bottle", rel: { t: "table", x: 450 } },
];
const get = (items: Item[], id: string) => items.find((i) => i.id === id)!;

describe("pouring", () => {
  it("from a bottle into a beaker; the bottle never runs out", () => {
    const r = pour({ items: bench(), spills: [] }, "b", "k", 80);
    expect(volumeOf(get(r.items, "k").content)).toBeCloseTo(80, 9);
    expect(r.events).toEqual([]);
  });
  it("past the brim it overflows: the excess on the table, told once", () => {
    const r = pour({ items: bench(), spills: [] }, "b", "c", 200);
    expect(volumeOf(get(r.items, "c").content)).toBeCloseTo(brimOf("cylinder-100"), 6);
    expect(r.spills[0].mL).toBeCloseTo(200 - brimOf("cylinder-100"), 6);
    expect(r.events.map((e) => e.type)).toEqual(["overflow"]);
  });
  it("into a narrow neck without a funnel, part misses; with the funnel, all of it goes in", () => {
    const w = pour({ items: bench(), spills: [] }, "b", "k", 100);
    const miss = pour(w, "k", "v", 20);
    expect(volumeOf(get(miss.items, "v").content)).toBeCloseTo(13, 6);
    expect(miss.spills[0].mL).toBeCloseTo(7, 6);
    const withFunnel = [...w.items, { id: "f", kind: "funnel", rel: { t: "in", target: "v" } } as Item];
    const ok = pour({ items: withFunnel, spills: [] }, "k", "f", 20);
    expect(volumeOf(get(ok.items, "v").content)).toBeCloseTo(20, 6);
    expect(ok.spills).toEqual([]);
  });
  it("glassware poured out keeps its film; the wash bottle squirts into a narrow neck without missing", () => {
    const w = pour({ items: bench(), spills: [] }, "b", "k", 30);
    const out = pour(w, "k", "c", 100);
    expect(volumeOf(get(out.items, "k").content)).toBeCloseTo(SPECS["beaker-250"].film!, 9);
    const sq = pour({ items: bench(), spills: [] }, "w", "v", 10);
    expect(volumeOf(get(sq.items, "v").content)).toBeCloseTo(10, 9);
  });
  it("past a volumetric flask's mark: told", () => {
    const items = [...bench(), { id: "f", kind: "funnel", rel: { t: "in", target: "v" } } as Item];
    const r = pour({ items, spills: [] }, "w", "f", 100.5);
    expect(r.events).toEqual([{ type: "pastMark", kind: "volumetric-100" }]);
  });
  it("glassware laid down full spills what it held", () => {
    const items: Item[] = [
      {
        id: "t",
        kind: "test-tube",
        rel: { t: "lying", x: 50 },
        content: pourFromRecipe(RECIPES.water, 10),
      },
    ];
    const r = layDownSpills({ items, spills: [] });
    expect(volumeOf(get(r.items, "t").content)).toBeCloseTo(SPECS["test-tube"].film!, 9);
    expect(r.spills[0].mL).toBeCloseTo(10 - SPECS["test-tube"].film!, 9);
  });
});

describe("the pipette and the burette", () => {
  it("a 10 mL pipette in a beaker fills to its line and delivers exactly 10 mL into the flask it is put in", () => {
    let w: Wet = pour({ items: bench(), spills: [] }, "b", "k", 50);
    w = {
      ...w,
      items: [...w.items, { id: "p", kind: "pipette-10", rel: { t: "in", target: "k" } }],
    };
    w = pipetteFill(w, "p");
    expect(volumeOf(get(w.items, "p").content)).toBeCloseTo(10 + SPECS["pipette-10"].film!, 9);
    expect(readingOf("pipette-10", volumeOf(get(w.items, "p").content))).toEqual({ type: "mark", state: "at" });
    w = {
      ...w,
      items: w.items.map((i) => (i.id === "p" ? { ...i, rel: { t: "in", target: "v" } } : i)),
    };
    const r = pipetteDeliver(w, "p");
    expect(volumeOf(get(r.items, "v").content)).toBeCloseTo(10, 9);
    expect(concentration(get(r.items, "v").content!, "H3O+")).toBeCloseTo(0.1, 12);
  });
  it("a burette's drops fall into what is under its tip, else onto the bench", () => {
    const items: Item[] = [
      { id: "s", kind: "stand", rel: { t: "table", x: 0 } },
      { id: "cl", kind: "clamp", rel: { t: "mounted", stand: "s", h: 330 } },
      {
        id: "bu",
        kind: "burette-25",
        rel: { t: "held", clamp: "cl", dy: -300 },
        content: pourFromRecipe(RECIPES.naoh, 28, 0.1),
      },
      {
        id: "e",
        kind: "erlenmeyer-250",
        rel: { t: "on", target: "s", dx: 125 },
      },
    ];
    expect(underTip(items, "bu")).toBe("e");
    const r = buretteFlow({ items, spills: [] }, "bu", 0.05);
    expect(volumeOf(get(r.items, "e").content)).toBeCloseTo(0.05, 12);
    const away = buretteFlow({ items: items.filter((i) => i.id !== "e"), spills: [] }, "bu", 1);
    expect(away.spills[0].mL).toBeCloseTo(1, 9);
    expect(away.events[0].type).toBe("spill");
  });
});

describe("the 1AS dilution on the bench", () => {
  it("10 mL of 0.10 mol/L HCl made up to 100 mL gives 0.010 mol/L; Undo takes back the whole pour", () => {
    const s = createLabStore();
    s.actions.load({
      items: [...bench(), { id: "f", kind: "funnel", rel: { t: "in", target: "v" } }, { id: "p", kind: "pipette-10", rel: { t: "in", target: "k" } }],
    });
    // pour some of the stock into the beaker (one gesture, many little steps)
    s.actions.beginGesture();
    for (let k = 0; k < 40; k++) s.actions.pour("b", "k", 1);
    s.actions.pipetteFill("p");
    s.actions.drop([{ id: "p", x: 150, b: 200 }]); // the pipette into the flask's neck... the funnel is there: it lies down
    let items = s.getSnapshot().bench.items;
    expect(items.find((i) => i.id === "p")!.rel.t).toBe("lying");
    expect(s.getSnapshot().bench.events.some((e) => e.type === "spill")).toBe(true);
    s.actions.undo();
    // take the funnel out first, then the pipette goes in and delivers
    s.actions.drop([{ id: "f", x: 600, b: 0 }]);
    s.actions.drop([{ id: "p", x: 150, b: 200 }]);
    expect(s.getSnapshot().bench.items.find((i) => i.id === "p")!.rel).toEqual({
      t: "in",
      target: "v",
    });
    s.actions.pipetteDeliver("p");
    // make up to the mark with the wash bottle
    s.actions.beginGesture();
    let guard = 0;
    while (volumeOf(s.getSnapshot().bench.items.find((i) => i.id === "v")!.content) < 99.95 && guard++ < 2000) s.actions.pour("w", "v", 0.05);
    items = s.getSnapshot().bench.items;
    const flask = items.find((i) => i.id === "v")!;
    expect(readingOf(flask.kind, volumeOf(flask.content))).toEqual({
      type: "mark",
      state: "at",
    });
    expect(concentration(flask.content!, "H3O+")).toBeCloseTo(0.01, 4);
    // the whole making-up was one gesture: one Undo takes it all back
    s.actions.undo();
    expect(volumeOf(s.getSnapshot().bench.items.find((i) => i.id === "v")!.content)).toBeCloseTo(10, 6);
  });
});
