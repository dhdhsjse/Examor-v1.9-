import { emptyContent, type Content } from "./contents";
import { SPECIES } from "./species";

// The bottles of the shelf: what each one is made of. A bottle is a stock that never runs out; what is poured from it is
// made from its recipe:
//   a solution: water + dissolved species at the bottle's concentration C (mol/L of the solute, set in Properties);
//   a commercial solution: given by its mass percentage and its density (C = P·d·1000 / M);
//   a pure liquid; a natural mixture (mineral water) of fixed make-up.
// The wash bottle is distilled water.

export type Recipe =
  | {
      type: "solution";
      solutes: [string, number][];
      C: number;
      fixed?: boolean;
    }
  | {
      type: "commercial";
      solutes: [string, number][];
      P: number;
      d: number;
      M: number;
    }
  | { type: "pure"; liquid: string }
  | { type: "mixture"; solutes: [string, number][] };

const sol = (solutes: [string, number][], C: number, fixed = false): Recipe => ({ type: "solution", solutes, C, fixed });

export const RECIPES: Readonly<Record<string, Recipe>> = {
  water: { type: "pure", liquid: "H2O" },
  "mineral-water": {
    type: "mixture",
    solutes: [
      ["Ca2+", 0.002],
      ["Mg2+", 0.0012],
      ["Na+", 0.0005],
      ["HCO3-", 0.0045],
      ["Cl-", 0.0004],
      ["SO4 2-", 0.0004],
    ],
  },
  // 1AS: natural and manufactured products (what they hold, as near as the lab's species allow; their tests show it)
  "orange-juice": {
    type: "mixture",
    solutes: [
      ["C6H12O6", 0.25],
      ["C6H8O7", 0.02],
      ["C6H7O7-", 0.02],
      ["K+", 0.02],
      ["carotene", 0.0002],
    ],
  },
  milk: {
    type: "mixture",
    solutes: [
      ["lactose", 0.14],
      // (the calcium free in it: most of milk's 0.03 mol/L is held by its proteins)
      ["Ca2+", 0.012],
      ["K+", 0.04],
      ["Na+", 0.022],
      ["Cl-", 0.03],
      ["C6H5O7 3-", 0.009],
      ["H2PO4-", 0.026],
      ["casein", 0.0012],
    ],
  },
  soda: {
    type: "mixture",
    solutes: [
      ["C6H12O6", 0.3],
      ["H2CO3", 0.12],
      ["C6H8O7", 0.015],
      ["caramel", 0.0004],
    ],
  },
  nitric: sol(
    [
      ["H3O+", 1],
      ["NO3-", 1],
    ],
    4,
  ),
  propanone: { type: "pure", liquid: "CH3COCH3" },
  hcl: sol(
    [
      ["H3O+", 1],
      ["Cl-", 1],
    ],
    0.1,
  ),
  "hcl-commercial": {
    type: "commercial",
    solutes: [
      ["H3O+", 1],
      ["Cl-", 1],
    ],
    P: 37,
    d: 1.18,
    M: 36.46,
  },
  ethanoic: sol([["CH3COOH", 1]], 0.1),
  sulfuric: sol(
    [
      ["H3O+", 2],
      ["SO4 2-", 1],
    ],
    0.05,
  ),
  "sulfuric-commercial": {
    type: "commercial",
    solutes: [
      ["H3O+", 2],
      ["SO4 2-", 1],
    ],
    P: 95,
    d: 1.84,
    M: 98.08,
  },
  "tert-butanol": { type: "pure", liquid: "ROH" },
  oxalic: sol([["H2C2O4", 1]], 0.05),
  naoh: sol(
    [
      ["Na+", 1],
      ["HO-", 1],
    ],
    0.1,
  ),
  ammonia: sol([["NH3", 1]], 0.1),
  "sodium-ethanoate": sol(
    [
      ["Na+", 1],
      ["CH3COO-", 1],
    ],
    0.1,
  ),
  nacl: sol(
    [
      ["Na+", 1],
      ["Cl-", 1],
    ],
    0.1,
  ),
  cacl2: sol(
    [
      ["Ca2+", 1],
      ["Cl-", 2],
    ],
    0.1,
  ),
  kcl: sol(
    [
      ["K+", 1],
      ["Cl-", 1],
    ],
    0.01,
  ),
  serum: sol(
    [
      ["Na+", 1],
      ["Cl-", 1],
    ],
    0.154,
    true,
  ),
  cuso4: sol(
    [
      ["Cu2+", 1],
      ["SO4 2-", 1],
    ],
    0.1,
  ),
  znso4: sol(
    [
      ["Zn2+", 1],
      ["SO4 2-", 1],
    ],
    1,
  ),
  feso4: sol(
    [
      ["Fe2+", 1],
      ["SO4 2-", 1],
    ],
    0.05,
  ),
  kmno4: sol(
    [
      ["K+", 1],
      ["MnO4-", 1],
    ],
    0.02,
  ),
  ki: sol(
    [
      ["K+", 1],
      ["I-", 1],
    ],
    0.1,
  ),
  iodine: sol([["I2", 1]], 0.01),
  thiosulfate: sol(
    [
      ["Na+", 2],
      ["S2O3 2-", 1],
    ],
    0.1,
  ),
  h2o2: sol([["H2O2", 1]], 0.1),
  rcl: { type: "pure", liquid: "RCl" },
  ethanol: { type: "pure", liquid: "C2H5OH" },
  "propan-2-ol": { type: "pure", liquid: "C3H7OH" },
  ethanal: { type: "pure", liquid: "CH3CHO" },
  glucose: sol([["C6H12O6", 1]], 0.1),
  cyclohexene: { type: "pure", liquid: "C6H10" },
  "ethyl-ethanoate": { type: "pure", liquid: "CH3COOC2H5" },
  "ethanoyl-chloride": { type: "pure", liquid: "CH3COCl" },
  "ethanoic-pure": { type: "pure", liquid: "CH3COOH" },
  // the test reagents (fixed make-up)
  limewater: sol(
    [
      ["Ca2+", 1],
      ["HO-", 2],
    ],
    0.01,
    true,
  ),
  "silver-nitrate": sol(
    [
      ["Ag+", 1],
      ["NO3-", 1],
    ],
    0.1,
    true,
  ),
  "barium-chloride": sol(
    [
      ["Ba2+", 1],
      ["Cl-", 2],
    ],
    0.1,
    true,
  ),
  "ammonium-oxalate": sol(
    [
      ["NH4+", 2],
      ["C2O4 2-", 1],
    ],
    0.1,
    true,
  ),
  "bromine-water": sol([["Br2", 1]], 0.02, true),
  // Fehling: copper(II) in a tartrate complex, in sodium hydroxide
  fehling: {
    type: "mixture",
    solutes: [
      ["CuT", 0.05],
      ["Na+", 1],
      ["HO-", 1],
    ],
  },
  // Tollens: silver in ammonia
  tollens: {
    type: "mixture",
    solutes: [
      ["Ag(NH3)2+", 0.05],
      ["NO3-", 0.05],
      ["NH3", 0.2],
    ],
  },
  // 2,4-DNPH in sulfuric acid
  dnph: {
    type: "mixture",
    solutes: [
      ["DNPH", 0.02],
      ["H3O+", 0.5],
      ["SO4 2-", 0.25],
    ],
  },
  // potassium dichromate, acidified
  dichromate: {
    type: "mixture",
    solutes: [
      ["Cr2O7 2-", 0.02],
      ["K+", 0.04],
      ["H3O+", 1],
      ["SO4 2-", 0.5],
    ],
  },
};

