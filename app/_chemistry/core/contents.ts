import { SOLIDS } from "./solids";
import { SPECIES } from "./species";
import { withHeat } from "./thermo";

// What a container holds: pure liquids by volume (their volumes add: the school approximation), dissolved species by amount,
// and a temperature. Always perfectly mixed: any part taken out has the same make-up as the whole.
// Volumes here are in mL (glassware reads mL); amounts in mol; concentrations come out in mol/L.

export interface Content {
  /** pure liquids, mL each (H2O, C2H5OH…) */
  liquids: Record<string, number>;
  /** dissolved species, mol */
  solutes: Record<string, number>;
  /** °C */
  T: number;
  /** undissolved solids, g (by the jar they came from) */
  solids?: Record<string, number>;
  /** the reactions that happened in this container (ids; what is poured out does not carry them) */
  reactions?: string[];
  /** what was put into it, before any reaction, mol (by species; a solid that does not dissolve, by its jar): the initial
   *  state of the progress tables. Absent: what it holds now. */
  added?: Record<string, number>;
  /** when each slow reaction reached half its final extent (s on the clock) */
  half?: Record<string, number>;
  /** realistic mixing: the part of the total that is still a plume, not mixed in (mixing.ts) */
  plume?: { liquids: Record<string, number>; solutes: Record<string, number>; T: number };
  /** two layers, realistic mixing: what of each solute that passes between them (diiodine, dibromine) is in the organic
   *  one, mol (layers.ts; the rest is in the water) */
  org?: Record<string, number>;
  /** shaken: the share still an emulsion (cloudy, the layers not yet apart), settling back to 0 */
  emulsion?: number;
}

/** what a content is made of, mol (water left out: it is the solvent): a soluble solid counts as the ions it gives */
export function inventory(c: Content): Record<string, number> {
  const out: Record<string, number> = {};
  const add = (id: string, mol: number) => mol > 0 && (out[id] = (out[id] ?? 0) + mol);
  for (const [id, mol] of Object.entries(c.solutes)) add(id, mol);
  for (const [id, mL] of Object.entries(c.liquids)) {
    const s = SPECIES[id];
    if (id !== "H2O" && s?.liquid) add(id, (mL * s.liquid.density) / s.M);
  }
  for (const [id, g] of Object.entries(c.solids ?? {})) {
    const s = SOLIDS[id];
    if (!s) continue;
    if (s.dissolves) for (const [sp, k] of s.dissolves) add(sp, (g / s.M) * k);
    else add(id, g / s.M);
  }
  return out;
}

/** what was put into a content (its own make-up when nothing says otherwise) */
export const addedOf = (c: Content) => c.added ?? inventory(c);

export const ROOM_T = 25;
const TINY = 1e-12;

export const emptyContent = (): Content => ({
  liquids: {},
  solutes: {},
  T: ROOM_T,
});

/** the liquid volume, mL */
export const volumeOf = (c: Content | undefined): number => (c ? Object.values(c.liquids).reduce((a, b) => a + b, 0) : 0);

const clean = (r: Record<string, number>) => Object.fromEntries(Object.entries(r).filter(([, v]) => v > TINY));
const scale = (r: Record<string, number>, k: number) => Object.fromEntries(Object.entries(r).map(([id, v]) => [id, v * k]));

/** the share of water in the liquid (by volume) */
export const waterShare = (c: Content) => (volumeOf(c) > 0 ? (c.liquids.H2O ?? 0) / volumeOf(c) : 0);
/** liquids that dissolve in water as a weak acid (glacial ethanoic acid): in a mostly watery liquid they are counted as dissolved */
const ACID_LIQUIDS = ["CH3COOH"];

/** the amount of a species, mol: as a pure liquid (n = ρ·V / M) and dissolved, both counted */
export function amountOf(c: Content, id: string): number {
  const s = SPECIES[id];
  const liquid = s?.liquid ? ((c.liquids[id] ?? 0) * s.liquid.density) / s.M : 0;
  return liquid + (c.solutes[id] ?? 0);
}

