import { describe, expect, it } from "vitest";
import { hasStopcock, specOf } from "../catalog/glass";
import { allReady } from "../catalog/ready";
import { SHELF } from "../catalog/shelf";
import type { Item } from "../core/bench";
import { mix, readContent, take, volumeOf, type Content } from "../core/contents";
import { closed, P0, pressureOf } from "../core/gas";
import { layersOf, lowerFirst, settleEmulsion, shaken, unextracted } from "../core/layers";
import { buretteFlow, pipetteFill, pour, underTip, type Wet } from "../core/pour";
import { settle } from "../core/reactions";
import { pourFromRecipe, RECIPES } from "../core/reagents";
import { createLabStore } from "../core/store";
import { brimOf, holdsLiquid, levelAt, readingOf } from "../core/vessel";

// The separating funnel (after the two layers): a pear held in a clamp, a stopcock over its stem that lets the lower layer
// out first, then the upper one; with a stopper in (no hole open) nothing comes out. Shaken (stoppered): an emulsion that
// settles back; what dissolves in both layers goes to its partition (realistic mixing: only when shaken); the head fills
// with the solvent's vapour, let out by venting. Poured from the mouth (or spilling over), the upper layer goes first; a
// pipette fills from the lower one.

const r = (id: string, mL: number, C?: number) => pourFromRecipe(RECIPES[id], mL, C);
const pourIn = (...parts: Content[]) => parts.slice(1).reduce((a, b) => settle(mix(a, b), [a, b]), settle(parts[0]));
const get = (items: Item[], id: string) => items.find((i) => i.id === id)!;
const sum = (a: Content, b: Content, id: string) => (a.liquids[id] ?? 0) + (b.liquids[id] ?? 0);

/** a funnel of `content` held over a 250 mL beaker; what goes into its neck */
const rig = (content: Content, neck?: string): Item[] => [
  { id: "s", kind: "stand", rel: { t: "table", x: 0 } },
  { id: "cl", kind: "clamp", rel: { t: "mounted", stand: "s", h: 360 } },
  { id: "f", kind: "separating-funnel", rel: { t: "held", clamp: "cl", dy: -300 }, content },
  { id: "k", kind: "beaker-250", rel: { t: "table", x: 125 } },
  ...(neck ? [{ id: "st", kind: neck, rel: { t: "in", target: "f" } } as Item] : []),
];
const esterOverWater = () => pourIn(r("water", 50), r("ethyl-ethanoate", 20));

