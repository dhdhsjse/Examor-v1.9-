import { specOf } from "../catalog/glass";
import { layout, type Item, type Pose } from "./bench";
import { volumeOf, type Content } from "./contents";
import { dippedIn } from "./instruments";
import { conductivity, phOf } from "./measure";
import { holdsLiquid, levelAt } from "./vessel";

// Electricity (step 11): wires between terminals; the elements between them — a DC supply or a low-voltage AC generator,
// an ammeter, a voltmeter, a conductance cell, and two electrodes dipped in one solution (or in two joined by a salt bridge).
// Two electrodes are an electrochemical cell: current flows one way when the electrode that would be oxidised there is
// more reducing than what would be reduced at the other (the Daniell cell: E = E(Cu2+/Cu) − E(Zn2+/Zn), Nernst), and is
// forced the other way only past the decomposition voltage (electrolysis). With an AC generator they are only a resistance.
// While the clock runs, the current does its chemistry at the electrodes (Faraday: n(e−) = I·Δt / F).

export const F = 96_485;
const NERNST = 0.0592;

export interface End {
  id: string;
  term: string;
}
export interface Wire {
  a: End;
  b: End;
}

/** the terminals a component offers */
export function terminalsOf(kind: string): string[] {
  const fam = specOf(kind).family;
  if (fam === "electrode") return ["t"];
  if (fam === "meter") return ["+", "com"];
  if (fam === "supply") return ["+", "-"];
  if (fam === "cell" || fam === "migration") return ["a", "b"];
  return [];
}

/** what an electrode is made of (graphite: inert) */
export const METALS: Readonly<Record<string, { el: string; ion: string; n: number; E0: number; M: number; color: string } | null>> = {
  "zinc-strip": { el: "Zn", ion: "Zn2+", n: 2, E0: -0.76, M: 65.38, color: "#9aa4ad" },
  "copper-strip": { el: "Cu", ion: "Cu2+", n: 2, E0: 0.34, M: 63.55, color: "#c87533" },
  "graphite-electrodes": null,
};
/** the metals that deposit from their ions, with their standard potentials */
const REDUCIBLE: readonly { ion: string; el: string; n: number; E0: number; M: number }[] = [
  { ion: "Ag+", el: "Ag", n: 1, E0: 0.8, M: 107.87 },
  { ion: "Cu2+", el: "Cu", n: 2, E0: 0.34, M: 63.55 },
  { ion: "Fe2+", el: "Fe", n: 2, E0: -0.44, M: 55.85 },
  { ion: "Zn2+", el: "Zn", n: 2, E0: -0.76, M: 65.38 },
];
export const METAL_OF: Readonly<Record<string, { ion: string; n: number; E0: number; M: number }>> = Object.fromEntries(
  REDUCIBLE.map((r) => [r.el, r]),
);
/** an electrode's own metal, g, when nothing says otherwise */
export const ELECTRODE_G = 5;

const conc = (c: Content, id: string) => (volumeOf(c) > 0 ? (c.solutes[id] ?? 0) / (volumeOf(c) / 1000) : 0);
const nernst = (E0: number, n: number, C: number) => E0 + (NERNST / n) * Math.log10(Math.max(C, 1e-6));

/** what would be reduced on an electrode in this liquid, and at what potential (the highest) */
export function reductionAt(c: Content): { E: number; what: string } {
  let best = { E: -NERNST * (phOf(c) ?? 7) - 0.6, what: "H2O" }; // water → H2 (with its overpotential: large on zinc or graphite)
  for (const r of REDUCIBLE) {
    const C = conc(c, r.ion);
    if (C < 1e-5) continue;
    const E = nernst(r.E0, r.n, C);
    if (E > best.E) best = { E, what: r.ion };
  }
  return best;
}

/** what would be oxidised at an electrode in this liquid, and at what potential (the lowest): its own metal (or what has
 *  deposited on it), chloride ions, or water */
export function oxidationAt(it: Item, c: Content): { E: number; what: string } {
  let best = { E: 1.23 - NERNST * (phOf(c) ?? 7) + 0.5, what: "H2O" }; // water → O2 (with its overpotential)
  if (conc(c, "Cl-") > 0.01 && 1.36 + 0.2 < best.E) best = { E: 1.36 + 0.2, what: "Cl-" };
  const metals: string[] = [];
  const own = METALS[it.kind];
  if (own && (it.electrode?.g ?? ELECTRODE_G) > 1e-6) metals.push(own.el);
  for (const [el, g] of Object.entries(it.electrode?.coat ?? {})) if (g > 1e-9) metals.push(el);
  for (const el of metals) {
    const m = METAL_OF[el];
    const E = nernst(m.E0, m.n, conc(c, m.ion));
    if (E < best.E) best = { E, what: el };
  }
  return best;
}

