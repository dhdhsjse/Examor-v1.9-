import { describe, expect, it } from "vitest";
import { FLAME, isPlaceable } from "../catalog/glass";
import { addItem, layout, readItems, type Item } from "../core/bench";
import type { Content } from "../core/contents";
import { surroundingsOf } from "../core/heat";
import { pourFromRecipe, RECIPES } from "../core/reagents";
import { createLabStore } from "../core/store";

// The burner (asked by the user: it was on the shelf but could not be put on the bench) and the tripod: heating through the
// gauze, a test tube held in the flame, and what heating does to solids.

const r = (id: string, mL: number, C?: number) => pourFromRecipe(RECIPES[id], mL, C);
const dry = (solids: Record<string, number>): Content => ({ liquids: {}, solutes: {}, T: 25, solids });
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
/** a test tube of `content` held in a clamp, its bottom in the flame of a burner on the stand's base */
const inFlame = (content: Content, air = true, on = true): Item[] => [
  { id: "s", kind: "stand", rel: { t: "table", x: 0 } },
  { id: "cl", kind: "clamp", rel: { t: "mounted", stand: "s", h: 250 } },
  { id: "t", kind: "test-tube", rel: { t: "held", clamp: "cl", dy: -100 }, content },
  { id: "b", kind: "burner", rel: { t: "on", target: "s", dx: 125 }, device: { on, air } },
];

describe("the burner and the tripod", () => {
  it("both go on the bench; the burner stands under the tripod; a beaker stands on its gauze", () => {
    expect(isPlaceable("burner")).toBe(true);
    expect(isPlaceable("tripod")).toBe(true);
    let w = addItem([], "tripod", 0, 0);
    w = addItem(w.items, "burner", 0, 0);
    const poses = layout(w.items);
    expect(poses.get(w.ids[0])!.x).toBe(0); // not pushed aside
    w = addItem(w.items, "beaker-250", 0, 200);
    expect(w.items.find((i) => i.id === w.ids[0])!.rel).toMatchObject({ t: "on", target: "i1" });
    expect(layout(w.items).get(w.ids[0])!.b).toBe(175);
  });

  it("a beaker on the gauze over a lit burner heats; with the burner off, not", () => {
    const items = (on: boolean): Item[] => [
      { id: "tp", kind: "tripod", rel: { t: "table", x: 0 } },
      { id: "b", kind: "burner", rel: { t: "table", x: 0 }, device: { on, air: true } },
      { id: "k", kind: "beaker-250", rel: { t: "on", target: "tp", dx: 0 }, content: r("water", 100) },
    ];
    expect(surroundingsOf(items(true), "k").T).toBeGreaterThan(300);
    expect(surroundingsOf(items(false), "k").T).toBe(25);
    const s = run(items(true));
    play(s, 300);
    expect(item(s, "k").content!.T).toBeGreaterThan(70);
  });

  it("a test tube held in the flame: very hot, the blue flame hotter than the yellow one", () => {
    expect(surroundingsOf(inFlame(dry({ sugar: 1 })), "t").T).toBe(FLAME.blue.T);
    expect(surroundingsOf(inFlame(dry({ sugar: 1 }), false), "t").T).toBe(FLAME.yellow.T);
    expect(surroundingsOf(inFlame(dry({ sugar: 1 }), true, false), "t").T).toBe(25);
  });

  it("sugar heated chars: carbon is left, water forms (and evaporates)", () => {
    const s = run(inFlame(dry({ sugar: 1 })));
    play(s, 120);
    const c = item(s, "t").content!;
    expect(c.solids?.carbon ?? 0).toBeGreaterThan(0.1);
    expect(c.solids?.sugar ?? 0).toBeLessThan(0.5);
  });

  it("blue copper sulfate crystals lose their water: white anhydrous copper sulfate", () => {
    const s = run(inFlame(dry({ "cuso4-crystals": 1 })));
    play(s, 120);
    const c = item(s, "t").content!;
    expect(c.solids?.["cuso4-anhydrous"] ?? 0).toBeGreaterThan(0.4);
    expect(c.solids?.["cuso4-crystals"] ?? 0).toBeLessThan(0.2);
  });

  it("sodium hydrogencarbonate gives off CO2 (to the air) and leaves sodium carbonate", () => {
    const s = run(inFlame(dry({ nahco3: 1 })));
    play(s, 200);
    const c = item(s, "t").content!;
    expect(c.solids?.na2co3 ?? 0).toBeGreaterThan(0.2);
  });

  it("copper hydroxide heated in water turns to black copper oxide; copper heated in air blackens a little", () => {
    const s = run(inFlame({ ...r("water", 5), solids: { cuoh2: 0.2 } }));
    play(s, 60);
    expect(item(s, "t").content!.solids?.cuo ?? 0).toBeGreaterThan(0.1);
    const cu = run(inFlame(dry({ "copper-turnings": 1 })));
    play(cu, 300);
    const g = cu.getSnapshot().bench.items.find((i) => i.id === "t")!.content!.solids!;
    expect(g.cuo ?? 0).toBeGreaterThan(0.005);
    expect(g["copper-turnings"]).toBeGreaterThan(0.5);
  });
});

describe("the test-tube holder and the glass rod", () => {
  it("the holder stays where it is let go (in the hand); a test tube goes into it; put down low, it lies", () => {
    let w = addItem([], "tongs", 0, 200);
    expect(w.items[0].rel).toEqual({ t: "hand", x: 0, b: 200 });
    w = addItem(w.items, "test-tube", 0, 120);
    const tube = w.items.find((i) => i.id === w.ids[0])!;
    expect(tube.rel).toMatchObject({ t: "held", clamp: "i1" });
    expect(layout(w.items).get(tube.id)!.x).toBe(0);
    expect(addItem([], "tongs", 50, 5).items[0].rel).toEqual({ t: "lying", x: 50 });
    // saved and read back
    expect(readItems(JSON.parse(JSON.stringify(w.items)))[0].rel).toEqual({ t: "hand", x: 0, b: 200 });
  });

  it("a test tube in the holder, over a lit burner: its bottom in the flame, it heats", () => {
    const items: Item[] = [
      { id: "h", kind: "tongs", rel: { t: "hand", x: 0, b: 210 } },
      { id: "t", kind: "test-tube", rel: { t: "held", clamp: "h", dy: -70 }, content: dry({ "cuso4-crystals": 1 }) },
      { id: "b", kind: "burner", rel: { t: "table", x: 0 }, device: { on: true, air: true } },
    ];
    expect(surroundingsOf(items, "t").T).toBe(FLAME.blue.T);
  });

  it("the glass rod stands in a beaker, with a thermometer", () => {
    let w = addItem([], "beaker-250", 0, 0);
    w = addItem(w.items, "thermometer", 0, 150);
    w = addItem(w.items, "glass-rod", 10, 150);
    const rodRel = w.items.find((i) => i.id === w.ids[0])!.rel;
    expect(rodRel).toMatchObject({ t: "in", target: "i1" });
    expect(w.items.find((i) => i.kind === "thermometer")!.rel).toMatchObject({ t: "in", target: "i1" });
  });
});
