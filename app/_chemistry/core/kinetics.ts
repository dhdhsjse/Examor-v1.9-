import { amountOf, give, ROOM_T, consume, volumeOf, type Content } from "./contents";
import { absorb, enthalpy, heatOf } from "./thermo";
import { SOLIDS } from "./solids";

// The slow reactions (step 5): they go on only while the clock runs, at the rate their law gives, in each container on its
// own. The temperature counts through Arrhenius: k(T) = k(25 °C)·exp(−Ea/R·(1/T − 1/298.15)). A container's temperature drifts
// towards what heats or cools it (a hot plate, a water bath, an ice bath) or towards the room.
// Values: of the order the 3AS exercises use (t½ of a few minutes at 25 °C); data, to be tuned here.

const R = 8.314;
const T25 = 298.15;

export interface SlowReaction {
  id: string;
  /** as the lesson writes it */
  equation: string;
  /** what is used (species, coefficient); a pure liquid (R-Cl) is used from its volume */
  reactants: [string, number][];
  products: [string, number][];
  /** activation energy, J/mol */
  Ea: number;
  /** the rate at 25 °C, mol/L/s, from the concentrations (mol/L) and the content; a reaction towards an equilibrium gives
   *  its net rate (negative: it goes backwards) */
  rate25: (C: (id: string) => number, c: Content) => number;
  /** it goes both ways, towards its equilibrium (esterification ⇌ hydrolysis) */
  reversible?: boolean;
}

/** an oxidation of an alcohol or an aldehyde by acidified dichromate or permanganate: v = k·[oxidant]·[reducer], in acid */
const oxidation = (id: string, equation: string, ox: [string, number], red: [string, number], made: [string, number][], k: number): SlowReaction => ({
  id,
  equation,
  reactants: [ox, red, ["H3O+", ox[0] === "MnO4-" ? 6 : 8]],
  products: made,
  Ea: 55_000,
  rate25: (C) => (C("H3O+") > 0.01 ? k * C(ox[0]) * C(red[0]) : 0),
});