describe("the separating funnel", () => {
  it("holds about 300 mL to its neck, read roughly; it has a stopcock; it is on the shelf from 2AS", () => {
    expect(holdsLiquid("separating-funnel")).toBe(true);
    expect(hasStopcock("separating-funnel")).toBe(true);
    expect(hasStopcock("burette-25")).toBe(true);
    expect(hasStopcock("funnel")).toBe(false);
    expect(brimOf("separating-funnel")).toBeGreaterThan(280);
    expect(brimOf("separating-funnel")).toBeLessThan(330);
    // the liquid starts at the stopcock, and 250 mL is under its neck
    expect(levelAt("separating-funnel", 0.01)).toBeGreaterThanOrEqual(100);
    expect(levelAt("separating-funnel", 250)).toBeLessThan(specOf("separating-funnel").h - 30);
    expect(readingOf("separating-funnel", 47)).toEqual({ type: "approx", mL: 50 });
    const s = SHELF.find((i) => i.id === "separating-funnel")!;
    expect(s.levels).toEqual(["2", "3S", "3M"]);
    expect(s.name.fr).toBe("Ampoule à décanter");
  });

  it("lets the lower layer out first, then the upper one; nothing is lost", () => {
    const c = esterOverWater();
    const L = layersOf(c)!;
    const low = volumeOf(L.bottom);
    expect(low).toBeGreaterThan(50);
    // 30 mL: all water from the bottom (with the little ester dissolved in it)
    const a = lowerFirst(c, 30);
    expect(volumeOf(a.part)).toBeCloseTo(30, 9);
    expect((a.part.liquids.CH3COOC2H5 ?? 0) / 30).toBeLessThan(0.1);
    expect(layersOf(a.rest)).not.toBeNull();
    for (const id of ["H2O", "CH3COOC2H5"]) expect(sum(a.part, a.rest, id)).toBeCloseTo(c.liquids[id], 9);
    // the whole lower layer: what is left is the ester layer alone, one liquid, mostly ester
    const b = lowerFirst(c, low);
    expect(layersOf(b.rest)).toBeNull();
    expect((b.rest.liquids.CH3COOC2H5 ?? 0) / volumeOf(b.rest)).toBeGreaterThan(0.95);
    // past it: the ester comes out
    const more = lowerFirst(c, low + 5);
    expect((more.part.liquids.CH3COOC2H5 ?? 0) - (b.part.liquids.CH3COOC2H5 ?? 0)).toBeGreaterThan(4.5);
    // one liquid: any part of it
    const one = lowerFirst(r("water", 40), 10);
    expect(volumeOf(one.part)).toBeCloseTo(10, 9);
  });

  it("its stopcock lets it out into what is under its stem; closed by a stopper (no hole), nothing comes out", () => {
    const open = rig(esterOverWater());
    expect(underTip(open, "f")).toBe("k");
    const w: Wet = { items: open, spills: [] };
    const out = buretteFlow(w, "f", 20);
    const k = get(out.items, "k").content!;
    expect(volumeOf(k)).toBeCloseTo(20, 6);
    expect(k.liquids.H2O).toBeGreaterThan(18);
    expect(volumeOf(get(out.items, "f").content)).toBeCloseTo(50, 6);
    // a solid stopper: shut; a stopper with an open hole: air gets in, it flows
    const shut = rig(esterOverWater(), "stopper-0");
    expect(closed(shut, get(shut, "f"))).toBe(true);
    const none = buretteFlow({ items: shut, spills: [] }, "f", 20);
    expect(get(none.items, "k").content).toBeUndefined();
    expect(volumeOf(get(none.items, "f").content)).toBeCloseTo(70, 6);
    const holed = rig(esterOverWater(), "stopper-1");
    expect(volumeOf(get(buretteFlow({ items: holed, spills: [] }, "f", 5).items, "k").content)).toBeCloseTo(5, 6);
  });

  it("a solid stopper given a delivery tube becomes the one-hole stopper, the tube through it", () => {
    const s = createLabStore();
    s.actions.load({ items: [...rig(r("water", 20), "stopper-0"), { id: "t", kind: "test-tube", rel: { t: "table", x: 300 } }] });
    s.actions.pipe("st", "t");
    expect(get(s.getSnapshot().bench.items, "st").kind).toBe("stopper-1");
    expect(get(s.getSnapshot().bench.items, "st").tubes).toEqual(["t"]);
  });

  it("the ready bench: the crude ester in salt water separates; the salt water comes out first, the ester stays", () => {
    const b = allReady().find((x) => x.id === "separate-ester")!;
    expect(b.levels).toEqual(["3S", "3M"]);
    const f = b.items.find((i) => i.kind === "separating-funnel")!;
    const beaker = b.items.find((i) => i.kind === "beaker-250")!;
    expect(underTip(b.items, f.id)).toBe(beaker.id);
    const L = layersOf(f.content)!;
    expect(L.organic).toBe("top");
    // stoppered as it is set up: shut
    expect(volumeOf(get(buretteFlow({ items: b.items, spills: [] }, f.id, 5).items, beaker.id).content)).toBe(0);
    // the stopper out, the lower layer let out
    const items = b.items.filter((i) => specOf(i.kind).family !== "stopper");
    const out = buretteFlow({ items, spills: [] }, f.id, volumeOf(L.bottom));
    const left = get(out.items, f.id).content!;
    expect(left.solutes["Na+"] ?? 0).toBe(0);
    expect(left.liquids.CH3COOC2H5).toBeGreaterThan(5);
    expect(get(out.items, beaker.id).content!.solutes["Na+"]).toBeCloseTo(0.25, 6);
  });
});

