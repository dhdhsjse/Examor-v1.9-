import { describe, expect, it } from "vitest";
import type { Item } from "../core/bench";
import { mix, type Content } from "../core/contents";
import { settle } from "../core/reactions";
import { pourFromRecipe, RECIPES } from "../core/reagents";
import { createLabStore } from "../core/store";
import { enthalpy } from "../core/thermo";

// Reaction heat: what reacts gives out its heat (or takes it in) and the liquid warms (or cools) by ΔT = −ΔH / (m·c), then
// drifts back to the room.

const r = (id: string, mL: number, C?: number) => pourFromRecipe(RECIPES[id], mL, C);
const poured = (a: Content, b: Content) => settle(mix(a, b), [a, b]);
const withSolid = (c: Content, solid: string, g: number): Content => ({ ...c, solids: { ...(c.solids ?? {}), [solid]: g } });

describe("reaction heat", () => {
  it("neutralisation: 50 mL of HCl 1 mol/L and 50 mL of NaOH 1 mol/L warm by ≈ 6.7 °C (−55.8 kJ/mol)", () => {
    const c = poured(r("hcl", 50, 1), r("naoh", 50, 1));
    expect(c.T - 25).toBeCloseTo((0.05 * 55.84 * 1000) / (100 * 4.18), 1);
    // weaker: a tenth as much, a tenth of the rise
    const d = poured(r("hcl", 50, 0.1), r("naoh", 50, 0.1));
    expect(d.T - 25).toBeCloseTo(0.668, 2);
  });

  it("dissolving: NaOH pellets warm the water, sodium hydrogencarbonate cools it, salt barely", () => {
    const naoh = mix(undefined, withSolid(r("water", 100), "naoh-pellets", 4));
    expect(naoh.T - 25).toBeCloseTo((0.1 * 44.51 * 1000) / (100 * 4.18), 1);
    const bicarb = mix(undefined, withSolid(r("water", 100), "nahco3", 8.4));
    expect(bicarb.T - 25).toBeCloseTo(-4.0, 1);
    const salt = mix(undefined, withSolid(r("water", 100), "nacl-solid", 5.85));
    expect(Math.abs(salt.T - 25)).toBeLessThan(1);
  });

  it("an organic reaction (esterification) gives out nothing; the water a reaction makes counts nothing", () => {
    expect(enthalpy(r("ethanol", 10))).toBe(0);
    expect(enthalpy({ liquids: { H2O: 100 }, solutes: { "H3O+": 0.1 }, T: 25 })).toBe(0);
  });

  it("magnesium in acid on the bench: the liquid warms while it reacts, then cools back to the room", () => {
    const s = createLabStore();
    const acid = r("hcl", 50, 1);
    s.actions.load({ items: [{ id: "b", kind: "beaker-100", rel: { t: "table", x: 0 }, content: withSolid(acid, "magnesium", 0.24) } as Item] });
    s.actions.setTimeScale(100);
    s.actions.play();
    let top = 25;
    for (let k = 0; k < 30; k++) {
      s.actions.advanceReal(0.2);
      top = Math.max(top, s.getSnapshot().bench.items[0].content!.T);
    }
    // 0.01 mol of Mg: 4.67 kJ in 50 g of water, ≈ +22 °C if none were lost on the way
    expect(top).toBeGreaterThan(35);
    expect(top).toBeLessThan(25 + 23);
    for (let k = 0; k < 120; k++) s.actions.advanceReal(1);
    s.actions.pause();
    expect(s.getSnapshot().bench.items[0].content!.T).toBeLessThan(top - 5);
  });
});