/** the indicators' dropper bottles: a little indicator in water (a drop is enough to colour a titration) */
export const DROPPERS: Readonly<Record<string, Recipe>> = {
  phenolphthalein: sol([["PP", 1]], 0.003, true),
  bbt: sol([["BBT", 1]], 0.002, true),
  "methyl-orange": sol([["MO", 1]], 0.002, true),
  starch: sol([["starch", 1]], 0.01, true),
};

/** the wash bottle pours distilled water */
export const WASH_BOTTLE = "wash-bottle";

export const recipeOf = (kind: string): Recipe | undefined => (kind === WASH_BOTTLE ? RECIPES.water : (RECIPES[kind] ?? DROPPERS[kind]));

/** The solute concentration a bottle holds, mol/L (a commercial one: from P and d; a pure liquid: none). */
export function bottleC(r: Recipe, C?: number): number | null {
  if (r.type === "solution") return r.fixed || C === undefined ? r.C : C;
  if (r.type === "commercial") return ((r.P / 100) * r.d * 1000) / r.M;
  return null;
}

/** `mL` of what the bottle holds. */
export function pourFromRecipe(r: Recipe, mL: number, C?: number): Content {
  const c = emptyContent();
  if (mL <= 0) return c;
  if (r.type === "pure") {
    c.liquids[r.liquid] = mL;
    return c;
  }
  c.liquids.H2O = mL;
  const conc = r.type === "mixture" ? null : bottleC(r, C)!;
  for (const [id, k] of r.solutes) {
    if (!(id in SPECIES)) continue;
    c.solutes[id] = (r.type === "mixture" ? k : conc! * k) * (mL / 1000);
  }
  return c;
}