/** the tests and the organic reactions that take time (step 7) */
export const ORGANIC: readonly SlowReaction[] = [
  {
    // Fehling's solution, heated with an aldehyde (or glucose): the brick-red copper(I) oxide
    id: "fehling-ethanal",
    equation: "CH3CHO + 2 Cu2+ + 5 HO- → CH3COO- + Cu2O + 3 H2O",
    reactants: [
      ["CH3CHO", 1],
      ["CuT", 2],
      ["HO-", 5],
    ],
    products: [
      ["CH3COO-", 1],
      ["cu2o", 1],
      ["T2-", 2],
      ["H2O", 3],
    ],
    Ea: 80_000,
    rate25: (C) => (C("HO-") > 0.01 ? 2.1e-5 * C("CuT") * C("CH3CHO") : 0),
  },
  {
    id: "fehling-glucose",
    equation: "C6H12O6 + 2 Cu2+ + 5 HO- → C6H11O7- + Cu2O + 3 H2O",
    reactants: [
      ["C6H12O6", 1],
      ["CuT", 2],
      ["HO-", 5],
    ],
    products: [
      ["C6H11O7-", 1],
      ["cu2o", 1],
      ["T2-", 2],
      ["H2O", 3],
    ],
    Ea: 80_000,
    rate25: (C) => (C("HO-") > 0.01 ? 1e-3 * C("CuT") * C("C6H12O6") : 0),
  },
  {
    // (milk's sugar reduces Fehling's solution too)
    id: "fehling-lactose",
    equation: "C12H22O11 + 2 Cu2+ + 5 HO- → C12H21O12- + Cu2O + 3 H2O",
    reactants: [
      ["lactose", 1],
      ["CuT", 2],
      ["HO-", 5],
    ],
    products: [
      ["cu2o", 1],
      ["T2-", 2],
      ["H2O", 3],
    ],
    Ea: 80_000,
    rate25: (C) => (C("HO-") > 0.01 ? 6e-4 * C("CuT") * C("lactose") : 0),
  },
  {
    // Tollens' reagent, warmed with an aldehyde (or glucose): the silver mirror (written with ammonia, which the reagent holds)
    id: "tollens-ethanal",
    equation: "CH3CHO + 2 Ag(NH3)2+ + 3 HO- → CH3COO- + 2 Ag + 4 NH3 + 2 H2O",
    reactants: [
      ["CH3CHO", 1],
      ["Ag(NH3)2+", 2],
    ],
    products: [
      ["CH3COO-", 1],
      ["silver", 2],
      ["NH4+", 3],
      ["NH3", 1],
    ],
    Ea: 60_000,
    rate25: (C) => (C("HO-") > 1e-6 ? 2.8e-4 * C("Ag(NH3)2+") * C("CH3CHO") : 0),
  },
  {
    id: "tollens-glucose",
    equation: "C6H12O6 + 2 Ag(NH3)2+ + 3 HO- → C6H11O7- + 2 Ag + 4 NH3 + 2 H2O",
    reactants: [
      ["C6H12O6", 1],
      ["Ag(NH3)2+", 2],
    ],
    products: [
      ["C6H11O7-", 1],
      ["silver", 2],
      ["NH4+", 3],
      ["NH3", 1],
    ],
    Ea: 60_000,
    rate25: (C) => (C("HO-") > 1e-6 ? 0.017 * C("Ag(NH3)2+") * C("C6H12O6") : 0),
  },
  // the controlled oxidation of alcohols: a primary one gives an aldehyde (then the acid), a secondary one a ketone
  oxidation(
    "cr2o7-ethanol",
    "Cr2O7 2- + 3 C2H5OH + 8 H3O+ → 2 Cr3+ + 3 CH3CHO + 15 H2O",
    ["Cr2O7 2-", 1],
    ["C2H5OH", 3],
    [
      ["Cr3+", 2],
      ["CH3CHO", 3],
      ["H2O", 15],
    ],
    4e-3,
  ),
  oxidation(
    "cr2o7-propan2ol",
    "Cr2O7 2- + 3 CH3CHOHCH3 + 8 H3O+ → 2 Cr3+ + 3 CH3COCH3 + 15 H2O",
    ["Cr2O7 2-", 1],
    ["C3H7OH", 3],
    [
      ["Cr3+", 2],
      ["CH3COCH3", 3],
      ["H2O", 15],
    ],
    4e-3,
  ),
  oxidation(
    "cr2o7-ethanal",
    "Cr2O7 2- + 3 CH3CHO + 8 H3O+ → 2 Cr3+ + 3 CH3COOH + 12 H2O",
    ["Cr2O7 2-", 1],
    ["CH3CHO", 3],
    [
      ["Cr3+", 2],
      ["CH3COOH", 3],
      ["H2O", 12],
    ],
    8e-3,
  ),
  oxidation(
    "mno4-ethanol",
    "2 MnO4- + 5 C2H5OH + 6 H3O+ → 2 Mn2+ + 5 CH3CHO + 14 H2O",
    ["MnO4-", 2],
    ["C2H5OH", 5],
    [
      ["Mn2+", 2],
      ["CH3CHO", 5],
      ["H2O", 14],
    ],
    4e-3,
  ),
  oxidation(
    "mno4-propan2ol",
    "2 MnO4- + 5 CH3CHOHCH3 + 6 H3O+ → 2 Mn2+ + 5 CH3COCH3 + 14 H2O",
    ["MnO4-", 2],
    ["C3H7OH", 5],
    [
      ["Mn2+", 2],
      ["CH3COCH3", 5],
      ["H2O", 14],
    ],
    4e-3,
  ),
  oxidation(
    "cr2o7-cyclohexanol",
    "Cr2O7 2- + 3 C6H11OH + 8 H3O+ → 2 Cr3+ + 3 C6H10O + 15 H2O",
    ["Cr2O7 2-", 1],
    ["C6H11OH", 3],
    [
      ["Cr3+", 2],
      ["C6H10O", 3],
      ["H2O", 15],
    ],
    4e-3,
  ),
  oxidation(
    "mno4-cyclohexanol",
    "2 MnO4- + 5 C6H11OH + 6 H3O+ → 2 Mn2+ + 5 C6H10O + 14 H2O",
    ["MnO4-", 2],
    ["C6H11OH", 5],
    [
      ["Mn2+", 2],
      ["C6H10O", 5],
      ["H2O", 14],
    ],
    4e-3,
  ),
  oxidation(
    "mno4-ethanal",
    "2 MnO4- + 5 CH3CHO + 6 H3O+ → 2 Mn2+ + 5 CH3COOH + 9 H2O",
    ["MnO4-", 2],
    ["CH3CHO", 5],
    [
      ["Mn2+", 2],
      ["CH3COOH", 5],
      ["H2O", 9],
    ],
    8e-3,
  ),
  {
    // esterification and hydrolysis: slow, limited (K = 4), sped up by an acid (H3O+) and by heat
    id: "esterification",
    equation: "CH3COOH + C2H5OH ⇌ CH3COOC2H5 + H2O",
    reactants: [
      ["CH3COOH", 1],
      ["C2H5OH", 1],
    ],
    products: [
      ["CH3COOC2H5", 1],
      ["H2O", 1],
    ],
    Ea: 50_000,
    reversible: true,
    rate25: (C) => (C("H3O+") > 1e-3 ? 3e-6 : 3e-8) * (C("CH3COOH") * C("C2H5OH") - (C("CH3COOC2H5") * C("H2O")) / ESTER_K),
  },
];

