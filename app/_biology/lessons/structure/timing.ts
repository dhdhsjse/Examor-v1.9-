import type { Phase } from "../../core/lesson";
import { lerp, ramp } from "../../core/math";

// Structure and function of proteins (3AS, unit 2): the lesson's time line (seconds at ×1). Proteins of varied shapes
// do varied work (hemoglobin carries oxygen; insulin, a hormone); they are made of amino acids (an amine group, an acid
// group, a side chain R: acidic, basic or neutral); amino acids are amphoteric: their charge depends on the pH of the
// medium (cation, dipolar ion at the pHi, anion), so an electric field separates them (electrophoresis); they are joined
// by peptide bonds; the chain's levels of structure: primary (the sequence), secondary (α helices), tertiary (the folded
// chain, held by bonds between particular amino acids), quaternary (several chains: hemoglobin; insulin's two chains
// held by disulfide bridges); the shape does the work. So: heated, a protein loses its shape and its work (the sequence
// stays); one amino acid changed (sickle-cell anaemia: Glu → Val at 6 of β) changes hemoglobin's behaviour, the red
// cells and the person's health; insulin and glucagon, two sequences, two shapes, each fitting only its own receptor.

export const PHASES: Phase[] = [
  {
    id: "shapes",
    start: 0,
    end: 18,
    name: { en: "Proteins: varied shapes, varied work", fr: "Les protéines : des formes variées, des rôles variés", ar: "البروتينات: بنيات فراغية متنوعة ووظائف متنوعة" },
    short: { en: "Shapes", fr: "Formes", ar: "البنيات" },
  },
  {
    id: "aminoacids",
    start: 18,
    end: 42,
    name: { en: "Amino acids", fr: "Les acides aminés", ar: "الأحماض الأمينية" },
    short: { en: "Amino acids", fr: "Acides aminés", ar: "الأحماض الأمينية" },
    steps: [
      { id: "formula", start: 18, end: 28, name: { en: "One formula for all", fr: "Une formule pour tous", ar: "صيغة عامة" } },
      { id: "classes", start: 28, end: 42, name: { en: "Acidic, basic, neutral: by their side chain", fr: "Acides, basiques, neutres : selon leur chaîne latérale", ar: "حمضية، قاعدية، متعادلة: حسب الجذر R" } },
    ],
  },
  {
    id: "charge",
    start: 42,
    end: 60,
    name: { en: "Amphoteric: the charge depends on the pH", fr: "Amphotères : la charge dépend du pH", ar: "الأحماض الأمينية حمقلية: شحنتها تتعلق بـ pH الوسط" },
    short: { en: "pH", fr: "pH", ar: "الـ pH" },
  },
  {
    id: "electrophoresis",
    start: 60,
    end: 84,
    name: { en: "Electrophoresis: separated by their charge", fr: "L'électrophorèse : séparés selon leur charge", ar: "الهجرة الكهربائية: الفصل حسب الشحنة" },
    short: { en: "Electrophoresis", fr: "Électrophorèse", ar: "الهجرة الكهربائية" },
    steps: [
      { id: "deposit", start: 60, end: 65, name: { en: "The samples put on the gel", fr: "Les dépôts sur le gel", ar: "وضع العينات على الهلام" } },
      { id: "run", start: 65, end: 78, name: { en: "The current on: each one moves by its charge", fr: "Le courant passe : chacun migre selon sa charge", ar: "تمرير التيار: كل حمض يهاجر حسب شحنته" } },
      { id: "reveal", start: 78, end: 84, name: { en: "Revealed with ninhydrin", fr: "Révélation à la ninhydrine", ar: "الكشف بالنينهيدرين" } },
    ],
  },
  {
    id: "peptide",
    start: 84,
    end: 104,
    name: { en: "The peptide bond", fr: "La liaison peptidique", ar: "الرابطة الببتيدية" },
    short: { en: "Peptide bond", fr: "Liaison peptidique", ar: "الرابطة الببتيدية" },
  },
  {
    id: "primary",
    start: 104,
    end: 118,
    name: { en: "Primary structure: the sequence", fr: "Structure primaire : la séquence", ar: "البنية الأولية: تتالي الأحماض الأمينية" },
    short: { en: "Primary", fr: "Primaire", ar: "الأولية" },
  },
  {
    id: "secondary",
    start: 118,
    end: 134,
    name: { en: "Secondary structure: α helices", fr: "Structure secondaire : les hélices α", ar: "البنية الثانوية: الحلزونات α" },
    short: { en: "Secondary", fr: "Secondaire", ar: "الثانوية" },
  },
  {
    id: "tertiary",
    start: 134,
    end: 154,
    name: { en: "Tertiary structure: the folded chain", fr: "Structure tertiaire : la chaîne repliée", ar: "البنية الثالثية: السلسلة المنطوية" },
    short: { en: "Tertiary", fr: "Tertiaire", ar: "الثالثية" },
  },
  {
    id: "quaternary",
    start: 154,
    end: 172,
    name: { en: "Quaternary structure: several chains", fr: "Structure quaternaire : plusieurs chaînes", ar: "البنية الرابعية: عدة سلاسل" },
    short: { en: "Quaternary", fr: "Quaternaire", ar: "الرابعية" },
  },
  {
    id: "function",
    start: 172,
    end: 184,
    name: { en: "The shape does the work", fr: "La forme fait la fonction", ar: "البنية الفراغية تحدد الوظيفة" },
    short: { en: "Function", fr: "Fonction", ar: "الوظيفة" },
  },
  {
    id: "denature",
    start: 184,
    end: 204,
    name: { en: "Denaturation: the shape lost, the work lost", fr: "La dénaturation : la forme perdue, la fonction perdue", ar: "تمسخ البروتين: فقدان البنية الفراغية وفقدان الوظيفة" },
    short: { en: "Denaturation", fr: "Dénaturation", ar: "التمسخ" },
    steps: [
      { id: "heat", start: 184, end: 198, name: { en: "Heated: the bonds break, the chain unfolds", fr: "Chauffée : les liaisons se rompent, la chaîne se déplie", ar: "التسخين: تتفكك الروابط وتنبسط السلسلة" } },
      { id: "lost", start: 198, end: 204, name: { en: "The sequence stays, the work is lost", fr: "La séquence reste, la fonction est perdue", ar: "يبقى التتالي وتضيع الوظيفة" } },
    ],
  },
  {
    id: "sickle",
    start: 204,
    end: 262,
    name: { en: "Sickle-cell anaemia: one amino acid changed", fr: "La drépanocytose : un acide aminé changé", ar: "فقر الدم المنجلي: تغير حمض أميني واحد" },
    short: { en: "Sickle cell", fr: "Drépanocytose", ar: "فقر الدم المنجلي" },
    steps: [
      { id: "mutation", start: 204, end: 216, name: { en: "GAG → GUG: Val instead of Glu at 6", fr: "GAG → GUG : Val au lieu de Glu en 6", ar: "تغير الرامزة \u2066GAG → GUG\u2069: Val بدل Glu في الموقع 6" } },
      { id: "hbs", start: 216, end: 230, name: { en: "Hemoglobin S sticks into fibres", fr: "L'hémoglobine S s'assemble en fibres", ar: "يتجمع الهيموغلوبين S في شكل ألياف" } },
      { id: "sicklecell", start: 230, end: 244, name: { en: "Sickled red cells block the small vessels", fr: "Les hématies en faucille bouchent les petits vaisseaux", ar: "الكريات الحمراء المنجلية تسد الأوعية الدقيقة" } },
      { id: "hbgel", start: 244, end: 262, name: { en: "Electrophoresis of HbA and HbS", fr: "Électrophorèse de HbA et HbS", ar: "الهجرة الكهربائية لـ HbA و HbS" } },
    ],
  },
  {
    id: "hormones",
    start: 262,
    end: 282,
    name: { en: "Insulin and glucagon: each its own shape", fr: "Insuline et glucagon : à chacun sa forme", ar: "الأنسولين والغلوكاغون: لكل منهما بنيته الفراغية" },
    short: { en: "Hormones", fr: "Hormones", ar: "الهرمونان" },
    steps: [
      { id: "two", start: 262, end: 270, name: { en: "Two hormones, two sequences", fr: "Deux hormones, deux séquences", ar: "هرمونان بتتاليين مختلفين" } },
      { id: "receptors", start: 270, end: 282, name: { en: "Each fits only its own receptor", fr: "Chacune ne se fixe que sur son récepteur", ar: "يتثبت كل منهما على مستقبله النوعي فقط" } },
    ],
  },
];

