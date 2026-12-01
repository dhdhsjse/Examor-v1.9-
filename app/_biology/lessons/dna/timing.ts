import type { Phase } from "../../core/lesson";
import { ramp } from "../../core/math";

// The structural unity of DNA (2AS): the lesson's time line (seconds at ×1). As in the program: the genetic material is
// stained in the nucleus of every cell (and in the bacterium); nuclei treated with ADNase no longer stain (what is
// stained is DNA); a chromosome treated with protease leaves a long DNA thread (DNA + proteins); a burst bacterium lets
// out its DNA, 1.5 mm long. Hydrolysis cuts DNA into nucleotides, then into phosphoric acid, deoxyribose and four bases;
// Chargaff finds A = T and G = C in every species; Rosalind Franklin's X-ray picture shows a helix; Watson and Crick's
// model: a double helix of two strands joined by their bases, A–T and G–C.

export const PHASES: Phase[] = [
  {
    id: "stain",
    start: 0,
    end: 18,
    name: { en: "Staining the genetic material", fr: "Coloration du matériel génétique", ar: "تلوين المادة الوراثية" },
    short: { en: "Staining", fr: "Coloration", ar: "التلوين" },
  },
  {
    id: "adnase",
    start: 18,
    end: 32,
    name: { en: "Nuclei treated with ADNase", fr: "Noyaux traités par l'ADNase", ar: "معالجة الأنوية بإنزيم ADNase" },
    short: { en: "ADNase", fr: "ADNase", ar: "ADNase" },
  },
  {
    id: "protease",
    start: 32,
    end: 48,
    name: { en: "A chromosome treated with protease", fr: "Un chromosome traité par une protéase", ar: "صبغي معالج بإنزيم البروتياز" },
    short: { en: "Protease", fr: "Protéase", ar: "البروتياز" },
  },
  {
    id: "burst",
    start: 48,
    end: 64,
    name: { en: "The DNA of a burst bacterium", fr: "L'ADN d'une bactérie éclatée", ar: "الـADN لبكتيريا مفجرة" },
    short: { en: "Bacterium", fr: "Bactérie", ar: "البكتيريا" },
  },
  {
    id: "hydrolysis",
    start: 64,
    end: 86,
    name: { en: "Hydrolysis of DNA: partial, then total", fr: "Hydrolyse de l'ADN : partielle, puis totale", ar: "إماهة الـADN: جزئية ثم كلية" },
    short: { en: "Hydrolysis", fr: "Hydrolyse", ar: "الإماهة" },
    steps: [
      { id: "partial", start: 64, end: 75, name: { en: "Partial hydrolysis: nucleotides", fr: "Hydrolyse partielle : des nucléotides", ar: "الإماهة الجزئية: نكليوتيدات" } },
      {
        id: "total",
        start: 75,
        end: 86,
        name: { en: "Total hydrolysis: phosphoric acid, deoxyribose, four bases", fr: "Hydrolyse totale : acide phosphorique, désoxyribose, quatre bases", ar: "الإماهة الكلية: حمض الفوسفور، سكر الريبوز منقوص الأكسجين، أربع قواعد" },
      },
    ],
  },
  {
    id: "chargaff",
    start: 86,
    end: 100,
    name: { en: "Chargaff's results: A = T and G = C", fr: "Les résultats de Chargaff : A = T et G = C", ar: "نتائج شارغاف: A = T و G = C" },
    short: { en: "Chargaff", fr: "Chargaff", ar: "شارغاف" },
  },
  {
    id: "franklin",
    start: 100,
    end: 116,
    name: { en: "Rosalind Franklin's X-ray picture", fr: "Le cliché aux rayons X de Rosalind Franklin", ar: "صورة روزاليند فرانكلين بالأشعة السينية" },
    short: { en: "Franklin", fr: "Franklin", ar: "فرانكلين" },
  },
  {
    id: "helix",
    start: 116,
    end: 140,
    name: { en: "The double helix (Watson and Crick)", fr: "La double hélice (Watson et Crick)", ar: "اللولب المضاعف (واطسون وكريك)" },
    short: { en: "Double helix", fr: "Double hélice", ar: "اللولب المضاعف" },
  },
  {
    id: "transgenesis",
    start: 140,
    end: 172,
    name: { en: "Transgenesis: the giant mouse", fr: "Transgenèse : la souris géante", ar: "التحويل الوراثي: الفأر العملاق" },
    short: { en: "Transgenesis", fr: "Transgenèse", ar: "التحويل الوراثي" },
    steps: [
      { id: "gene", start: 140, end: 148, name: { en: "The rat's growth-hormone gene is cut out", fr: "Le gène de l'hormone de croissance du rat est découpé", ar: "اقتطاع مورثة هرمون النمو من الجرذ" } },
      { id: "inject", start: 148, end: 156, name: { en: "Injected into a fertilised mouse egg", fr: "Injecté dans un œuf fécondé de souris", ar: "حقنها في بيضة ملقحة للفأر" } },
      { id: "grow", start: 156, end: 172, name: { en: "The mouse grows twice as big", fr: "La souris devient deux fois plus grande", ar: "الفأر ينمو ضعف حجمه العادي" } },
    ],
  },
];

