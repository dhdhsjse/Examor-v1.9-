// Transcription of the lesson's gene, as functions of the lesson time t, shared by the Gene, Transcription and
// Nucleotide levels (and the tests).
//
// The gene is the real human β-globin gene (HBB, the coding sequence of NM_000518): its first 12 codons and its last 7,
// the 387 nucleotides between them are cut out (shown as a cut). 12 + 129 cut + 6 = 147 amino acids, 146 once the
// first methionine is taken off: β-globin. The mRNA here starts at AUG and ends at the stop codon
// UAA; the gene's start region and end region frame it. RNA polymerase reads the template strand 3′→5′ and builds the
// mRNA 5′→3′, one ribonucleotide at a time, complementary to it (A–U, T–A, G–C, C–G).
//
// Positions are "slots" along the DNA (1 slot = one base pair, 0.34 nm): the mRNA's first nucleotide faces slot 0.

import { lerp, ramp, rng } from "../../core/math";

export type Base = "A" | "T" | "G" | "C" | "U";

/** codons 1–12 (Met Val His Leu Thr Pro Glu Glu Lys Ser Ala Val) */
export const CODING_START = "ATGGTGCATCTGACTCCTGAGGAGAAGTCTGCCGTT";
/** codons 142–148 (Leu Ala His Lys Tyr His, stop) */
export const CODING_END = "CTGGCCCACAAGTATCACTAA";
/** the DNA just before the first codon and just after the stop codon */
export const START_REGION = "CTCAAACAGACACC";
export const END_REGION = "GCTCGCTTTCTT";
/** nucleotides cut out of the picture between codon 12 and codon 142 (codons 13–141) */
export const SKIPPED = 387;
/** slots the cut takes on screen */
export const GAP = 8;

/** the mRNA made: 57 nucleotides shown (5′ → 3′) */
export const MRNA = (CODING_START + CODING_END).replace(/T/g, "U");
export const N_MRNA = MRNA.length;
const N_START = CODING_START.length;

/** the DNA drawn: slots X_MIN … X_MAX */
export const X_MIN = -30;
export const X_MAX = 90;
export const GAP_FROM = N_START;
export const GAP_TO = N_START + GAP - 1;
export const START_FROM = -START_REGION.length;
export const END_FROM = N_MRNA + GAP;
export const END_TO = END_FROM + END_REGION.length - 1;

const filler = (() => {
  const r = rng(4242);
  const out: Record<number, Base> = {};
  for (let x = X_MIN; x <= X_MAX; x++) out[x] = "ACGT"[Math.floor(r() * 4)] as Base;
  return out;
})();

/** the non-template (coding) strand's base at a slot, 5′→3′ from left to right; null in the cut */
export function codingAt(x: number): Base | null {
  if (x >= GAP_FROM && x <= GAP_TO) return null;
  if (x >= START_FROM && x < 0) return START_REGION[x - START_FROM] as Base;
  if (x >= 0 && x < N_START) return CODING_START[x] as Base;
  if (x > GAP_TO && x < END_FROM) return CODING_END[x - GAP_TO - 1] as Base;
  if (x >= END_FROM && x <= END_TO) return END_REGION[x - END_FROM] as Base;
  return filler[x] ?? "A";
}

const DNA_PAIR: Record<Base, Base> = { A: "T", T: "A", G: "C", C: "G", U: "A" };
const RNA_PAIR: Record<Base, Base> = { A: "U", T: "A", G: "C", C: "G", U: "A" };

/** the template strand's base at a slot (3′→5′ from left to right) */
export function templateAt(x: number): Base | null {
  const c = codingAt(x);
  return c ? DNA_PAIR[c] : null;
}

/** the ribonucleotide that pairs with a template base */
export const rnaFor = (template: Base): Base => RNA_PAIR[template];

export const isPurine = (b: Base) => b === "A" || b === "G";

/** the slot facing mRNA nucleotide k (past the cut, k + GAP) */
export const xOf = (k: number) => (k < N_START ? k : k + GAP);

