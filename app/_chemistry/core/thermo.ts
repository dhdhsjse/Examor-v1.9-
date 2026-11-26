import { SOLIDS } from "./solids";
import { SPECIES } from "./species";

// Reaction heat (asked by the user with the "reaction heating up" animation): what reacts gives out heat (or takes it in),
// and the liquid warms (or cools) by ΔT = −ΔH / (m·c), m its mass, c water's 4.18 J/(g·K). It then drifts back to its
// surroundings as any warm liquid does (kinetics.ts).
//
// ΔH comes from a ledger: each dissolved species, solid and gas has a heat content H, and a change of what a container holds
// gives ΔH = H(after) − H(before), whatever the path (an acid–base equilibrium, a slow reaction, a solid dissolving, a gas
// leaving). The contents are H = ΔfH° (aqueous, kJ/mol, standard tables) + 285.83·nO: counted from water, H3O+ (as H+) and
// the elements other than oxygen, so the water a reaction makes or uses (not tracked) counts nothing. So neutralisation
// gives −55.8 kJ/mol; Mg + 2 H+ → Mg2+ + H2, −467; Fe + Cu2+ → Fe2+ + Cu, −154. A soluble solid's content is its ions'
// less its heat of dissolving (NaOH −44.5 kJ/mol warms the water, NaHCO3 +16.7 cools it).
// What is not in the table counts nothing: organic species (their reactions here, esterification, give out next to
// nothing), indicators, complexes — leave a species out rather than give a partial set (a reaction counted on one side only
// would be wrong).

const W = 285.83;
/** heat content per mol, kJ (ΔfH° + 285.83·nO) */
const h = (dfH: number, nO = 0) => dfH + W * nO;

const AQ: Readonly<Record<string, number>> = {
  "H3O+": 0,
  "HO-": h(-229.99, 1),
  "Na+": h(-240.12),
  "K+": h(-252.38),
  "Cl-": h(-167.16),
  "SO4 2-": h(-909.27, 4),
  "Cu2+": h(64.77),
  "Zn2+": h(-153.89),
  "Fe2+": h(-89.1),
  "Fe3+": h(-48.5),
  "MnO4-": h(-541.4, 4),
  "Mn2+": h(-220.75),
  "I-": h(-55.19),
  I2: h(22.6),
  "S2O3 2-": h(-652.3, 3),
  "S4O6 2-": h(-1224.2, 6),
  "Ca2+": h(-542.83),
  "Mg2+": h(-466.85),
  "HCO3-": h(-691.99, 3),
  "CO3 2-": h(-677.14, 3),
  // (CO2 dissolved, with its water)
  H2CO3: h(-699.65, 3),
  H2C2O4: h(-818.3, 4),
  "HC2O4-": h(-818.4, 4),
  "C2O4 2-": h(-825.1, 4),
  "NH4+": h(-132.51),
  NH3: h(-80.29),
  H2O2: h(-191.17, 2),
  "Ag+": h(105.58),
  "NO3-": h(-205.0, 3),
  "Ba2+": h(-537.64),
  "Ag(NH3)2+": h(-111.29),
  // organic chlorides that react to give chloride ions (the organic products, the alcohol and the acid, count nothing): set
  // so that their reaction gives out what it does — ethanoyl chloride's about 94 kJ/mol; R-Cl's hydrolysis about 11 kJ/mol
  // (ΔfH: (CH3)3CCl(l) −246.9, (CH3)3COH(aq) −376.4)
  RCl: h(-167.16) + 11,
  CH3COCl: h(-167.16) + 94,
  // gases (leaving the liquid)
  O2: h(0, 2),
  H2: 0,
  CO2: h(-393.51, 2),
  Cl2: 0,
  NO2: h(33.18, 2),
};

