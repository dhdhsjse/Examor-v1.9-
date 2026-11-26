import { specOf } from "../catalog/glass";
import { layout, type Item } from "./bench";
import { ROOM_T, volumeOf, type Content } from "./contents";
import { routeOf } from "./gas";
import { contentMass } from "./measure";
import { HOLDS_ALCOHOL } from "./kinetics";
import { SPECIES } from "./species";
import { holdsLiquid, innerR, levelAt } from "./vessel";

// Evaporation and boiling (after step 12, the user's choice: the realistic way). Each pure liquid has a boiling point and an
// enthalpy of vaporisation, so a vapour pressure at any temperature (Clausius–Clapeyron); in a mixture each one counts by
// its mole fraction (Raoult; what is dissolved does not evaporate but dilutes: salt water boils a little above 100 °C),
// corrected for the pairs that are far from ideal (Van Laar: ethanol–water and its azeotrope at 89 mol % and 78.2 °C; the
// ester with ethanol, and with water, which do not mix: two layers boiling at about 70 °C).
// A liquid heated past its boiling point boils there: it stays at that temperature and the heat beyond turns it into vapour,
// richest in what is most volatile. Below it, an open container slowly loses vapour from its surface.
// Where the vapour goes: open → the air; a reflux condenser in the neck → back into the flask (nothing lost); a stopper →
// it stays; the distillation set-up → condensed into what stands under its outlet.

const R = 8.314;
const P0 = 101_325;
/** a liquid's heat capacity, J/(g·K) (water's, for all) */
const CP = 4.18;
/** evaporation from a surface below the boiling point, mol/s per cm² per atm of vapour pressure */
export const EVAP_K = 2e-6;

/** vapour pressure of a pure liquid at T (°C), Pa */
export function psat(id: string, T: number): number {
  const l = SPECIES[id]?.liquid;
  if (!l?.Tb || !l.Hvap) return 0;
  return P0 * Math.exp((-l.Hvap / R) * (1 / (T + 273.15) - 1 / (l.Tb + 273.15)));
}

/** a pair of liquids far from ideal: Van Laar's constants (ln γ at infinite dilution), the first one's then the second's;
 *  `gap`: where they do not mix (two layers), as the first one's fraction between the two of them */
export interface Pair {
  a: string;
  b: string;
  A: number;
  B: number;
  gap?: readonly [number, number];
}

/**
 * - Ethanol–water: 1.6798 / 0.9227 (the textbook values): 86.4 °C and 44 % ethanol in the vapour over 10 mol %, the
 *   azeotrope at 89 mol % (95.6 % by mass), 78.2 °C.
 * - Ethyl ethanoate–ethanol: fitted to the azeotrope (54 mol % ester, 71.8 °C) with these vapour pressures.
 * - Ethyl ethanoate–water: fitted to the two layers (8 % of ester in the water, 3 % of water in the ester, by mass); their
 *   mixture boils at 69.5 °C (70.4 °C measured), its vapour 69 mol % ester (as measured).
 */
export const VAN_LAAR: readonly Pair[] = [
  { a: "C2H5OH", b: "H2O", A: 1.6798, B: 0.9227 },
  { a: "CH3COOC2H5", b: "C2H5OH", A: 0.8643, B: 0.8095 },
  { a: "CH3COOC2H5", b: "H2O", A: 4.1786, B: 2.3003, gap: [0.0175, 0.857] },
];

/** a pair's ln γ for each, the first one's fraction (between the two) being `xa` */
function vanLaar({ A, B, gap }: Pair, xa: number): [number, number] {
  const ln = (x: number): [number, number] => {
    const d = A * x + B * (1 - x);
    return [A * ((B * (1 - x)) / d) ** 2, B * ((A * x) / d) ** 2];
  };
  if (!gap || xa <= gap[0] || xa >= gap[1]) return ln(xa);
  // two layers: each one's activity is what it is at the edge (the same in both layers)
  const [la, lb] = ln(gap[0]);
  return [la + Math.log(gap[0] / xa), lb + Math.log((1 - gap[0]) / (1 - xa))];
}

/**
 * Each volatile liquid's activity coefficient in this mixture (1 for an ideal one). With two liquids, the pair's; with more,
 * each pair counts by the share of the partner among the others (its ln γ for that pair taken between the two of them): the
 * ester, ethanol and water then boil at 71 °C where their azeotrope does (70.2 °C measured).
 */
export function activity(vol: Record<string, number>): Record<string, number> {
  const n = Object.values(vol).reduce((a, b) => a + b, 0);
  const ln: Record<string, number> = {};
  if (n <= 0) return {};
  for (const pair of VAN_LAAR) {
    const na = vol[pair.a] ?? 0;
    const nb = vol[pair.b] ?? 0;
    if (na <= 0 || nb <= 0) continue;
    const [la, lb] = vanLaar(pair, na / (na + nb));
    ln[pair.a] = (ln[pair.a] ?? 0) + (la * nb) / (n - na);
    ln[pair.b] = (ln[pair.b] ?? 0) + (lb * na) / (n - nb);
  }
  return Object.fromEntries(Object.entries(ln).map(([id, v]) => [id, Math.exp(v)]));
}

