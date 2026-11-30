// Nucleotides atom by atom (units: Å), for the Nucleotide level and the small models. Heavy atoms only (C, N, O, P),
// plus the hydrogen that tells ribose from deoxyribose at carbon 2′.
//
// A base pair lies in one plane: the template's base on the left, its partner on the right, their pairing edges facing.
// Purines (A, G: two rings) and pyrimidines (C, T, U: one ring) are drawn from regular rings; the pairs line up as in
// Watson–Crick pairing: A–T / A–U by 2 hydrogen bonds (N6···O4, N1···N3), G–C by 3 (O6···N4, N1···N3, N2···O2).
// Each nucleotide = phosphate + sugar (ribose in RNA, deoxyribose in DNA) + base.

import type { Vec3 } from "../../core/lesson";
import { type Base, isPurine } from "./tx";

export type Elem = "C" | "N" | "O" | "P" | "H" | "S";
/** what an atom belongs to: an element of the lesson (phosphate, ribose, deoxyribose, adenine…) */
export type Part = "phosphate" | "ribose" | "deoxyribose" | "adenine" | "guanine" | "cytosine" | "thymine" | "uracil";

export interface Atom {
  el: Elem;
  p: Vec3;
  part: Part;
}
export interface Bond {
  a: number;
  b: number;
}
export interface Nucleotide {
  atoms: Atom[];
  bonds: Bond[];
  /** atoms that matter for joining and pairing (indices) */
  at: { P: number; O3: number; OP3: number; c1: number; pair: number[] };
}

export const BASE_PART: Record<Base, Part> = { A: "adenine", G: "guanine", C: "cytosine", T: "thymine", U: "uracil" };

