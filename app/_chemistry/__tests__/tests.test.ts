import { describe, expect, it } from "vitest";
import type { Item } from "../core/bench";
import { amountOf, mix, type Content } from "../core/contents";
import { ESTER_K } from "../core/kinetics";
import { colorOf, conductivity, phOf } from "../core/measure";
import { settle } from "../core/reactions";
import { pourFromRecipe, RECIPES } from "../core/reagents";
import { EQUATIONS } from "../core/reactions";
import { createLabStore } from "../core/store";

// Step 7: the qualitative tests (precipitates, limewater, the organic tests, pH paper, the splint) and organic chemistry
// (oxidation of alcohols, esterification and hydrolysis, the acyl chloride).

const r = (id: string, mL: number, C?: number) => pourFromRecipe(RECIPES[id], mL, C);
/** liquids poured together, as the bench does */
const pourIn = (...parts: Content[]) => parts.slice(1).reduce((a, b) => settle(mix(a, b), [a, b]), settle(parts[0]));
const rgb = (c: string) => c.match(/\d+/g)!.map(Number);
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

describe("precipitates", () => {
  it("silver nitrate in a chloride: white AgCl, the liquid turns cloudy", () => {
    const c = pourIn(r("nacl", 10, 0.1), r("silver-nitrate", 5));
    expect(c.solids?.agcl).toBeCloseTo(0.0005 * 143.32, 4);
    expect((c.solutes["Ag+"] ?? 0) / 0.015).toBeLessThan(1e-6);
    expect(c.reactions).toContain("ppt-agcl");
    expect(EQUATIONS["ppt-agcl"]).toBe("Ag+ + Cl- → AgCl");
    expect(Math.min(...rgb(colorOf(c)))).toBeGreaterThan(200); // milky white
  });
  it("barium chloride with sulfate ions; ammonium oxalate with the calcium of mineral water", () => {
    expect(pourIn(r("sulfuric", 10, 0.05), r("barium-chloride", 2)).solids?.baso4).toBeGreaterThan(0.04);
    expect(pourIn(r("mineral-water", 50), r("ammonium-oxalate", 2)).solids?.cac2o4).toBeGreaterThan(0.005);
  });
  it("sodium hydroxide: blue Cu(OH)2, green Fe(OH)2; an acid dissolves the hydroxide again", () => {
    const cu = pourIn(r("cuso4", 10, 0.1), r("naoh", 5, 0.5));
    expect(cu.solids?.cuoh2).toBeCloseTo(0.001 * 97.56, 4);
    const [R, , B] = rgb(colorOf(cu));
    expect(B).toBeGreaterThan(R + 40);
    expect(pourIn(r("feso4", 10, 0.1), r("naoh", 5, 0.5)).solids?.feoh2).toBeGreaterThan(0.08);
    const back = pourIn(cu, r("hcl", 30, 0.5));
    expect(back.solids?.cuoh2 ?? 0).toBe(0);
    expect(back.solutes["Cu2+"]).toBeCloseTo(0.001, 6);
  });
  it("a conductimetric titration of chloride by silver ions: σ falls a little, then rises past the equivalence", () => {
    const at = (mL: number) => conductivity(pourIn(r("nacl", 20, 0.01), ...(mL ? [r("silver-nitrate", mL)] : [])))!;
    expect(at(1)).toBeLessThan(at(0));
    expect(at(3) - at(2)).toBeGreaterThan(at(2) - at(1));
  });
});

describe("limewater", () => {
  /** marble and acid in a stoppered flask, its tube into limewater in a test tube */
  const bubble = (marble: number) => {
    const s = run([
      { id: "f", kind: "erlenmeyer-100", rel: { t: "table", x: 0 }, content: { ...r("hcl", 30, 1), solids: { "marble-powder": marble } } },
      { id: "s", kind: "stopper-1", rel: { t: "in", target: "f" }, tubes: ["l"] },
      { id: "k", kind: "tube-rack", rel: { t: "table", x: 300 } },
      { id: "l", kind: "test-tube", rel: { t: "slot", rack: "k", slot: 2 }, content: r("limewater", 10) },
    ]);
    play(s, 300);
    return item(s, "l").content!;
  };
  it("carbon dioxide bubbled through limewater turns it milky (CaCO3)", () => {
    const c = bubble(0.01);
    expect(c.solids?.["caco3-ppt"]).toBeGreaterThan(0.005);
    expect(c.reactions).toContain("ppt-caco3-ppt");
    expect(Math.min(...rgb(colorOf(c)))).toBeGreaterThan(200);
  });
  it("much more carbon dioxide clears it again (the hydrogen carbonate dissolves)", () => {
    expect(bubble(0.3).solids?.["caco3-ppt"] ?? 0).toBeLessThan(0.002);
  });
});