/** `mol` of a species used up (mutates): what is dissolved first, then the pure liquid */
export function consume(c: Content, id: string, mol: number) {
  const d = Math.min(mol, c.solutes[id] ?? 0);
  if (d > 0) {
    c.solutes[id] -= d;
    if (c.solutes[id] <= 1e-18) delete c.solutes[id];
  }
  const rest = mol - d;
  const s = SPECIES[id];
  if (rest > 0 && s?.liquid && c.liquids[id] !== undefined) {
    c.liquids[id] -= (rest * s.M) / s.liquid.density;
    if (c.liquids[id] <= 1e-12) delete c.liquids[id];
  }
}

/** a product arriving (mutates): a gas leaves the liquid (into `gas`); a solid that forms joins the solids; a liquid of the
 *  lesson (water, an ester, an aldehyde…) joins the liquid by its volume (ethanoic acid in a watery liquid is dissolved);
 *  the rest is dissolved */
export function give(c: Content, id: string, mol: number, gas?: Record<string, number>) {
  if (!(mol > 0)) return;
  const sol = SOLIDS[id];
  if (sol) {
    c.solids = { ...(c.solids ?? {}), [id]: (c.solids?.[id] ?? 0) + mol * sol.M };
    return;
  }
  const s = SPECIES[id];
  if (s?.gas) {
    if (gas) gas[id] = (gas[id] ?? 0) + mol;
  } else if (s?.liquid && !(ACID_LIQUIDS.includes(id) && waterShare(c) >= 0.5)) c.liquids[id] = (c.liquids[id] ?? 0) + (mol * s.M) / s.liquid.density;
  else c.solutes[id] = (c.solutes[id] ?? 0) + mol;
}

/** A soluble solid in water dissolves at once into what it gives (perfect mixing); the others stay solid. Glacial ethanoic
 *  acid poured into a mostly watery liquid is dissolved too. */
export function dissolve(c0: Content): Content {
  let c = c0;
  if (waterShare(c) >= 0.5 && ACID_LIQUIDS.some((id) => c.liquids[id])) {
    c = { ...c, liquids: { ...c.liquids }, solutes: { ...c.solutes } };
    for (const id of ACID_LIQUIDS) {
      const v = c.liquids[id];
      if (!v) continue;
      const s = SPECIES[id];
      c.solutes[id] = (c.solutes[id] ?? 0) + (v * s.liquid!.density) / s.M;
      delete c.liquids[id];
    }
  }
  if (!c.solids || !(c.liquids.H2O > 0)) return c;
  const solids = { ...c.solids };
  const solutes = { ...c.solutes };
  let changed = false;
  for (const [id, g] of Object.entries(solids)) {
    const s = SOLIDS[id];
    if (!s?.dissolves) continue;
    for (const [sp, k] of s.dissolves) solutes[sp] = (solutes[sp] ?? 0) + (g / s.M) * k;
    delete solids[id];
    changed = true;
  }
  if (!changed) return c;
  const out: Content = { ...c, solutes };
  if (Object.keys(solids).length) out.solids = solids;
  else delete out.solids;
  // (dissolving warms or cools the water: NaOH warms it, NaHCO3 cools it)
  return withHeat(c, out);
}

/** the solids' mass, g */
export const solidMass = (c: Content | undefined) => Object.values(c?.solids ?? {}).reduce((a, b) => a + b, 0);

