import type { Phase } from "../../core/lesson";

// The genetic code: the lesson's time line (seconds at ×1). As in the course: the message of the mRNA is written with
// four letters and proteins with twenty amino acids, so one letter or two are not enough and a codon is three letters
// (4³ = 64); the 64 codons make the code table; the mRNA is read from the start codon AUG, three by three, without gaps
// and without overlap, each codon giving its amino acid; a stop codon gives none; several codons can give the same
// amino acid.

export const DURATION = 80;

export const PHASES: Phase[] = [
  {
    id: "count",
    start: 0,
    end: 15,
    name: { en: "Four letters for twenty amino acids", fr: "Quatre lettres pour vingt acides aminés", ar: "أربعة أحرف لعشرين حمضا أمينيا" },
    short: { en: "Why 3", fr: "Pourquoi 3", ar: "لماذا 3" },
    steps: [
      { id: "one", start: 0, end: 5, name: { en: "One letter", fr: "Une lettre", ar: "حرف واحد" } },
      { id: "two", start: 5, end: 10, name: { en: "Two letters", fr: "Deux lettres", ar: "حرفان" } },
      { id: "three", start: 10, end: 15, name: { en: "Three letters: the codon", fr: "Trois lettres : le codon", ar: "ثلاثة أحرف: الرامزة" } },
    ],
  },
  {
    id: "table",
    start: 15,
    end: 25,
    name: { en: "The genetic code table", fr: "Le tableau du code génétique", ar: "جدول الشفرة الوراثية" },
    short: { en: "Table", fr: "Tableau", ar: "الجدول" },
  },
  {
    id: "read",
    start: 25,
    end: 56,
    name: { en: "Reading the mRNA", fr: "Lecture de l'ARNm", ar: "قراءة الـARNm" },
    short: { en: "Reading", fr: "Lecture", ar: "القراءة" },
    steps: [
      { id: "start", start: 25, end: 31, name: { en: "The start codon AUG", fr: "Le codon d'initiation AUG", ar: "رامزة البدء AUG" } },
      { id: "codons", start: 31, end: 56, name: { en: "Codon by codon", fr: "Codon par codon", ar: "رامزة برامزة" } },
    ],
  },
  {
    id: "stop",
    start: 56,
    end: 64,
    name: { en: "A stop codon: no amino acid", fr: "Un codon stop : aucun acide aminé", ar: "رامزة توقف: لا حمض أميني" },
    short: { en: "Stop", fr: "Stop", ar: "التوقف" },
  },
  {
    id: "redund",
    start: 64,
    end: 80,
    name: { en: "Several codons for one amino acid", fr: "Plusieurs codons pour un acide aminé", ar: "عدة رامزات لحمض أميني واحد" },
    short: { en: "Redundancy", fr: "Redondance", ar: "الانحلال" },
  },
];