describe("tests of organic chemistry", () => {
  it("bromine water loses its colour with cyclohexene, not with ethanol", () => {
    const br = r("bromine-water", 5);
    expect(rgb(colorOf(br))[2]).toBeLessThan(180);
    const alkene = pourIn(br, r("cyclohexene", 0.5));
    expect(alkene.solutes.Br2 ?? 0).toBe(0);
    expect(rgb(colorOf(alkene))[2]).toBeGreaterThan(220);
    expect(pourIn(br, r("ethanol", 0.5)).solutes.Br2).toBeGreaterThan(0);
  });
  it("2,4-DNPH: a yellow-orange precipitate with ethanal and with propanone, none with ethanol", () => {
    expect(pourIn(r("dnph", 3), r("ethanal", 0.2)).solids?.hydrazone).toBeGreaterThan(0.01);
    expect(pourIn(r("dnph", 3), r("propanone", 0.2)).solids?.hydrazone).toBeGreaterThan(0.01);
    expect(pourIn(r("dnph", 3), r("ethanol", 0.2)).solids?.hydrazone ?? 0).toBe(0);
  });
  it("Fehling: brick-red Cu2O with ethanal once heated (hardly in the cold); nothing with propanone", () => {
    const tube = (with_: Content, bath?: number) => {
      const items: Item[] = [{ id: "k", kind: "tube-rack", rel: { t: "table", x: 0 } }];
      const c = pourIn(r("fehling", 2), with_);
      if (bath) {
        items.push({ id: "b", kind: "water-bath", rel: { t: "table", x: 400 }, device: { on: true, T: bath } });
        items.push({ id: "t", kind: "test-tube", rel: { t: "on", target: "b", dx: 0 }, content: { ...c, T: bath } });
      } else items.push({ id: "t", kind: "test-tube", rel: { t: "slot", rack: "k", slot: 0 }, content: c });
      const s = run(items);
      play(s, 120);
      return item(s, "t").content!;
    };
    expect(tube(r("ethanal", 0.5), 80).solids?.cu2o).toBeGreaterThan(0.005);
    expect(tube(r("ethanal", 0.5)).solids?.cu2o ?? 0).toBeLessThan(0.001);
    expect(tube(r("propanone", 0.5), 80).solids?.cu2o ?? 0).toBe(0);
  });
  it("Tollens, warmed with glucose: the silver mirror", () => {
    const s = run([
      { id: "b", kind: "water-bath", rel: { t: "table", x: 0 }, device: { on: true, T: 50 } },
      { id: "t", kind: "test-tube", rel: { t: "on", target: "b", dx: 0 }, content: { ...pourIn(r("tollens", 3), r("glucose", 1, 0.5)), T: 50 } },
    ]);
    play(s, 180);
    expect(item(s, "t").content!.solids?.silver).toBeGreaterThan(0.005);
    expect(item(s, "t").content!.reactions).toContain("tollens-glucose");
  });
  it("a test tube let go over a water bath stands in it", () => {
    const s = run([
      { id: "b", kind: "water-bath", rel: { t: "table", x: 0 }, device: { on: true, T: 60 } },
      { id: "t", kind: "test-tube", rel: { t: "lying", x: 400 } },
    ]);
    s.actions.drop([{ id: "t", x: 20, b: 60 }]);
    expect(item(s, "t").rel).toMatchObject({ t: "on", target: "b" });
  });
});

describe("oxidation of alcohols", () => {
  it("acidified dichromate turns green with ethanol (ethanal made) and with propan-2-ol (propanone); not with propanone", () => {
    const ox = (what: string) => {
      const s = run([{ id: "t", kind: "beaker-100", rel: { t: "table", x: 0 }, content: pourIn(r("dichromate", 10), r(what, 1)) }]);
      play(s, 900);
      return item(s, "t").content!;
    };
    const e = ox("ethanol");
    expect(e.solutes["Cr2O7 2-"] ?? 0).toBeLessThan(1e-5);
    expect(e.solutes["Cr3+"]).toBeCloseTo(0.0004, 5);
    expect(amountOf(e, "CH3CHO")).toBeGreaterThan(0.0005);
    expect(amountOf(ox("propan-2-ol"), "CH3COCH3")).toBeGreaterThan(0.0005);
    expect(ox("propanone").solutes["Cr2O7 2-"]).toBeCloseTo(0.0002, 6);
  });
  it("acidified permanganate loses its colour with ethanol", () => {
    const c = pourIn(r("kmno4", 10, 0.01), r("sulfuric", 5, 1), r("ethanol", 1));
    const s = run([{ id: "t", kind: "beaker-100", rel: { t: "table", x: 0 }, content: c }]);
    play(s, 900);
    expect(item(s, "t").content!.solutes["MnO4-"] ?? 0).toBeLessThan(1e-6);
  });
});

