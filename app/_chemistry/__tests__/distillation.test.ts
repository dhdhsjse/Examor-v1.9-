import { describe, expect, it } from "vitest";
import { allReady } from "../catalog/ready";
import type { Item } from "../core/bench";
import { mix, volumeOf, type Content } from "../core/contents";
import { boilingPoint, psat, shares, underOutlet, vapourRoute } from "../core/evaporation";
import { readSensor } from "../core/instruments";
import { settle } from "../core/reactions";
import { pourFromRecipe, RECIPES } from "../core/reagents";
import { createLabStore } from "../core/store";

// Evaporation, boiling and distillation (after step 12): boiling points from vapour pressures (Raoult), an open container
// losing its liquid, reflux and stoppers keeping it, the distillation set-up collecting a condensed vapour.

const r = (id: string, mL: number, C?: number) => pourFromRecipe(RECIPES[id], mL, C);
const pourIn = (...parts: Content[]) => parts.slice(1).reduce((a, b) => settle(mix(a, b), [a, b]), settle(parts[0]));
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
/** a flask of `content` on a heating mantle at `T`, and what goes in its neck */
const heated = (content: Content, T: number, neck?: string, more: Item[] = []): Item[] => [
  { id: "m", kind: "heating-mantle", rel: { t: "table", x: 0 }, device: { on: true, T } },
  { id: "f", kind: "round-250", rel: { t: "on", target: "m", dx: 0 }, content },
  ...(neck ? [{ id: "h", kind: neck, rel: { t: "in", target: "f" } } as Item] : []),
  ...more,
];

describe("boiling points", () => {
  it("pure liquids boil at their own temperature; a pure liquid's vapour pressure there is one atmosphere", () => {
    expect(boilingPoint(r("water", 50))).toBeCloseTo(100, 1);
    expect(boilingPoint(r("ethanol", 50))).toBeCloseTo(78.4, 1);
    expect(psat("H2O", 100)).toBeCloseTo(101_325, 0);
    expect(psat("H2O", 25) / 101_325).toBeGreaterThan(0.025);
    expect(psat("H2O", 25) / 101_325).toBeLessThan(0.045);
  });
  it("a mixture of water and ethanol boils between the two; salt water a little above 100 °C", () => {
    const Tb = boilingPoint(pourIn(r("water", 50), r("ethanol", 50)))!;
    expect(Tb).toBeGreaterThan(78.4);
    expect(Tb).toBeLessThan(100);
    const salt = boilingPoint(r("nacl", 100, 1))!;
    expect(salt).toBeGreaterThan(100.3);
    expect(salt).toBeLessThan(102);
  });
});

describe("ethanol and water: not ideal", () => {
  /** a mixture with this mole fraction of ethanol, 1 mol in all */
  const mixture = (x: number): Content => ({ liquids: { C2H5OH: (x * 46.07) / 0.789, H2O: ((1 - x) * 18.02) / 0.997 }, solutes: {}, T: 25 });
  const y = (x: number) => {
    const c = mixture(x);
    return shares(c, boilingPoint(c)!).C2H5OH;
  };
  it("boiling points and the vapour as measured (10 % and 50 % ethanol)", () => {
    expect(boilingPoint(mixture(0.1))!).toBeCloseTo(86.4, 0);
    expect(y(0.1)).toBeCloseTo(0.437, 1);
    expect(boilingPoint(mixture(0.5))!).toBeCloseTo(79.8, 0);
    expect(y(0.5)).toBeCloseTo(0.657, 1);
  });
  it("the azeotrope: at 89 mol % the vapour is the liquid, 78.2 °C; past it the vapour is poorer in ethanol", () => {
    expect(boilingPoint(mixture(0.894))!).toBeCloseTo(78.2, 0);
    expect(Math.abs(y(0.894) - 0.894)).toBeLessThan(0.005);
    expect(y(0.96)).toBeLessThan(0.96);
    expect(y(0.7)).toBeGreaterThan(0.7);
  });
});

