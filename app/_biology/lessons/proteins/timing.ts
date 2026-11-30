import type { Phase } from "../../core/lesson";

// Protein synthesis: the lesson's time line (seconds at ×1). One gene is transcribed in the nucleus, its mRNA goes out
// through the pores, ribosomes take it (initiation), lengthen the peptide chain codon by codon (elongation, several
// ribosomes on one mRNA: a polysome), stop at the stop codon (termination), and the chain folds into a protein.

export const T = {
  tx: [0, 40],
  exit: [40, 55],
  init: [55, 70],
  elong: [70, 125],
  term: [125, 135],
  fold: [135, 150],
} as const;

export const DURATION = 150;

export const PHASES: Phase[] = [
  {
    id: "tx",
    start: 0,
    end: 40,
    name: { en: "Transcription", fr: "Transcription", ar: "الاستنساخ" },
    // the three steps of transcription (times set in tx.ts)
    steps: [
      { id: "tx-init", start: 0, end: 7, name: { en: "Initiation", fr: "Initiation", ar: "الانطلاق" } },
      { id: "tx-elong", start: 7, end: 31, name: { en: "Elongation", fr: "Élongation", ar: "الاستطالة" } },
      { id: "tx-term", start: 31, end: 40, name: { en: "Termination", fr: "Terminaison", ar: "النهاية" } },
    ],
  },
  {
    id: "exit",
    start: 40,
    end: 55,
    name: { en: "mRNA leaves the nucleus", fr: "L'ARNm quitte le noyau", ar: "خروج الـARNm من النواة" },
    short: { en: "mRNA out", fr: "Sortie", ar: "الخروج" },
  },
  {
    id: "init",
    start: 55,
    end: 70,
    name: { en: "Initiation", fr: "Initiation", ar: "مرحلة البداية" },
    short: { en: "Initiation", fr: "Initiation", ar: "البداية" },
  },
  {
    id: "elong",
    start: 70,
    end: 125,
    name: { en: "Elongation", fr: "Élongation", ar: "مرحلة الاستطالة" },
    short: { en: "Elongation", fr: "Élongation", ar: "الاستطالة" },
  },
  {
    id: "term",
    start: 125,
    end: 135,
    name: { en: "Termination", fr: "Terminaison", ar: "مرحلة النهاية" },
    short: { en: "End", fr: "Fin", ar: "النهاية" },
  },
  {
    id: "fold",
    start: 135,
    end: 150,
    name: { en: "Folding into a 3D protein", fr: "Repliement de la protéine", ar: "اكتساب البنية الفراغية" },
    short: { en: "Folding", fr: "Repliement", ar: "البنية الفراغية" },
  },
];