/** an acid this concentrated (H3O+, mol/L: concentrated sulfuric acid) holds the alcohol: it does not evaporate, it
 *  dehydrates when hot */
export const HOLDS_ALCOHOL = 5;

/** alumina dehydrates ethanol's vapour from this temperature of what heats it, °C */
export const ALUMINA_FROM = 300;

/** the esterification's equilibrium constant */
export const ESTER_K = 4;

export const SLOW: readonly SlowReaction[] = [
  {
    // first order in R-Cl; it needs a solvent it dissolves in (propanone): in water alone it barely reacts
    id: "rcl-hydrolysis",
    equation: "R-Cl + 2 H2O → R-OH + H3O+ + Cl-",
    reactants: [["RCl", 1]],
    products: [
      ["ROH", 1],
      ["H3O+", 1],
      ["Cl-", 1],
    ],
    Ea: 90_000,
    rate25: (C, c) => {
      const acetone = c.liquids.CH3COCH3 ?? 0;
      const v = volumeOf(c);
      const water = c.liquids.H2O ?? 0;
      if (water <= 0) return 0;
      const dissolved = acetone / v > 0.2 ? 1 : 0.05;
      return 3.0e-3 * dissolved * C("RCl");
    },
  },
  {
    // 2AS: the alcohol → the haloalkane, in concentrated hydrochloric acid (SN1: it goes with the acid, the chloride ions
    // being there); it separates as a layer on top (layers.ts); the hydrolysis above takes it back, slowly
    id: "rcl-formation",
    equation: "R-OH + H3O+ + Cl- → R-Cl + 2 H2O",
    reactants: [
      ["ROH", 1],
      ["H3O+", 1],
      ["Cl-", 1],
    ],
    products: [["RCl", 1]],
    Ea: 80_000,
    rate25: (C) => (C("Cl-") > 0.5 ? 1.5e-4 * C("ROH") * C("H3O+") : 0),
  },
  {
    // 2AS: an alcohol's dehydration, in concentrated sulfuric acid (it holds the ethanol: see evaporation.ts) once the
    // water has gone and it is hot (≈ 170 °C): ethene, a gas (bromine water it bubbles through loses its colour)
    id: "ethanol-dehydration",
    equation: "C2H5OH → CH2=CH2 + H2O",
    reactants: [["C2H5OH", 1]],
    products: [
      ["C2H4", 1],
      ["H2O", 1],
    ],
    Ea: 150_000,
    rate25: (C) => (C("H3O+") >= HOLDS_ALCOHOL ? 7.2e-12 * C("C2H5OH") : 0),
  },
  {
    // 2AS: an alkene's hydration, in acid, warm: cyclohexene → cyclohexanol (its layer goes; bromine water no longer
    // loses its colour; dichromate oxidises the alcohol)
    id: "cyclohexene-hydration",
    equation: "C6H10 + H2O → C6H11OH",
    reactants: [["C6H10", 1]],
    products: [["C6H11OH", 1]],
    Ea: 75_000,
    rate25: (C) => (C("H3O+") >= 1 ? 6.9e-7 * C("C6H10") * C("H3O+") : 0),
  },
  {
    // v = k·[H2O2]·[I-], in acid (without acid it hardly goes)
    id: "h2o2-iodide",
    equation: "H2O2 + 2 I- + 2 H3O+ → I2 + 4 H2O",
    reactants: [
      ["H2O2", 1],
      ["I-", 2],
      ["H3O+", 2],
    ],
    products: [["I2", 1]],
    Ea: 56_000,
    rate25: (C) => 0.012 * C("H2O2") * C("I-") * (C("H3O+") > 1e-4 ? 1 : 0.02),
  },
  {
    // autocatalysed by the Mn2+ it makes: slow at first, then fast; adding Mn2+ at the start is the catalyst
    id: "mno4-oxalic",
    equation: "2 MnO4- + 5 H2C2O4 + 6 H3O+ → 2 Mn2+ + 10 CO2 + 14 H2O",
    reactants: [
      ["MnO4-", 2],
      ["H2C2O4", 5],
      ["H3O+", 6],
    ],
    products: [
      ["Mn2+", 2],
      ["H2CO3", 10],
    ],
    Ea: 60_000,
    rate25: (C) => (C("H3O+") > 1e-4 ? (0.003 + 150 * C("Mn2+")) * C("MnO4-") * C("H2C2O4") : 0),
  },
  {
    // hydrogen peroxide falls apart by itself very slowly; iron(III) ions catalyse it
    id: "h2o2-decomposition",
    equation: "2 H2O2 → 2 H2O + O2",
    reactants: [["H2O2", 2]],
    products: [["O2", 1]],
    Ea: 70_000,
    rate25: (C) => (1e-7 + 0.5 * C("Fe3+")) * C("H2O2"),
  },
];

