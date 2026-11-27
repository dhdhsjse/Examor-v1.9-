// The solids of the shelf's jars: what a spatula of each one is (its molar mass) and what it gives in water. A soluble salt
// dissolves as soon as water reaches it (into its ions); the others stay solid (marble and metals react in step 6).

export interface Solid {
  formula: string;
  /** g/mol of the solid as weighed */
  M: number;
  /** the species it gives per mole when it dissolves; none: it does not dissolve */
  dissolves?: [string, number][];
  /** the colour of its grains */
  color: string;
  /** made in the liquid (a precipitate, a deposit): no jar on the shelf; a precipitate clouds the liquid it is in */
  made?: "precipitate" | "deposit" | "residue";
}

export const SOLIDS: Readonly<Record<string, Solid>> = {
  "nacl-solid": {
    formula: "NaCl",
    M: 58.44,
    dissolves: [
      ["Na+", 1],
      ["Cl-", 1],
    ],
    color: "#f4f6f8",
  },
  "naoh-pellets": {
    formula: "NaOH",
    M: 40.0,
    dissolves: [
      ["Na+", 1],
      ["HO-", 1],
    ],
    color: "#f7f7f2",
  },
  "cuso4-crystals": {
    formula: "CuSO4·5H2O",
    M: 249.7,
    dissolves: [
      ["Cu2+", 1],
      ["SO4 2-", 1],
    ],
    color: "#3f8fe0",
  },
  "cuso4-anhydrous": {
    formula: "CuSO4",
    M: 159.6,
    dissolves: [
      ["Cu2+", 1],
      ["SO4 2-", 1],
    ],
    color: "#e9ece8",
  },
  nahco3: {
    formula: "NaHCO3",
    M: 84.01,
    dissolves: [
      ["Na+", 1],
      ["HCO3-", 1],
    ],
    color: "#f6f6f6",
  },
  sugar: {
    formula: "C12H22O11",
    M: 342.3,
    dissolves: [["C12H22O11", 1]],
    color: "#fbfaf4",
  },
  "marble-chips": { formula: "CaCO3", M: 100.09, color: "#e8e4dc" },
  "marble-powder": { formula: "CaCO3", M: 100.09, color: "#efece6" },
  magnesium: { formula: "Mg", M: 24.31, color: "#c9cdd2" },
  "zinc-granules": { formula: "Zn", M: 65.38, color: "#a9b0b8" },
  "copper-turnings": { formula: "Cu", M: 63.55, color: "#c9773d" },
  "iron-filings": { formula: "Fe", M: 55.85, color: "#5e6268" },
  // what forms in the liquid (step 7)
  agcl: { formula: "AgCl", M: 143.32, color: "#f3f3f1", made: "precipitate" },
  // what heating leaves: carbon (sugar charred), copper(II) oxide (black: copper heated in air, copper hydroxide heated),
  // sodium carbonate (sodium hydrogencarbonate heated)
  carbon: { formula: "C", M: 12.01, color: "#1f1f1f", made: "residue" },
  cuo: { formula: "CuO", M: 79.55, color: "#222222", made: "precipitate" },
  na2co3: {
    formula: "Na2CO3",
    M: 105.99,
    dissolves: [
      ["Na+", 2],
      ["CO3 2-", 1],
    ],
    color: "#f7f7f7",
    made: "residue",
  },
  baso4: { formula: "BaSO4", M: 233.39, color: "#f7f7f7", made: "precipitate" },
  cac2o4: { formula: "CaC2O4", M: 128.1, color: "#f4f4f0", made: "precipitate" },
  "caco3-ppt": { formula: "CaCO3", M: 100.09, color: "#f6f5f1", made: "precipitate" },
  cuoh2: { formula: "Cu(OH)2", M: 97.56, color: "#5f9fdc", made: "precipitate" },
  feoh2: { formula: "Fe(OH)2", M: 89.86, color: "#6f9467", made: "precipitate" },
  feoh3: { formula: "Fe(OH)3", M: 106.87, color: "#a3522c", made: "precipitate" },
  znoh2: { formula: "Zn(OH)2", M: 99.42, color: "#f1f1ef", made: "precipitate" },
  mgoh2: { formula: "Mg(OH)2", M: 58.32, color: "#f2f2f0", made: "precipitate" },
  cu2o: { formula: "Cu2O", M: 143.09, color: "#b4432a", made: "precipitate" },
  hydrazone: { formula: "C8H8N4O4", M: 224.17, color: "#f0a023", made: "precipitate" },
  // ethene through permanganate (neutral): brown manganese dioxide
  mno2: { formula: "MnO2", M: 86.94, color: "#4a3426", made: "precipitate" },
  // the catalyst of the other way to ethene: ethanol's vapour over hot alumina
  alumina: { formula: "Al2O3", M: 101.96, color: "#f1efe8" },
  silver: { formula: "Ag", M: 107.87, color: "#b9bec4", made: "deposit" },
};

/** a jar of the shelf (not something that forms in the liquid) */
export const isJar = (kind: string) => kind in SOLIDS && !SOLIDS[kind].made;

export const isSolid = (kind: string) => isJar(kind);
