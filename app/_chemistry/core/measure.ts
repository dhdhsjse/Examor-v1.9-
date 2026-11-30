import { volumeOf, type Content } from "./contents";
import { SOLIDS } from "./solids";
import { SPECIES } from "./species";

// What instruments measure in a liquid, worked out from what it holds (no instrument keeps its own number).
// The acid–base side is solved at once (it is instant): the pH comes from the charge balance, with water's autoprotolysis and
// the weak pairs of the program (ethanoic acid / ethanoate, ammonium / ammonia, oxalic acid, carbon dioxide / hydrogen
// carbonate). The same solution gives the ions the conductivity is made of, so a mixture of hydrochloric acid and sodium
// hydroxide already reads right. σ = Σ λᵢ·[Xᵢ] (Kohlrausch), corrected by about 2 % per °C.

/** water's ionic product at 25 °C */
export const KW = 1e-14;

/** ionic molar conductivities at 25 °C, mS·m²/mol (the values the textbooks give; per mole of the ion) */
export const LAMBDA: Readonly<Record<string, number>> = {
  "H3O+": 35.0,
  "HO-": 19.9,
  "Na+": 5.01,
  "K+": 7.35,
  "Cl-": 7.63,
  "SO4 2-": 16.0,
  "Cu2+": 10.7,
  "Zn2+": 10.56,
  "Fe2+": 10.8,
  "MnO4-": 6.1,
  "I-": 7.68,
  "S2O3 2-": 17.0,
  "CH3COO-": 4.09,
  "Ca2+": 11.9,
  "Mg2+": 10.6,
  "HCO3-": 4.45,
  "CO3 2-": 13.86,
  "NH4+": 7.34,
  "HC2O4-": 4.0,
  "C2O4 2-": 14.8,
  "Mn2+": 10.7,
  "Fe3+": 20.4,
  "S4O6 2-": 17.4,
};

/** the weak pairs: their members (by how many protons they have lost) and their pKa (25 °C) */
export interface WeakFamily {
  members: string[];
  /** the charge of the most protonated member */
  z0: number;
  pKa: number[];
}
export const WEAK: readonly WeakFamily[] = [
  { members: ["CH3COOH", "CH3COO-"], z0: 0, pKa: [4.76] },
  { members: ["NH4+", "NH3"], z0: 1, pKa: [9.25] },
  { members: ["H2C2O4", "HC2O4-", "C2O4 2-"], z0: 0, pKa: [1.25, 4.27] },
  { members: ["H2CO3", "HCO3-", "CO3 2-"], z0: 0, pKa: [6.35, 10.33] },
  // (citric acid: orange juice, a soda)
  { members: ["C6H8O7", "C6H7O7-", "C6H6O7 2-", "C6H5O7 3-"], z0: 0, pKa: [3.13, 4.76, 6.4] },
  // (phosphates: milk)
  { members: ["H3PO4", "H2PO4-", "HPO4 2-", "PO4 3-"], z0: 0, pKa: [2.15, 7.2, 12.35] },
];
const inWeak = new Set(WEAK.flatMap((f) => f.members));

/** the fractions of each member of a family at [H3O+] = h */
function fractions(f: WeakFamily, h: number): number[] {
  const K = f.pKa.map((p) => 10 ** -p);
  const terms = [1];
  for (let i = 0; i < K.length; i++) terms.push((terms[i] * K[i]) / h);
  const sum = terms.reduce((a, b) => a + b, 0);
  return terms.map((x) => x / sum);
}

export interface Speciation {
  /** mol/L of every ion and molecule, once the acid–base side has settled */
  c: Record<string, number>;
  pH: number;
}

/** The liquid's ions at equilibrium (acid–base only), and its pH. Null when there is no water in it. */
export function speciate(content: Content): Speciation | null {
  const V = volumeOf(content) / 1000;
  const water = content.liquids.H2O ?? 0;
  if (V <= 0 || water < volumeOf(content) * 0.3) return null;
  // the strong ions keep their charge whatever the pH; the weak families are counted by their total
  let S = 0;
  const totals = WEAK.map(() => 0);
  const fixed: Record<string, number> = {};
  // (H3O+ and HO- put in come with their counter-ions, which are counted: the balance decides how much of them is left)
  for (const [id, mol] of Object.entries(content.solutes)) {
    const c = mol / V;
    if (id === "H3O+" || id === "HO-") continue;
    if (inWeak.has(id)) totals[WEAK.findIndex((f) => f.members.includes(id))] += c;
    else {
      fixed[id] = c;
      S += (SPECIES[id]?.charge ?? 0) * c;
    }
  }
  const balance = (h: number) => {
    let q = S + h - KW / h;
    WEAK.forEach((f, k) => {
      if (!totals[k]) return;
      const fr = fractions(f, h);
      fr.forEach((x, i) => (q += (f.z0 - i) * x * totals[k]));
    });
    return q;
  };
  // the charge balance rises with h: bisection on log h
  let lo = -15;
  let hi = 1.5;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (balance(10 ** mid) > 0) hi = mid;
    else lo = mid;
  }
  const h = 10 ** ((lo + hi) / 2);
  const c: Record<string, number> = { ...fixed, "H3O+": h, "HO-": KW / h };
  WEAK.forEach((f, k) => {
    if (!totals[k]) return;
    fractions(f, h).forEach((x, i) => (c[f.members[i]] = (c[f.members[i]] ?? 0) + x * totals[k]));
  });
  return { c, pH: -Math.log10(h) };
}

