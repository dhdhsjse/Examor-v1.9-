import { combine, take, volumeOf, type Content } from "./contents";
import { pressures } from "./evaporation";
import { contentMass } from "./measure";
import { SPECIES } from "./species";

// Two layers (asked by the user after distillation): a liquid that does not mix with water — the ester, cyclohexene,
// 2-chloro-2-methylpropane — settles in its own layer, on top (all are lighter than water). A little of each dissolves in
// the other (the pair's gap, as mole fractions of the organic liquid between the two of them); between the two edges there
// are two layers in the proportions of the lever rule. Liquids that mix with both (ethanol, propanone, propan-2-ol,
// ethanoic acid) bring them together: the gap narrows (slowly at first), past 20 % of the volume (as R-Cl's hydrolysis
// needs of propanone) one liquid. Salt drives the organic liquid out of the water (salting out, Setschenow): the crude ester
// is poured into salt water to separate it.
// The content stays one mixture for everything else (its reactions, pouring, probes): this is what it looks like, and what a
// separating funnel's stopcock lets out first (the lower layer, then the upper one).

/** the organic liquids that do not mix with water: the gap, as the organic one's mole fraction between the two of them */
export const IMMISCIBLE: Record<string, readonly [number, number]> = {
  // 8 % of ester in water, 3 % of water in the ester (by mass) — as in evaporation.ts
  CH3COOC2H5: [0.0175, 0.857],
  // 0.16 g/L in water; 0.03 % of water in it
  C6H10: [3.5e-5, 0.9987],
  // 2.9 g/L in water; ≈ 0.1 % of water in it
  RCl: [5.6e-4, 0.995],
};

/** liquids that dissolve in both, bringing them together */
export const COSOLVENTS = ["C2H5OH", "CH3COCH3", "C3H7OH", "CH3COOH"] as const;
/** with this share of the volume of them, one liquid */
export const ONE_LIQUID = 0.2;
/** where the gap closes, as it narrows (the organic one's fraction between the two) */
const PLAIT = 0.2;
/** salting out: the organic liquid's solubility in water × 10^(−K·C), C the salt's concentration, mol/L */
export const SALTING_OUT = 0.25;
/** what dissolves in both layers, and how much more in the organic one (partition: C_org / C_water at equilibrium; diiodine
 *  as in cyclohexane, dibromine as in an alkane) */
export const PARTITION: Record<string, number> = { I2: 50, Br2: 25 };
/** what is dissolved that is all in the organic layer (the dibromide is organic) */
export const TO_ORGANIC = ["C6H10Br2"] as const;
/** shaken: how long the emulsion takes to settle (time constant, s), by the main organic liquid (the ester, a little
 *  soluble, slowest) */
export const SETTLE_TAU: Record<string, number> = { CH3COOC2H5: 10, C6H10: 4, RCl: 4 };
/** left still (realistic mixing), what dissolves in both layers passes slowly through their interface: its time constant, s
 *  (of the clock) */
export const INTERFACE_TAU = 4 * 3600;
/** swirled (realistic mixing): the share of the way to the partition it goes (shaken: all of it) */
export const SWIRL_EXTRACT = 0.3;

const molOf = (id: string, mL: number) => (mL * SPECIES[id].liquid!.density) / SPECIES[id].M;
const mLOf = (id: string, mol: number) => (mol * SPECIES[id].M) / SPECIES[id].liquid!.density;

/** the main organic liquid that does not mix with water (by amount), if any */
const mainOrganic = (c: Content) =>
  Object.keys(IMMISCIBLE)
    .filter((id) => (c.liquids[id] ?? 0) > 0)
    .reduce<string | null>((a, b) => (a && molOf(a, c.liquids[a]) >= molOf(b, c.liquids[b]) ? a : b), null);

/** The two layers of a content, top then bottom (null: one liquid). What dissolves in both (PARTITION) is shared as at
 *  equilibrium, or, `asIs` (realistic mixing), as `c.org` says (what was not shaken into the organic layer is still in the
 *  water). The organic layer's `org` is what it holds of those. */
