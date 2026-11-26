import { describe, expect, it } from "vitest";
import { mix, volumeOf, type Content } from "../core/contents";
import { isOrganic, layersOf, organicLook } from "../core/layers";
import { colorOf } from "../core/measure";
import { settle } from "../core/reactions";
import { pourFromRecipe, RECIPES } from "../core/reagents";

// Two layers: an organic liquid that does not mix with water settles on top; a little of each dissolves in the other;
// enough ethanol or propanone makes one liquid.

const r = (id: string, mL: number, C?: number) => pourFromRecipe(RECIPES[id], mL, C);
const pourIn = (...parts: Content[]) => parts.slice(1).reduce((a, b) => settle(mix(a, b), [a, b]), settle(parts[0]));

describe("layers", () => {
  it("ester over water: the ester on top, part of it dissolved in the water below", () => {
    const L = layersOf(pourIn(r("water", 50), r("ethyl-ethanoate", 10)))!;
    expect(L).not.toBeNull();
    expect(L.top.liquids.CH3COOC2H5).toBeGreaterThan(L.top.liquids.H2O ?? 0);
    expect(L.bottom.liquids.H2O).toBeGreaterThan(45);
    // ≈ 8 % of ester in the water (by mass): ≈ 4.8 mL of the 10 mL dissolve
    expect(volumeOf(L.top)).toBeGreaterThan(4);
    expect(volumeOf(L.top)).toBeLessThan(7);
    expect(volumeOf(L.top) + volumeOf(L.bottom)).toBeCloseTo(60, 1);
  });
  it("a little ester in much water dissolves: one liquid; no water, one liquid", () => {
    expect(layersOf(pourIn(r("water", 50), r("ethyl-ethanoate", 2)))).toBeNull();
    expect(layersOf(r("ethyl-ethanoate", 20))).toBeNull();
    expect(layersOf(r("water", 20))).toBeNull();
  });
  it("the reflux mixture is one liquid; in water most of its ester dissolves; in salt water the ester separates", () => {
    const third = 0.1 / 3;
    const crude = pourIn(
      r("ethanoic-pure", (third * 60.05) / 1.049),
      r("ethanol", (third * 46.07) / 0.789),
      r("ethyl-ethanoate", (2 * third * 88.11) / 0.902),
      r("water", (2 * third * 18.02) / 0.997),
    );
    expect(layersOf(crude)).toBeNull();
    const plain = layersOf(pourIn(r("water", 50), crude));
    const L = layersOf(pourIn(r("nacl", 50, 5), crude))!;
    expect(L).not.toBeNull();
    // (6.5 mL of ester: most of it in its layer, more than with plain water)
    expect(L.top.liquids.CH3COOC2H5).toBeGreaterThan(5);
    expect(L.top.liquids.CH3COOC2H5).toBeGreaterThan(plain?.top.liquids.CH3COOC2H5 ?? 0);
    // the ions stay in the water
    expect(L.top.solutes["Na+"] ?? 0).toBe(0);
    expect(L.bottom.solutes["Na+"]).toBeCloseTo(0.25, 6);
  });
  it("2-chloro-2-methylpropane: its own layer in water, one liquid with enough propanone", () => {
    expect(layersOf(pourIn(r("water", 30), r("rcl", 2)))).not.toBeNull();
    expect(layersOf(pourIn(r("water", 30), r("propanone", 20), r("rcl", 2)))).toBeNull();
  });
  it("diiodine goes mostly into the cyclohexene on top: the two layers take different colours", () => {
    const c: Content = { liquids: { H2O: 20, C6H10: 5 }, solutes: { I2: 2e-5 }, T: 25 };
    const L = layersOf(c)!;
    expect(L.top.liquids.C6H10).toBeCloseTo(5, 2);
    expect(L.organic).toBe("top");
    // at equilibrium (partition 50: C_org = 50 C_water), most of it in the 5 mL on top
    expect(L.top.solutes.I2! / volumeOf(L.top) / (L.bottom.solutes.I2! / volumeOf(L.bottom))).toBeCloseTo(50, 6);
    expect(L.top.solutes.I2! / 2e-5).toBeGreaterThan(0.9);
    // violet in it: more red and blue than green (in water it is brown)
    expect(isOrganic(L.top)).toBe(true);
    expect(isOrganic(L.bottom)).toBe(false);
    const [R, G, B] = colorOf(organicLook(L.top)).match(/\d+/g)!.map(Number);
    expect(G).toBeLessThan(R);
    expect(G).toBeLessThan(B);
    expect(colorOf(organicLook(L.top))).not.toBe(colorOf(L.top));
  });
});
