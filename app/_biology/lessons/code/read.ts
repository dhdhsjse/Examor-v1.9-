// The genetic code lesson's reading of the mRNA, as functions of the lesson time t (pure, shared by the scene, the code
// table window and the tests). The strand is the β-globin mRNA of the protein synthesis lesson with its two ends: the
// part before the start codon (the end of the gene's start region, copied) and the part after the stop codon. A frame
// first slides one nucleotide at a time until it finds AUG, then jumps three by three: codon after codon, with nothing
// between and no nucleotide read twice.

import { clamp, ramp, smooth } from "../../core/math";
import { type AA, translate } from "../proteins/code";
import { CODONS, CUT_AFTER, STOP } from "../proteins/trl";
import { END_REGION, MRNA, START_REGION } from "../proteins/tx";

const rna = (s: string) => s.replace(/T/g, "U");
/** before the start codon, and after the stop codon */
export const LEADER = rna(START_REGION);
export const TAIL = rna(END_REGION);
export const STRAND = LEADER + MRNA + TAIL;
export const N_LEAD = LEADER.length;
export const N_STRAND = STRAND.length;
/** the first nucleotide after the cut (387 nucleotides left out, as in the other lesson) */
export const CUT_AT = N_LEAD + (CUT_AFTER + 1) * 3;
/** the room the cut takes, in nucleotides */
export const CUT_W = 4;
/** a nucleotide's place along the strand (the cut makes room) */
export const slot = (k: number) => k + (k >= CUT_AT ? CUT_W : 0);
export const N_SLOTS = slot(N_STRAND - 1) + 1;
/** codon c's first nucleotide, and its middle's place */
export const firstNt = (c: number) => N_LEAD + 3 * c;
export const codonSlot = (c: number) => slot(firstNt(c)) + 1;

// ── times ─────────────────────────────────────────────────────────────────────────────────────────────────────────

export const T_STRAND_IN: [number, number] = [25, 26.2];
/** the frame slides one nucleotide at a time over the part before AUG */
export const T_SCAN0 = 25.8;
export const SCAN_STEP = 0.3;
/** when the frame settles on each codon (0 = AUG … STOP), and when it starts moving to it */
export const LOCK: number[] = CODONS.map((_, c) => {
  if (c === 0) return 30.2;
  if (c <= CUT_AFTER) return 31.6 + (c - 1) * 1.4;
  if (c < STOP) return 47.85 + (c - CUT_AFTER - 1) * 1.4;
  return 56.25;
});
export const MOVE_FROM: number[] = CODONS.map((_, c) => {
  if (c === 0) return T_SCAN0 + (N_LEAD - 1) * SCAN_STEP;
  if (c === CUT_AFTER + 1) return 46.65;
  return LOCK[c] - 0.35;
});
/** after the frame settles: the line to the table (0 … 0.25 s), the amino acid coming down (0.2 … 0.8), its bond */
export const BEAM: [number, number] = [0, 0.25];
export const BEAM_SHOWN = 0.9;
export const FLY: [number, number] = [0.2, 0.8];
export const BOND: [number, number] = [0.8, 1.0];
/** the stop codon: the chain set free, then the whole strand in view */
export const T_FREE: [number, number] = [57.5, 59];
export const T_ZOOM: [number, number] = [60, 63.5];

/** one amino acid, several codons: shown in turn on the strand */
export const GROUPS: { aa: AA; codons: number[]; at: [number, number] }[] = [
  { aa: "Val", codons: [1, 11], at: [64.5, 72] },
  { aa: "His", codons: [2, 14, 17], at: [72, 79.5] },
];

/** the group shown at time t and how much (fading in and out), or null */
export function groupAt(t: number): { g: number; k: number } | null {
  for (let g = 0; g < GROUPS.length; g++) {
    const [a, b] = GROUPS[g].at;
    if (t >= a && t < b) return { g, k: ramp(t, a, a + 0.6) * (1 - ramp(t, b - 0.6, b)) };
  }
  return null;
}

/** the frame: its middle (a place along the strand) and the codon it sits on (null while it slides) */
export function frameAt(t: number): { slot: number; codon: number | null } {
  if (t < T_SCAN0) return { slot: 1, codon: null };
  if (t < LOCK[0]) {
    // one nucleotide at a time, from the 5′ end to AUG
    const i = (t - T_SCAN0) / SCAN_STEP;
    const n = Math.min(Math.floor(i), N_LEAD - 1);
    const f = n >= N_LEAD - 1 ? smooth((t - MOVE_FROM[0]) / (LOCK[0] - MOVE_FROM[0])) : smooth(clamp((i - n) / 0.6));
    return { slot: 1 + n + f, codon: null };
  }
  let c = 0;
  while (c + 1 < LOCK.length && LOCK[c + 1] <= t) c++;
  if (c + 1 < LOCK.length && t >= MOVE_FROM[c + 1]) {
    const f = smooth((t - MOVE_FROM[c + 1]) / (LOCK[c + 1] - MOVE_FROM[c + 1]));
    return { slot: codonSlot(c) + (codonSlot(c + 1) - codonSlot(c)) * f, codon: null };
  }
  return { slot: codonSlot(c), codon: c };
}

/** the last codon the frame settled on by time t (−1 before AUG) */
export function lastLocked(t: number): number {
  let c = -1;
  while (c + 1 < LOCK.length && LOCK[c + 1] <= t) c++;
  return c;
}

/** the codon being read, for the code table: from AUG to the stop codon, then the codons of each group in turn */
export function readingAt(t: number): number | null {
  if (t >= LOCK[0] && t < T_ZOOM[1] + 0.5) return lastLocked(t);
  const g = groupAt(t);
  return g ? GROUPS[g.g].codons[0] : null;
}

/** how far codon c's amino acid has come down from the table (0 … 1; the stop codon brings none) */
export const beadAt = (c: number, t: number) => (c >= STOP ? 0 : ramp(t, LOCK[c] + FLY[0], LOCK[c] + FLY[1]));
/** the bond between codon c's amino acid and the one before */
export const bondAt = (c: number, t: number) => (c === 0 || c >= STOP ? 0 : ramp(t, LOCK[c] + BOND[0], LOCK[c] + BOND[1]));

/** where the strand is drawn: x = (place − focus) × spacing + x0 */
export function strandView(t: number): { focus: number; sp: number; x0: number } {
  const z = ramp(t, T_ZOOM[0], T_ZOOM[1]);
  const f = frameAt(Math.min(t, T_ZOOM[0])).slot;
  return {
    focus: f + ((N_SLOTS - 1) / 2 - f) * z,
    sp: 1.3 + (0.66 - 1.3) * z,
    x0: 4 * (1 - z) + 90 * (1 - ramp(t, T_STRAND_IN[0], T_STRAND_IN[1])),
  };
}

/** the amino acid of a codon of the strand (or "Stop") */
export const aaOf = (c: number) => translate(CODONS[c]);