describe("shaking", () => {
  const iodineWater = () => pourIn(r("iodine", 20), r("cyclohexene", 5));
  const top = (c: Content, asIs = false) => layersOf(c, asIs)!.top.solutes.I2 ?? 0;
  const n = 0.01 * 0.02;

  it("instant mixing: diiodine is shared at once, most of it in the cyclohexene (partition 50)", () => {
    const c = iodineWater();
    const share = top(c) / n;
    expect(share).toBeGreaterThan(0.9);
    expect(share).toBeLessThan(0.95);
  });

  it("realistic mixing: diiodine stays in the water until shaken; swirling moves a little of it", () => {
    const c = iodineWater();
    expect(top(c, true)).toBe(0);
    expect(unextracted(c)).toBe(true);
    const sh = shaken(c);
    expect(top(sh, true) / n).toBeCloseTo(top(c) / n, 6);
    expect(unextracted(sh)).toBe(false);
    expect(sh.emulsion).toBe(1);
    // one liquid: shaking makes no emulsion
    expect(shaken(r("water", 20)).emulsion).toBeUndefined();
  });

  it("the emulsion settles in seconds; while cloudy, the stopcock lets out the mixture", () => {
    const sh = shaken(iodineWater());
    const out = lowerFirst(sh, 5, true);
    expect((out.part.liquids.C6H10 ?? 0) / 5).toBeCloseTo(5 / 25, 2);
    expect(out.rest.emulsion).toBe(1);
    let c = sh;
    for (let t = 0; t < 30; t++) c = settleEmulsion(c, 1);
    expect(c.emulsion).toBeUndefined();
    // settled: the water first
    expect(lowerFirst(c, 5, true).part.liquids.C6H10 ?? 0).toBeLessThan(0.01);
  });

  it("the organic layer let out keeps its diiodine (poured on, read back); the water's stays in the water", () => {
    const sh = settleEmulsion(shaken(iodineWater()), 60);
    const L = layersOf(sh, true)!;
    const rest = lowerFirst(sh, volumeOf(L.bottom), true).rest;
    expect(rest.org!.I2).toBeCloseTo(L.top.solutes.I2!, 12);
    const half = take(rest, volumeOf(rest) / 2).part;
    expect(half.org!.I2).toBeCloseTo(L.top.solutes.I2! / 2, 12);
    // on fresh water (realistic): still in the organic liquid until shaken again
    const again = pourIn(r("water", 20), half);
    expect(top(again, true)).toBeCloseTo(L.top.solutes.I2! / 2, 12);
    expect(readContent(JSON.parse(JSON.stringify({ ...sh, emulsion: 0.5 })))!.org!.I2).toBeCloseTo(sh.org!.I2, 12);
    expect(readContent(JSON.parse(JSON.stringify({ ...sh, emulsion: 0.5 })))!.emulsion).toBe(0.5);
  });

  it("on the bench: only stoppered; the head fills with the vapour (vent lets it out); the layers come apart again", () => {
    const s = createLabStore();
    s.actions.load({ items: rig(iodineWater(), "stopper-0"), mixing: "realistic" });
    s.actions.shake("f");
    let f = get(s.getSnapshot().bench.items, "f");
    expect(f.content!.emulsion).toBe(1);
    expect(top(f.content!, true) / n).toBeGreaterThan(0.9);
    // cyclohexene's vapour pressure, ≈ 12 kPa
    const P = pressureOf(s.getSnapshot().bench.items, "f") - P0;
    expect(P).toBeGreaterThan(9000);
    expect(P).toBeLessThan(15000);
    expect(f.gas!["C6H10(g)"]).toBeGreaterThan(0);
    s.actions.emptyGas("f");
    expect(get(s.getSnapshot().bench.items, "f").gas).toBeUndefined();
    s.actions.advanceMixing(30);
    f = get(s.getSnapshot().bench.items, "f");
    expect(f.content!.emulsion).toBeUndefined();
    // Undo: back to before the vent, then before the shake
    s.actions.undo();
    s.actions.undo();
    expect(get(s.getSnapshot().bench.items, "f").content!.org).toBeUndefined();
    // open (no stopper): not shaken
    const o = createLabStore();
    o.actions.load({ items: rig(iodineWater()), mixing: "realistic" });
    o.actions.shake("f");
    expect(get(o.getSnapshot().bench.items, "f").content!.emulsion).toBeUndefined();
  });
});

