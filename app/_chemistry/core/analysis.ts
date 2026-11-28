import { specOf } from "../catalog/glass";
import type { Item } from "./bench";
import { addedOf, amountOf, volumeOf, type Content } from "./contents";
import { ESTER_K, ORGANIC, SLOW, SURFACE } from "./kinetics";
import { WEAK } from "./measure";
import { PRECIPITATES } from "./precipitates";
import { INSTANT } from "./reactions";
import { recipeOf } from "./reagents";
import { SOLIDS } from "./solids";
import { underTip } from "./pour";
import type { Answer, Quantity } from "./answers";

// The analysis of the lesson (step 8): the progress table of each reaction in a container (its initial state is what was put
// in, its final state what is there now), x_f, x_max, the limiting reactant, τ, Qr and K; and the values a student's own
// calculations are checked against.

export interface Stoich {
  id: string;
  equation: string;
  reactants: [string, number][];
  products: [string, number][];
  /** it goes towards an equilibrium of constant K */
  K?: number;
}

/** the acid–base reactions of the lesson, with their coefficients */
const ACID_BASE_STOICH: readonly Stoich[] = [
  {
    id: "h3o-ho",
    equation: "H3O+ + HO- → 2 H2O",
    reactants: [
      ["H3O+", 1],
      ["HO-", 1],
    ],
    products: [["H2O", 2]],
  },
  {
    id: "ch3cooh-ho",
    equation: "CH3COOH + HO- → CH3COO- + H2O",
    reactants: [
      ["CH3COOH", 1],
      ["HO-", 1],
    ],
    products: [
      ["CH3COO-", 1],
      ["H2O", 1],
    ],
  },
  {
    id: "h3o-nh3",
    equation: "H3O+ + NH3 → NH4+ + H2O",
    reactants: [
      ["H3O+", 1],
      ["NH3", 1],
    ],
    products: [
      ["NH4+", 1],
      ["H2O", 1],
    ],
  },
  {
    id: "ch3cooh-nh3",
    equation: "CH3COOH + NH3 → CH3COO- + NH4+",
    reactants: [
      ["CH3COOH", 1],
      ["NH3", 1],
    ],
    products: [
      ["CH3COO-", 1],
      ["NH4+", 1],
    ],
  },
  {
    id: "h3o-ch3coo",
    equation: "CH3COO- + H3O+ → CH3COOH + H2O",
    reactants: [
      ["CH3COO-", 1],
      ["H3O+", 1],
    ],
    products: [
      ["CH3COOH", 1],
      ["H2O", 1],
    ],
  },
  {
    id: "nh4-ho",
    equation: "NH4+ + HO- → NH3 + H2O",
    reactants: [
      ["NH4+", 1],
      ["HO-", 1],
    ],
    products: [
      ["NH3", 1],
      ["H2O", 1],
    ],
  },
];

const pKaOf = (acid: string) => WEAK.find((f) => f.members[0] === acid)?.pKa[0] ?? NaN;
/** a weak acid or base with water, alone in a solution (τ < 1: the lesson's equilibrium) */
const WITH_WATER: readonly Stoich[] = [
  {
    id: "acid-water",
    equation: "CH3COOH + H2O ⇌ CH3COO- + H3O+",
    reactants: [
      ["CH3COOH", 1],
      ["H2O", 1],
    ],
    products: [
      ["CH3COO-", 1],
      ["H3O+", 1],
    ],
    K: 10 ** -pKaOf("CH3COOH"),
  },
  {
    id: "nh3-water",
    equation: "NH3 + H2O ⇌ NH4+ + HO-",
    reactants: [
      ["NH3", 1],
      ["H2O", 1],
    ],
    products: [
      ["NH4+", 1],
      ["HO-", 1],
    ],
    K: 10 ** (pKaOf("NH4+") - 14),
  },
];