/** heats of dissolving, kJ/mol (positive: it cools the water) */
const DISSOLVING: Readonly<Record<string, number>> = {
  "nacl-solid": 3.88,
  "naoh-pellets": -44.51,
  "cuso4-crystals": 11.5,
  "cuso4-anhydrous": -66.5,
  nahco3: 16.7,
  na2co3: -26.7,
};

/** the solids that do not dissolve (metals, marble, precipitates), per mol */
const SOLID_H: Readonly<Record<string, number>> = {
  magnesium: 0,
  "zinc-granules": 0,
  "copper-turnings": 0,
  "iron-filings": 0,
  silver: 0,
  "marble-chips": h(-1207.6, 3),
  "marble-powder": h(-1207.6, 3),
  "caco3-ppt": h(-1207.6, 3),
  agcl: h(-127.0),
  baso4: h(-1473.2, 4),
  cac2o4: h(-1360.6, 4),
  cuoh2: h(-449.8, 2),
  feoh2: h(-569.0, 2),
  feoh3: h(-823.0, 3),
  znoh2: h(-641.9, 2),
  mgoh2: h(-924.5, 2),
  carbon: 0,
  cuo: h(-157.3, 1),
  mno2: h(-520.0, 2),
};

/** a solid's heat content per mol (a soluble one: its ions' less its heat of dissolving), or undefined (not counted) */
function solidH(id: string): number | undefined {
  if (id in SOLID_H) return SOLID_H[id];
  const s = SOLIDS[id];
  if (!s?.dissolves || !(id in DISSOLVING)) return undefined;
  let sum = 0;
  for (const [ion, k] of s.dissolves) {
    if (!(ion in AQ)) return undefined;
    sum += k * AQ[ion];
  }
  return sum - DISSOLVING[id];
}

interface Holds {
  liquids: Record<string, number>;
  solutes: Record<string, number>;
  solids?: Record<string, number>;
  T: number;
}

/** the heat content of what a container holds (and of the gas it gave off), kJ */
export function enthalpy(c: Holds, gas?: Record<string, number>): number {
  let H = 0;
  for (const [id, mol] of Object.entries(c.solutes)) if (id in AQ) H += mol * AQ[id];
  // (a pure liquid in the table: R-Cl, ethanoyl chloride)
  for (const [id, mL] of Object.entries(c.liquids)) {
    const s = SPECIES[id];
    if (id in AQ && s?.liquid) H += ((mL * s.liquid.density) / s.M) * AQ[id];
  }
  for (const [id, g] of Object.entries(c.solids ?? {})) {
    const hs = solidH(id);
    if (hs !== undefined) H += (g / SOLIDS[id].M) * hs;
  }
  for (const [id, mol] of Object.entries(gas ?? {})) if (id in AQ) H += mol * AQ[id];
  return H;
}

/** a species' heat content per mol, kJ (0 when not in the table) */
export const heatOf = (id: string) => AQ[id] ?? 0;

/** water's heat capacity, J/(g·K) */
export const C_WATER = 4.18;

/** the liquid's mass, g */
const liquidMass = (c: Holds) => Object.entries(c.liquids).reduce((a, [id, mL]) => a + mL * (SPECIES[id]?.liquid?.density ?? 1), 0);

/** `dH` kJ given out (negative) or taken in: the liquid's temperature after it (mutates `c`; nothing in too little liquid) */
export function absorb(c: Holds, dH: number): void {
  const m = liquidMass(c);
  if (!(m > 0.5) || !Number.isFinite(dH) || Math.abs(dH) < 1e-9) return;
  c.T = Math.max(-20, Math.min(150, c.T - (dH * 1000) / (m * C_WATER)));
}

/** `after` warmed or cooled by what changed from `before` (and the gas given off on the way): a new content */
export function withHeat<C extends Holds>(before: Holds, after: C, gas?: Record<string, number>): C {
  const dH = enthalpy(after, gas) - enthalpy(before);
  if (Math.abs(dH) < 1e-9) return after;
  const out = { ...after };
  absorb(out, dH);
  return out;
}