type V2 = [number, number];
const RING = 1.39;
const dir = (deg: number): V2 => [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
const add = (a: V2, b: V2, k = 1): V2 => [a[0] + b[0] * k, a[1] + b[1] * k];
const sub = (a: V2, b: V2): V2 => [a[0] - b[0], a[1] - b[1]];
const norm = (a: V2): V2 => {
  const l = Math.hypot(a[0], a[1]) || 1;
  return [a[0] / l, a[1] / l];
};

interface Base2D {
  atoms: { el: Elem; p: V2; name: string }[];
  bonds: [string, string][];
  /** the atom bonded to the sugar's C1′, and where C1′ goes */
  glyco: string;
  c1: V2;
  /** pairing atoms, in the order matched across a pair: N1/N3, the 6/4 substituent, then N2/O2 (G–C only) */
  pair: string[];
}

/** a base in the pair's plane, as the right-hand partner faces it (pyrimidine at +2.84, pairing edge toward −u) or the
 *  left-hand one (purine at −2.84, pairing edge toward +u); `mirror` puts it on the other side */
function base2D(b: Base, mirror: boolean): Base2D {
  const atoms: Base2D["atoms"] = [];
  const bonds: [string, string][] = [];
  const put = (name: string, el: Elem, p: V2) => atoms.push({ name, el, p: mirror ? [-p[0], p[1]] : p });
  const find = (name: string) => {
    const a = atoms.find((x) => x.name === name)!;
    return (mirror ? [-a.p[0], a.p[1]] : a.p) as V2;
  };
  if (isPurine(b)) {
    const c: V2 = [-2.84, 0];
    const six: [string, Elem, number][] = [
      ["N1", "N", 0],
      ["C2", "C", 300],
      ["N3", "N", 240],
      ["C4", "C", 180],
      ["C5", "C", 120],
      ["C6", "C", 60],
    ];
    for (const [n, el, a] of six) put(n, el, add(c, dir(a), RING));
    for (let i = 0; i < 6; i++) bonds.push([six[i][0], six[(i + 1) % 6][0]]);
    // the five-membered ring on the C4–C5 edge, away from the six
    const c4 = find("C4");
    const c5 = find("C5");
    const mid: V2 = [(c4[0] + c5[0]) / 2, (c4[1] + c5[1]) / 2];
    const out = norm(sub(mid, c));
    const pc = add(mid, out, RING / (2 * Math.tan(Math.PI / 5)));
    const R5 = RING / (2 * Math.sin(Math.PI / 5));
    const a4 = Math.atan2(c4[1] - pc[1], c4[0] - pc[0]);
    const a5 = Math.atan2(c5[1] - pc[1], c5[0] - pc[0]);
    let step = a5 - a4;
    if (step > Math.PI) step -= Math.PI * 2;
    if (step < -Math.PI) step += Math.PI * 2;
    const at = (k: number): V2 => [pc[0] + R5 * Math.cos(a5 + step * k), pc[1] + R5 * Math.sin(a5 + step * k)];
    put("N7", "N", at(1));
    put("C8", "C", at(2));
    put("N9", "N", at(3));
    bonds.push(["C5", "N7"], ["N7", "C8"], ["C8", "N9"], ["N9", "C4"]);
    const sub6: V2 = add(find("C6"), dir(60), b === "A" ? 1.34 : 1.23);
    put(b === "A" ? "N6" : "O6", b === "A" ? "N" : "O", sub6);
    bonds.push(["C6", b === "A" ? "N6" : "O6"]);
    if (b === "G") {
      put("N2", "N", add(find("C2"), dir(300), 1.34));
      bonds.push(["C2", "N2"]);
    }
    const n9 = find("N9");
    const c1 = add(n9, norm(sub(n9, pc)), 1.47);
    return {
      atoms,
      bonds,
      glyco: "N9",
      c1: mirror ? [-c1[0], c1[1]] : c1,
      pair: b === "A" ? ["N1", "N6"] : ["N1", "O6", "N2"],
    };
  }
  const c: V2 = [2.84, 0];
  const six: [string, Elem, number][] = [
    ["N3", "N", 180],
    ["C4", "C", 120],
    ["C5", "C", 60],
    ["C6", "C", 0],
    ["N1", "N", 300],
    ["C2", "C", 240],
  ];
  for (const [n, el, a] of six) put(n, el, add(c, dir(a), RING));
  for (let i = 0; i < 6; i++) bonds.push([six[i][0], six[(i + 1) % 6][0]]);
  put("O2", "O", add(find("C2"), dir(240), 1.23));
  bonds.push(["C2", "O2"]);
  const four = b === "C" ? "N4" : "O4";
  put(four, b === "C" ? "N" : "O", add(find("C4"), dir(120), b === "C" ? 1.34 : 1.23));
  bonds.push(["C4", four]);
  if (b === "T") {
    put("C7", "C", add(find("C5"), dir(60), 1.5));
    bonds.push(["C5", "C7"]);
  }
  const n1 = find("N1");
  const c1 = add(n1, dir(300), 1.47);
  return { atoms, bonds, glyco: "N1", c1: mirror ? [-c1[0], c1[1]] : c1, pair: b === "C" ? ["N3", "N4", "O2"] : ["N3", "O4"] };
}

/** the base pairs' planes lean this much from flat (toward the viewer): drawn like the textbook ladders, still 3D */
export const TILT = (65 * Math.PI) / 180;
/** the rise from one pair to the next along the strands (stretched from 3.4 Å so the ladder reads) */
export const RISE = 6.4;

const W: Vec3 = [0, Math.sin(TILT), Math.cos(TILT)];
const NB: Vec3 = [0, -Math.cos(TILT), Math.sin(TILT)];
const to3 = (p: V2): Vec3 => [p[0], p[1] * W[1], p[1] * W[2]];
const v = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const nrm = (a: Vec3): Vec3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const mix = (a: Vec3, ka: number, b: Vec3, kb: number): Vec3 => nrm([a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb]);

const cache = new Map<string, Nucleotide>();

/**
 * One nucleotide of a pair row, the row's centre at the origin. `side`: "left" for the template strand (its 5′ end is
 * down), "right" for the strand pairing with it (mRNA or the non-template DNA strand, 5′ end up). `free`: a ribonucleotide
 * not yet joined, its phosphate still has a third oxygen (–OH) where the bond to the chain will be.
 */
export function nucleotide(b: Base, sugar: "ribose" | "deoxyribose", side: "left" | "right"): Nucleotide {
  const key = `${b}|${sugar}|${side}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const purine = isPurine(b);
  const mirror = (purine && side === "right") || (!purine && side === "left");
  const b2 = base2D(b, mirror);
  const part = BASE_PART[b];
  const atoms: Atom[] = [];
  const idx = new Map<string, number>();
  const put = (name: string, el: Elem, p: Vec3, pt: Part) => {
    idx.set(name, atoms.length);
    atoms.push({ el, p, part: pt });
  };
  for (const a of b2.atoms) put(a.name, a.el, to3(a.p), part);
  const bonds: Bond[] = b2.bonds.map(([x, y]) => ({ a: idx.get(x)!, b: idx.get(y)! }));

  // the sugar: a five-membered ring standing out from the base, toward the strand's 5′ end
  const c1 = to3(b2.c1);
  const outFlat = nrm([b2.c1[0], 0, 0]);
  const up: Vec3 = side === "left" ? [0, -1, 0] : [0, 1, 0];
  const R5 = 1.22;
  const ring = (deg: number, c: Vec3): Vec3 => {
    const r = (deg * Math.PI) / 180;
    return v(v(c, outFlat, R5 * Math.cos(r)), up, R5 * Math.sin(r));
  };
  const s0 = (200 * Math.PI) / 180;
  const centre = v(v(c1, outFlat, -R5 * Math.cos(s0)), up, -R5 * Math.sin(s0));
  const sp = sugar;
  put("C1'", "C", c1, sp);
  put("C2'", "C", ring(272, centre), sp);
  put("C3'", "C", ring(344, centre), sp);
  put("C4'", "C", ring(56, centre), sp);
  put("O4'", "O", ring(128, centre), sp);
  const radial = (name: string) => nrm(v(atoms[idx.get(name)!].p, centre, -1));
  if (sugar === "ribose") {
    const o2 = v(atoms[idx.get("C2'")!].p, radial("C2'"), 1.43);
    put("O2'", "O", o2, sp);
    put("H2'", "H", v(o2, mix(radial("C2'"), 1, outFlat, 0.8), 0.96), sp);
  } else {
    put("H2'", "H", v(atoms[idx.get("C2'")!].p, radial("C2'"), 1.09), sp);
  }
  put("O3'", "O", v(atoms[idx.get("C3'")!].p, radial("C3'"), 1.43), sp);
  const c5 = v(atoms[idx.get("C4'")!].p, mix(outFlat, 0.35, up, 0.94), 1.52);
  put("C5'", "C", c5, sp);
  const o5 = v(c5, mix(outFlat, -0.25, up, 0.97), 1.43);
  put("O5'", "O", o5, sp);
  // the phosphate on carbon 5′ (H3PO4 joined to the sugar)
  const P = v(o5, mix(outFlat, 0.2, up, 0.98), 1.6);
  put("P", "P", P, "phosphate");
  put("OP1", "O", v(P, mix(outFlat, 0.5, NB, 0.85), 1.48), "phosphate");
  put("OP2", "O", v(P, mix(outFlat, 0.5, NB, -0.85), 1.48), "phosphate");
  put("OP3", "O", v(P, mix(outFlat, -0.1, up, 1), 1.5), "phosphate");
  for (const [x, y] of [
    [b2.glyco, "C1'"],
    ["C1'", "C2'"],
    ["C2'", "C3'"],
    ["C3'", "C4'"],
    ["C4'", "O4'"],
    ["O4'", "C1'"],
    [sugar === "ribose" ? "O2'" : "C2'", "H2'"],
    ["C3'", "O3'"],
    ["C4'", "C5'"],
    ["C5'", "O5'"],
    ["O5'", "P"],
    ["P", "OP1"],
    ["P", "OP2"],
    ["P", "OP3"],
  ]) {
    bonds.push({ a: idx.get(x)!, b: idx.get(y)! });
  }
  if (sugar === "ribose") bonds.push({ a: idx.get("C2'")!, b: idx.get("O2'")! });
  const out: Nucleotide = {
    atoms,
    bonds,
    at: {
      P: idx.get("P")!,
      O3: idx.get("O3'")!,
      OP3: idx.get("OP3")!,
      c1: idx.get("C1'")!,
      pair: b2.pair.map((n) => idx.get(n)!),
    },
  };
  cache.set(key, out);
  return out;
}

/** how many hydrogen bonds hold two bases together (0 when they do not pair) */
export function hBonds(left: Base, right: Base): number {
  const ok =
    (left === "A" && (right === "T" || right === "U")) ||
    ((left === "T" || left === "U") && right === "A") ||
    (left === "G" && right === "C") ||
    (left === "C" && right === "G");
  if (!ok) return 0;
  return left === "G" || left === "C" ? 3 : 2;
}

/** the atoms' colours on black (carbon takes the colour of its part, so the parts read at a glance) */
export const ATOM_COLOR: Record<Exclude<Elem, "C">, string> = { N: "#5e9cff", O: "#ff453a", P: "#ff9f0a", H: "#f2f2f7", S: "#ffd60a" };
export const ATOM_RADIUS: Record<Elem, number> = { C: 0.36, N: 0.35, O: 0.35, P: 0.5, H: 0.22, S: 0.5 };
