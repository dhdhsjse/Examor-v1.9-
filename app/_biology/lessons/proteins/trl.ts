// Translation of the lesson's mRNA, as functions of the lesson time t, shared by the Polysome, Ribosome and tRNA levels
// (and the tests). Follows the course: initiation (the small subunit binds the mRNA, the Met-tRNA pairs its anticodon UAC
// with the start codon AUG, the large subunit joins: Met-tRNA in the P site), elongation (a tRNA comes into the A site,
// a peptide bond joins the chain to its amino acid, the ribosome moves on by one codon, the empty tRNA leaves),
// termination (a stop codon in the A site, no tRNA for it: the chain is set free, the methionine is taken off, the
// subunits come apart and the mRNA is set free), then the chain folds.
//
// Codons are counted from 0 (AUG). Codons 0–11 are β-globin's codons 1–12, codons 12–18 are its codons 142–148; the 129
// codons between are cut out. The ribosome crosses the cut in 3.5 s.

import { ramp, smooth } from "../../core/math";
import { type AA, translate } from "./code";
import { MRNA, SKIPPED } from "./tx";

export const N_CODONS = MRNA.length / 3;
export const CODONS = Array.from({ length: N_CODONS }, (_, c) => MRNA.slice(c * 3, c * 3 + 3));
/** the stop codon's index */
export const STOP = N_CODONS - 1;
/** the last codon before the cut */
export const CUT_AFTER = 11;
export const SKIPPED_AA = SKIPPED / 3;
/** the amino acid each codon brings (the stop codon brings none) */
export const AAS = CODONS.slice(0, STOP).map((c) => translate(c) as AA);
/** a codon's number in the real gene (1 = AUG) */
export const codonNumber = (c: number) => (c <= CUT_AFTER ? c + 1 : c + 1 + SKIPPED_AA);

// ── times (lesson seconds) ─────────────────────────────────────────────────────────────────────────────────────────
export const T_MRNA_IN: [number, number] = [50, 55];
export const T_SMALL: [number, number] = [55, 59];
export const T_MET: [number, number] = [59, 63];
export const T_LARGE: [number, number] = [63, 67];
export const CYCLE = 3.2;
export const T_ELONG = 70;
export const T_CUT: [number, number] = [T_ELONG + CUT_AFTER * CYCLE, T_ELONG + CUT_AFTER * CYCLE + 3.5];
export const T_STOP_IN = T_CUT[1] + (STOP - 1 - CUT_AFTER - 1) * CYCLE;
export const T_RELEASE: [number, number] = [127, 129];
export const T_MET_OFF: [number, number] = [129, 130.5];
export const T_SPLIT: [number, number] = [130.5, 133.5];
export const T_FOLD: [number, number] = [135, 147];

/** when the elongation cycle that reads codon j starts (codon j comes into the A site); null for codons not read so */
export function cycleStart(j: number): number | null {
  if (j >= 1 && j <= CUT_AFTER) return T_ELONG + (j - 1) * CYCLE;
  if (j >= CUT_AFTER + 2 && j < STOP) return T_CUT[1] + (j - CUT_AFTER - 2) * CYCLE;
  return null;
}

/** the cycle going on at time t (codon j coming into A), and how far it is (0…1) */
export function cycleAt(t: number): { j: number; u: number } | null {
  for (let j = 1; j < STOP; j++) {
    const s = cycleStart(j);
    if (s !== null && t >= s && t < s + CYCLE) return { j, u: (t - s) / CYCLE };
  }
  return null;
}

/** parts of a cycle: the tRNA comes in, pairs, the peptide bond forms, the ribosome moves on one codon */
export const U_IN: [number, number] = [0, 0.35];
export const U_BOND: [number, number] = [0.5, 0.65];
export const U_MOVE: [number, number] = [0.65, 0.9];

/** the codon in the P site (fractional while the ribosome moves on) */
export function pAt(t: number): number {
  if (t < T_ELONG) return 0;
  if (t >= T_CUT[0] && t < T_CUT[1]) return CUT_AFTER + smooth((t - T_CUT[0]) / (T_CUT[1] - T_CUT[0]));
  const c = cycleAt(t);
  if (c) return c.j - 1 + ramp(c.u, U_MOVE[0], U_MOVE[1]);
  return t >= T_STOP_IN ? STOP - 1 : CUT_AFTER + 1;
}