/** A solid that reacts with what is dissolved (step 6): at its surface only, so its rate grows with the surface the solid
 *  offers (a powder much more than chips of the same mass) and with stirring. v (mol/s) = k·m^(2/3)·[ion], m in g: the
 *  surface of pieces of a given size, shrinking as they are used. */
export interface SurfaceReaction {
  id: string;
  equation: string;
  /** the solids (by jar) that react, each with its k at 25 °C (mol/s per g^(2/3) per mol/L) */
  solids: Record<string, number>;
  /** what it takes from the solution (species, coefficient) */
  ion: [string, number];
  /** what it gives: dissolved species, gases (they leave the liquid), water (H2O: added to the liquid) */
  products: [string, number][];
  /** a solid it makes (the copper deposit), by jar id */
  deposit?: [string, number];
  /** other dissolved species it uses with the ion (it goes only while they are there): nitrate with nitric acid */
  also?: [string, number][];
  Ea: number;
}

export const SURFACE: readonly SurfaceReaction[] = [
  {
    id: "mg-acid",
    equation: "Mg + 2 H3O+ → Mg2+ + H2 + 2 H2O",
    solids: { magnesium: 3e-4 },
    ion: ["H3O+", 2],
    products: [
      ["Mg2+", 1],
      ["H2", 1],
      ["H2O", 2],
    ],
    Ea: 45_000,
  },
  {
    id: "zn-acid",
    equation: "Zn + 2 H3O+ → Zn2+ + H2 + 2 H2O",
    solids: { "zinc-granules": 3e-5 },
    ion: ["H3O+", 2],
    products: [
      ["Zn2+", 1],
      ["H2", 1],
      ["H2O", 2],
    ],
    Ea: 50_000,
  },
  {
    id: "fe-acid",
    equation: "Fe + 2 H3O+ → Fe2+ + H2 + 2 H2O",
    solids: { "iron-filings": 1e-5 },
    ion: ["H3O+", 2],
    products: [
      ["Fe2+", 1],
      ["H2", 1],
      ["H2O", 2],
    ],
    Ea: 55_000,
  },
  {
    // chips and powder: the same mass, not the same surface
    id: "caco3-acid",
    equation: "CaCO3 + 2 H3O+ → Ca2+ + CO2 + 3 H2O",
    solids: { "marble-chips": 3e-5, "marble-powder": 2e-4 },
    ion: ["H3O+", 2],
    products: [
      ["Ca2+", 1],
      ["CO2", 1],
      ["H2O", 3],
    ],
    Ea: 45_000,
  },
  {
    // 1AS, the copper cycle: copper in nitric acid (the brown fumes of NO2; the solution turns blue)
    id: "cu-nitric",
    equation: "Cu + 4 H3O+ + 2 NO3- → Cu2+ + 2 NO2 + 6 H2O",
    solids: { "copper-turnings": 2e-5 },
    ion: ["H3O+", 4],
    also: [["NO3-", 2]],
    products: [
      ["Cu2+", 1],
      ["NO2", 2],
      ["H2O", 6],
    ],
    Ea: 40_000,
  },
  {
    // the copper cycle: black copper oxide dissolves in an acid (blue again)
    id: "cuo-acid",
    equation: "CuO + 2 H3O+ → Cu2+ + 3 H2O",
    solids: { cuo: 3e-4 },
    ion: ["H3O+", 2],
    products: [
      ["Cu2+", 1],
      ["H2O", 3],
    ],
    Ea: 40_000,
  },
  {
    // the reducing power of metals: a metal more reducing than copper takes the copper ions (the blue fades, copper deposits)
    id: "zn-cu",
    equation: "Zn + Cu2+ → Zn2+ + Cu",
    solids: { "zinc-granules": 2e-5 },
    ion: ["Cu2+", 1],
    products: [["Zn2+", 1]],
    deposit: ["copper-turnings", 1],
    Ea: 40_000,
  },
  // the rest of the table (2AS): a metal takes the ions of any metal less reducing than itself (Mg > Zn > Fe > Cu > Ag);
  // the other way round, nothing
  {
    id: "mg-cu",
    equation: "Mg + Cu2+ → Mg2+ + Cu",
    solids: { magnesium: 1e-4 },
    ion: ["Cu2+", 1],
    products: [["Mg2+", 1]],
    deposit: ["copper-turnings", 1],
    Ea: 40_000,
  },
  {
    id: "mg-zn",
    equation: "Mg + Zn2+ → Mg2+ + Zn",
    solids: { magnesium: 6e-5 },
    ion: ["Zn2+", 1],
    products: [["Mg2+", 1]],
    deposit: ["zinc-granules", 1],
    Ea: 40_000,
  },
  {
    id: "mg-fe",
    equation: "Mg + Fe2+ → Mg2+ + Fe",
    solids: { magnesium: 8e-5 },
    ion: ["Fe2+", 1],
    products: [["Mg2+", 1]],
    deposit: ["iron-filings", 1],
    Ea: 40_000,
  },
  {
    id: "mg-ag",
    equation: "Mg + 2 Ag+ → Mg2+ + 2 Ag",
    solids: { magnesium: 1e-4 },
    ion: ["Ag+", 2],
    products: [["Mg2+", 1]],
    deposit: ["silver", 2],
    Ea: 40_000,
  },
  {
    id: "zn-fe",
    equation: "Zn + Fe2+ → Zn2+ + Fe",
    solids: { "zinc-granules": 1e-5 },
    ion: ["Fe2+", 1],
    products: [["Zn2+", 1]],
    deposit: ["iron-filings", 1],
    Ea: 40_000,
  },
  {
    id: "zn-ag",
    equation: "Zn + 2 Ag+ → Zn2+ + 2 Ag",
    solids: { "zinc-granules": 3e-5 },
    ion: ["Ag+", 2],
    products: [["Zn2+", 1]],
    deposit: ["silver", 2],
    Ea: 40_000,
  },
  {
    id: "fe-ag",
    equation: "Fe + 2 Ag+ → Fe2+ + 2 Ag",
    solids: { "iron-filings": 4e-5 },
    ion: ["Ag+", 2],
    products: [["Fe2+", 1]],
    deposit: ["silver", 2],
    Ea: 40_000,
  },
  {
    id: "cu-ag",
    equation: "Cu + 2 Ag+ → Cu2+ + 2 Ag",
    solids: { "copper-turnings": 3e-5 },
    ion: ["Ag+", 2],
    products: [["Cu2+", 1]],
    deposit: ["silver", 2],
    Ea: 40_000,
  },
  {
    id: "fe-cu",
    equation: "Fe + Cu2+ → Fe2+ + Cu",
    solids: { "iron-filings": 4e-5 },
    ion: ["Cu2+", 1],
    products: [["Fe2+", 1]],
    deposit: ["copper-turnings", 1],
    Ea: 40_000,
  },
];