/** the bridges: which two containers each joins (both its legs in liquid) */
export function bridged(items: readonly Item[], poses: Map<string, Pose> = layout(items)): [string, string][] {
  const out: [string, string][] = [];
  for (const b of items) {
    if (specOf(b.kind).family !== "bridge" || b.rel.t !== "in") continue;
    const p = poses.get(b.id)!;
    const leg = specOf(b.kind).w / 2 - 8;
    const wet = (c: Item, x: number) => {
      const cp = poses.get(c.id)!;
      const s = specOf(c.kind);
      if (cp.lying || !holdsLiquid(c.kind) || Math.abs(cp.x - x) > (s.opening?.r ?? 0)) return false;
      return cp.b + levelAt(c.kind, volumeOf(c.content)) >= p.b + 3 && volumeOf(c.content) > 0;
    };
    const left = items.find((c) => c.id === (b.rel.t === "in" ? b.rel.target : "") && wet(c, p.x - leg));
    const right = items.find((c) => c.id !== left?.id && !specOf(c.kind).source && wet(c, p.x + leg));
    if (left && right) out.push([left.id, right.id]);
  }
  return out;
}

/** an element between two nodes: I(n1 → n2) = (V1 − V2 + E) / R; a one-way element only lets current go n1 → n2 */
interface Branch {
  n1: number;
  n2: number;
  R: number;
  E: number;
  oneWay?: boolean;
  on: boolean;
  /** what it is (to read its current back) */
  tag: string;
}

export interface Electrolysis {
  /** the electrode oxidised (current leaves it into the liquid), the one reduced, their liquids */
  anode: string;
  cathode: string;
  anodeIn: string;
  cathodeIn: string;
  /** A */
  I: number;
  /** what is oxidised at the anode and reduced at the cathode (decided when solving) */
  ox: string;
  red: string;
}

export interface Solved {
  /** what each meter reads: V for a voltmeter, A for an ammeter */
  meters: Record<string, number>;
  /** the electrolyses (and cells delivering current) going on */
  cells: Electrolysis[];
  /** a generator's current, A */
  supplies: Record<string, number>;
  /** alternating current (an AC generator on) */
  ac: boolean;
  /** each ion-migration strip wired in: the voltage across it, from clip a to clip b (0 with AC: the ions only go to and
   *  fro) */
  plates: Record<string, number>;
}

/** an ion-migration strip's resistance, Ω: its wet paper's length over the conductivity of what wets it times its
 *  cross-section (0.1 mol/L potassium nitrate: ≈ 65 kΩ, a fraction of a mA at 12 V); dry, it does not conduct */
export function stripR(c: Content | undefined): number | null {
  const s = c ? conductivity(c) : null;
  return s && s > 0 ? 0.19 / (s * 4e-6) : null;
}