/** σ, S/m (null without water) */
export function conductivity(content: Content): number | null {
  const sp = speciate(content);
  if (!sp) return null;
  let sigma = 0;
  for (const [id, c] of Object.entries(sp.c)) {
    const l = LAMBDA[id];
    if (l) sigma += l * 1e-3 * c * 1000;
  }
  return sigma * (1 + 0.021 * (content.T - 25));
}

/** the liquid's pH (null without water) */
export const phOf = (content: Content): number | null => speciate(content)?.pH ?? null;

/** the mass of what it holds, g: the liquids (ρ·V), the dissolved species (n·M), the solids */
export function contentMass(c: Content | undefined): number {
  if (!c) return 0;
  let m = 0;
  for (const [id, mL] of Object.entries(c.liquids)) m += mL * (SPECIES[id]?.liquid?.density ?? 1);
  for (const [id, mol] of Object.entries(c.solutes)) m += mol * (SPECIES[id]?.M ?? 0);
  for (const [id, g] of Object.entries(c.solids ?? {})) m += SOLIDS[id] ? g : 0;
  return m;
}

// ---- Colours ----

/** the indicators: their pKa, and how strongly their acid and base forms absorb red, green and blue (per mol/L) */
const INDICATORS: Readonly<
  Record<
    string,
    {
      pKa: number;
      acid: [number, number, number];
      base: [number, number, number];
    }
  >
> = {
  PP: { pKa: 9.4, acid: [0, 0, 0], base: [1500, 25000, 6000] }, // colourless → pink (8.2 – 10)
  BBT: { pKa: 7.1, acid: [0, 2500, 25000], base: [25000, 6000, 0] }, // yellow → green → blue (6.0 – 7.6)
  MO: { pKa: 3.7, acid: [0, 25000, 20000], base: [0, 3000, 25000] }, // red → orange → yellow (3.1 – 4.4)
};
/** iodine with starch: the blue-black complex (seen even at a few µmol/L) */
const STARCH_IODINE: [number, number, number] = [25000, 12000, 3000];

/** The colour a liquid shows: its coloured species, its indicators in the form the pH gives them, iodine blue with starch. */
/** How cloudy a liquid is, 0 (clear) to 0.9: milky solutes, or a precipitate in it (the same clouding as its colour). */
export function cloudinessOf(c: Content): number {
  const V = volumeOf(c) / 1000;
  if (!(V > 0)) return 0;
  let w = 0;
  for (const [id, mol] of Object.entries(c.solutes)) w += (SPECIES[id]?.white ?? 0) * (mol / V);
  let g = 0;
  for (const [id, grams] of Object.entries(c.solids ?? {})) if (SOLIDS[id]?.made === "precipitate" && grams > 0) g += grams;
  return Math.max(w > 0 ? 0.9 * (1 - Math.exp(-w)) : 0, g > 0 ? 0.85 * (1 - Math.exp(-(g / V) * 1.2)) : 0);
}

export function colorOf(c: Content): string {
  const V = volumeOf(c) / 1000;
  const A = [0, 0, 0];
  if (V > 0) {
    const ph = Object.keys(c.solutes).some((id) => id in INDICATORS) ? phOf(c) : null;
    const starch = (c.solutes.starch ?? 0) > 0;
    for (const [id, mol] of Object.entries(c.solutes)) {
      const C = mol / V;
      const ind = INDICATORS[id];
      let a: readonly number[] | undefined;
      if (ind) {
        const base = ph === null ? 0 : 1 / (1 + 10 ** (ind.pKa - ph));
        a = ind.acid.map((x, k) => x * (1 - base) + ind.base[k] * base);
      } else if (id === "I2" && starch) a = STARCH_IODINE;
      else a = SPECIES[id]?.absorb;
      if (a) for (let k = 0; k < 3; k++) A[k] += a[k] * C * 2;
    }
  }
  const tint = [0.82, 0.9, 0.97];
  let ch = A.map((x, k) => 255 * tint[k] * 10 ** -x);
  // what clouds it white (milk)
  if (V > 0) {
    let w = 0;
    for (const [id, mol] of Object.entries(c.solutes)) w += (SPECIES[id]?.white ?? 0) * (mol / V);
    if (w > 0) {
      const cloud = 0.9 * (1 - Math.exp(-w));
      ch = ch.map((x) => x * (1 - cloud) + 250 * cloud);
    }
  }
  // a precipitate clouds it, in its own colour
  let g = 0;
  const pc = [0, 0, 0];
  for (const [id, grams] of Object.entries(c.solids ?? {})) {
    const s = SOLIDS[id];
    if (s?.made !== "precipitate" || !(grams > 0)) continue;
    const rgb = [1, 3, 5].map((i) => parseInt(s.color.slice(i, i + 2), 16));
    for (let k = 0; k < 3; k++) pc[k] += rgb[k] * grams;
    g += grams;
  }
  if (g > 0 && V > 0) {
    const cloud = 0.85 * (1 - Math.exp(-(g / V) * 1.2)); // g/L
    ch = ch.map((x, k) => x * (1 - cloud) + (pc[k] / g) * cloud);
  }
  const r = ch.map((x) => Math.round(x));
  return `rgb(${r[0]} ${r[1]} ${r[2]})`;
}

/** the colour of universal indicator (pH paper) at a pH */
export function paperColor(pH: number): string {
  const scale = [
    "#d7263d",
    "#df3330",
    "#e8452c",
    "#f2702a",
    "#f59e2a",
    "#f5c82a",
    "#d7e03a",
    "#8cc84b",
    "#3fae6a",
    "#2a9a9a",
    "#2a7fc0",
    "#2f5fb8",
    "#4b3fa8",
    "#5b2d90",
    "#4a1f70",
  ];
  return scale[Math.max(0, Math.min(14, Math.round(pH)))];
}