export const SLOW_EQUATIONS: Readonly<Record<string, string>> = {
  ...Object.fromEntries([...SLOW, ...ORGANIC, ...SURFACE].map((r) => [r.id, r.equation])),
  "alumina-dehydration": "C2H5OH → CH2=CH2 + H2O (Al2O3, hot)",
};

/** what stirring does to a reaction at a solid's surface */
export const STIR_FACTOR = 1.5;
/** dissolved CO2 (as H2CO3) above this (mol/L) leaves as a gas, with this time constant (s): below its true solubility
 *  (0.034 mol/L at 1 bar), since a fizzing liquid does not stay saturated; so the 1AS molar volume comes out near 24 L/mol */
export const CO2_SOLUBILITY = 0.005;
const DEGAS_TAU = 5;

/** k(T) / k(25 °C) */
export const arrhenius = (Ea: number, T: number) => Math.exp((-Ea / R) * (1 / (T + 273.15) - 1 / T25));

/** what warms or cools a container: the temperature it drifts to, and how fast (its time constant, s) */
export interface Surroundings {
  T: number;
  tau: number;
  /** it stands on a stirrer that is on */
  stirred?: boolean;
}
export const ROOM: Surroundings = { T: ROOM_T, tau: 1200 };

const amount = amountOf;