/** Solves the circuit: node voltages by the nodes' currents (a small matrix), the one-way elements tried on and off. */
export function solve(items: readonly Item[], wires: readonly Wire[]): Solved {
  const empty: Solved = { meters: {}, cells: [], supplies: {}, ac: false, plates: {} };
  const byId = new Map(items.map((i) => [i.id, i]));
  const ws = wires.filter((w) => byId.has(w.a.id) && byId.has(w.b.id));
  for (const it of items) if (specOf(it.kind).family === "meter") empty.meters[it.id] = 0;
  if (!ws.length) return empty;
  // the nets: terminals joined by wires
  const parent = new Map<string, string>();
  const find = (k: string): string => {
    const p = parent.get(k) ?? k;
    if (p === k) return k;
    const r = find(p);
    parent.set(k, r);
    return r;
  };
  for (const w of ws) parent.set(find(`${w.a.id}#${w.a.term}`), find(`${w.b.id}#${w.b.term}`));
  const index = new Map<string, number>();
  const node = (id: string, term: string) => {
    const k = find(`${id}#${term}`);
    if (!index.has(k)) index.set(k, index.size);
    return index.get(k)!;
  };
  const wired = (id: string, term: string) => ws.some((w) => (w.a.id === id && w.a.term === term) || (w.b.id === id && w.b.term === term));
  const ac = items.some((i) => i.kind === "ac-generator" && i.device?.on && wired(i.id, "+") && wired(i.id, "-"));
  const poses = layout(items);
  const branches: Branch[] = [];
  for (const it of items) {
    const fam = specOf(it.kind).family;
    if (fam === "supply" && it.device?.on && wired(it.id, "+") && wired(it.id, "-"))
      branches.push({ n1: node(it.id, "-"), n2: node(it.id, "+"), R: 0.5, E: it.device.V ?? 6, on: true, tag: `s:${it.id}` });
    if (fam === "meter" && wired(it.id, "+") && wired(it.id, "com"))
      branches.push({ n1: node(it.id, "+"), n2: node(it.id, "com"), R: it.kind === "ammeter" ? 0.1 : 1e7, E: 0, on: true, tag: `m:${it.id}` });
    if (fam === "migration" && wired(it.id, "a") && wired(it.id, "b")) {
      const R = stripR(it.content);
      if (R) branches.push({ n1: node(it.id, "a"), n2: node(it.id, "b"), R, E: 0, on: true, tag: `p:${it.id}` });
    }
    if (fam === "cell" && wired(it.id, "a") && wired(it.id, "b")) {
      const d = dippedIn(items, poses, it.id);
      const sigma = d?.under && d.container.content ? conductivity(d.container.content) : null;
      if (sigma && sigma > 0) {
        const cell = it.cell ?? { S: 1, L: 1 };
        // as a resistance with AC; in DC it would electrolyse (not modelled for the cell's plates: they are kept for AC)
        if (ac)
          branches.push({
            n1: node(it.id, "a"),
            n2: node(it.id, "b"),
            R: (cell.L * 1e-2) / (sigma * cell.S * 1e-4),
            E: 0,
            on: true,
            tag: `c:${it.id}`,
          });
      }
    }
  }
  // the electrodes in liquid, and the liquids joined (one liquid, or two by a salt bridge)
  const electrodes = items.flatMap((it) => {
    if (specOf(it.kind).family !== "electrode" || !wired(it.id, "t")) return [];
    const d = dippedIn(items, poses, it.id);
    return d?.under && d.container.content ? [{ it, in: d.container }] : [];
  });
  const bridges = bridged(items, poses);
  const joined = (a: string, b: string) => a === b || bridges.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  for (let i = 0; i < electrodes.length; i++)
    for (let j = i + 1; j < electrodes.length; j++) {
      const a = electrodes[i];
      const b = electrodes[j];
      if (!joined(a.in.id, b.in.id)) continue;
      const s1 = conductivity(a.in.content!) ?? 0;
      const s2 = conductivity(b.in.content!) ?? 0;
      if (s1 <= 0 || s2 <= 0) continue;
      const R = a.in.id === b.in.id ? 100 / s1 : 50 / s1 + 50 / s2 + 50;
      const na = node(a.it.id, "t");
      const nb = node(b.it.id, "t");
      if (ac) {
        branches.push({ n1: na, n2: nb, R, E: 0, on: true, tag: `x:${a.it.id}:${b.it.id}` });
        continue;
      }
      // a oxidised, b reduced: E = E(red at b) − E(ox at a); and the other way
      const oxA = oxidationAt(a.it, a.in.content!);
      const oxB = oxidationAt(b.it, b.in.content!);
      const redA = reductionAt(a.in.content!);
      const redB = reductionAt(b.in.content!);
      const ab = redB.E - oxA.E;
      const ba = redA.E - oxB.E;
      branches.push({
        n1: na,
        n2: nb,
        R,
        E: ab,
        oneWay: true,
        on: ab > 0,
        tag: `e:${a.it.id}:${b.it.id}:${a.in.id}:${b.in.id}:${oxA.what}:${redB.what}`,
      });
      branches.push({
        n1: nb,
        n2: na,
        R,
        E: ba,
        oneWay: true,
        on: ba > 0,
        tag: `e:${b.it.id}:${a.it.id}:${b.in.id}:${a.in.id}:${oxB.what}:${redA.what}`,
      });
    }
  const n = index.size;
  if (!n) return empty;
  let V = new Array<number>(n).fill(0);
  const current = (b: Branch) => (V[b.n1] - V[b.n2] + b.E) / b.R;
  for (let iter = 0; iter < 30; iter++) {
    // the nodes' currents: G·V = J (each node leaks a little to a common reference, so a part left floating is still solved)
    const G = Array.from({ length: n }, () => new Array<number>(n).fill(0));
    const J = new Array<number>(n).fill(0);
    for (let k = 0; k < n; k++) G[k][k] += 1e-9;
    for (const b of branches) {
      if (!b.on) continue;
      const g = 1 / b.R;
      G[b.n1][b.n1] += g;
      G[b.n2][b.n2] += g;
      G[b.n1][b.n2] -= g;
      G[b.n2][b.n1] -= g;
      J[b.n1] -= b.E * g;
      J[b.n2] += b.E * g;
    }
    V = gauss(G, J);
    let changed = false;
    for (const b of branches) {
      if (!b.oneWay) continue;
      // off: it turns on when driven past its own voltage (by more than a trace); on: it stays on while its current goes its way
      const want = b.on ? current(b) > 0 : V[b.n1] - V[b.n2] + b.E > 1e-6;
      if (want !== b.on) {
        b.on = want;
        changed = true;
      }
    }
    if (!changed) break;
  }
  const out: Solved = { ...empty, ac, meters: { ...empty.meters }, plates: {} };
  for (const b of branches) {
    const I = b.on ? current(b) : 0;
    const [kind, id] = b.tag.split(":");
    if (kind === "m") out.meters[id] = byId.get(id)!.kind === "ammeter" ? I : V[b.n1] - V[b.n2];
    if (kind === "s") out.supplies[id] = I;
    if (kind === "p") out.plates[id] = ac ? 0 : V[b.n1] - V[b.n2];
    if (kind === "e" && b.on && I > 1e-9) {
      const [, anode, cathode, anodeIn, cathodeIn, ox, red] = b.tag.split(":");
      out.cells.push({ anode, cathode, anodeIn, cathodeIn, I, ox, red });
    }
  }
  return out;
}

