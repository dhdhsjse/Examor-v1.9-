import type { Lang } from "./i18n";

// The interface's own words (the lessons' words are in the lessons).
const en = {
  labs: "Labs",
  lessons: "Lessons",
  play: "Play",
  pause: "Pause",
  prevPhase: "Previous phase",
  nextPhase: "Next phase",
  speed: "Speed",
  phaseNames: "Phase names",
  labels: "Labels",
  zoomIn: "Zoom in",
  levels: "Levels",
  size: "Size",
  now: "Now",
  close: "Close",
  resetView: "Reset view",
  phaseOf: "Phase {n} of {m}",
  timeline: "Timeline",
  next: "Next",
  code: "Genetic code",
};

export type Strings = typeof en;

const fr: Strings = {
  labs: "Labos",
  lessons: "Leçons",
  play: "Lecture",
  pause: "Pause",
  prevPhase: "Étape précédente",
  nextPhase: "Étape suivante",
  speed: "Vitesse",
  phaseNames: "Noms des étapes",
  labels: "Légendes",
  zoomIn: "Zoomer",
  levels: "Niveaux",
  size: "Taille",
  now: "En ce moment",
  close: "Fermer",
  resetView: "Recentrer la vue",
  phaseOf: "Étape {n} sur {m}",
  timeline: "Chronologie",
  next: "Suite",
  code: "Code génétique",
};

const ar: Strings = {
  labs: "المخابر",
  lessons: "الدروس",
  play: "تشغيل",
  pause: "إيقاف مؤقت",
  prevPhase: "المرحلة السابقة",
  nextPhase: "المرحلة التالية",
  speed: "السرعة",
  phaseNames: "أسماء المراحل",
  labels: "البيانات",
  zoomIn: "تكبير",
  levels: "المستويات",
  size: "الحجم",
  now: "الآن",
  close: "إغلاق",
  resetView: "إعادة ضبط العرض",
  phaseOf: "المرحلة {n} من {m}",
  timeline: "الخط الزمني",
  next: "التالي",
  code: "الشفرة الوراثية",
};

export const STRINGS: Record<Lang, Strings> = { en, fr, ar };