/** One step of `dt` seconds of a content's slow life: its temperature drifts, its slow reactions go on, its solids react at
 *  their surface, extra dissolved CO2 leaves. Mutates `c` (a working copy) and returns whether anything changed; the gases
 *  that left the liquid are added to `gas` (mol). */
export function stepContent(c: Content, dt: number, env: Surroundings, gas?: Record<string, number>): boolean {
  let changed = false;
  if (Math.abs(c.T - env.T) > 1e-6) {
    c.T += (env.T - c.T) * Math.min(1, dt / env.tau);
    changed = true;
  }
  const V = volumeOf(c) / 1000;
  // (what reacts in this step gives out its heat: what it holds, and the gas it gives off, before and after)
  const H0 = enthalpy(c);
  const gas0 = { ...(gas ?? {}) };
  // ethanol's vapour over hot alumina (a test tube in a flame, the catalyst heated by it, not held at the liquid's boiling
  // point): ethene; faster the hotter, from 300 °C
  if ((c.solids?.alumina ?? 0) > 0 && env.T >= ALUMINA_FROM && amount(c, "C2H5OH") > 0) {
    const k = Math.min(0.03, (0.006 * (env.T - ALUMINA_FROM)) / 100);
    const dn = amount(c, "C2H5OH") * (1 - Math.exp(-k * dt));
    if (dn > 1e-15) {
      consume(c, "C2H5OH", dn);
      if (gas) gas.C2H4 = (gas.C2H4 ?? 0) + dn;
      give(c, "H2O", dn);
      if (!c.reactions?.includes("alumina-dehydration")) c.reactions = [...(c.reactions ?? []), "alumina-dehydration"];
      changed = true;
    }
  }
  // heated solids decompose (dry or not, as each does)
  const air = decompose(c, dt, gas);
  if (air.changed) changed = true;
  if (V <= 0) {
    if (air.changed) {
      const given = Object.fromEntries(Object.entries(gas ?? {}).map(([id, n]) => [id, n - (gas0[id] ?? 0)]));
      absorb(c, enthalpy(c, given) + air.dH - H0);
    }
    return changed;
  }
  const C = (id: string) => amount(c, id) / V;
  for (const r of [...SLOW, ...ORGANIC]) {
    if (!r.reversible && r.reactants.some(([id]) => amount(c, id) <= 0)) continue;
    const v = r.rate25(C, c) * arrhenius(r.Ea, c.T);
    if (!(Math.abs(v) > 0) || (!r.reversible && v < 0)) continue;
    // backwards: the products react (hydrolysis)
    const [from, to] = v > 0 ? [r.reactants, r.products] : [r.products, r.reactants];
    // the extent in this step (mol), never more than what reacts allows
    const dx = Math.min(Math.abs(v) * V * dt, ...from.map(([id, k]) => amount(c, id) / k));
    if (!(dx > 1e-18)) continue;
    for (const [id, k] of from) consume(c, id, k * dx);
    for (const [id, k] of to) give(c, id, k * dx, gas);
    if (!c.reactions?.includes(r.id)) c.reactions = [...(c.reactions ?? []), r.id];
    changed = true;
  }
  // the solids, at their surface (in water only)
  if (c.solids && (c.liquids.H2O ?? 0) > 0) {
    for (const r of SURFACE) {
      const [ion, k] = r.ion;
      for (const [solid, k25] of Object.entries(r.solids)) {
        const g = c.solids?.[solid] ?? 0;
        const n = c.solutes[ion] ?? 0;
        if (g <= 0 || n <= 0) continue;
        const M = SOLIDS[solid].M;
        const v = k25 * Math.pow(g, 2 / 3) * (n / V) * arrhenius(r.Ea, c.T) * (env.stirred ? STIR_FACTOR : 1);
        const dx = Math.min(v * dt, g / M, n / k, ...(r.also ?? []).map(([id, ka]) => (c.solutes[id] ?? 0) / ka));
        if (!(dx > 1e-18)) continue;
        c.solids![solid] = g - dx * M;
        if (c.solids![solid] <= 1e-9) delete c.solids![solid];
        c.solutes[ion] = n - k * dx;
        if (c.solutes[ion] <= 1e-18) delete c.solutes[ion];
        for (const [id, ka] of r.also ?? []) {
          c.solutes[id] -= ka * dx;
          if (c.solutes[id] <= 1e-18) delete c.solutes[id];
        }
        for (const [id, kp] of r.products) give(c, id, kp * dx, gas);
        if (r.deposit) {
          const [dep, kd] = r.deposit;
          c.solids![dep] = (c.solids![dep] ?? 0) + kd * dx * SOLIDS[dep].M;
        }
        if (!c.reactions?.includes(r.id)) c.reactions = [...(c.reactions ?? []), r.id];
        changed = true;
      }
    }
    if (c.solids && !Object.keys(c.solids).length) delete c.solids;
  }
  // dissolved CO2 beyond what water holds bubbles out
  const co2 = c.solutes.H2CO3 ?? 0;
  const extra = co2 - CO2_SOLUBILITY * V;
  if (extra > 1e-12) {
    const out = extra * Math.min(1, dt / DEGAS_TAU);
    c.solutes.H2CO3 = co2 - out;
    give(c, "H2O", out); // (CO2,H2O) → CO2 + H2O
    if (gas) gas.CO2 = (gas.CO2 ?? 0) + out;
    changed = true;
  }
  if (changed) {
    const given = Object.fromEntries(Object.entries(gas ?? {}).map(([id, n]) => [id, n - (gas0[id] ?? 0)]));
    absorb(c, enthalpy(c, given) + air.dH - H0);
  }
  return changed;
}

