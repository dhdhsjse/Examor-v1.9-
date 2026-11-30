import type { Phase } from "../../core/lesson";

// Amino-acid activation: the lesson's time line (seconds at ×1). As in the course: the amino acid and ATP settle on their
// sites on the activating enzyme; using ATP's energy the enzyme joins the amino acid to AMP and lets the pyrophosphate go
// (P–P, then two phosphates); the tRNA of that amino acid settles on its site; the amino acid is bonded to the tRNA's
// end and AMP leaves; the enzyme lets the amino acid–tRNA complex go.

export const DURATION = 60;

/** the moments of one enzyme's work (its own time: the lesson's, minus its lag) */
export const K = {
  aaIn: [1, 6],
  atpIn: [3.5, 9.5],
  bondAmp: [14, 17],
  ppOff: [17, 20.5],
  ppSplit: [20.5, 23],
  trnaIn: [24.5, 31],
  transfer: [38, 42],
  ampOff: [42, 46],
  release: [49, 56],
} as const;

export const PHASES: Phase[] = [
  {
    id: "bind",
    start: 0,
    end: 12,
    name: { en: "Binding to the enzyme", fr: "Fixation sur l'enzyme", ar: "التثبيت على الإنزيم" },
    short: { en: "Binding", fr: "Fixation", ar: "التثبيت" },
  },
  {
    id: "act",
    start: 12,
    end: 24,
    name: { en: "Activation (ATP used)", fr: "Activation (ATP utilisé)", ar: "التنشيط (استعمال الـATP)" },
    short: { en: "Activation", fr: "Activation", ar: "التنشيط" },
  },
  {
    id: "trna",
    start: 24,
    end: 36,
    name: { en: "The tRNA binds", fr: "Fixation de l'ARNt", ar: "تثبيت الـARNt" },
    short: { en: "tRNA", fr: "ARNt", ar: "الـARNt" },
  },
  {
    id: "transfer",
    start: 36,
    end: 48,
    name: { en: "Amino acid joined to its tRNA", fr: "L'acide aminé lié à son ARNt", ar: "ارتباط الحمض الأميني بالـARNt" },
    short: { en: "Joining", fr: "Liaison", ar: "الارتباط" },
  },
  {
    id: "release",
    start: 48,
    end: 60,
    name: { en: "The amino acid–tRNA complex is set free", fr: "Libération du complexe acide aminé–ARNt", ar: "تحرر المعقد حمض أميني – ARNt" },
    short: { en: "Release", fr: "Libération", ar: "التحرر" },
  },
];