/** where tRNA c (the one for codon c) is: coming in (0…1), on its codon, or leaving (0…1); `on` false before or after */
export function trnaAt(c: number, t: number): { come: number; on: boolean; leave: number; from: number } {
  let comeFrom: number;
  let comeTo: number;
  if (c === 0) [comeFrom, comeTo] = T_MET;
  else if (c === CUT_AFTER + 1) [comeFrom, comeTo] = [(T_CUT[0] + T_CUT[1]) / 2, T_CUT[1]];
  else {
    const s = cycleStart(c)!;
    comeFrom = s + U_IN[0] * CYCLE;
    comeTo = s + U_IN[1] * CYCLE;
  }
  // it leaves once the ribosome has moved it to the E position; the one before the cut leaves while crossing it; the
  // last one leaves when the chain is set free
  let leaveAt: number;
  if (c === CUT_AFTER) leaveAt = T_CUT[0];
  else if (c === STOP - 1) leaveAt = T_RELEASE[1];
  else {
    const next = cycleStart(c + 1) ?? T_CUT[1];
    leaveAt = next + U_MOVE[1] * CYCLE;
  }
  const leaveFor = c === CUT_AFTER ? (T_CUT[1] - T_CUT[0]) / 2 : 2;
  return {
    come: ramp(t, comeFrom, comeTo),
    on: t >= comeFrom && t < leaveAt + leaveFor,
    leave: ramp(t, leaveAt, leaveAt + leaveFor),
    from: comeFrom,
  };
}

/** the chain: how many amino acids are joined (in codon order, the cut after the 12th), the tRNA holding it, and the
 *  move of the chain from the tRNA in P to the one in A while the peptide bond forms (0…1) */
export function chainAt(t: number): { n: number; holder: number; from: number; k: number } {
  if (t < T_MET[1]) return { n: 1, holder: 0, from: 0, k: 1 };
  const c = cycleAt(t);
  if (c) {
    const k = ramp(c.u, U_BOND[0], U_BOND[1]);
    // codons 0 … j − 1 already joined
    const before = c.j;
    const joined = k > 0 ? before + 1 : before;
    return { n: joined, holder: k > 0 ? c.j : c.j - 1, from: c.j - 1, k };
  }
  if (t >= T_CUT[0] && t < T_CUT[1]) {
    const mid = t >= (T_CUT[0] + T_CUT[1]) / 2;
    return mid ? { n: CUT_AFTER + 2, holder: CUT_AFTER + 1, from: CUT_AFTER + 1, k: 1 } : { n: CUT_AFTER + 1, holder: CUT_AFTER, from: CUT_AFTER, k: 1 };
  }
  if (t >= T_STOP_IN) return { n: STOP, holder: STOP - 1, from: STOP - 1, k: 1 };
  return { n: 1, holder: 0, from: 0, k: 1 };
}

/** the codon being read at time t (for the code table): AUG from the moment the small subunit comes, then the codon
 *  in the A site of each cycle (the one after the cut while crossing it), the stop codon until the chain is let go */
export function readingAt(t: number): number | null {
  if (t < T_SMALL[0]) return null;
  if (t < T_ELONG) return 0;
  const c = cycleAt(t);
  if (c) return c.j;
  if (t >= T_CUT[0] && t < T_CUT[1]) return CUT_AFTER + 1;
  if (t >= T_STOP_IN && t < T_RELEASE[1]) return STOP;
  return null;
}

// ── the polysome: several ribosomes on the same mRNA, each started a little later ──────────────────────────────────

export const N_RIBO = 5;
export const RIBO_LAG = 7.5;
/** ribosome r's own time (the first one is the one seen up close) */
export const riboTime = (r: number, t: number) => t - r * RIBO_LAG;
/** how far a ribosome is along the coding part (0 at AUG … 1 at the stop codon) */
export const riboProgress = (tr: number) => (tr < T_ELONG ? 0 : Math.min((tr - T_ELONG) / (T_STOP_IN - T_ELONG), 1));
