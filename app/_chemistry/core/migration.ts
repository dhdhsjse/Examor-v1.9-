import { liquidColor, type Content } from "./contents";
import { SPECIES } from "./species";

// Ion migration (2AS): a drop put on a strip of wet filter paper, a DC voltage across the strip. Each coloured ion moves
// towards the clip of opposite charge — cations (blue copper(II)) towards the − clip, anions (purple permanganate, orange
// dichromate) towards the + clip —, as far as its mobility times the voltage times the time (the strip keeps that product,
// Item.migration, V·s, from clip a to clip b); a coloured species with no charge (diiodine) stays where it was put. The
// spots spread a little as they go. Only the coloured ones are seen (the paper shows nothing of the others).

/** how far each coloured ion moves, mm per V·s (so that copper(II) moves ≈ 15 mm in 15 min at 12 V, as in class); others
 *  by DEFAULT_MOBILITY */
export const MOBILITY: Readonly<Record<string, number>> = { "Cu2+": 1.4e-3, "MnO4-": 1.8e-3, "Cr2O7 2-": 1.5e-3, "Fe3+": 1.5e-3 };
export const DEFAULT_MOBILITY = 1.4e-3;
/** how far a spot can go from the middle, mm (the paper's end, at the clip) */
export const STRIP_REACH = 92;

export interface Spot {
  id: string;
  /** from the middle, mm (towards clip b: positive) */
  x: number;
  /** its half-width, mm */
  spread: number;
  color: string;
}

/** the strip as it comes: wet with potassium nitrate solution (0.1 mol/L, 0.1 mL; it conducts) */
export const soakedStrip = (): Content => ({ liquids: { H2O: 0.1 }, solutes: { "K+": 1e-5, "NO3-": 1e-5 }, T: 25 });
/** the wet paper between the clips: its length and its cross-section, m, m² */
export const STRIP_L = 0.19;
export const STRIP_A = 4e-6;

/** the colour of a coloured species' spot (as strong as a drop on paper shows it) */
export function spotColor(id: string): string {
  const a = SPECIES[id]?.absorb;
  if (!a) return "#999";
  const C = 0.6 / Math.max(...a);
  return liquidColor({ liquids: { H2O: 1000 }, solutes: { [id]: C }, T: 25 });
}

/** the coloured spots on a strip: what its drop holds, moved by `migration` (V·s, from clip a to clip b) */
export function spotsOf(c: Content | undefined, migration = 0): Spot[] {
  if (!c) return [];
  const out: Spot[] = [];
  for (const [id, mol] of Object.entries(c.solutes)) {
    const s = SPECIES[id];
    if (!s?.absorb || !(mol > 1e-12)) continue;
    const z = s.charge ?? 0;
    // (clip a the higher: cations go towards b, anions towards a)
    const x = z === 0 ? 0 : Math.max(-STRIP_REACH, Math.min(STRIP_REACH, Math.sign(z) * (MOBILITY[id] ?? DEFAULT_MOBILITY) * migration));
    out.push({ id, x, spread: 4 + 0.12 * Math.abs(x), color: spotColor(id) });
  }
  return out;
}