/** the amounts that count: each volatile liquid's mol, and everything else (dissolved, or not volatile), mol */
function amounts(c: Content): { vol: Record<string, number>; other: number } {
  const vol: Record<string, number> = {};
  let other = 0;
  // (in concentrated sulfuric acid an alcohol is held: it does not evaporate; it dehydrates when hot, kinetics.ts)
  const v = volumeOf(c);
  const held = v > 0 && (c.solutes["H3O+"] ?? 0) / (v / 1000) >= HOLDS_ALCOHOL;
  for (const [id, mL] of Object.entries(c.liquids)) {
    const s = SPECIES[id];
    if (!s?.liquid || mL <= 0) continue;
    const n = (mL * s.liquid.density) / s.M;
    if (s.liquid.Tb !== undefined && !(held && id === "C2H5OH")) vol[id] = n;
    else other += n;
  }
  for (const mol of Object.values(c.solutes)) other += mol;
  return { vol, other };
}

/** the vapour pressure of the liquid at T, Pa, and each one's part of it */
export function pressures(c: Content, T: number): { total: number; parts: Record<string, number> } {
  const { vol, other } = amounts(c);
  const n = Object.values(vol).reduce((a, b) => a + b, 0) + other;
  const parts: Record<string, number> = {};
  let total = 0;
  if (n <= 0) return { total, parts };
  const g = activity(vol);
  for (const [id, mol] of Object.entries(vol)) {
    const p = (mol / n) * (g[id] ?? 1) * psat(id, T);
    parts[id] = p;
    total += p;
  }
  return { total, parts };
}

/** whether the liquid is at or past its boiling point */
export const boils = (c: Content) => pressures(c, c.T).total >= P0;

/** the temperature the liquid boils at (°C; null: nothing in it evaporates — or, `onlyIfBoiling`, it is below it) */
export function boilingPoint(c: Content | undefined, onlyIfBoiling = false): number | null {
  if (!c || volumeOf(c) <= 0) return null;
  const { vol, other } = amounts(c);
  const n = Object.values(vol).reduce((a, b) => a + b, 0) + other;
  if (n <= 0 || !Object.keys(vol).length) return null;
  // each one's x·γ·P0 and what its vapour pressure depends on (Clausius–Clapeyron: ln p is straight in 1/T)
  const g = activity(vol);
  const terms = Object.entries(vol).flatMap(([id, mol]) => {
    const l = SPECIES[id].liquid!;
    return l.Hvap && l.Tb !== undefined ? [{ k: (mol / n) * (g[id] ?? 1), h: l.Hvap / R, u0: 1 / (l.Tb + 273.15) }] : [];
  });
  if (!terms.length) return null;
  /** ln(P/P0) and its slope in u = 1/T */
  const at = (u: number) => {
    let p = 0;
    let dp = 0;
    for (const t of terms) {
      const pi = t.k * Math.exp(-t.h * (u - t.u0));
      p += pi;
      dp -= t.h * pi;
    }
    return { f: Math.log(p), d: dp / p };
  };
  const uMin = 1 / (400 + 273.15);
  const uMax = 1 / (-60 + 273.15);
  if (at(uMin).f < 0) return null;
  // Newton's method on a nearly straight line: a few steps
  let u = 1 / (Math.max(-60, Math.min(400, c.T)) + 273.15);
  if (onlyIfBoiling && at(u).f < 0) return null;
  for (let i = 0; i < 40; i++) {
    const { f, d } = at(u);
    const next = Math.min(uMax, Math.max(uMin, u - f / d));
    if (Math.abs(next - u) < 1e-10) {
      u = next;
      break;
    }
    u = next;
  }
  return 1 / u - 273.15;
}

/** the vapour's make-up at T: each liquid's share (mole fractions) */
export const shares = (c: Content, T: number) => {
  const { total, parts } = pressures(c, T);
  return Object.fromEntries(Object.entries(parts).map(([id, p]) => [id, total > 0 ? p / total : 0]));
};

/** what a container's vapour does */
export type VapourRoute = { to: "air" } | { to: "back" } | { to: "collect"; head: string; into: string | null };