export const DURATION = PHASES[PHASES.length - 1].end;
const at = (id: string) => PHASES.find((p) => p.id === id)!;
export const T_CHARGE = at("charge").start;
export const T_GEL = at("electrophoresis").start;
export const T_QUATERNARY = at("quaternary").start;

/** where each phase happens (the view goes there while the lesson plays) */
export const PHASE_LEVEL: Record<string, string> = {
  shapes: "proteins",
  aminoacids: "aminoacids",
  charge: "aminoacids",
  electrophoresis: "gel",
  peptide: "aminoacids",
  primary: "chain",
  secondary: "chain",
  tertiary: "chain",
  quaternary: "proteins",
  function: "proteins",
  denature: "chain",
  sickle: "mutation",
  mutation: "mutation",
  hbs: "fibres",
  sicklecell: "blood",
  hbgel: "gel",
  hormones: "hormones",
};

// ── proteins ──
/** oxygen taken up by hemoglobin (at the start, and again at the end) */
export const T_O2: [number, number][] = [
  [5, 12],
  [174, 181],
];
/** how much oxygen is held (0 … 1): taken up at the start; with the chains apart (quaternary) none, then taken up again */
export const o2At = (t: number) => (t < T_QUATERNARY ? ramp(t, T_O2[0][0], T_O2[0][1]) : ramp(t, T_O2[1][0], T_O2[1][1]));
/** the four chains coming together (before the phase: already together) */
export const T_ASSEMBLE: [number, number] = [156, 164];
export const assembledAt = (t: number) => (t < T_ASSEMBLE[0] - 1.5 ? 1 : ramp(t, T_ASSEMBLE[0], T_ASSEMBLE[1]));
export const T_BRIDGES: [number, number] = [165, 169];

