import { volumeOf, type Content } from "./contents";
import { speciate } from "./measure";
import { SOLIDS } from "./solids";

// Precipitates (step 7): the qualitative tests of the program. Each forms when the product of its ions' concentrations
// passes its solubility product Ks, down to exactly Ks, and dissolves again when it falls below (a hydroxide in acid, the
// carbonate in excess carbon dioxide). Solved together with the acid–base side (the hydroxide ions come from the pH).

export interface Precipitate {
  /** the solid (an id of SOLIDS) */
  id: string;
  /** its ions: (species, how many in the formula) */
  ions: [[string, number], [string, number]];
  /** solubility product at 25 °C */
  Ks: number;
  equation: string;
}

export const PRECIPITATES: readonly Precipitate[] = [
  {
    id: "agcl",
    ions: [
      ["Ag+", 1],
      ["Cl-", 1],
    ],
    Ks: 1.8e-10,
    equation: "Ag+ + Cl- → AgCl",
  },
  {
    id: "baso4",
    ions: [
      ["Ba2+", 1],
      ["SO4 2-", 1],
    ],
    Ks: 1.1e-10,
    equation: "Ba2+ + SO4 2- → BaSO4",
  },
  {
    id: "cac2o4",
    ions: [
      ["Ca2+", 1],
      ["C2O4 2-", 1],
    ],
    Ks: 2.3e-9,
    equation: "Ca2+ + C2O4 2- → CaC2O4",
  },
  {
    id: "caco3-ppt",
    ions: [
      ["Ca2+", 1],
      ["CO3 2-", 1],
    ],
    Ks: 3.4e-9,
    equation: "Ca2+ + CO3 2- → CaCO3",
  },
  {
    id: "cuoh2",
    ions: [
      ["Cu2+", 1],
      ["HO-", 2],
    ],
    Ks: 2.2e-20,
    equation: "Cu2+ + 2 HO- → Cu(OH)2",
  },
  {
    id: "feoh2",
    ions: [
      ["Fe2+", 1],
      ["HO-", 2],
    ],
    Ks: 8e-16,
    equation: "Fe2+ + 2 HO- → Fe(OH)2",
  },
  {
    id: "feoh3",
    ions: [
      ["Fe3+", 1],
      ["HO-", 3],
    ],
    Ks: 2.8e-39,
    equation: "Fe3+ + 3 HO- → Fe(OH)3",
  },
  {
    id: "znoh2",
    ions: [
      ["Zn2+", 1],
      ["HO-", 2],
    ],
    Ks: 3e-17,
    equation: "Zn2+ + 2 HO- → Zn(OH)2",
  },
  {
    id: "mgoh2",
    ions: [
      ["Mg2+", 1],
      ["HO-", 2],
    ],
    Ks: 5.6e-12,
    equation: "Mg2+ + 2 HO- → Mg(OH)2",
  },
];

export const PRECIPITATE_EQUATIONS: Readonly<Record<string, string>> = Object.fromEntries(PRECIPITATES.map((p) => [`ppt-${p.id}`, p.equation]));

/** what the acid–base side and the precipitates leave, settled together; `formed`: the precipitates that formed */
export function precipitate(c: Content): { c: Content; formed: string[] } {
  const formed = new Set<string>();
  let out = c;
  const V = volumeOf(c) / 1000;
  if (V <= 0) return { c, formed: [] };
  for (let iter = 0; iter < 24; iter++) {
    const sp = speciate(out);
    if (!sp) return { c: out, formed: [...formed] };
    // the liquid as the acid–base side leaves it
    const solutes: Record<string, number> = {};
    for (const [id, conc] of Object.entries(sp.c)) if (conc * V > 1e-15) solutes[id] = conc * V;
    const solids: Record<string, number> = { ...(out.solids ?? {}) };
    let moved = false;
    for (const p of PRECIPITATES) {
      const [[a, na], [b, nb]] = p.ions;
      const ca = sp.c[a] ?? 0;
      const cb = sp.c[b] ?? 0;
      const M = SOLIDS[p.id].M;
      const solid = (solids[p.id] ?? 0) / M / V; // mol/L of it, were it dissolved
      const f = (s: number) => Math.pow(ca - na * s, na) * Math.pow(cb - nb * s, nb) - p.Ks;
      let s = 0;
      if (ca > 0 && cb > 0 && f(0) > p.Ks * 1e-3) {
        // it forms: s in (0, as far as its ions allow)
        let lo = 0;
        let hi = Math.min(ca / na, cb / nb);
        for (let i = 0; i < 100; i++) {
          const mid = (lo + hi) / 2;
          if (f(mid) > 0) lo = mid;
          else hi = mid;
        }
        s = lo;
      } else if (solid > 0 && f(0) < -p.Ks * 1e-3) {
        // it dissolves again, at most all of it. An anion an acid takes (HO-, carbonate, oxalate) is held where the pH puts
        // it; the next solve of the acid–base side follows
        const held = b === "HO-" || b === "CO3 2-" || b === "C2O4 2-";
        const g = held ? (x: number) => Math.pow(ca - na * x, na) * Math.pow(cb, nb) - p.Ks : f;
        let lo = -solid;
        let hi = 0;
        if (g(lo) < 0) s = lo;
        else {
          for (let i = 0; i < 100; i++) {
            const mid = (lo + hi) / 2;
            if (g(mid) > 0) lo = mid;
            else hi = mid;
          }
          s = hi;
        }
      }
      if (Math.abs(s) * V < 1e-12) continue;
      // the ions taken out (or given back); the hydroxide ions follow from the charge balance at the next solve
      solutes[a] = Math.max(0, (solutes[a] ?? 0) - na * s * V);
      if (b !== "HO-") solutes[b] = Math.max(0, (solutes[b] ?? 0) - nb * s * V);
      solids[p.id] = Math.max(0, (solids[p.id] ?? 0) + s * V * M);
      if (solids[p.id] <= 1e-9) delete solids[p.id];
      if (s > 0) formed.add(p.id);
      moved = true;
    }
    out = { ...out, solutes };
    if (Object.keys(solids).length) out.solids = solids;
    else delete out.solids;
    if (!moved) break;
  }
  return { c: out, formed: [...formed] };
}