describe("the ester with ethanol and water", () => {
  /** a mixture of these amounts, mol */
  const mixture = (ester: number, ethanol: number, water: number): Content => ({
    liquids: {
      ...(ester ? { CH3COOC2H5: (ester * 88.11) / 0.902 } : {}),
      ...(ethanol ? { C2H5OH: (ethanol * 46.07) / 0.789 } : {}),
      ...(water ? { H2O: (water * 18.02) / 0.997 } : {}),
    },
    solutes: {},
    T: 25,
  });
  it("with ethanol: the azeotrope at 54 mol % ester, 71.8 °C", () => {
    const c = mixture(0.5425, 0.4575, 0);
    expect(boilingPoint(c)!).toBeCloseTo(71.8, 1);
    expect(shares(c, boilingPoint(c)!).CH3COOC2H5).toBeCloseTo(0.5425, 2);
    expect(boilingPoint(mixture(0.1, 0.9, 0))!).toBeLessThan(78.4);
  });
  it("with water (two layers): the same boiling point and vapour across the layers, about 70 °C", () => {
    for (const x of [0.1, 0.4, 0.8]) {
      const c = mixture(x, 0, 1 - x);
      expect(boilingPoint(c)!).toBeCloseTo(69.5, 0);
      expect(shares(c, boilingPoint(c)!).CH3COOC2H5).toBeCloseTo(0.69, 1);
    }
    // a little ester dissolved in water boils above that
    expect(boilingPoint(mixture(0.005, 0, 0.995))!).toBeGreaterThan(75);
  });
  it("all three: about 71 °C near their azeotrope; nothing boils below about 69 °C", () => {
    expect(boilingPoint(mixture(0.579, 0.113, 0.308))!).toBeCloseTo(71, 0);
    for (const [a, b] of [
      [0.2, 0.1],
      [0.3, 0.3],
      [0.6, 0.1],
      [0.1, 0.5],
    ])
      expect(boilingPoint(mixture(a, b, 1 - a - b))!).toBeGreaterThan(69);
  });
});

describe("evaporation", () => {
  it("an open flask boils at 100 °C and loses its water; the salt stays", () => {
    const c0 = r("nacl", 100, 1);
    const s = run(heated(c0, 150));
    play(s, 1800);
    const c = item(s, "f").content!;
    expect(c.T).toBeGreaterThan(100);
    expect(c.T).toBeLessThan(103);
    expect(volumeOf(c)).toBeLessThan(volumeOf(c0) - 5);
    expect(c.solutes["Na+"]).toBeCloseTo(c0.solutes["Na+"], 9);
    expect(item(s, "f").fizz ?? 0).toBeGreaterThan(0);
  });
  it("at reflux (a condenser in the neck) or stoppered, nothing is lost", () => {
    for (const neck of ["condenser", "stopper-1"]) {
      const c0 = r("water", 100);
      const s = run(heated(c0, 150, neck));
      expect(vapourRoute(s.getSnapshot().bench.items, "f").to).toBe("back");
      play(s, 1200);
      const c = item(s, "f").content!;
      expect(c.T).toBeCloseTo(100, 0);
      expect(volumeOf(c)).toBeCloseTo(volumeOf(c0), 6);
    }
  });
  it("an open beaker at room temperature slowly loses a little water; a closed one does not", () => {
    const s = run([
      { id: "b", kind: "beaker-100", rel: { t: "table", x: 0 }, content: r("water", 50) },
      { id: "e", kind: "erlenmeyer-100", rel: { t: "table", x: 200 }, content: r("water", 50) },
      { id: "k", kind: "stopper-1", rel: { t: "in", target: "e" } },
    ]);
    play(s, 3600);
    const lost = 50 - volumeOf(item(s, "b").content);
    expect(lost).toBeGreaterThan(0.02);
    expect(lost).toBeLessThan(1);
    expect(volumeOf(item(s, "e").content)).toBeCloseTo(50, 6);
  });
});

