import { volumeOf, type Content } from "./contents";
import { SOLIDS } from "./solids";
import { SPECIES } from "./species";

// The particle view (step 9): what a container holds, as particles at a fixed scale ("1 particle = k mmol", about 60 at
// most), each species drawn as a simple molecule in the CPK colours; water stays faint and is not counted; a solid is a
// pile of cells at the bottom (what reacts at its surface goes from the top of the pile).

/** CPK colours */
export const CPK: Readonly<Record<string, string>> = {
  H: "#ffffff",
  C: "#3f4246",
  O: "#e8392b",
  N: "#3a5bd9",
  Cl: "#34b54a",
  Br: "#a62929",
  I: "#7a2a8c",
  S: "#f0c419",
  Na: "#a065e8",
  K: "#8443c9",
  Ca: "#4fa65c",
  Mg: "#7bb543",
  Fe: "#dd6a33",
  Cu: "#c47a35",
  Zn: "#7d80b0",
  Mn: "#9c7ac7",
  Ag: "#b9bec4",
  Ba: "#2f9e57",
  Cr: "#8a99c7",
  P: "#f08a24",
};
export const atomColor = (el: string) => CPK[el] ?? "#b6b9bd";

/** the elements of a formula and how many of each ("Ag(NH3)2+" → Ag 1, N 2, H 6); the charge is left out */
export function parseFormula(f: string): Record<string, number> {
  // the charge: "SO4 2-" (after a space), "Cu2+" (its number), "Ag(NH3)2+" (the number belongs to the bracket)
  const body = /\s/.test(f.trim()) ? f.replace(/\s+\d*[+-]$/, "") : /\)\d+[+-]$/.test(f) ? f.replace(/[+-]$/, "") : f.replace(/\d*[+-]$/, "");
  const out: Record<string, number> = {};
  const read = (s: string, k: number) => {
    let i = 0;
    while (i < s.length) {
      if (s[i] === "(") {
        let depth = 1;
        let j = i + 1;
        while (j < s.length && depth) {
          if (s[j] === "(") depth++;
          else if (s[j] === ")") depth--;
          j++;
        }
        const n = /^\d+/.exec(s.slice(j));
        read(s.slice(i + 1, j - 1), k * (n ? Number(n[0]) : 1));
        i = j + (n ? n[0].length : 0);
        continue;
      }
      const m = /^([A-Z][a-z]?)(\d*)/.exec(s.slice(i));
      if (!m) {
        i++;
        continue;
      }
      out[m[1]] = (out[m[1]] ?? 0) + k * (m[2] ? Number(m[2]) : 1);
      i += m[0].length;
    }
  };
  // a hydrate or a written pair ("CuSO4·5H2O", "CO2,H2O"): each part, with its number in front
  for (const part of body.split(/[,·]/)) {
    const m = /^\s*(\d+)?(.*)$/.exec(part)!;
    read(m[2].replace(/\s/g, ""), m[1] ? Number(m[1]) : 1);
  }
  return out;
}

export interface Atom {
  el: string;
  /** position from the molecule's centre, and radius (px of the view) */
  x: number;
  y: number;
  r: number;
}
export interface Glyph {
  atoms: Atom[];
  /** its charge (an ion: a sign drawn on it) */
  charge: number;
  /** the radius it takes */
  size: number;
}

const radiusOf = (el: string) =>
  el === "H" ? 2.3 : ["Na", "K", "Ca", "Mg", "Ba", "Ag", "Cu", "Fe", "Zn", "Mn", "Cr", "I", "Br"].includes(el) ? 4.4 : 3.6;
const ring = (n: number, d: number, from = -Math.PI / 2) =>
  Array.from({ length: n }, (_, k) => ({ x: d * Math.cos(from + (2 * Math.PI * k) / n), y: d * Math.sin(from + (2 * Math.PI * k) / n) }));
const cache = new Map<string, Glyph>();

/** a species drawn as a simple molecule: a single atom or ion; a centre with what is bound round it (H2O, NH4+, SO4 2-,
 *  MnO4-…); a short chain of its heavy atoms (organic molecules); a big molecule as one large sphere */