/** every reaction with its coefficients, by id */
export const STOICH: ReadonlyMap<string, Stoich> = new Map(
  [
    ...ACID_BASE_STOICH,
    ...INSTANT.map((r) => ({ id: r.id, equation: r.equation, reactants: r.reactants, products: r.products })),
    ...[...SLOW, ...ORGANIC].map((r) => ({
      id: r.id,
      equation: r.equation,
      reactants: r.reactants,
      products: r.products,
      ...(r.reversible ? { K: ESTER_K } : {}),
    })),
    ...PRECIPITATES.map((p) => ({ id: `ppt-${p.id}`, equation: p.equation, reactants: p.ions, products: [[p.id, 1]] as [string, number][] })),
    ...WITH_WATER,
  ].map((s) => [s.id, s]),
);

/** a reaction at a solid's surface, with the solid that is there (chips or powder…) */
function surfaceStoich(id: string, c: Content): Stoich | null {
  const r = SURFACE.find((x) => x.id === id);
  if (!r) return null;
  const added = addedOf(c);
  const solid = Object.keys(r.solids).find((s) => added[s] || c.solids?.[s]) ?? Object.keys(r.solids)[0];
  return {
    id,
    equation: r.equation,
    reactants: [[solid, 1], r.ion],
    products: [...r.products, ...(r.deposit ? [r.deposit] : [])],
  };
}

export interface Column {
  id: string;
  /** its coefficient */
  k: number;
  side: "r" | "p";
  /** mol: at the start, at the end (x = x_f) */
  n0: number;
  nf: number;
  /** water, the solvent: in excess, not counted */
  solvent?: boolean;
  /** a gas: it leaves the liquid */
  gas?: boolean;
}

export interface Progress {
  id: string;
  equation: string;
  columns: Column[];
  /** mol */
  xf: number;
  xmax: number;
  /** the limiting reactant ("" when the reactants are in stoichiometric proportions) */
  limiting: string;
  /** final progress ratio x_f / x_max */
  tau: number | null;
  /** at equilibrium: the reaction quotient now, and K */
  Qr?: number;
  K?: number;
}

const isWater = (id: string) => id === "H2O";
const GASES = new Set(["H2", "CO2", "O2"]);
/** the amount of a species or of a solid (by its jar) now, mol */
const now = (c: Content, id: string) => (SOLIDS[id] ? (c.solids?.[id] ?? 0) / SOLIDS[id].M : amountOf(c, id));

