import { bottleC, recipeOf } from "./reagents";
import type { Item } from "./bench";

// What a reagent bottle's label says: its formula, and its concentration ("C = ?" when the teacher made it unknown).

const FORMULA: Readonly<Record<string, string>> = {
  water: "H₂O",
  "mineral-water": "H₂O",
  propanone: "C₃H₆O",
  "orange-juice": "—",
  milk: "—",
  soda: "—",
  nitric: "HNO₃",
  hcl: "HCl",
  "hcl-commercial": "HCl 37 %",
  ethanoic: "CH₃COOH",
  sulfuric: "H₂SO₄",
  "sulfuric-commercial": "H₂SO₄ 95 %",
  "tert-butanol": "(CH₃)₃C–OH",
  oxalic: "H₂C₂O₄",
  naoh: "NaOH",
  ammonia: "NH₃",
  "sodium-ethanoate": "CH₃COONa",
  nacl: "NaCl",
  kcl: "KCl",
  cacl2: "CaCl₂",
  serum: "NaCl 0.9 %",
  cuso4: "CuSO₄",
  znso4: "ZnSO₄",
  feso4: "FeSO₄",
  kmno4: "KMnO₄",
  ki: "KI",
  iodine: "I₂",
  thiosulfate: "Na₂S₂O₃",
  h2o2: "H₂O₂",
  rcl: "R–Cl",
  ethanol: "C₂H₅OH",
  "propan-2-ol": "C₃H₇OH",
  ethanal: "CH₃CHO",
  glucose: "C₆H₁₂O₆",
  cyclohexene: "C₆H₁₀",
  "ethyl-ethanoate": "CH₃COOC₂H₅",
  "ethanoyl-chloride": "CH₃COCl",
};

/** a number as a label writes it: 0.10, 0.020, 1.0, 12 */
export function fmtC(c: number): string {
  if (c >= 10) return c.toFixed(0);
  if (c >= 1) return c.toFixed(1);
  const digits = Math.max(2, 1 - Math.floor(Math.log10(c)));
  return c.toFixed(Math.min(5, digits));
}

/** the two lines on a bottle's label */
export function bottleLabel(item: Item): string[] {
  const r = recipeOf(item.kind);
  const f = FORMULA[item.kind] ?? item.kind;
  if (!r) return [f];
  if (r.type === "solution") return [f, item.bottle?.unknown ? "C = ?" : `C = ${fmtC(bottleC(r, item.bottle?.C)!)} mol/L`];
  if (r.type === "commercial") return [f, `d = ${r.d}`];
  return [f];
}