describe("distillation", () => {
  const setup = (content: Content, T: number, collector = true) =>
    heated(content, T, "distillation", collector ? [{ id: "e", kind: "erlenmeyer-100", rel: { t: "table", x: 255 } }] : []);

  it("the distillate drips into what stands under the outlet; salt water gives pure water", () => {
    const s = run(setup(r("nacl", 100, 1), 150));
    const items = s.getSnapshot().bench.items;
    expect(underOutlet(items, "h")).toBe("e");
    expect(vapourRoute(items, "f")).toEqual({ to: "collect", head: "h", into: "e" });
    play(s, 1800);
    const d = item(s, "e").content!;
    expect(volumeOf(d)).toBeGreaterThan(5);
    expect(d.solutes["Na+"] ?? 0).toBe(0);
    expect(d.solutes["Cl-"] ?? 0).toBe(0);
    expect(Object.keys(d.liquids)).toEqual(["H2O"]);
    // what left the flask is in the collector
    expect(volumeOf(item(s, "f").content) + volumeOf(d)).toBeCloseTo(100, 0);
  });
  it("the head's thermometer reads the vapour's temperature while it boils, the room's before", () => {
    const s = run(setup(r("water", 100), 150));
    expect(readSensor(s.getSnapshot().bench.items, "h")).toBeCloseTo(25, 0);
    play(s, 1800);
    expect(readSensor(s.getSnapshot().bench.items, "h")).toBeCloseTo(100, 0);
  });
  it("ethanol and water: the first distillate is rich in ethanol", () => {
    const s = run(setup(pourIn(r("water", 60), r("ethanol", 40)), 120));
    play(s, 900);
    const d = item(s, "e").content!;
    expect(volumeOf(d)).toBeGreaterThan(1);
    // (40 % by volume in the flask: the first distillate ≈ 75 %, the flask poorer)
    const share = (d.liquids.C2H5OH ?? 0) / volumeOf(d);
    expect(share).toBeGreaterThan(0.68);
    const f = item(s, "f").content!;
    expect((f.liquids.C2H5OH ?? 0) / volumeOf(f)).toBeLessThan(0.4);
  });
  it("with nothing under the outlet the distillate falls on the table", () => {
    const s = run(setup(r("water", 100), 150, false));
    play(s, 1800);
    expect(s.getSnapshot().bench.spills.length).toBeGreaterThan(0);
  });
});

describe("the ready distillation benches", () => {
  const start = (id: string) => {
    const b = allReady().find((x) => x.id === id)!;
    const s = createLabStore();
    s.actions.load({ items: b.items, cables: b.cables, wires: b.wires });
    s.actions.setTimeScale(100);
    const ids = (k: string) =>
      s
        .getSnapshot()
        .bench.items.filter((i) => i.kind === k)
        .map((i) => i.id);
    return { s, head: ids("distillation")[0], flask: ids("round-250")[0], into: ids("erlenmeyer-100")[0] };
  };
  it("salt water: pure water collects in the Erlenmeyer flask", () => {
    const { s, head, into } = start("distill-water");
    expect(underOutlet(s.getSnapshot().bench.items, head)).toBe(into);
    play(s, 1800);
    const d = item(s, into).content!;
    expect(volumeOf(d)).toBeGreaterThan(5);
    expect(d.solutes["Na+"] ?? 0).toBe(0);
  });
  it("after the reflux: the ester distils first (the head near 80 °C, the acid left behind diluting it), then the head climbs", () => {
    const { s, head, into } = start("distill-ester");
    play(s, 300);
    const T = readSensor(s.getSnapshot().bench.items, head)!;
    expect(T).toBeGreaterThan(75);
    expect(T).toBeLessThan(85);
    const d = item(s, into).content!;
    expect(volumeOf(d)).toBeGreaterThan(1);
    expect((d.liquids.CH3COOC2H5 ?? 0) / volumeOf(d)).toBeGreaterThan(0.6);
    play(s, 1500);
    expect(readSensor(s.getSnapshot().bench.items, head)!).toBeGreaterThan(95);
  });
});

describe("steam (drawn over what loses vapour to the air)", () => {
  it("a hot open flask steams while the clock runs; with a condenser in its neck it does not", () => {
    const open = run(heated(r("water", 100), 95));
    play(open, 600);
    open.actions.play();
    open.actions.advanceReal(0.5);
    expect(item(open, "f").steam).toBeGreaterThan(0);
    const reflux = run(heated(r("water", 100), 120, "condenser"));
    play(reflux, 600);
    reflux.actions.play();
    reflux.actions.advanceReal(0.5);
    expect(item(reflux, "f").steam ?? 0).toBe(0);
    // (its vapour comes back down the condenser: drops are drawn there)
    expect(item(reflux, "f").refluxing).toBe(true);
    expect(item(open, "f").refluxing).toBeUndefined();
  });
});