// ── amino acids ──
export const T_FORMULA: [number, number] = [18.5, 21];
export const T_EXAMPLES: [number, number] = [28.5, 32];
/** the pH of the medium during the charge phase: acid, up to basic, then back to the amino acid's pHi */
export const T_SWEEP: [number, number] = [44, 55];
export const T_TO_PHI: [number, number] = [55.5, 58];
/** the peptide bond: two amino acids side by side, water leaves (OH + H), the bond, a third one */
export const T_PAIR: [number, number] = [84.5, 87];
export const T_WATER: [number, number] = [88, 92];
export const T_BOND: [number, number] = [92, 94.5];
export const T_THIRD: [number, number] = [96, 101];

// ── electrophoresis ──
export const T_DEPOSIT: [number, number] = [60.5, 64.5];
export const T_RUN: [number, number] = [65.5, 77];
export const T_REVEAL: [number, number] = [78.5, 81.5];
/** the hemoglobin run (sickle cell): no ninhydrin, hemoglobin is red */
export const T_HBGEL = 244;
/** a run on the bench: amino acids (charge phase and its bench), or hemoglobins */
export type RunKey = "aa" | "hb";
export interface GelRun {
  key: RunKey;
  deposit: [number, number];
  run: [number, number];
  reveal: [number, number] | null;
}
export const GEL_RUNS: Record<RunKey, GelRun> = {
  aa: { key: "aa", deposit: T_DEPOSIT, run: T_RUN, reveal: T_REVEAL },
  hb: { key: "hb", deposit: [244.5, 248.5], run: [249.5, 259.5], reveal: null },
};
/** the run shown at time t */
export const runKeyAt = (t: number): RunKey => (t >= T_HBGEL ? "hb" : "aa");

