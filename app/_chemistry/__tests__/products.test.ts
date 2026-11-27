import { describe, expect, it } from "vitest";
import type { Item } from "../core/bench";
import { mix, type Content } from "../core/contents";
import { colorOf, phOf } from "../core/measure";
import { settle } from "../core/reactions";
import { pourFromRecipe, RECIPES } from "../core/reagents";
import { createLabStore } from "../core/store";

// 1AS: natural and manufactured products and their tests (orange juice, milk, a soda); the copper cycle (copper conserved
// through nitric acid, sodium hydroxide, heating, an acid, zinc).

const r = (id: string, mL: number, C?: number) => pourFromRecipe(RECIPES[id], mL, C);
const pourIn = (...parts: Content[]) => parts.slice(1).reduce((a, b) => settle(mix(a, b), [a, b]), settle(mix(undefined, parts[0])));
const withSolid = (c: Content, solid: string, g: number): Content => ({ ...c, solids: { ...(c.solids ?? {}), [solid]: g } });
const run = (items: Item[]) => {
  const s = createLabStore();
  s.actions.load({ items });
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
/** a test tube of `c` warmed in a water bath at 80 °C for `t` s */
const warmed = (c: Content, t: number) => {
  const s = run([
    { id: "wb", kind: "water-bath", rel: { t: "table", x: 0 }, device: { on: true, T: 80 } },
    { id: "t", kind: "test-tube", rel: { t: "on", target: "wb", dx: 0 }, content: c },
  ]);
  play(s, t);
  return item(s, "t").content!;
};

describe("natural and manufactured products (1AS)", () => {
  it("orange juice: acidic (pH 3–4), orange; its sugar reduces Fehling's solution (brick red)", () => {
    const j = r("orange-juice", 5);
    expect(phOf(j)!).toBeGreaterThan(2.8);
    expect(phOf(j)!).toBeLessThan(4);
    const [R, , B] = colorOf(j).match(/\d+/g)!.map(Number);
    expect(R).toBeGreaterThan(B + 40);
    expect(warmed(pourIn(r("orange-juice", 2), r("fehling", 3)), 300).solids?.cu2o ?? 0).toBeGreaterThan(0);
  });

  it("milk: white; chloride (silver nitrate), calcium (ammonium oxalate), a reducing sugar (Fehling)", () => {
    const [R, G, B] = colorOf(r("milk", 5)).match(/\d+/g)!.map(Number);
    expect(Math.min(R, G, B)).toBeGreaterThan(225);
    expect(pourIn(r("milk", 3), r("silver-nitrate", 1)).solids?.agcl ?? 0).toBeGreaterThan(0);
    expect(pourIn(r("milk", 3), r("ammonium-oxalate", 1)).solids?.cac2o4 ?? 0).toBeGreaterThan(0);
    expect(warmed(pourIn(r("milk", 2), r("fehling", 3)), 300).solids?.cu2o ?? 0).toBeGreaterThan(0);
  });

  it("a soda: acidic; its carbon dioxide, led through a delivery tube, turns limewater milky", () => {
    expect(phOf(r("soda", 5))!).toBeLessThan(4);
    const s = run([
      { id: "f", kind: "erlenmeyer-250", rel: { t: "table", x: 0 }, content: r("soda", 100) },
      { id: "st", kind: "stopper-1", rel: { t: "in", target: "f" }, tubes: ["l"] },
      { id: "l", kind: "test-tube", rel: { t: "table", x: 250 }, content: r("limewater", 10) },
    ]);
    play(s, 1200);
    expect(item(s, "l").content!.solids?.["caco3-ppt"] ?? 0).toBeGreaterThan(0);
  });
});

describe("the copper cycle (1AS)", () => {
  it("copper → nitric acid (brown NO2, blue) → NaOH (Cu(OH)2) → heat (CuO) → sulfuric acid (blue) → zinc (copper again)", () => {
    // copper in nitric acid
    const s = run([{ id: "k", kind: "beaker-100", rel: { t: "table", x: 0 }, content: withSolid(r("nitric", 20, 4), "copper-turnings", 0.3) }]);
    play(s, 1800);
    const a = item(s, "k").content!;
    expect(a.solids?.["copper-turnings"] ?? 0).toBeLessThan(0.05);
    expect(a.solutes["Cu2+"]).toBeCloseTo(0.3 / 63.55, 3);
    // sodium hydroxide: copper hydroxide
    const b = pourIn(a, r("naoh", 60, 2));
    expect(b.solids?.cuoh2 ?? 0).toBeGreaterThan(0.4);
    // heated: copper oxide
    const heat = run([
      { id: "tp", kind: "tripod", rel: { t: "table", x: 0 } },
      { id: "bu", kind: "burner", rel: { t: "table", x: 0 }, device: { on: true, air: true } },
      { id: "k", kind: "beaker-250", rel: { t: "on", target: "tp", dx: 0 }, content: b },
    ]);
    play(heat, 900);
    const c = item(heat, "k").content!;
    expect(c.solids?.cuo ?? 0).toBeGreaterThan(0.3);
    // in just enough sulfuric acid: blue again; zinc: the copper deposits (too much acid would dissolve the zinc first)
    const d = run([
      { id: "k", kind: "beaker-250", rel: { t: "table", x: 0 }, content: pourIn({ ...c, solutes: {}, liquids: { H2O: 20 } }, r("sulfuric", 10, 1)) },
    ]);
    play(d, 900);
    const e = item(d, "k").content!;
    expect(e.solids?.cuo ?? 0).toBeLessThan(0.01);
    expect(e.solutes["Cu2+"] ?? 0).toBeGreaterThan(0.004);
    const z = run([{ id: "k", kind: "beaker-250", rel: { t: "table", x: 0 }, content: withSolid(e, "zinc-granules", 2) }]);
    play(z, 3600);
    expect(item(z, "k").content!.solids?.["copper-turnings"] ?? 0).toBeGreaterThan(0.25);
  });
});