function gauss(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    const d = M[c][c] || 1e-30;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const k = M[r][c] / d;
      if (!k) continue;
      for (let k2 = c; k2 <= n; k2++) M[r][k2] -= k * M[c][k2];
    }
  }
  return M.map((row, i) => row[n] / (row[i] || 1e-30));
}

/** Faraday at the electrodes for `dt` seconds of a current (mutates the liquids and the electrodes given). The gases made
 *  are added to `gas[container]`. */
export function electrolyse(
  e: Electrolysis,
  dt: number,
  liquids: Map<string, Content>,
  electrodes: Map<string, NonNullable<Item["electrode"]>>,
  kinds: Map<string, string>,
  gas: Map<string, Record<string, number>>,
) {
  const ne = (e.I * dt) / F;
  const addGas = (id: string, sp: string, mol: number) => {
    const g = gas.get(id) ?? {};
    g[sp] = (g[sp] ?? 0) + mol;
    gas.set(id, g);
  };
  const cA = liquids.get(e.anodeIn);
  const cC = liquids.get(e.cathodeIn);
  if (!cA || !cC) return;
  // the anode: its metal (what deposited first), chloride, or water
  const an = electrodes.get(e.anode) ?? { g: METALS[kinds.get(e.anode) ?? ""] ? ELECTRODE_G : 0 };
  const ox = { what: e.ox };
  if (ox.what === "Cl-") {
    cA.solutes["Cl-"] = Math.max(0, (cA.solutes["Cl-"] ?? 0) - ne);
    addGas(e.anodeIn, "Cl2", ne / 2);
  } else if (ox.what === "H2O") {
    cA.solutes["H3O+"] = (cA.solutes["H3O+"] ?? 0) + ne;
    addGas(e.anodeIn, "O2", ne / 4);
  } else {
    const m = METAL_OF[ox.what];
    const g = (ne / m.n) * m.M;
    const coat = an.coat?.[ox.what] ?? 0;
    const next = { ...an, coat: { ...(an.coat ?? {}) } };
    if (coat > 0) next.coat[ox.what] = Math.max(0, coat - g);
    else next.g = Math.max(0, (an.g ?? ELECTRODE_G) - g);
    electrodes.set(e.anode, next);
    cA.solutes[m.ion] = (cA.solutes[m.ion] ?? 0) + ne / m.n;
  }
  // two liquids joined by a salt bridge: its ions keep each one neutral (anions to the anode's, cations to the cathode's)
  if (e.anodeIn !== e.cathodeIn) {
    cA.solutes["NO3-"] = (cA.solutes["NO3-"] ?? 0) + ne;
    cC.solutes["K+"] = (cC.solutes["K+"] ?? 0) + ne;
  }
  // the cathode: a metal deposits, or water gives dihydrogen
  const red = { what: e.red };
  if (red.what === "H2O") {
    cC.solutes["HO-"] = (cC.solutes["HO-"] ?? 0) + ne;
    addGas(e.cathodeIn, "H2", ne / 2);
  } else {
    const m = REDUCIBLE.find((r) => r.ion === red.what)!;
    cC.solutes[m.ion] = Math.max(0, (cC.solutes[m.ion] ?? 0) - ne / m.n);
    const ca = electrodes.get(e.cathode) ?? { g: METALS[kinds.get(e.cathode) ?? ""] ? ELECTRODE_G : 0 };
    electrodes.set(e.cathode, { ...ca, coat: { ...(ca.coat ?? {}), [m.el]: (ca.coat?.[m.el] ?? 0) + (ne / m.n) * m.M } });
  }
}

/** an electrode's mass now, g (its metal, or the graphite rod, and what has deposited on it) */
export const electrodeMass = (it: Item) =>
  (METALS[it.kind] ? (it.electrode?.g ?? ELECTRODE_G) : (specOf(it.kind).mass ?? 10)) +
  Object.values(it.electrode?.coat ?? {}).reduce((a, b) => a + b, 0);