/** Two contents put together as they are (no dissolving, no record of what was put in): the zones of realistic mixing. */
export function combine(a: Content | undefined, b: Content | undefined): Content {
  if (!a) return b ? structuredClone(b) : emptyContent();
  if (!b) return structuredClone(a);
  const va = volumeOf(a);
  const vb = volumeOf(b);
  const add = (x: Record<string, number>, y: Record<string, number>) => {
    const out = { ...x };
    for (const [id, v] of Object.entries(y)) out[id] = (out[id] ?? 0) + v;
    return clean(out);
  };
  const out: Content = {
    liquids: add(a.liquids, b.liquids),
    solutes: add(a.solutes, b.solutes),
    T: va + vb > 0 ? (a.T * va + b.T * vb) / (va + vb) : a.T,
  };
  const solids = add(a.solids ?? {}, b.solids ?? {});
  if (Object.keys(solids).length) out.solids = solids;
  const reactions = [...new Set([...(a.reactions ?? []), ...(b.reactions ?? [])])];
  if (reactions.length) out.reactions = reactions;
  const org = add(a.org ?? {}, b.org ?? {});
  if (Object.keys(org).length) out.org = org;
  return out;
}

/** Two contents poured together (the temperature: weighted by volume); soluble solids dissolve. */
export function mix(a: Content | undefined, b: Content | undefined): Content {
  if (!a) return b ? dissolve({ ...structuredClone(b), added: addedOf(b) }) : emptyContent();
  if (!b) return dissolve({ ...structuredClone(a), added: addedOf(a) });
  const va = volumeOf(a);
  const vb = volumeOf(b);
  const add = (x: Record<string, number>, y: Record<string, number>) => {
    const out = { ...x };
    for (const [id, v] of Object.entries(y)) out[id] = (out[id] ?? 0) + v;
    return clean(out);
  };
  const out: Content = {
    liquids: add(a.liquids, b.liquids),
    solutes: add(a.solutes, b.solutes),
    T: va + vb > 0 ? (a.T * va + b.T * vb) / (va + vb) : a.T,
  };
  const solids = add(a.solids ?? {}, b.solids ?? {});
  if (Object.keys(solids).length) out.solids = solids;
  const reactions = [...new Set([...(a.reactions ?? []), ...(b.reactions ?? [])])];
  if (reactions.length) out.reactions = reactions;
  out.added = add(addedOf(a), addedOf(b));
  const org = add(a.org ?? {}, b.org ?? {});
  if (Object.keys(org).length) out.org = org;
  return dissolve(out);
}

/** `g` of solid taken out of a content (what has no liquid over it: tipped out), and what is left */
export function takeSolids(c: Content, g: number): { part: Content; rest: Content } {
  const total = solidMass(c);
  if (total <= 0 || g <= 0) return { part: emptyContent(), rest: structuredClone(c) };
  const k = Math.min(1, g / total);
  const part = emptyContent();
  part.solids = clean(scale(c.solids!, k));
  const rest: Content = {
    ...structuredClone(c),
    solids: clean(scale(c.solids!, 1 - k)),
  };
  if (!Object.keys(rest.solids!).length) delete rest.solids;
  return { part, rest };
}

/** `mL` taken out of a content (at most all of it): what was taken, and what is left. */
export function take(c: Content, mL: number): { part: Content; rest: Content } {
  const v = volumeOf(c);
  if (v <= 0 || mL <= 0) return { part: emptyContent(), rest: structuredClone(c) };
  const k = Math.min(1, mL / v);
  const rest: Content = {
    liquids: clean(scale(c.liquids, 1 - k)),
    solutes: clean(scale(c.solutes, 1 - k)),
    T: c.T,
  };
  if (c.solids) rest.solids = { ...c.solids }; // the solids stay at the bottom
  if (c.reactions) rest.reactions = [...c.reactions];
  if (c.added) rest.added = clean(scale(c.added, 1 - k));
  if (c.half) rest.half = { ...c.half };
  if (c.org) rest.org = clean(scale(c.org, 1 - k));
  if (c.emulsion) rest.emulsion = c.emulsion;
  const part: Content = {
    liquids: clean(scale(c.liquids, k)),
    solutes: clean(scale(c.solutes, k)),
    T: c.T,
  };
  if (c.added) part.added = clean(scale(c.added, k));
  if (c.org) part.org = clean(scale(c.org, k));
  return { part, rest };
}