export function glyphOf(id: string): Glyph {
  const hit = cache.get(id);
  if (hit) return hit;
  const sp = SPECIES[id];
  const solid = SOLIDS[id];
  const charge = sp?.charge ?? 0;
  const counts = parseFormula(sp?.formula || solid?.formula || "");
  const heavy = Object.entries(counts).filter(([el]) => el !== "H");
  const nHeavy = heavy.reduce((a, [, n]) => a + n, 0);
  const nH = counts.H ?? 0;
  let atoms: Atom[];
  if (!nHeavy && !nH) atoms = [{ el: "?", x: 0, y: 0, r: 7 }];
  else if (nHeavy > 8 || nHeavy + nH > 14) {
    // a big molecule (glucose, an indicator): one sphere in the colour of its main element
    const main = heavy.sort((a, z) => z[1] - a[1])[0]?.[0] ?? "C";
    atoms = [{ el: main, x: 0, y: 0, r: 7 }];
  } else if (nHeavy <= 1) {
    const centre = heavy[0]?.[0] ?? "H";
    atoms = [{ el: centre, x: 0, y: 0, r: radiusOf(centre) }];
    const hs = heavy.length ? nH : nH - 1;
    for (const p of ring(Math.min(4, hs), radiusOf(centre) + 1.2, -Math.PI / 2 + 0.6)) atoms.push({ el: "H", x: p.x, y: p.y, r: 2.3 });
  } else {
    const centreEl =
      heavy.find(([el, n]) => n === 1 && el !== "O" && el !== "C")?.[0] ??
      (counts.C === 1 && (counts.O ?? 0) >= 2 && nHeavy - (counts.O ?? 0) === 1 ? "C" : null);
    if (centreEl && heavy.every(([el]) => el === centreEl || el === "O")) {
      // an oxoanion or a small oxide: its centre with the oxygens round it
      const c = radiusOf(centreEl);
      atoms = [{ el: centreEl, x: 0, y: 0, r: c }];
      for (const p of ring(counts.O ?? 0, c + 2.6)) atoms.push({ el: "O", x: p.x, y: p.y, r: 3.4 });
      for (const p of ring(nH, c + 6, Math.PI / 4)) atoms.push({ el: "H", x: p.x, y: p.y, r: 2.2 });
    } else {
      // a chain of its heavy atoms (carbons first), its hydrogens round small molecules only
      const order = heavy.sort((a, z) => (a[0] === "C" ? -1 : z[0] === "C" ? 1 : 0)).flatMap(([el, n]) => Array(n).fill(el) as string[]);
      const step = 5.4;
      const w = (order.length - 1) * step;
      atoms = order.map((el, k) => ({ el, x: k * step - w / 2, y: k % 2 ? 2.6 : -2.6, r: radiusOf(el) }));
      if (nHeavy <= 3)
        atoms.push(
          ...Array.from({ length: Math.min(nH, 6) }, (_, k) => {
            const host = atoms[k % atoms.length];
            const a = (k * 2.4) % (2 * Math.PI);
            return { el: "H", x: host.x + 4.6 * Math.cos(a), y: host.y + 4.6 * Math.sin(a), r: 2.1 };
          }),
        );
    }
  }
  const size = Math.max(...atoms.map((a) => Math.hypot(a.x, a.y) + a.r));
  const g = { atoms, charge, size };
  cache.set(id, g);
  return g;
}

/** a scale of 1, 2 or 5 × 10ⁿ mol a particle, so that `total` mol makes at most `max` particles */
export function niceScale(total: number, max = 60): number {
  if (!(total > 0)) return 1e-4;
  const raw = total / max;
  const p = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 5, 10].map((k) => k * p).find((s) => s >= raw * (1 - 1e-9))!;
}

/** what is counted: the dissolved species and the liquids other than water, mol; the solids, mol (by their jar) */
export function amountsOf(c: Content | undefined): { species: Record<string, number>; solids: Record<string, number> } {
  const species: Record<string, number> = {};
  const solids: Record<string, number> = {};
  if (!c) return { species, solids };
  for (const [id, mol] of Object.entries(c.solutes)) if (mol > 0) species[id] = mol;
  for (const [id, mL] of Object.entries(c.liquids)) {
    const s = SPECIES[id];
    if (id !== "H2O" && s?.liquid && mL > 0) species[id] = (species[id] ?? 0) + (mL * s.liquid.density) / s.M;
  }
  for (const [id, g] of Object.entries(c.solids ?? {})) if (SOLIDS[id] && g > 0) solids[id] = g / SOLIDS[id].M;
  return { species, solids };
}

/** the scale for a content (all it counts) */
export const scaleFor = (c: Content | undefined) => {
  const a = amountsOf(c);
  return niceScale([...Object.values(a.species), ...Object.values(a.solids)].reduce((x, y) => x + y, 0));
};

/** how many particles of each, at a scale (mol a particle): a species present shows at least one when it is a tenth of a
 *  particle or more, so a trace does not vanish nor fill the view */
export function countsAt(c: Content | undefined, scale: number): { species: Record<string, number>; solids: Record<string, number> } {
  const a = amountsOf(c);
  const n = (mol: number) => (mol / scale >= 0.1 ? Math.max(1, Math.round(mol / scale)) : 0);
  const pick = (r: Record<string, number>) => Object.fromEntries(Object.entries(r).flatMap(([id, mol]) => (n(mol) ? [[id, n(mol)]] : [])));
  return { species: pick(a.species), solids: pick(a.solids) };
}

/** whether the container holds water (the faint background) */
export const hasWater = (c: Content | undefined) => !!c && (c.liquids.H2O ?? 0) > 0 && volumeOf(c) > 0;