export function layersOf(c: Content | undefined, asIs = false): { top: Content; bottom: Content; organic: "top" | "bottom" } | null {
  if (!c) return null;
  const water = c.liquids.H2O ?? 0;
  const orgs = Object.keys(IMMISCIBLE).filter((id) => (c.liquids[id] ?? 0) > 0);
  if (water <= 0 || !orgs.length) return null;
  const v = volumeOf(c);
  if (v <= 0) return null;
  const co = COSOLVENTS.reduce((a, id) => a + (c.liquids[id] ?? 0), 0);
  const f = co / v / ONE_LIQUID;
  if (f >= 1) return null;
  const g = f * f;
  // the main organic liquid decides the gap (others go with it)
  const main = orgs.reduce((a, b) => (molOf(a, c.liquids[a]) >= molOf(b, c.liquids[b]) ? a : b));
  const [lo1, hi0] = IMMISCIBLE[main];
  // the salt (its ions, two by two) in the water
  const ions = Object.entries(c.solutes).reduce((a, [id, mol]) => a + (/[+-]$/.test(id) && !["H3O+", "HO-"].includes(id) ? mol : 0), 0);
  const lo0 = lo1 * 10 ** (-SALTING_OUT * (ions / 2 / (water / 1000)));
  // narrowed towards where it closes
  const lo = lo0 * (PLAIT / lo0) ** g;
  const hi = 1 - (1 - hi0) * ((1 - PLAIT) / (1 - hi0)) ** g;
  const nO = molOf(main, c.liquids[main]);
  const nW = molOf("H2O", water);
  const x = nO / (nO + nW);
  if (x <= lo || x >= hi) return null;
  // the lever rule: the organic layer's share of the pair
  const phi = (x - lo) / (hi - lo);
  const n = nO + nW;
  const org: Content = { liquids: {}, solutes: {}, T: c.T };
  const aq: Content = { liquids: {}, solutes: {}, T: c.T, ...(c.solids ? { solids: { ...c.solids } } : {}) };
  const put = (to: Content, id: string, mL: number) => mL > 1e-12 && (to.liquids[id] = (to.liquids[id] ?? 0) + mL);
  put(org, main, mLOf(main, phi * n * hi));
  put(org, "H2O", mLOf("H2O", phi * n * (1 - hi)));
  put(aq, main, mLOf(main, (1 - phi) * n * lo));
  put(aq, "H2O", mLOf("H2O", (1 - phi) * n * (1 - lo)));
  for (const [id, mL] of Object.entries(c.liquids)) {
    if (id === main || id === "H2O") continue;
    if (orgs.includes(id)) put(org, id, mL);
    else if ((COSOLVENTS as readonly string[]).includes(id)) {
      // shared as the pair is
      put(org, id, mL * phi);
      put(aq, id, mL * (1 - phi));
    } else put(aq, id, mL);
  }
  const vo = volumeOf(org);
  const va = volumeOf(aq);
  const inOrg: Record<string, number> = {};
  for (const [id, mol] of Object.entries(c.solutes)) {
    const K = PARTITION[id];
    let o = 0;
    if ((TO_ORGANIC as readonly string[]).includes(id)) o = mol;
    else if (K) {
      o = asIs ? Math.min(mol, c.org?.[id] ?? 0) : (mol * K * vo) / (K * vo + va);
      if (o > 1e-15) inOrg[id] = o;
    }
    if (o > 1e-15) org.solutes[id] = (org.solutes[id] ?? 0) + o;
    if (mol - o > 1e-15) aq.solutes[id] = (aq.solutes[id] ?? 0) + mol - o;
  }
  if (Object.keys(inOrg).length) org.org = inOrg;
  const density = (k: Content) => contentMass({ ...k, solids: undefined }) / Math.max(1e-9, volumeOf(k));
  return density(org) <= density(aq) ? { top: org, bottom: aq, organic: "top" } : { top: aq, bottom: org, organic: "bottom" };
}

/** an organic liquid as it looks: diiodine violet in it (as in cyclohexane), not brown as in water */
export function organicLook(c: Content): Content {
  if (!(c.solutes.I2 > 0)) return c;
  const solutes: Record<string, number> = { ...c.solutes, "I2(org)": c.solutes.I2 };
  delete solutes.I2;
  return { ...c, solutes };
}

/** mostly one of the organic liquids that do not mix with water (an organic layer poured off on its own) */
export const isOrganic = (c: Content) => Object.keys(IMMISCIBLE).reduce((a, id) => a + (c.liquids[id] ?? 0), 0) > volumeOf(c) / 2;

/** `mL` let out from the bottom (a separating funnel's stopcock, a burette's, a pipette filling near the floor): the lower
 *  layer first, then the upper one. `asIs`: as in layersOf. */
export const lowerFirst = (c: Content, mL: number, asIs = false) => layerFirst(c, mL, "bottom", asIs);
/** `mL` poured out of the mouth (or spilling over the brim): the upper layer first, then the lower one */
export const upperFirst = (c: Content, mL: number, asIs = false) => layerFirst(c, mL, "top", asIs);