/** the medium's pH the lesson shows at time t (the pH window can set it by hand); `phi`: the amino acid shown's pHi */
export function autoPh(t: number, phi: number): number {
  if (t >= T_HBGEL && t < at("hormones").start) return 8.6;
  if (t < T_CHARGE || t >= at("peptide").start) return 7;
  if (t >= T_GEL) return 6;
  if (t < T_TO_PHI[0]) return lerp(1, 13, ramp(t, T_SWEEP[0], T_SWEEP[1]));
  return lerp(13, phi, ramp(t, T_TO_PHI[0], T_TO_PHI[1]));
}

// ── the chain ──
export const T_SECONDARY: [number, number] = [119, 128];
export const T_TERTIARY: [number, number] = [135, 145];
export const T_BONDS: [number, number] = [146, 150];
/** how far the chain has folded: 0 primary … 1 secondary … 2 tertiary (before the phases: folded) */
export function foldAt(t: number): number {
  if (t < at("primary").start - 2) return 2;
  return ramp(t, T_SECONDARY[0], T_SECONDARY[1]) + ramp(t, T_TERTIARY[0], T_TERTIARY[1]);
}

// ── denaturation (the β chain heated) ──
export const T_HEAT: [number, number] = [185, 196];
export const T_IONIC_BREAK: [number, number] = [186, 189];
export const T_HBOND_BREAK: [number, number] = [189, 193];
export const T_UNFOLD: [number, number] = [190, 197];
export const T_HEME_OUT: [number, number] = [192, 196];
export const T_NAMES_BACK: [number, number] = [199, 201];
/** how far the chain has come apart (0 folded … 1 a loose coil); folded again outside the phase */
export const denatureAt = (t: number) => (t < at("denature").start || t >= at("denature").end ? 0 : ramp(t, T_UNFOLD[0], T_UNFOLD[1]));
const inDenature = (t: number) => t >= at("denature").start && t < at("denature").end;
/** what is left of the bonds of the fold (1 all … 0 none): the ionic bonds break first, then the hydrogen bonds */
export const ionicLeftAt = (t: number) => (inDenature(t) ? 1 - ramp(t, T_IONIC_BREAK[0], T_IONIC_BREAK[1]) : 1);
export const hbondLeftAt = (t: number) => (inDenature(t) ? 1 - ramp(t, T_HBOND_BREAK[0], T_HBOND_BREAK[1]) : 1);
/** the heme leaving the open pocket (0 … 1) */
export const hemeOutAt = (t: number) => (inDenature(t) ? ramp(t, T_HEME_OUT[0], T_HEME_OUT[1]) : 0);
/** the names of the amino acids shown again: the sequence has not changed */
export const namesBackAt = (t: number) => (inDenature(t) ? ramp(t, T_NAMES_BACK[0], T_NAMES_BACK[1]) : 0);
/** the chain's shape: 0 primary … 1 secondary … 2 tertiary … 3 denatured */
export const shapeAt = (t: number) => foldAt(t) + denatureAt(t);
/** the temperature of the medium (°C) */
export const temperatureAt = (t: number) => (t < at("denature").start || t >= at("denature").end ? 37 : lerp(37, 70, ramp(t, T_HEAT[0], T_HEAT[1])));

// ── sickle cell ──
/** the change, one row after the other: the DNA letter, the mRNA letter, the amino acid */
export const T_MUT_DNA: [number, number] = [206.5, 208];
export const T_MUT_RNA: [number, number] = [208.5, 210];
export const T_MUT_AA: [number, number] = [210.5, 212.5];
/** hemoglobin gives up its oxygen, then the HbS molecules line up */
export const T_DEOXY: [number, number] = [217, 220];
export const T_POLYMER: [number, number] = [220.5, 228];
/** the red cells with HbS turn into sickles as they give up oxygen, and jam */
export const T_SICKLE: [number, number] = [233, 237];

// ── insulin and glucagon ──
export const T_DOCK: [number, number] = [271, 277];
export const T_SIGNAL: [number, number] = [277.5, 280];
