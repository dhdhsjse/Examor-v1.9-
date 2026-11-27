import { amountOf, give, consume, inventory, volumeOf, type Content } from "./contents";
import { withHeat } from "./thermo";
import { SLOW_EQUATIONS } from "./kinetics";
import { speciate } from "./measure";
import { precipitate, PRECIPITATE_EQUATIONS } from "./precipitates";

// The instant reactions (step 4): whenever liquids meet, what reacts at once does so, to completion or to its equilibrium.
// - acid–base: solved by the charge balance (measure.ts): the ions are rewritten as they are once settled, so the contents show
//   what is left (pouring hydrochloric acid into sodium hydroxide leaves Na+, Cl- and water);
// - instant redox reactions, total, limited by what runs out first (the titrations of the program).
// The slow reactions (oxalic acid and permanganate, hydrogen peroxide and iodide…) come in step 5; precipitates in step 7.
// Each reaction is written as in the lesson; a container remembers the ones that happened in it.

export interface Reaction {
  id: string;
  /** as the lesson writes it */
  equation: string;
  reactants: [string, number][];
  products: [string, number][];
}

/** the instant total reactions, tried in this order: the tests of organic chemistry (a pure liquid counts by its volume; a
 *  solid formed joins the solids), then the redox reactions of the titrations */
export const INSTANT: readonly Reaction[] = [
  {
    // bromine water loses its colour: a C=C double bond
    id: "br2-alkene",
    equation: "C6H10 + Br2 → C6H10Br2",
    reactants: [
      ["C6H10", 1],
      ["Br2", 1],
    ],
    products: [["C6H10Br2", 1]],
  },
  {
    // 2,4-DNPH: a yellow-orange precipitate with a carbonyl group (aldehyde or ketone)
    id: "dnph-ethanal",
    equation: "CH3CHO + 2,4-DNPH → 2,4-DNPhydrazone + H2O",
    reactants: [
      ["CH3CHO", 1],
      ["DNPH", 1],
    ],
    products: [
      ["hydrazone", 1],
      ["H2O", 1],
    ],
  },
  {
    id: "dnph-cyclohexanone",
    equation: "C6H10O + 2,4-DNPH → 2,4-DNPhydrazone + H2O",
    reactants: [
      ["C6H10O", 1],
      ["DNPH", 1],
    ],
    products: [
      ["hydrazone", 1],
      ["H2O", 1],
    ],
  },
  {
    id: "dnph-propanone",
    equation: "CH3COCH3 + 2,4-DNPH → 2,4-DNPhydrazone + H2O",
    reactants: [
      ["CH3COCH3", 1],
      ["DNPH", 1],
    ],
    products: [
      ["hydrazone", 1],
      ["H2O", 1],
    ],
  },
  {
    // an acyl chloride instead of the acid: fast and total
    id: "acyl-ethanol",
    equation: "CH3COCl + C2H5OH → CH3COOC2H5 + HCl",
    reactants: [
      ["CH3COCl", 1],
      ["C2H5OH", 1],
    ],
    products: [
      ["CH3COOC2H5", 1],
      ["H3O+", 1],
      ["Cl-", 1],
    ],
  },
  {
    id: "acyl-water",
    equation: "CH3COCl + 2 H2O → CH3COOH + H3O+ + Cl-",
    reactants: [
      ["CH3COCl", 1],
      ["H2O", 2],
    ],
    products: [
      ["CH3COOH", 1],
      ["H3O+", 1],
      ["Cl-", 1],
    ],
  },
  {
    id: "mno4-fe2",
    equation: "MnO4- + 5 Fe2+ + 8 H3O+ → Mn2+ + 5 Fe3+ + 12 H2O",
    reactants: [
      ["MnO4-", 1],
      ["Fe2+", 5],
      ["H3O+", 8],
    ],
    products: [
      ["Mn2+", 1],
      ["Fe3+", 5],
    ],
  },
  {
    id: "i2-s2o3",
    equation: "I2 + 2 S2O3 2- → 2 I- + S4O6 2-",
    reactants: [
      ["I2", 1],
      ["S2O3 2-", 2],
    ],
    products: [
      ["I-", 2],
      ["S4O6 2-", 1],
    ],
  },
];