/** `mL` taken from one end of the layers: that layer first, then the other (one liquid: as any part of it; still an
 *  emulsion: that share of it mixed). Its solids stay; what was put into it (the progress tables) is shared by volume, as
 *  by `take`. */
function layerFirst(c: Content, mL: number, end: "bottom" | "top", asIs: boolean): { part: Content; rest: Content } {
  const L = layersOf(c, asIs);
  if (!L) return take(c, mL);
  const e = c.emulsion ?? 0;
  if (e > 0) {
    const m = take(c, mL * e);
    const plain = { ...m.rest };
    delete plain.emulsion;
    const lo = layerFirst(plain, mL * (1 - e), end, asIs);
    return { part: { ...combine(m.part, lo.part), T: c.T }, rest: { ...lo.rest, emulsion: e } };
  }
  const v = volumeOf(c);
  const k = Math.min(1, mL / v);
  const liquid = (x: Content): Content => {
    const out = { ...x };
    delete out.solids;
    return out;
  };
  const [near, far] = end === "bottom" ? [L.bottom, L.top] : [L.top, L.bottom];
  const low = take(liquid(near), mL);
  let part = low.part;
  let up = liquid(far);
  const more = mL - volumeOf(near);
  if (more > 0) {
    const t = take(up, more);
    part = combine(part, t.part);
    up = t.rest;
  }
  const rest = combine(up, low.rest);
  rest.T = part.T = c.T;
  if (c.solids) rest.solids = { ...c.solids };
  if (c.reactions) rest.reactions = [...c.reactions];
  if (c.half) rest.half = { ...c.half };
  if (c.added) {
    const share = (f: number) => Object.fromEntries(Object.entries(c.added!).map(([id, n]) => [id, n * f]));
    rest.added = share(1 - k);
    part.added = share(k);
  }
  return { part, rest };
}

/** what the organic layer would hold of each solute that dissolves in both, at equilibrium (null: one liquid) */
export function partitioned(c: Content): Record<string, number> | null {
  const L = layersOf(c);
  if (!L) return null;
  return (L.organic === "top" ? L.top : L.bottom).org ?? {};
}

/** moved a share `k` of the way to the partition (1: shaken; SWIRL_EXTRACT: swirled) */
export function extract(c: Content, k: number): Content {
  const eq = partitioned(c);
  if (!eq) return c;
  const org: Record<string, number> = {};
  for (const id of Object.keys(PARTITION)) {
    const n = c.solutes[id] ?? 0;
    if (n <= 0) continue;
    const now = Math.min(n, c.org?.[id] ?? 0);
    const v = now + ((eq[id] ?? 0) - now) * k;
    if (v > 1e-15) org[id] = v;
  }
  const out = { ...c };
  if (Object.keys(org).length) out.org = org;
  else delete out.org;
  return out;
}

/** whether swirling or shaking would still move something between the layers (realistic mixing) */
export function unextracted(c: Content | undefined): boolean {
  const eq = c ? partitioned(c) : null;
  if (!c || !eq) return false;
  return Object.keys(PARTITION).some((id) => {
    const n = c.solutes[id] ?? 0;
    return n > 0 && Math.abs(Math.min(n, c.org?.[id] ?? 0) - (eq[id] ?? 0)) > 0.01 * n;
  });
}

/** Shaken (stoppered): the layers become an emulsion that settles back; what dissolves in both goes to its partition.
 *  One liquid: as it was. */
export function shaken(c: Content): Content {
  if (!layersOf(c)) return c;
  return { ...extract(c, 1), emulsion: 1 };
}

/** `dt` seconds of an emulsion settling */
export function settleEmulsion(c: Content, dt: number): Content {
  const e = c.emulsion ?? 0;
  if (!(e > 0)) return c;
  const main = mainOrganic(c);
  const next = e * Math.exp(-dt / ((main && SETTLE_TAU[main]) || 5));
  const out = { ...c };
  if (next < 0.02 || !layersOf(c)) delete out.emulsion;
  else out.emulsion = next;
  return out;
}

/** the vapour pressure each organic liquid of the layers gives over them, Pa (its layer's own: two liquids that do not mix
 *  each give theirs), as vapour species (species.ts "…(g)") */
export function organicVapour(c: Content): Record<string, number> {
  const L = layersOf(c);
  const o = L ? (L.organic === "top" ? L.top : L.bottom) : isOrganic(c) ? c : null;
  if (!o) return {};
  const { parts } = pressures(o, c.T);
  const out: Record<string, number> = {};
  for (const id of Object.keys(IMMISCIBLE)) if ((parts[id] ?? 0) > 0) out[`${id}(g)`] = parts[id];
  return out;
}