/** where each phase happens (while the lesson plays, the view goes there) */
export const PHASE_LEVEL: Record<string, string> = {
  stain: "cells",
  adnase: "cells",
  protease: "chromosome",
  burst: "burst",
  hydrolysis: "analysis",
  chargaff: "analysis",
  franklin: "xray",
  helix: "helix",
  transgenesis: "mouse",
};

/** transgenesis: the rat, its DNA, the gene cut out and carried to the pipette; the injection; the two mice growing */
export const T_RAT: [number, number] = [140.5, 142];
export const T_DNA: [number, number] = [141.5, 143.5];
export const T_CUT: [number, number] = [144, 145.5];
export const T_LOAD: [number, number] = [145.5, 147.8];
export const T_EGG: [number, number] = [148, 149.2];
export const T_NEEDLE_IN: [number, number] = [149.2, 151];
export const T_GENE_IN: [number, number] = [151, 153];
export const T_NEEDLE_OUT: [number, number] = [153.5, 155];
export const T_BORN: [number, number] = [156.5, 158.5];
export const T_GROW: [number, number] = [159, 168];

/** the DNA piece taken apart: its two strands (12 nucleotides each, the second the first's partner) */
export const STRAND1 = "ATGGCATTACGA";
export const STRAND2 = STRAND1.split("")
  .map((b) => ({ A: "T", T: "A", G: "C", C: "G" })[b]!)
  .join("");

/** the piece shown, then its links cut (partial), then each nucleotide cut in three (total) */
export const T_PIECE: [number, number] = [64.5, 66.5];
export const T_PARTIAL: [number, number] = [67, 73.5];
export const T_TOTAL: [number, number] = [76, 83.5];
/** X-ray: the set-up comes in, the beam, the spots building up, then the helix that explains them */
export const T_RIG: [number, number] = [100.5, 102];
export const T_BEAM: [number, number] = [102, 103];
export const T_SPOTS: [number, number] = [103, 110];
export const T_HELIX_HINT: [number, number] = [110.5, 113];
/** the double helix: a flat ladder, twisting, then named */
export const T_LADDER: [number, number] = [116.5, 118.5];
export const T_TWIST: [number, number] = [119.5, 126];

export const DURATION = PHASES[PHASES.length - 1].end;

/** the stain reaching the genetic material (Feulgen: DNA red-violet) */
export const T_STAIN: [number, number] = [2.5, 8];
/** ADNase going in, then what was stained losing its colour */
export const T_ADNASE_IN: [number, number] = [19, 23];
export const T_ADNASE_EAT: [number, number] = [22.5, 28];
/** the protease going in, the proteins taken away, the DNA thread coming loose */
export const T_PROTEASE_IN: [number, number] = [33, 36];
export const T_PROTEINS_GONE: [number, number] = [35.5, 40.5];
export const T_UNWIND: [number, number] = [39, 46.5];
/** the bacterium bursting, its DNA spreading out */
export const T_BURST: [number, number] = [50, 51.5];
export const T_SPREAD: [number, number] = [50.5, 61];

/** how coloured the genetic material is at time t (0 … 1): stained, then its DNA taken by ADNase */
export const stainedAt = (t: number) => ramp(t, T_STAIN[0], T_STAIN[1]) * (1 - ramp(t, T_ADNASE_EAT[0], T_ADNASE_EAT[1]));