/** the acid–base reactions as the lesson writes them (which one is read from what met) */
export const ACID_BASE: Readonly<Record<string, string>> = {
  "h3o-ho": "H3O+ + HO- → 2 H2O",
  "ch3cooh-ho": "CH3COOH + HO- → CH3COO- + H2O",
  "h3o-nh3": "H3O+ + NH3 → NH4+ + H2O",
  "ch3cooh-nh3": "CH3COOH + NH3 → CH3COO- + NH4+",
  "h3o-ch3coo": "CH3COO- + H3O+ → CH3COOH + H2O",
  "nh4-ho": "NH4+ + HO- → NH3 + H2O",
};

/** every reaction's equation, by id */
export const EQUATIONS: Readonly<Record<string, string>> = {
  ...ACID_BASE,
  ...Object.fromEntries(INSTANT.map((r) => [r.id, r.equation])),
  ...SLOW_EQUATIONS,
  ...PRECIPITATE_EQUATIONS,
};

/** amounts this small (mol/L) do not count */
const MEETS = 1e-5;

/** what a liquid brings to an acid–base reaction: its acid (if it is acidic) or its base (if it is basic), the one it holds most */
function character(part: Content | undefined): {
  acid?: string;
  base?: string;
} {
  if (!part || volumeOf(part) <= 0) return {};
  const sp = speciate(part);
  if (!sp) return {};
  const pick = (cands: [string, string][]) => {
    let best: [string, number] | null = null;
    for (const [key, id] of cands) {
      const c = sp.c[id] ?? 0;
      if (c > MEETS && (!best || c > best[1])) best = [key, c];
    }
    return best?.[0];
  };
  if (sp.pH < 6.5)
    return {
      acid: pick([
        ["h3o", "H3O+"],
        ["ch3cooh", "CH3COOH"],
        ["nh4", "NH4+"],
      ]),
    };
  if (sp.pH > 7.5)
    return {
      base: pick([
        ["ho", "HO-"],
        ["nh3", "NH3"],
        ["ch3coo", "CH3COO-"],
      ]),
    };
  return {};
}

/** the acid–base reaction of the lesson when these two liquids meet (an acidic one and a basic one), if any */
function acidBaseMet(a: Content | undefined, b: Content | undefined): string | null {
  const x = character(a);
  const y = character(b);
  for (const [acid, base] of [
    [x.acid, y.base],
    [y.acid, x.base],
  ]) {
    if (acid && base && `${acid}-${base}` in ACID_BASE) return `${acid}-${base}`;
  }
  return null;
}

/** the acid–base side settled: the solutes rewritten as the charge balance leaves them */
function settleAcidBase(c: Content): Content {
  const sp = speciate(c);
  if (!sp) return c;
  const V = volumeOf(c) / 1000;
  const solutes: Record<string, number> = {};
  for (const [id, conc] of Object.entries(sp.c)) {
    const mol = conc * V;
    if (mol > 1e-15) solutes[id] = mol;
  }
  return { ...c, solutes };
}

/** a total reaction run as far as it goes (limited by the reactant that runs out first); its extent, mol */
function runTotal(c: Content, r: Reaction): { c: Content; x: number } {
  const x = Math.min(...r.reactants.map(([id, k]) => amountOf(c, id) / k));
  if (!(x > 1e-15)) return { c, x: 0 };
  const out: Content = { ...c, liquids: { ...c.liquids }, solutes: { ...c.solutes } };
  if (c.solids) out.solids = { ...c.solids };
  for (const [id, k] of r.reactants) consume(out, id, k * x);
  for (const [id, k] of r.products) give(out, id, k * x);
  return { c: out, x };
}

/** What liquids that have just met become (`met`: the two that were poured together): the acid–base side settled, the instant
 *  reactions run. The reactions that happened are added to the container's memory (`reactions`). */
export function settle(c0: Content, met?: [Content | undefined, Content | undefined]): Content {
  if (volumeOf(c0) <= 0) return c0;
  // what it holds before anything reacts: the initial state of its progress tables
  const c = c0.added ? c0 : { ...c0, added: inventory(c0) };
  const happened = new Set(c.reactions ?? []);
  const ab = met ? acidBaseMet(met[0], met[1]) : null;
  if (ab) happened.add(ab);
  let out = settleAcidBase(c);
  for (const r of INSTANT) {
    const run = runTotal(out, r);
    if (run.x > 0) {
      out = run.c;
      happened.add(r.id);
    }
  }
  // the precipitates, with the acid–base side
  const p = precipitate(out);
  out = p.c;
  for (const id of p.formed) happened.add(`ppt-${id}`);
  // (what reacted gave out its heat, or took it in: the liquid warms or cools)
  return withHeat(c, happened.size ? { ...out, reactions: [...happened] } : out);
}
