import { describe, expect, it } from "vitest";
import type { Item } from "../core/bench";
import { concentration, mix, volumeOf, type Content } from "../core/contents";
import { colorOf, conductivity, phOf } from "../core/measure";
import { buretteFlow, pour, type Wet } from "../core/pour";
import { settle } from "../core/reactions";
import { DROPPERS, pourFromRecipe, RECIPES } from "../core/reagents";

// Step 4: what reacts at once when liquids meet (acid–base settled, the instant redox reactions), the equations remembered,
// the indicators' colours, and the titrations of the program done drop by drop with the burette.

const sol = (id: string, C: number, mL: number): Content => pourFromRecipe(RECIPES[id] ?? DROPPERS[id], mL, C);
const rgb = (c: string) => c.match(/\d+/g)!.map(Number);
/** two liquids poured together, settled */
const meet = (a: Content, b: Content) => settle(mix(a, b), [a, b]);

describe("acid–base, settled at once", () => {
  it("HCl into NaOH: what is left is Na+, Cl- and water; the lesson's equation is remembered", () => {
    const c = meet(sol("naoh", 0.1, 20), sol("hcl", 0.1, 20));
    expect(phOf(c)!).toBeCloseTo(7, 1);
    expect(concentration(c, "H3O+")).toBeLessThan(1e-6);
    expect(concentration(c, "Na+")).toBeCloseTo(0.05, 9);
    expect(c.reactions).toEqual(["h3o-ho"]);
  });
  it("ethanoic acid with sodium hydroxide: the weak acid's equation; with ammonia: its own", () => {
    expect(meet(sol("ethanoic", 0.1, 20), sol("naoh", 0.1, 10)).reactions).toEqual(["ch3cooh-ho"]);
    expect(meet(sol("hcl", 0.1, 20), sol("ammonia", 0.1, 10)).reactions).toEqual(["h3o-nh3"]);
  });
  it("one liquid on its own, or two that do not react, record nothing", () => {
    expect(settle(sol("ethanoic", 0.1, 20)).reactions).toBeUndefined();
    expect(meet(sol("nacl", 0.1, 20), pourFromRecipe(RECIPES.water, 20)).reactions).toBeUndefined();
  });
});

describe("instant redox reactions", () => {
  it("permanganate and iron(II) in acid: 1 MnO4- for 5 Fe2+; past equivalence the pink stays", () => {
    const fe = mix(sol("feso4", 0.05, 20), sol("sulfuric", 0.5, 10)); // 1 mmol Fe2+, acidified
    const before = meet(fe, sol("kmno4", 0.02, 9)); // 0.18 mmol MnO4- < 0.2
    expect(before.solutes["MnO4-"] ?? 0).toBe(0);
    expect(before.solutes["Fe2+"]! * 1000).toBeCloseTo(1 - 5 * 0.18, 9);
    expect(before.reactions).toContain("mno4-fe2");
    const pinkless = rgb(colorOf(before));
    const after = meet(fe, sol("kmno4", 0.02, 10.1)); // one drop past V_E = 10 mL
    const pink = rgb(colorOf(after));
    expect(after.solutes["Fe2+"] ?? 0).toBe(0);
    expect(pinkless[1] - pink[1]).toBeGreaterThan(10); // the green falls: pink
  });
  it("iodine and thiosulfate: starch is blue-black while iodine is left, colourless once it is gone", () => {
    const i2 = mix(sol("iodine", 0.01, 20), sol("starch", 0.01, 0.1)); // 0.2 mmol I2
    const blue = rgb(colorOf(meet(i2, sol("thiosulfate", 0.1, 3.9))));
    const clear = rgb(colorOf(meet(i2, sol("thiosulfate", 0.1, 4.05))));
    expect(blue[0]).toBeLessThan(120);
    expect(clear[0]).toBeGreaterThan(190);
  });
});