/** the progress table of a reaction in a content (null: unknown, or nothing of it is there) */
export function progressOf(c: Content, id: string): Progress | null {
  const st = STOICH.get(id) ?? surfaceStoich(id, c);
  if (!st) return null;
  const added = addedOf(c);
  // water is the solvent, except where the lesson counts it (the esterification)
  const solvent = (sp: string) => isWater(sp) && id !== "esterification";
  let { reactants, products, equation } = st;
  // an equilibrium started from its products (a hydrolysis): the table is written the other way
  if (st.K !== undefined && id === "esterification" && reactants.every(([sp]) => !added[sp]) && products.some(([sp]) => added[sp] || sp === "H2O")) {
    [reactants, products] = [products, reactants];
    equation = "CH3COOC2H5 + H2O ⇌ CH3COOH + C2H5OH";
  }
  const n0 = (sp: string) => added[sp] ?? 0;
  const V = volumeOf(c) / 1000;
  // x_f: from what was used of each reactant and made of each product (other reactions only add to either: the least)
  const cands: number[] = [];
  for (const [sp, k] of reactants) if (!solvent(sp) && sp !== "H2O") cands.push(((added[sp] ?? 0) - now(c, sp)) / k);
  for (const [sp, k] of products) if (!solvent(sp) && sp !== "H2O" && !GASES.has(sp)) cands.push((now(c, sp) - (added[sp] ?? 0)) / k);
  const xf = Math.max(0, cands.length ? Math.min(...cands) : 0);
  // the water of the esterification at the start: what is there now, less what it made
  const water0 = (side: "r" | "p", k: number) => Math.max(0, amountOf(c, "H2O") + (side === "p" ? -1 : 1) * k * xf);
  const columns: Column[] = [
    ...reactants.map(([sp, k]) => {
      const start = isWater(sp) && !solvent(sp) ? water0("r", k) : n0(sp);
      return { id: sp, k, side: "r" as const, n0: start, nf: start - k * xf, ...(solvent(sp) ? { solvent: true } : {}) };
    }),
    ...products.map(([sp, k]) => {
      const start = isWater(sp) && !solvent(sp) ? water0("p", k) : n0(sp);
      return {
        id: sp,
        k,
        side: "p" as const,
        n0: start,
        nf: start + k * xf,
        ...(solvent(sp) ? { solvent: true } : {}),
        ...(GASES.has(sp) ? { gas: true } : {}),
      };
    }),
  ];
  const real = columns.filter((col) => col.side === "r" && !col.solvent);
  if (!real.length || real.every((col) => col.n0 <= 0)) return null;
  const ratios = real.map((col) => col.n0 / col.k);
  const xmax = Math.min(...ratios);
  const lim = real.filter((_col, k) => Math.abs(ratios[k] - xmax) <= 1e-6 * Math.max(xmax, 1e-12));
  const limiting = lim.length === 1 ? lim[0].id : "";
  const out: Progress = { id, equation, columns, xf, xmax, limiting, tau: xmax > 0 ? Math.min(1, xf / xmax) : null };
  if (st.K !== undefined && V > 0) {
    const conc = (col: Column) => col.nf / V;
    const num = columns.filter((col) => col.side === "p" && !col.solvent).reduce((a, col) => a * conc(col) ** col.k, 1);
    const den = columns.filter((col) => col.side === "r" && !col.solvent).reduce((a, col) => a * conc(col) ** col.k, 1);
    out.Qr = den > 0 ? num / den : undefined;
    out.K = equation === st.equation ? st.K : 1 / st.K;
  }
  return out;
}