/** What heating does to solids (a burner): from its temperature, each at a rate k·(T − from) of what is left, per second.
 *  Sugar chars to carbon and water (carbon detection); blue copper sulfate loses its water and turns white; copper hydroxide
 *  turns to black copper oxide (even in water); sodium hydrogencarbonate gives sodium carbonate, CO2 and water; copper
 *  heated in the air blackens at its surface (CuO; the air's dioxygen is not tracked: its heat is counted here). The water
 *  made joins the liquid if there is one; from a dry solid it leaves as vapour. */
export const THERMAL: readonly {
  solid: string;
  from: number;
  k: number;
  /** only with no liquid (a solid that would be dissolved otherwise) */
  dry?: boolean;
  /** per mol of the solid: solids made (mol), water (mol), gases (mol) */
  solids?: [string, number][];
  water?: number;
  gases?: [string, number][];
  /** mol of the air's dioxygen used, per mol */
  o2?: number;
}[] = [
  { solid: "sugar", from: 190, k: 1.5e-4, dry: true, solids: [["carbon", 12]], water: 11 },
  { solid: "cuso4-crystals", from: 110, k: 3e-4, dry: true, solids: [["cuso4-anhydrous", 1]], water: 5 },
  { solid: "cuoh2", from: 70, k: 2e-3, solids: [["cuo", 1]], water: 1 },
  { solid: "nahco3", from: 120, k: 2.5e-4, dry: true, solids: [["na2co3", 0.5]], water: 0.5, gases: [["CO2", 0.5]] },
  { solid: "copper-turnings", from: 250, k: 1.5e-6, dry: true, solids: [["cuo", 1]], o2: 0.5 },
];