describe("indicators", () => {
  const drop = (id: string) => sol(id, 0, 0.1);
  it("phenolphthalein: colourless in acid, pink in base", () => {
    const acid = rgb(colorOf(mix(sol("hcl", 0.01, 20), drop("phenolphthalein"))));
    const base = rgb(colorOf(mix(sol("naoh", 0.01, 20), drop("phenolphthalein"))));
    expect(acid[1]).toBeGreaterThan(200);
    expect(base[1]).toBeLessThan(acid[1] - 60);
  });
  it("BBT: yellow, green, blue; methyl orange: red in acid, yellow in base", () => {
    const bbt = (c: Content) => rgb(colorOf(mix(c, drop("bbt"))));
    const yellow = bbt(sol("hcl", 0.01, 20));
    const blue = bbt(sol("naoh", 0.01, 20));
    expect(yellow[2]).toBeLessThan(yellow[0]);
    expect(blue[0]).toBeLessThan(blue[2]);
    const mo = (c: Content) => rgb(colorOf(mix(c, drop("methyl-orange"))));
    expect(mo(sol("hcl", 0.1, 20))[1]).toBeLessThan(mo(sol("naoh", 0.01, 20))[1]);
  });
});

describe("titrations with the burette", () => {
  /** a burette of NaOH 0.10 mol/L over an Erlenmeyer of 20 mL HCl 0.10 mol/L */
  const setup = (): Wet => ({
    items: [
      { id: "s", kind: "stand", rel: { t: "table", x: 0 } },
      { id: "cl", kind: "clamp", rel: { t: "mounted", stand: "s", h: 330 } },
      { id: "bu", kind: "burette-25", rel: { t: "held", clamp: "cl", dy: -300 }, content: sol("naoh", 0.1, 29) },
      { id: "e", kind: "erlenmeyer-250", rel: { t: "on", target: "s", dx: 125 }, content: mix(sol("hcl", 0.1, 20), sol("phenolphthalein", 0, 0.1)) },
    ] as Item[],
    spills: [],
  });
  const flask = (w: Wet) => w.items.find((i) => i.id === "e")!.content!;

  it("pH-metric: the jump at V_E = 20 mL; half-way pH is far below", () => {
    let w = setup();
    const curve: [number, number][] = [];
    for (let v = 0; v <= 24.001; v += 0.5) {
      curve.push([v, phOf(flask(w))!]);
      w = buretteFlow(w, "bu", 0.5);
    }
    const at = (v: number) => curve.find(([x]) => Math.abs(x - v) < 1e-6)![1];
    expect(at(10)).toBeLessThan(2);
    expect(at(19.5)).toBeLessThan(4);
    expect(at(20.5)).toBeGreaterThan(10);
    expect(flask(w).reactions).toContain("h3o-ho");
  });
  it("colorimetric: the flask turns pink one drop after equivalence, not before", () => {
    let w = setup();
    w = buretteFlow(w, "bu", 19.95);
    const before = rgb(colorOf(flask(w)));
    w = buretteFlow(w, "bu", 0.1);
    const after = rgb(colorOf(flask(w)));
    expect(before[1]).toBeGreaterThan(200);
    expect(after[1]).toBeLessThan(before[1] - 30);
  });
  it("conductimetric: σ falls to equivalence, then rises (two straight lines)", () => {
    let w = setup();
    const s: number[] = [];
    for (let k = 0; k <= 10; k++) {
      s.push(conductivity(flask(w))!);
      w = buretteFlow(w, "bu", 2.5); // up to 25 mL
    }
    expect(s[1]).toBeLessThan(s[0]);
    expect(s[8]).toBeLessThan(s[7]); // 20 mL: the lowest
    expect(s[9]).toBeGreaterThan(s[8]);
    expect(s[10]).toBeGreaterThan(s[9]);
  });
  it("pouring into a container with a reaction keeps its memory; what is poured out does not carry it", () => {
    const w = setup();
    const done = buretteFlow(w, "bu", 5);
    expect(flask(done).reactions).toContain("h3o-ho");
    const k: Item = { id: "k", kind: "beaker-250", rel: { t: "table", x: 400 } };
    const out = pour({ items: [...done.items, k], spills: [] }, "e", "k", 10);
    expect(out.items.find((i) => i.id === "k")!.content!.reactions).toBeUndefined();
    expect(volumeOf(out.items.find((i) => i.id === "k")!.content)).toBeCloseTo(10, 6);
  });
});