/** mol/L of a dissolved species */
export function concentration(c: Content, id: string): number {
  const v = volumeOf(c);
  return v > 0 ? (c.solutes[id] ?? 0) / (v / 1000) : 0;
}

/** the amount of a pure liquid in it, mol (n = ρ·V / M) */
export function liquidAmount(c: Content, id: string): number {
  const s = SPECIES[id];
  return s?.liquid ? ((c.liquids[id] ?? 0) * s.liquid.density) / s.M : 0;
}

/** The colour the liquid shows (as seen through a few cm): light, nearly white-blue when colourless; each coloured species
 *  absorbs part of the red, green and blue light according to its concentration. */
export function liquidColor(c: Content): string {
  const v = volumeOf(c);
  const absorb = [0, 0, 0];
  if (v > 0) {
    for (const [id, mol] of Object.entries(c.solutes)) {
      const a = SPECIES[id]?.absorb;
      if (!a) continue;
      const C = mol / (v / 1000);
      for (let k = 0; k < 3; k++) absorb[k] += a[k] * C * 2;
    }
  }
  const tint = [0.82, 0.9, 0.97];
  const ch = absorb.map((A, k) => Math.round(255 * tint[k] * Math.pow(10, -A)));
  return `rgb(${ch[0]} ${ch[1]} ${ch[2]})`;
}

/** A saved content, read back (unknown species and broken values left out), or undefined. */
export function readContent(v: unknown): Content | undefined {
  if (!v || typeof v !== "object") return undefined;
  const o = v as Record<string, unknown>;
  const rec = (x: unknown) =>
    x && typeof x === "object"
      ? (Object.fromEntries(
          Object.entries(x as Record<string, unknown>).filter(([id, a]) => id in SPECIES && typeof a === "number" && Number.isFinite(a) && a > 0),
        ) as Record<string, number>)
      : {};
  const c: Content = {
    liquids: rec(o.liquids),
    solutes: rec(o.solutes),
    T: typeof o.T === "number" && Number.isFinite(o.T) ? o.T : ROOM_T,
  };
  const nums = (x: unknown) =>
    x && typeof x === "object"
      ? (Object.fromEntries(
          Object.entries(x as Record<string, unknown>).filter(([, a]) => typeof a === "number" && Number.isFinite(a) && a >= 0),
        ) as Record<string, number>)
      : null;
  const added = nums(o.added);
  if (added && Object.keys(added).length) c.added = Object.fromEntries(Object.entries(added).filter(([id]) => id in SPECIES || id in SOLIDS));
  const half = nums(o.half);
  if (half && Object.keys(half).length) c.half = half;
  const org = nums(o.org);
  if (org && Object.keys(org).length) c.org = Object.fromEntries(Object.entries(org).filter(([id, n]) => id in SPECIES && n > 0));
  if (typeof o.emulsion === "number" && o.emulsion > 0 && o.emulsion <= 1) c.emulsion = o.emulsion;
  if (o.plume && typeof o.plume === "object") {
    const p = readContent(o.plume);
    if (p && volumeOf(p) > 0) c.plume = { liquids: p.liquids, solutes: p.solutes, T: p.T };
  }
  if (Array.isArray(o.reactions)) {
    const r = o.reactions.filter((x): x is string => typeof x === "string").slice(0, 20);
    if (r.length) c.reactions = r;
  }
  if (o.solids && typeof o.solids === "object") {
    const solids = Object.fromEntries(
      Object.entries(o.solids as Record<string, unknown>).filter(([id, g]) => id in SOLIDS && typeof g === "number" && Number.isFinite(g) && g > 0),
    ) as Record<string, number>;
    if (Object.keys(solids).length) c.solids = solids;
  }
  return volumeOf(c) > 0 || Object.keys(c.solutes).length || c.solids ? c : undefined;
}