/** where a container's vapour goes: what is in its neck decides */
export function vapourRoute(items: readonly Item[], id: string): VapourRoute {
  const inside = items.filter((i) => i.rel.t === "in" && i.rel.target === id);
  const head = inside.find((i) => specOf(i.kind).family === "distill");
  if (head) return { to: "collect", head: head.id, into: underOutlet(items, head.id) };
  // (a stopper with a delivery tube the gas goes out through — to the air, through a liquid, into a collector — lets the
  // vapour out with it; closed — to a pressure sensor —, it stays)
  const tubed = inside.find((i) => specOf(i.kind).family === "stopper" && i.tubes?.length);
  if (tubed && routeOf(items, id).to !== "head") return { to: "air" };
  if (inside.some((i) => ["condenser", "stopper"].includes(specOf(i.kind).family))) return { to: "back" };
  return { to: "air" };
}

/** the distillation set-up's outlet, from its axis (mm; y up) */
export const OUTLET = { dx: 255, up: 2 } as const;

/** the container the distillate drips into: the highest whose opening is under the set-up's outlet */
export function underOutlet(items: readonly Item[], headId: string): string | null {
  const poses = layout(items);
  const p = poses.get(headId);
  if (!p) return null;
  const x = p.x + OUTLET.dx;
  const y = p.b + OUTLET.up;
  let best: { id: string; top: number } | null = null;
  for (const c of items) {
    if (!holdsLiquid(c.kind) || specOf(c.kind).source) continue;
    const cp = poses.get(c.id)!;
    const s = specOf(c.kind);
    const top = cp.b + s.h;
    if (cp.lying || Math.abs(cp.x - x) > (s.opening?.r ?? 0) + 3 || top > y + 8) continue;
    if (!best || top > best.top) best = { id: c.id, top };
  }
  return best?.id ?? null;
}

/** the area of the liquid's surface, cm² */
export const surfaceArea = (kind: string, c: Content) => {
  const r = innerR(kind, Math.max(1, levelAt(kind, volumeOf(c)) - 0.5));
  return (Math.PI * r * r) / 100;
};

/** `mol` of each liquid taken out of a content (mutates; at most what there is); what was taken, mL */
function takeOut(c: Content, mol: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, n] of Object.entries(mol)) {
    const s = SPECIES[id];
    const have = c.liquids[id] ?? 0;
    if (!s?.liquid || have <= 0 || n <= 0) continue;
    const mL = Math.min(have, (n * s.M) / s.liquid.density);
    c.liquids[id] = have - mL;
    if (c.liquids[id] <= 1e-9) delete c.liquids[id];
    out[id] = mL;
  }
  return out;
}

/**
 * One step (`dt` s) of a content's vapour, after its temperature has drifted towards what heats it (mutates `c`): if it is
 * past its boiling point it boils (back to that point; the heat beyond vaporises it), else an open container evaporates a
 * little from its surface. Returns what left the liquid (mL of each liquid) — unless it comes back (reflux, a stopper) —
 * and whether it boils.
 */
export function vaporize(c: Content, dt: number, route: VapourRoute, area: () => number): { left: Record<string, number>; boiling: boolean } {
  // at reflux or closed only the temperature matters: it stays at the boiling point
  if (route.to === "back") {
    const Tb = boilingPoint(c, true);
    if (Tb === null || c.T <= Tb) return { left: {}, boiling: false };
    c.T = Tb;
    return { left: {}, boiling: true };
  }
  // (the boiling point is looked for only when the liquid is at or past it)
  const now = pressures(c, c.T);
  const Tb = now.total >= P0 ? boilingPoint(c) : null;
  if (Tb !== null && c.T > Tb) {
    // the heat beyond the boiling point turns the liquid into vapour
    const y = shares(c, Tb);
    const H = Object.entries(y).reduce((a, [id, s]) => a + s * (SPECIES[id].liquid!.Hvap ?? 40_000), 0);
    const n = (contentMass(c) * CP * (c.T - Tb)) / H;
    c.T = Tb;
    return { left: takeOut(c, Object.fromEntries(Object.entries(y).map(([id, s]) => [id, s * n]))), boiling: true };
  }
  // below it: slow evaporation from an open surface
  if (route.to !== "air" || volumeOf(c) <= 0) return { left: {}, boiling: false };
  const A = area();
  if (A <= 0) return { left: {}, boiling: false };
  return { left: takeOut(c, Object.fromEntries(Object.entries(now.parts).map(([id, p]) => [id, EVAP_K * A * (p / P0) * dt]))), boiling: false };
}

/** what the set-up's thermometer reads (at the vapour outlet): the vapour's temperature while the flask boils, else close to
 *  the room's */
export function headTemperature(items: readonly Item[], headId: string): number {
  const head = items.find((i) => i.id === headId);
  const flask = head && head.rel.t === "in" ? items.find((i) => i.id === (head.rel as { target: string }).target) : undefined;
  const c = flask?.content;
  if (!c) return ROOM_T;
  const Tb = boilingPoint(c);
  if (Tb !== null && c.T >= Tb - 0.3) return Tb;
  return ROOM_T + (c.T - ROOM_T) * 0.25;
}