describe("pouring two layers", () => {
  /** a 100 mL beaker of ester over water, and an empty one */
  const two = (content: Content): Item[] => [
    { id: "a", kind: "beaker-100", rel: { t: "table", x: 0 }, content },
    { id: "b", kind: "beaker-100", rel: { t: "table", x: 150 } },
  ];

  it("poured from the mouth: the upper layer first, then the lower one (decanting); all of it: both", () => {
    const c = esterOverWater();
    const top = volumeOf(layersOf(c)!.top);
    const w = pour({ items: two(c), spills: [] }, "a", "b", 5, true);
    const b = get(w.items, "b").content!;
    expect(volumeOf(b)).toBeCloseTo(5, 6);
    expect((b.liquids.CH3COOC2H5 ?? 0) / 5).toBeGreaterThan(0.95);
    // what stays: still two layers, less on top
    expect(volumeOf(layersOf(get(w.items, "a").content)!.top)).toBeCloseTo(top - 5, 1);
    // past the upper layer: the water comes too
    const more = pour({ items: two(c), spills: [] }, "a", "b", top + 10, true);
    expect(get(more.items, "b").content!.liquids.H2O).toBeGreaterThan(9.5);
    // one liquid: as before
    const one = pour({ items: two(r("water", 30)), spills: [] }, "a", "b", 10, true);
    expect(volumeOf(get(one.items, "b").content)).toBeCloseTo(10, 6);
  });

  it("realistic mixing: an emulsion pours as the mixture; settled, the upper layer", () => {
    const c = shaken(esterOverWater());
    const w = pour({ items: two(c), spills: [], mixing: "realistic" }, "a", "b", 5, true);
    const b = get(w.items, "b").content!;
    expect((b.liquids.CH3COOC2H5 ?? 0) / volumeOf(b)).toBeCloseTo(20 / 70, 2);
  });

  it("what spills over the brim is the upper layer; a pipette fills from the lower one", () => {
    // 80 mL of water, then 70 mL of ester into a 100 mL beaker (≈ 133 mL to its brim): ester spills, the water stays
    const items: Item[] = [
      { id: "a", kind: "beaker-100", rel: { t: "table", x: 0 }, content: r("water", 80) },
      { id: "e", kind: "beaker-250", rel: { t: "table", x: 150 }, content: r("ethyl-ethanoate", 100) },
    ];
    const w = pour({ items, spills: [] }, "e", "a", 70, true);
    expect(w.events.some((e) => e.type === "overflow")).toBe(true);
    expect(get(w.items, "a").content!.liquids.H2O).toBeGreaterThan(79); // (mixed, ≈ 9 mL of it would go)
    const p = pipetteFill({ items: [...two(esterOverWater()), { id: "p", kind: "pipette-10", rel: { t: "in", target: "a" } }], spills: [] }, "p");
    const got = get(p.items, "p").content!;
    expect((got.liquids.CH3COOC2H5 ?? 0) / volumeOf(got)).toBeLessThan(0.1);
  });
});
