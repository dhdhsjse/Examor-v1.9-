// A tRNA, nucleotide by nucleotide (76, the classic numbering): flat as the cloverleaf of the textbooks, and folded into
// its real L shape (the acceptor stem stacked on the T arm make one leg, the D arm on the anticodon arm the other; the
// amino acid is held at the 3′ end …CCA, the anticodon 34–36 is at the bottom of the other leg).
// Positions in tRNA units (1 ≈ one nucleotide step). The body's sequence is yeast tRNA-Phe's (bases made plain); the
// anticodon is set for each codon.

import type { Vec3 } from "../../core/lesson";

export const N_TRNA = 76;
const BODY = "GCGGAUUUAGCUCAGUUGGGAGAGCGCCAGACUGAAGAUCUGGAGGUCCUGUGUUCGAUCCACAGAAUUCGCACCA";

/** pairs in the stems (1-based numbering) */
export const PAIRS: [number, number][] = [
  ...[1, 2, 3, 4, 5, 6, 7].map((i): [number, number] => [i, 73 - i]),
  ...[10, 11, 12, 13].map((i): [number, number] => [i, 35 - i]),
  ...[27, 28, 29, 30, 31].map((i): [number, number] => [i, 70 - i]),
  ...[49, 50, 51, 52, 53].map((i): [number, number] => [i, 114 - i]),
];
const PARTNER = new Map<number, number>();
for (const [a, b] of PAIRS) {
  PARTNER.set(a, b);
  PARTNER.set(b, a);
}
export const ANTICODON = [34, 35, 36];

/** the tRNA's sequence (5′→3′) with the anticodon that pairs with this codon (34 faces the codon's 3rd base) */
export function trnaSequence(codon: string): string {
  const p: Record<string, string> = { A: "U", U: "A", G: "C", C: "G" };
  const s = BODY.split("");
  s[33] = p[codon[2]];
  s[34] = p[codon[1]];
  s[35] = p[codon[0]];
  return s.join("");
}

type Layout = { p: Vec3[]; dir: Vec3[] };

const circle = (ids: number[], c: Vec3, r: number, a0: number, a1: number, plane: "xy" | "zy", out: Vec3[]) => {
  ids.forEach((id, k) => {
    const a = ((a0 + ((a1 - a0) * k) / Math.max(ids.length - 1, 1)) * Math.PI) / 180;
    out[id] = plane === "xy" ? [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a), c[2]] : [c[0], c[1] + r * Math.sin(a), c[2] + r * Math.cos(a)];
  });
};
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

/** each base points to its partner in a stem, into its loop otherwise (out of the loop for the anticodon) */
function directions(p: Vec3[], centres: { ids: number[]; c: Vec3; out?: boolean }[]): Vec3[] {
  const dir: Vec3[] = [];
  for (let i = 1; i <= N_TRNA; i++) {
    const q = PARTNER.get(i);
    let d: Vec3 = [0, 0, 1];
    if (q) d = [p[q][0] - p[i][0], p[q][1] - p[i][1], p[q][2] - p[i][2]];
    else {
      const loop = centres.find((l) => l.ids.includes(i));
      if (loop) {
        const s = loop.out ? -1 : 1;
        d = [s * (loop.c[0] - p[i][0]), s * (loop.c[1] - p[i][1]), s * (loop.c[2] - p[i][2])];
      } else d = [0, 0, 1];
    }
    const l = Math.hypot(...d) || 1;
    dir[i] = [d[0] / l, d[1] / l, d[2] / l];
  }
  return dir;
}