/** heated solids decompose (mutates `c`): whether anything did, and the heat of what is not in the content (the air's O2) */
function decompose(c: Content, dt: number, gas?: Record<string, number>): { changed: boolean; dH: number } {
  let changed = false;
  let dH = 0;
  if (!c.solids) return { changed, dH };
  const wet = volumeOf(c) > 0.05;
  for (const r of THERMAL) {
    const g = c.solids?.[r.solid] ?? 0;
    if (g <= 0 || c.T <= r.from || (r.dry && wet)) continue;
    const M = SOLIDS[r.solid].M;
    const dn = Math.min(g / M, (g / M) * Math.min(1, r.k * (c.T - r.from) * dt) + 1e-9);
    if (!(dn > 1e-15)) continue;
    c.solids![r.solid] = g - dn * M;
    if (c.solids![r.solid] <= 1e-9) delete c.solids![r.solid];
    for (const [s, k] of r.solids ?? []) c.solids = { ...(c.solids ?? {}), [s]: (c.solids?.[s] ?? 0) + dn * k * SOLIDS[s].M };
    // (the water made: in a liquid, it joins it; from a dry solid, at that heat, it leaves as vapour at once)
    if (r.water && wet) give(c, "H2O", dn * r.water);
    for (const [id, k] of r.gases ?? []) if (gas) gas[id] = (gas[id] ?? 0) + dn * k;
    if (r.o2) dH -= dn * r.o2 * heatOf("O2");
    changed = true;
  }
  if (c.solids && !Object.keys(c.solids).length) delete c.solids;
  return { changed, dH };
}