/** the extent at equilibrium of a table (Qr = K), mol */
export function xEquilibrium(p: Progress, V: number): number {
  if (p.K === undefined) return p.xmax;
  const q = (x: number) => {
    const n = (col: Column) => (col.side === "r" ? col.n0 - col.k * x : col.n0 + col.k * x) / V;
    const num = p.columns.filter((col) => col.side === "p" && !col.solvent).reduce((a, col) => a * n(col) ** col.k, 1);
    const den = p.columns.filter((col) => col.side === "r" && !col.solvent).reduce((a, col) => a * n(col) ** col.k, 1);
    return num / den;
  };
  let lo = 0;
  let hi = p.xmax * (1 - 1e-9);
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (q(mid) < p.K) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** the tables to show for a content: each reaction that happened in it, and a weak acid or base alone with water */
export function tablesOf(c: Content | undefined): Progress[] {
  if (!c || volumeOf(c) <= 0) return [];
  const ids = [...(c.reactions ?? [])];
  const added = addedOf(c);
  let acidBase = ids.some((id) => ACID_BASE_STOICH.some((s) => s.id === id));
  // an acid and a base put in together (a bench opened mixed): the reaction of the lesson between them
  if (!acidBase) {
    const st = ACID_BASE_STOICH.find((s) => s.reactants.every(([sp]) => (added[sp] ?? 0) > 1e-9));
    if (st) {
      ids.unshift(st.id);
      acidBase = true;
    }
  }
  // (a trace of the other ions of water does not count)
  const some = (id: string, than: number) => (added[id] ?? 0) > 1e-3 * than;
  const acid = added.CH3COOH ?? 0;
  const base = added.NH3 ?? 0;
  if (!acidBase && !ids.includes("esterification") && acid > 0 && !some("HO-", acid) && !some("NH3", acid)) ids.push("acid-water");
  if (!acidBase && base > 0 && !some("H3O+", base) && !some("CH3COOH", base)) ids.push("nh3-water");
  return ids.flatMap((id) => {
    const p = progressOf(c, id);
    return p ? [p] : [];
  });
}

// ---- My calculations: what each answer is checked against ----

/** the value an answer about a container should have (null: nothing to check it against) */
export function expectedOf(items: readonly Item[], id: string, q: Quantity, sp?: string): number | string | null {
  const it = items.find((i) => i.id === id);
  const c = it?.content;
  if (!it || !c) return null;
  const main = tablesOf(c)[0];
  switch (q) {
    case "n0":
      return sp ? (addedOf(c)[sp] ?? null) : null;
    case "xmax":
      return main?.xmax ?? null;
    case "xf":
      return main?.xf ?? null;
    case "limiting":
      return main ? main.limiting : null;
    case "tau":
      return main?.tau ?? null;
    case "yield":
      return main?.tau != null ? main.tau * 100 : null;
    case "K":
      return main?.K ?? null;
    case "pKa": {
      const added = addedOf(c);
      const fam = WEAK.find((f) => f.members.some((m) => (added[m] ?? 0) > 0) && f.pKa.length === 1);
      return fam ? fam.pKa[0] : null;
    }
    case "C": {
      // the concentration of an unknown bottle on the bench
      const unknown = items.find((i) => i.bottle?.unknown && specOf(i.kind).family === "bottle");
      if (!unknown) return null;
      const r = recipeOf(unknown.kind);
      return unknown.bottle?.C ?? (r?.type === "solution" ? r.C : null);
    }
    case "VE": {
      // a titration: the burette over this container, its titrant a reactant of the main reaction
      if (!main) return null;
      const burette = items.find((i) => specOf(i.kind).family === "burette" && i.content && underTip(items, i.id) === id);
      if (!burette?.content) return null;
      const Vb = volumeOf(burette.content) / 1000;
      const reactants = main.columns.filter((col) => col.side === "r" && !col.solvent);
      const titrant = reactants.find((col) => amountOf(burette.content!, col.id) > 0);
      if (!titrant || Vb <= 0) return null;
      const Ct = amountOf(burette.content, titrant.id) / Vb;
      // the titrated one: the other reactant (not the acid of a redox titration, put in excess)
      const others = reactants.filter((col) => col.id !== titrant.id && !(reactants.length > 2 && col.id === "H3O+"));
      const titrated = others[0];
      if (!titrated) return null;
      const n = addedOf(c)[titrated.id] ?? 0;
      // what came from the burette is not "titrated": count only what was there before (the added amount of the titrated one)
      return (((n / titrated.k) * titrant.k) / Ct) * 1000;
    }
    case "thalf": {
      const p = tablesOf(c).find((t) => c.half?.[t.id] !== undefined);
      return p ? c.half![p.id] : null;
    }
  }
}

/** an answer checked: ±2 % on a number, the same species for the limiting reactant; null: nothing to check against */
export function check(answer: Answer, expected: number | string | null): boolean | null {
  if (expected === null || answer.v.trim() === "") return null;
  if (typeof expected === "string") return answer.v === expected;
  const v = Number(answer.v.replace(",", "."));
  if (!Number.isFinite(v)) return false;
  if (expected === 0) return Math.abs(v) < 1e-12;
  return Math.abs(v - expected) <= 0.02 * Math.abs(expected);
}

/** the moments slow reactions reach half their final extent (the store calls it after each run of ticks) */
export function markHalf(c: Content, t: number): Content {
  let half = c.half;
  for (const p of tablesOf(c)) {
    if (half?.[p.id] !== undefined || !(p.xmax > 0)) continue;
    const slow = [...SLOW, ...ORGANIC].some((r) => r.id === p.id) || SURFACE.some((r) => r.id === p.id);
    if (!slow) continue;
    const target = (p.K !== undefined ? xEquilibrium(p, volumeOf(c) / 1000) : p.xmax) / 2;
    if (p.xf >= target) half = { ...(half ?? {}), [p.id]: Math.round(t * 10) / 10 };
  }
  return half === c.half ? c : { ...c, half };
}
