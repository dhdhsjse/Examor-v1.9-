// The DNA calculations (pure, tested): from the % of one base and the number of base pairs, everything the course
// computes. A pairs with T and G with C, so %A = %T, %G = %C and A + G = T + C = 50 %; a pair every 0.34 nm, a turn every
// 10 pairs; 2 hydrogen bonds per A–T pair, 3 per G–C pair. Kept in a small store the calculations window writes and the
// double helix reads (to be drawn with that make-up).

import { useSyncExternalStore } from "react";

export type B = "A" | "T" | "G" | "C";
export const PAIR_NM = 0.34;
export const PAIRS_PER_TURN = 10;
export const MAX_DRAWN = 40;

export interface Calc {
  /** the base whose % is given, and that % (of all the nucleotides) */
  base: B;
  pct: number;
  /** base pairs */
  pairs: number;
}

const partner: Record<B, B> = { A: "T", T: "A", G: "C", C: "G" };
const isAT = (b: B) => b === "A" || b === "T";

/** is a % possible for one base (0 … 50) */
export const pctOk = (p: number) => Number.isFinite(p) && p >= 0 && p <= 50;

export interface Derived {
  pct: Record<B, number>;
  nucleotides: number;
  count: Record<B, number>;
  /** pairs A–T and G–C */
  atPairs: number;
  gcPairs: number;
  hbonds: number;
  turns: number;
  /** nm */
  length: number;
}

export function derive(c: Calc): Derived {
  const given = Math.min(Math.max(c.pct, 0), 50);
  const other = 50 - given;
  const at = isAT(c.base) ? given : other;
  const gc = 50 - at;
  const pct: Record<B, number> = { A: at, T: at, G: gc, C: gc };
  const nucleotides = 2 * c.pairs;
  // A–T pairs: each holds one A and one T, so n(A) = n(T) = A–T pairs
  const atPairs = Math.round((nucleotides * at) / 100);
  const gcPairs = c.pairs - atPairs;
  return {
    pct,
    nucleotides,
    count: { A: atPairs, T: atPairs, G: gcPairs, C: gcPairs },
    atPairs,
    gcPairs,
    hbonds: 2 * atPairs + 3 * gcPairs,
    turns: c.pairs / PAIRS_PER_TURN,
    length: c.pairs * PAIR_NM,
  };
}

/** a sequence with this make-up to draw (at most MAX_DRAWN pairs): its two strands */
export function sequence(c: Calc): { s1: string; s2: string } {
  const n = Math.max(1, Math.min(c.pairs, MAX_DRAWN));
  // as many A–T pairs as the make-up gives for n pairs, spread evenly among the G–C ones
  const k = Math.round((n * 2 * derive(c).pct.A) / 100);
  let s1 = "";
  for (let i = 0; i < n; i++) {
    const at = Math.floor(((i + 1) * k) / n) - Math.floor((i * k) / n) === 1;
    // which strand has the A (or the G): a fixed shuffle
    const flip = ((i * 7 + 3) % 5) % 2 === 0;
    s1 += at ? (flip ? "A" : "T") : flip ? "G" : "C";
  }
  const s2 = [...s1].map((b) => partner[b as B]).join("");
  return { s1, s2 };
}

// ── the store ──

let state: Calc = { base: "A", pct: 29.2, pairs: 12 };
const listeners = new Set<() => void>();

export const calc = {
  get: () => state,
  set(patch: Partial<Calc>) {
    state = { ...state, ...patch };
    listeners.forEach((f) => f());
  },
  subscribe(f: () => void) {
    listeners.add(f);
    return () => void listeners.delete(f);
  },
};

export const useCalc = () => useSyncExternalStore(calc.subscribe, calc.get, calc.get);
