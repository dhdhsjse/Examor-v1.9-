import { describe, expect, it } from "vitest";
import { mix } from "../core/contents";
import { countsAt, glyphOf, niceScale, parseFormula, scaleFor } from "../core/particles";
import { settle } from "../core/reactions";
import { pourFromRecipe, RECIPES } from "../core/reagents";

// Step 9: the particle view's counting and its molecules (the window itself is checked in the browser).

const r = (id: string, mL: number, C?: number) => pourFromRecipe(RECIPES[id], mL, C);

describe("formulas into atoms", () => {
  it("reads elements, numbers, brackets; leaves the charge out", () => {
    expect(parseFormula("CH3COO-")).toEqual({ C: 2, H: 3, O: 2 });
    expect(parseFormula("SO4 2-")).toEqual({ S: 1, O: 4 });
    expect(parseFormula("Ag(NH3)2+")).toEqual({ Ag: 1, N: 2, H: 6 });
    expect(parseFormula("(CH3)3C-Cl")).toEqual({ C: 4, H: 9, Cl: 1 });
    expect(parseFormula("CuSO4·5H2O")).toEqual({ Cu: 1, S: 1, O: 9, H: 10 });
    expect(parseFormula("CO2,H2O")).toEqual({ C: 1, O: 3, H: 2 });
    expect(parseFormula("Cu2+")).toEqual({ Cu: 1 });
  });
  it("simple molecules: water bent round its oxygen, an oxoanion round its centre, an ion alone with its sign, a chain", () => {
    const w = glyphOf("H2O");
    expect(w.atoms.map((a) => a.el).sort()).toEqual(["H", "H", "O"]);
    const so4 = glyphOf("SO4 2-");
    expect(so4.atoms[0].el).toBe("S");
    expect(so4.atoms.filter((a) => a.el === "O")).toHaveLength(4);
    expect(so4.charge).toBe(-2);
    expect(glyphOf("Na+").atoms).toHaveLength(1);
    expect(glyphOf("Na+").charge).toBe(1);
    expect(glyphOf("CO3 2-").atoms[0].el).toBe("C");
    expect(
      glyphOf("C2H5OH")
        .atoms.filter((a) => a.el !== "H")
        .map((a) => a.el),
    ).toEqual(["C", "C", "O"]);
    expect(glyphOf("C6H12O6").atoms).toHaveLength(1); // a big molecule: one sphere
  });
});

describe("counting at a fixed scale", () => {
  it("about 60 particles at most, a 1-2-5 scale", () => {
    expect(niceScale(0.003)).toBeCloseTo(5e-5, 12);
    expect(niceScale(0.0012)).toBeCloseTo(2e-5, 12);
    expect(niceScale(0.0006)).toBeCloseTo(1e-5, 12);
  });
  it("hydrochloric acid and sodium hydroxide: the H3O+ and HO- go, Na+ and Cl- stay (spectators); water is not counted", () => {
    const acid = settle(r("hcl", 10, 0.1));
    const scale = scaleFor(acid);
    expect(scale).toBeCloseTo(5e-5, 12); // 2 mmol of ions: 1 particle = 0.05 mmol
    expect(countsAt(acid, scale).species).toMatchObject({ "H3O+": 20, "Cl-": 20 });
    const mixed = settle(mix(acid, r("naoh", 5, 0.1)), [acid, r("naoh", 5, 0.1)]);
    const c = countsAt(mixed, scale).species;
    expect(c["H3O+"]).toBe(10);
    expect(c["Cl-"]).toBe(20);
    expect(c["Na+"]).toBe(10);
    expect(c["HO-"]).toBeUndefined();
    expect(c.H2O).toBeUndefined();
  });
  it("a precipitate is counted as a solid", () => {
    const c = settle(mix(r("nacl", 10, 0.1), r("silver-nitrate", 5)));
    const n = countsAt(c, scaleFor(c));
    expect(n.solids.agcl).toBeGreaterThan(0);
    expect(n.species["Ag+"]).toBeUndefined();
  });
});