/** the cloverleaf: flat (z = 0), acceptor stem up, anticodon down, D arm left, T arm right */
function cloverleaf(): Layout {
  const p: Vec3[] = [];
  for (let i = 1; i <= 7; i++) {
    p[i] = [-0.6, 10 - (i - 1), 0];
    p[73 - i] = [0.6, 10 - (i - 1), 0];
  }
  [73, 74, 75, 76].forEach((id, k) => (p[id] = [0.8, 11 + k, 0]));
  p[8] = [-1.2, 3, 0];
  p[9] = [-2.0, 2.4, 0];
  for (let i = 10; i <= 13; i++) {
    p[i] = [-2.8 - (i - 10), 2.2, 0];
    p[35 - i] = [-2.8 - (i - 10), 1.0, 0];
  }
  const dC: Vec3 = [-8.0, 1.6, 0];
  circle(range(14, 21), dC, 1.6, 35, 325, "xy", p);
  p[26] = [-1.6, 0.2, 0];
  for (let i = 27; i <= 31; i++) {
    p[i] = [-0.6, -0.8 - (i - 27), 0];
    p[70 - i] = [0.6, -0.8 - (i - 27), 0];
  }
  const aC: Vec3 = [0, -6.9, 0];
  circle(range(32, 38), aC, 1.7, 125, 415, "xy", p);
  const v: Vec3[] = [
    [1.4, -0.6, 0],
    [2.2, -0.9, 0],
    [3.0, -0.6, 0],
    [3.3, 0.0, 0],
    [2.9, 0.5, 0],
  ];
  v.forEach((q, k) => (p[44 + k] = q));
  for (let i = 49; i <= 53; i++) {
    p[i] = [2.8 + (i - 49), 1.0, 0];
    p[114 - i] = [2.8 + (i - 49), 2.2, 0];
  }
  const tC: Vec3 = [8.9, 1.6, 0];
  circle(range(54, 60), tC, 1.6, 230, 490, "xy", p);
  return {
    p,
    dir: directions(p, [
      { ids: range(14, 21), c: dC },
      { ids: range(32, 38), c: aC, out: true },
      { ids: range(54, 60), c: tC },
    ]),
  };
}

/** the L: acceptor stem + T arm along +x (amino acid at the far end), D arm + anticodon arm down (−y); the two strands
 *  of each stem side by side in z */
function lShape(): Layout {
  const p: Vec3[] = [];
  for (let i = 1; i <= 7; i++) {
    p[i] = [10 - (i - 1), 0, -0.6];
    p[73 - i] = [10 - (i - 1), 0, 0.6];
  }
  [
    [11, 0.3, 0.6],
    [12, 0.7, 0.5],
    [12.8, 1.1, 0.3],
    [13.5, 1.5, 0.1],
  ].forEach((q, k) => (p[73 + k] = q as Vec3));
  for (let i = 49; i <= 53; i++) {
    p[i] = [3 - (i - 49), 0, -0.6];
    p[114 - i] = [3 - (i - 49), 0, 0.6];
  }
  const tC: Vec3 = [-3.2, 0.7, 0];
  circle(range(54, 60), tC, 1.3, -30, 290, "xy", p);
  p[8] = [1.5, -1.5, -0.4];
  p[9] = [-0.6, -3.0, 0.2];
  for (let i = 10; i <= 13; i++) {
    p[i] = [-2, -4.4 + (i - 10), 0.6];
    p[35 - i] = [-2, -4.4 + (i - 10), -0.6];
  }
  const dC: Vec3 = [-1.8, -0.2, 0];
  circle(range(14, 21), dC, 1.4, 300, 600, "zy", p);
  p[26] = [-2, -4.9, -0.6];
  for (let i = 27; i <= 31; i++) {
    p[i] = [-2, -5.4 - (i - 27), -0.6];
    p[70 - i] = [-2, -5.4 - (i - 27), 0.6];
  }
  const aC: Vec3 = [-2, -11.0, 0];
  circle(range(32, 38), aC, 1.5, 135, 405, "zy", p);
  const v: Vec3[] = [
    [-1.0, -4.6, 1.2],
    [0, -3.6, 1.4],
    [1.0, -2.6, 1.2],
    [2.0, -1.6, 0.6],
    [2.6, -0.8, 0],
  ];
  v.forEach((q, k) => (p[44 + k] = q));
  // mirrored in z (the strands' sides swap): placed in the ribosome with its long arm going back, the anticodon then
  // reads 3′→5′ from left to right under the codon
  for (let i = 1; i <= N_TRNA; i++) p[i] = [p[i][0], p[i][1], -p[i][2]];
  return {
    p,
    dir: directions(p, [
      { ids: range(14, 21), c: [dC[0], dC[1], -dC[2]] },
      { ids: range(32, 38), c: [aC[0], aC[1], -aC[2]], out: true },
      { ids: range(54, 60), c: [tC[0], tC[1], -tC[2]] },
    ]),
  };
}

export const CLOVER = cloverleaf();
export const ELL = lShape();

/** where the amino acid sits (beyond the 3′ end A76) in the L */
export const L_AA_SITE: Vec3 = [14.4, 2.0, 0];
/** the anticodon's middle base tip in the L (it meets the codon) */
export const L_ANTICODON_TIP: Vec3 = (() => {
  const b = ELL.p[35];
  const d = ELL.dir[35];
  return [b[0] + d[0] * 1.6, b[1] + d[1] * 1.6, b[2] + d[2] * 1.6];
})();