// ── times (lesson seconds) ────────────────────────────────────────────────────────────────────────────────────────────
// initiation 0–7: the enzyme comes to the start region (0–3), opens the DNA (3–4.8), pairs the first nucleotides;
// elongation 7–31: about 2.4 nucleotides a second, the cut crossed in 3 s; termination 31–40: the enzyme reaches the end
// region (31–33), the mRNA comes off (33–34.6), the enzyme leaves and the DNA closes (35–37).

export const T_ARRIVE: [number, number] = [0.3, 3];
export const T_OPEN: [number, number] = [3, 4.8];
export const T_END_REGION: [number, number] = [31, 33];
export const T_RELEASE: [number, number] = [33, 34.6];
export const T_LEAVE: [number, number] = [35, 37];
export const T_CLOSE: [number, number] = [34.5, 37];
/** the RNA–DNA pairing behind the enzyme: this many nucleotides */
export const HYBRID = 8;

/** when mRNA nucleotide k is joined to the chain */
export function tau(k: number): number {
  if (k < 0) return -Infinity;
  if (k <= 2) return 5.4 + 0.55 * k;
  if (k < N_START) return 7 + ((k - 3) * 13.5) / (N_START - 4);
  if (k < N_MRNA) return 23.5 + ((k - N_START) * 7.5) / (N_MRNA - N_START - 1);
  return Infinity;
}

/** when the step that adds nucleotide k starts (its ribonucleotide comes in) */
export const stepStart = (k: number) => (k === 0 ? 4.8 : tau(k - 1));

/** the nucleotide being added at time t (0 before the first, N_MRNA after the last) and how far its step is (0…1) */
export function stepOf(t: number): { k: number; u: number } {
  if (t < stepStart(0)) return { k: 0, u: 0 };
  if (t >= tau(N_MRNA - 1)) return { k: N_MRNA, u: 0 };
  // a binary search over the joining times
  let lo = 0;
  let hi = N_MRNA - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (tau(mid) > t) hi = mid;
    else lo = mid + 1;
  }
  const k = lo;
  const a = stepStart(k);
  return { k, u: (t - a) / (tau(k) - a) };
}

/** the slot the enzyme's active site is at (the next template base to pair) */
export function activeX(t: number): number {
  const { k, u } = stepOf(t);
  if (k >= N_MRNA) return lerp(xOf(N_MRNA - 1), END_FROM + 2, ramp(t, T_END_REGION[0], T_END_REGION[1]));
  if (t < stepStart(0)) return -1;
  return lerp(k === 0 ? -1 : xOf(k - 1), xOf(k), u);
}

/** how open the DNA is at slot x (0 closed … 1 open): a bubble around the active site, from the start region on */
export function openAt(x: number, t: number): number {
  const a = activeX(t);
  const d = x - a;
  const win = ramp(d, -HYBRID - 3, -HYBRID - 1.5) * (1 - ramp(d, 1.5, 3));
  return win * ramp(t, T_OPEN[0], T_OPEN[1]) * (1 - ramp(t, T_CLOSE[0], T_CLOSE[1]));
}

/** how many mRNA nucleotides exist at time t */
export function madeBy(t: number): number {
  let n = 0;
  while (n < N_MRNA && tau(n) <= t) n++;
  return n;
}

// ── the Gene level: several RNA polymerases on the gene at once (polytranscription) ────────────────────────────────

export const GENE_LEN = 40;
export const N_POL = 12;
/** polymerase j: comes at `come`, binds until `go`, runs the gene to `done` */
export function polTimes(j: number) {
  const come = 0.5 + 1.6 * j;
  const go = come + 1.2;
  return { come, go, done: go + 20 };
}
/** where polymerase j is on the gene (0 … GENE_LEN), and whether it is on it */
export function polAt(j: number, t: number): { x: number; on: number; gone: number } {
  const { come, go, done } = polTimes(j);
  return {
    x: lerp(0, GENE_LEN, (t - go) / (done - go) < 0 ? 0 : Math.min((t - go) / (done - go), 1)),
    on: ramp(t, come, go),
    gone: ramp(t, done, done + 3),
  };
}
