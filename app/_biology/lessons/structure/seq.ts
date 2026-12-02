// Structure and function of proteins: the chains, as their real sequences (one letter per amino acid), and the course's
// classes of amino acids (acidic, basic, neutral). The β chain of hemoglobin is the protein made from the HBB gene of the
// protein synthesis lesson (its first methionine taken off).

import type { AA } from "../proteins/code";

/** one letter → three letters */
export const AA1: Record<string, AA> = {
  A: "Ala", R: "Arg", N: "Asn", D: "Asp", C: "Cys", Q: "Gln", E: "Glu", G: "Gly", H: "His", I: "Ile",
  L: "Leu", K: "Lys", M: "Met", F: "Phe", P: "Pro", S: "Ser", T: "Thr", W: "Trp", Y: "Tyr", V: "Val",
};

/** hemoglobin's β chain (146) and α chain (141) */
export const BETA =
  "VHLTPEEKSAVTALWGKVNVDEVGGEALGRLLVVYPWTQRFFESFGDLSTPDAVMGNPKVKAHGKKVLGAFSDGLAHLDNLKGTFATLSELHCDKLHVDPENFRLLGNVLVCVLAHHFGKEFTPPVQAAYQKVVAGVANALAHKYH";
export const ALPHA =
  "VLSPADKTNVKAAWGKVGAHAGEYGAEALERMFLSFPTTKTYFPHFDLSHGSAQVKGHGKKVADALTNAVAHVDDMPNALSALSDLHAHKLRVDPVNFKLLSHCLLVTLAAHLPAEFTPAVHASLDKFLASVSTVLTSKYR";
/** insulin's two chains, held by disulfide bridges: A6–A11 (inside A), A7–B7 and A20–B19 (between the chains) */
export const INSULIN_A = "GIVEQCCTSICSLYQLENYCN";
export const INSULIN_B = "FVNQHLCGSHLVEALYLVCGERGFFYTPKT";
/** human glucagon: one chain of 29 amino acids, made by the α cells of the islets of Langerhans */
export const GLUCAGON = "HSQGTFTSDYSKYLDSRRAQDFVQWLMNT";
export const DISULFIDES: [string, string][] = [
  ["A6", "A11"],
  ["A7", "B7"],
  ["A20", "B19"],
];

/** the α helices of each globin chain (first and last amino acid, numbered from 1) */
export const BETA_HELICES: [number, number][] = [
  [5, 17],
  [20, 34],
  [35, 41],
  [50, 56],
  [57, 76],
  [85, 93],
  [99, 117],
  [123, 142],
];
export const ALPHA_HELICES: [number, number][] = [
  [3, 18],
  [20, 35],
  [36, 42],
  [52, 71],
  [80, 88],
  [94, 112],
  [118, 138],
];

export type Kind = "acidic" | "basic" | "neutral";
/** the course's three classes: acidic (Asp, Glu), basic (Lys, Arg, His), neutral (the others) */
export const kindOf = (a: AA): Kind => (a === "Asp" || a === "Glu" ? "acidic" : a === "Lys" || a === "Arg" || a === "His" ? "basic" : "neutral");
export const KIND_COLOR: Record<Kind, string> = { acidic: "#ff453a", basic: "#bf5af2", neutral: "#30d158" };

/** which helix residue i (0-based) belongs to, or −1 */
export function helixOf(helices: [number, number][], i: number): number {
  return helices.findIndex(([a, b]) => i + 1 >= a && i + 1 <= b);
}