describe("esterification and hydrolysis", () => {
  /** 0.1 mol of pure ethanoic acid and 0.1 mol of ethanol, a few drops of sulfuric acid, heated at reflux */
  const reflux = (catalyst = true, T = 80): Content => {
    const acid = r("ethanoic-pure", (0.1 * 60.05) / 1.049);
    const alcohol = r("ethanol", (0.1 * 46.07) / 0.789);
    const parts = [acid, alcohol, ...(catalyst ? [r("sulfuric", 0.2, 1)] : [])];
    const s = run([
      { id: "m", kind: "heating-mantle", rel: { t: "table", x: 0 }, device: { on: true, T } },
      { id: "f", kind: "round-250", rel: { t: "on", target: "m", dx: 0 }, content: { ...pourIn(...parts), T } },
      { id: "c", kind: "condenser", rel: { t: "in", target: "f" } },
    ]);
    play(s, 3 * 3600);
    return item(s, "f").content!;
  };
  it("slow and limited: about two thirds of ester, Q = K = 4; much less without the acid catalyst", () => {
    const c = reflux();
    const [A, B, E, W] = ["CH3COOH", "C2H5OH", "CH3COOC2H5", "H2O"].map((id) => amountOf(c, id));
    expect(E).toBeGreaterThan(0.062);
    expect(E).toBeLessThan(0.0667);
    expect((E * W) / (A * B)).toBeCloseTo(ESTER_K, 1);
    expect(amountOf(reflux(false), "CH3COOC2H5")).toBeLessThan(0.01);
  }, 20_000); // (hours of reflux, twice, in 0.1 s ticks)
  it("hydrolysis of the ester (equimolar with water) goes back to one third", () => {
    const ester = r("ethyl-ethanoate", (0.1 * 88.11) / 0.902);
    const water = r("water", 1.8);
    const s = run([
      { id: "m", kind: "heating-mantle", rel: { t: "table", x: 0 }, device: { on: true, T: 80 } },
      { id: "f", kind: "round-250", rel: { t: "on", target: "m", dx: 0 }, content: { ...pourIn(ester, water, r("sulfuric", 0.2, 1)), T: 80 } },
      { id: "c", kind: "condenser", rel: { t: "in", target: "f" } },
    ]);
    play(s, 4 * 3600);
    expect(amountOf(item(s, "f").content!, "CH3COOH")).toBeCloseTo(0.0333, 2);
  }, 20_000);
  it("ethanoyl chloride with ethanol: the ester at once, all of it", () => {
    const c = pourIn(r("ethanol", (0.05 * 46.07) / 0.789), r("ethanoyl-chloride", 2));
    expect(c.reactions).toContain("acyl-ethanol");
    expect(amountOf(c, "CH3COOC2H5")).toBeGreaterThan(0.025);
  });
  it("pure ethanoic acid poured into water is dissolved (a weak acid)", () => {
    const c = pourIn(r("water", 100), r("ethanoic-pure", 0.6));
    expect(c.liquids.CH3COOH).toBeUndefined();
    expect(phOf(c)!).toBeCloseTo(2.9, 0);
  });
});

describe("pH paper and the splint", () => {
  it("a strip dipped in hydrochloric acid reads pH ≈ 1 and keeps its colour once out", () => {
    const s = run([
      { id: "b", kind: "beaker-100", rel: { t: "table", x: 0 }, content: r("hcl", 50, 0.1) },
      { id: "p", kind: "ph-paper", rel: { t: "lying", x: 300 } },
    ]);
    s.actions.drop([{ id: "p", x: 0, b: 40 }]);
    expect(item(s, "p").rel).toEqual({ t: "in", target: "b" });
    expect(item(s, "p").paper).toBeCloseTo(1, 1);
    s.actions.drop([{ id: "p", x: 400, b: 0 }]);
    expect(item(s, "p").paper).toBeCloseTo(1, 1);
  });
  it("a lit splint at the mouth: dihydrogen pops; carbon dioxide puts it out; a glowing splint relights in dioxygen", () => {
    const at = (content: Content, state: "lit" | "glowing") => {
      const s = run([
        { id: "b", kind: "beaker-100", rel: { t: "table", x: 0 }, content },
        { id: "sp", kind: "splint", rel: { t: "in", target: "b" }, splint: state },
      ]);
      play(s, 30);
      return { state: item(s, "sp").splint, events: s.getSnapshot().bench.events.map((e) => e.type) };
    };
    expect(at({ ...r("hcl", 40, 1), solids: { magnesium: 0.1 } }, "lit")).toEqual({ state: "out", events: ["pop"] });
    expect(at({ ...r("hcl", 40, 1), solids: { "marble-powder": 1 } }, "lit")).toEqual({ state: "out", events: ["extinguished"] });
    const o2 = r("h2o2", 40, 1);
    o2.solutes["Fe3+"] = 0.002;
    o2.solutes["H3O+"] = 0.002;
    o2.solutes["Cl-"] = 0.008;
    expect(at(o2, "glowing")).toEqual({ state: "lit", events: ["relit"] });
  });
});
