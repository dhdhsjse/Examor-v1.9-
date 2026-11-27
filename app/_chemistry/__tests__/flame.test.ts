import { describe, expect, it } from "vitest";
import { addItem, type Item } from "../core/bench";
import type { Content } from "../core/contents";
import { FLAME_IONS, flameColour, inFlame, withLoopSamples } from "../core/flame";
import { pourFromRecipe, RECIPES } from "../core/reagents";
import { createLabStore } from "../core/store";

// 1AS flame tests (a wire loop dipped into a salt solution, held in the burner's flame: its colour, its emission lines) and
// 2AS the reducing power of metals (the whole table of displacements).

const r = (id: string, mL: number, C?: number) => pourFromRecipe(RECIPES[id], mL, C);
const withSolid = (c: Content, solid: string, g: number): Content => ({ ...c, solids: { ...(c.solids ?? {}), [solid]: g } });

describe("flame tests", () => {
  it("a wire loop let go into a salt solution takes up its metal ions; held in the flame, the flame takes their colour", () => {
    const w = addItem([{ id: "k", kind: "beaker-100", rel: { t: "table", x: 0 }, content: r("nacl", 50, 0.5) } as Item], "wire-loop", 0, 120);
    let items = withLoopSamples(w.items);
    const loop = items.find((i) => i.kind === "wire-loop")!;
    expect(loop.rel).toMatchObject({ t: "in", target: "k" });
    expect(loop.sample).toEqual(["Na+"]);
    // taken out and held in a lit burner's flame
    items = [
      ...items.filter((i) => i.id !== loop.id),
      { ...loop, rel: { t: "hand", x: 300, b: 140 } },
      { id: "b", kind: "burner", rel: { t: "table", x: 300 }, device: { on: true, air: true } },
    ];
    expect(inFlame(items, "b")).toEqual(["Na+"]);
    expect(flameColour(inFlame(items, "b"))).toBe(FLAME_IONS["Na+"].color);
    // the burner off: nothing
    expect(
      inFlame(
        items.map((i) => (i.id === "b" ? { ...i, device: { on: false } } : i)),
        "b",
      ),
    ).toEqual([]);
  });

  it("each metal its colour; sodium masks the others; dipped into hydrochloric acid, the loop is clean again", () => {
    expect(flameColour(["Cu2+"])).toBe(FLAME_IONS["Cu2+"].color);
    expect(flameColour(["Na+", "K+"])).toBe(FLAME_IONS["Na+"].color);
    for (const [salt, ion] of [
      ["cuso4", "Cu2+"],
      ["kcl", "K+"],
      ["cacl2", "Ca2+"],
      ["barium-chloride", "Ba2+"],
    ] as const) {
      const items = withLoopSamples([
        { id: "k", kind: "beaker-100", rel: { t: "table", x: 0 }, content: r(salt, 20) },
        { id: "l", kind: "wire-loop", rel: { t: "in", target: "k" } },
      ]);
      expect(items[1].sample, salt).toEqual([ion]);
    }
    const clean = withLoopSamples([
      { id: "k", kind: "beaker-100", rel: { t: "table", x: 0 }, content: r("hcl", 20) },
      { id: "l", kind: "wire-loop", rel: { t: "in", target: "k" }, sample: ["Cu2+"] },
    ]);
    expect(clean[1].sample).toBeUndefined();
  });
});

describe("the reducing power of metals: the whole table", () => {
  const run = (c: Content, seconds = 1800) => {
    const s = createLabStore();
    s.actions.load({ items: [{ id: "k", kind: "beaker-100", rel: { t: "table", x: 0 }, content: c }] });
    s.actions.setTimeScale(100);
    s.actions.play();
    for (let left = seconds; left > 1e-9; left -= 40) s.actions.advanceReal(Math.min(40, left) / 100);
    s.actions.pause();
    return s.getSnapshot().bench.items[0].content!;
  };
  it("copper in silver nitrate: silver deposits, the solution turns blue; zinc in iron(II): iron deposits", () => {
    const a = run(withSolid(r("silver-nitrate", 30, 0.1), "copper-turnings", 1));
    expect(a.solids?.silver ?? 0).toBeGreaterThan(0.05);
    expect(a.solutes["Cu2+"] ?? 0).toBeGreaterThan(0);
    const b = run(withSolid(r("feso4", 30, 0.1), "zinc-granules", 2));
    expect(b.solids?.["iron-filings"] ?? 0).toBeGreaterThan(0.005);
  });
  it("the other way round, nothing: iron in zinc sulfate, copper in iron(II) sulfate", () => {
    const a = run(withSolid(r("znso4", 30, 0.1), "iron-filings", 1));
    expect(a.solids?.["zinc-granules"] ?? 0).toBe(0);
    const b = run(withSolid(r("feso4", 30, 0.1), "copper-turnings", 1));
    expect(b.solids?.["iron-filings"] ?? 0).toBe(0);
  });
  it("magnesium takes the ions of every metal below it", () => {
    const a = run(withSolid(r("cuso4", 30, 0.1), "magnesium", 0.2), 600);
    expect(a.solids?.["copper-turnings"] ?? 0).toBeGreaterThan(0.02);
  });
});
