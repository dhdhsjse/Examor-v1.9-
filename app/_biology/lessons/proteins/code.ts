// The genetic code (the standard table: 64 codons → 20 amino acids and 3 stop codons) and the amino acids' names.

import type { Tx } from "../../core/lesson";

export type AA =
  | "Ala" | "Arg" | "Asn" | "Asp" | "Cys" | "Gln" | "Glu" | "Gly" | "His" | "Ile"
  | "Leu" | "Lys" | "Met" | "Phe" | "Pro" | "Ser" | "Thr" | "Trp" | "Tyr" | "Val";

const TABLE: Record<string, AA | "Stop"> = {};
// rows: first base; columns: second base; the four third bases U C A G in each cell
const ROWS: Record<string, string> = {
  U: "Phe Phe Leu Leu|Ser Ser Ser Ser|Tyr Tyr Stop Stop|Cys Cys Stop Trp",
  C: "Leu Leu Leu Leu|Pro Pro Pro Pro|His His Gln Gln|Arg Arg Arg Arg",
  A: "Ile Ile Ile Met|Thr Thr Thr Thr|Asn Asn Lys Lys|Ser Ser Arg Arg",
  G: "Val Val Val Val|Ala Ala Ala Ala|Asp Asp Glu Glu|Gly Gly Gly Gly",
};
const B = "UCAG";
for (const first of B) {
  ROWS[first].split("|").forEach((cell, i) =>
    cell.split(" ").forEach((aa, j) => {
      TABLE[first + B[i] + B[j]] = aa as AA | "Stop";
    }),
  );
}

/** the amino acid a codon codes for (or "Stop") */
export const translate = (codon: string): AA | "Stop" => TABLE[codon];

export const STOP_CODONS = ["UAA", "UAG", "UGA"];
export const START_CODON = "AUG";

/** the anticodon pairing with a codon, written 3′→5′ under it (so each letter faces its codon letter) */
export function anticodonUnder(codon: string): string {
  const p: Record<string, string> = { A: "U", U: "A", G: "C", C: "G" };
  return codon
    .split("")
    .map((b) => p[b])
    .join("");
}

export const AA_NAME: Record<AA, Tx> = {
  Ala: { en: "Alanine", fr: "Alanine", ar: "ألانين" },
  Arg: { en: "Arginine", fr: "Arginine", ar: "أرجينين" },
  Asn: { en: "Asparagine", fr: "Asparagine", ar: "أسباراجين" },
  Asp: { en: "Aspartic acid", fr: "Acide aspartique", ar: "حمض الأسبارتيك" },
  Cys: { en: "Cysteine", fr: "Cystéine", ar: "سيستئين" },
  Gln: { en: "Glutamine", fr: "Glutamine", ar: "غلوتامين" },
  Glu: { en: "Glutamic acid", fr: "Acide glutamique", ar: "حمض الغلوتاميك" },
  Gly: { en: "Glycine", fr: "Glycine", ar: "غليسين" },
  His: { en: "Histidine", fr: "Histidine", ar: "هيستيدين" },
  Ile: { en: "Isoleucine", fr: "Isoleucine", ar: "إيزولوسين" },
  Leu: { en: "Leucine", fr: "Leucine", ar: "لوسين" },
  Lys: { en: "Lysine", fr: "Lysine", ar: "ليزين" },
  Met: { en: "Methionine", fr: "Méthionine", ar: "ميثيونين" },
  Phe: { en: "Phenylalanine", fr: "Phénylalanine", ar: "فينيل ألانين" },
  Pro: { en: "Proline", fr: "Proline", ar: "برولين" },
  Ser: { en: "Serine", fr: "Sérine", ar: "سيرين" },
  Thr: { en: "Threonine", fr: "Thréonine", ar: "ثريونين" },
  Trp: { en: "Tryptophan", fr: "Tryptophane", ar: "تريبتوفان" },
  Tyr: { en: "Tyrosine", fr: "Tyrosine", ar: "تيروزين" },
  Val: { en: "Valine", fr: "Valine", ar: "فالين" },
};

/** a colour per kind of amino acid: non-polar, polar, acidic, basic (so the chain reads at a glance) */
const KIND: Record<AA, "np" | "p" | "ac" | "ba"> = {
  Ala: "np", Val: "np", Leu: "np", Ile: "np", Met: "np", Phe: "np", Trp: "np", Pro: "np", Gly: "np",
  Ser: "p", Thr: "p", Cys: "p", Tyr: "p", Asn: "p", Gln: "p",
  Asp: "ac", Glu: "ac",
  Lys: "ba", Arg: "ba", His: "ba",
};
const KIND_COLOR = { np: "#30d158", p: "#64d2ff", ac: "#ff453a", ba: "#bf5af2" } as const;
export const aaColor = (a: AA) => KIND_COLOR[KIND[a]];
