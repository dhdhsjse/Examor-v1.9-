import type { Phase, Step, Tx } from "../../core/lesson";
import { ramp } from "../../core/math";

// The enzyme activity of proteins (3AS, unit 3): the lesson's time line (seconds at ×1), built from each phase's length
// so a phase can be put in its place later. Enzymes do the body's reactions (the illnesses when one is missing:
// lactase, glucose-6-phosphatase); an enzyme shown at work (germinating wheat seeds on starch agar, iodine); glucose
// oxidase changes glucose after glucose and comes out unchanged, and leaves fructose alone; at its active site the
// binding amino acids hold glucose (the enzyme–substrate complex: complementary shapes) and the catalytic ones change it.
// Then the pH and the temperature: their curves on the oxygen-probe bench, then what they do to the active site (the
// charges of its side chains; the weak bonds of its shape), compared.

interface Spec {
  id: string;
  dur: number;
  name: Tx;
  short: Tx;
  steps?: { id: string; dur: number; name: Tx }[];
}

const SPEC: Spec[] = [
  {
    id: "role",
    dur: 24,
    name: { en: "Enzymes: the body's catalysts", fr: "Les enzymes : les catalyseurs de l'organisme", ar: "الإنزيمات: وسائط حيوية لتفاعلات العضوية" },
    short: { en: "Role", fr: "Rôle", ar: "الدور" },
    steps: [
      { id: "lactase", dur: 12, name: { en: "Lactase missing: lactose not digested", fr: "Sans lactase : le lactose n'est pas digéré", ar: "غياب اللاكتاز: لا يُهضم اللاكتوز" } },
      { id: "g6p", dur: 12, name: { en: "Glucose-6-phosphatase missing: low blood sugar", fr: "Sans glucose-6-phosphatase : hypoglycémie", ar: "غياب الغلوكوز-6-فوسفاتاز: انخفاض نسبة السكر في الدم" } },
    ],
  },
  {
    id: "seeds",
    dur: 18,
    name: { en: "An enzyme at work: germinating wheat", fr: "Une enzyme à l'œuvre : le blé en germination", ar: "إظهار النشاط الإنزيمي في بذور القمح" },
    short: { en: "Wheat seeds", fr: "Graines de blé", ar: "بذور القمح" },
    steps: [
      { id: "agar", dur: 8, name: { en: "Seeds on starch agar for 48 h", fr: "Graines sur gélose à l'amidon pendant 48 h", ar: "بذور على هلام النشاء لمدة 48 سا" } },
      { id: "iodine", dur: 10, name: { en: "Iodine: blue where starch is left", fr: "Eau iodée : bleu là où reste l'amidon", ar: "الماء اليودي: يتلون بالأزرق حيث يبقى النشاء" } },
    ],
  },
  {
    id: "exao",
    dur: 50,
    name: { en: "Measured: glucose oxidase and an oxygen probe", fr: "Mesurée : la glucose oxydase et la sonde à dioxygène", ar: "القياس: الغلوكوز أوكسيداز ومسبار الأكسجين" },
    short: { en: "ExAO", fr: "ExAO", ar: "التجريب المدعم بالحاسوب" },
    steps: [
      { id: "o2", dur: 16, name: { en: "Glucose added: the O₂ is used up", fr: "Ajout de glucose : le O₂ est consommé", ar: "إضافة الغلوكوز: يُستهلك الأكسجين" } },
      { id: "again", dur: 12, name: { en: "A second dose: the enzyme works again", fr: "Une seconde dose : l'enzyme agit de nouveau", ar: "جرعة ثانية: يعمل الإنزيم من جديد" } },
      { id: "speed", dur: 14, name: { en: "More glucose, faster, up to a limit", fr: "Plus de glucose, plus vite, jusqu'à une limite", ar: "كلما زاد تركيز الغلوكوز زادت السرعة حتى حد أقصى" } },
      { id: "fructose", dur: 8, name: { en: "Fructose: no O₂ used", fr: "Fructose : pas de O₂ consommé", ar: "الفركتوز: لا يُستهلك الأكسجين" } },
    ],
  },
  {
    id: "enzyme",
    dur: 24,
    name: { en: "Glucose oxidase: a catalyst that is not used up", fr: "La glucose oxydase : un catalyseur qui n'est pas consommé", ar: "الغلوكوز أوكسيداز: وسيط حيوي لا يُستهلك" },
    short: { en: "The enzyme", fr: "L'enzyme", ar: "الإنزيم" },
    steps: [
      { id: "works", dur: 10, name: { en: "Each glucose changed in turn", fr: "Chaque glucose transformé à son tour", ar: "تحويل جزيئات الغلوكوز الواحدة تلو الأخرى" } },
      { id: "unchanged", dur: 6, name: { en: "The enzyme comes out unchanged", fr: "L'enzyme sort intacte", ar: "يخرج الإنزيم دون تغيير" } },
      { id: "specific", dur: 8, name: { en: "Fructose: left alone", fr: "Le fructose : pas transformé", ar: "الفركتوز: لا يتأثر" } },
    ],
  },
  {
    id: "site",
    dur: 26,
    name: { en: "The active site: shapes that fit", fr: "Le site actif : des formes complémentaires", ar: "الموقع الفعال: تكامل بنيوي" },
    short: { en: "Active site", fr: "Site actif", ar: "الموقع الفعال" },
    steps: [
      { id: "fit", dur: 9, name: { en: "The enzyme–substrate complex", fr: "Le complexe enzyme–substrat", ar: "المعقد إنزيم–ركيزة" } },
      { id: "change", dur: 10, name: { en: "The catalytic amino acids change glucose", fr: "Les acides aminés catalytiques transforment le glucose", ar: "الأحماض الأمينية المحفزة تحول الغلوكوز" } },
      { id: "nofit", dur: 7, name: { en: "Fructose does not fit the site", fr: "Le fructose ne s'ajuste pas au site", ar: "الفركتوز لا يتكامل مع الموقع الفعال" } },
    ],
  },
  {
    id: "ph",
    dur: 31,
    name: { en: "The pH: the charges of the active site", fr: "Le pH : les charges du site actif", ar: "الـ pH: شحنات الموقع الفعال" },
    short: { en: "pH", fr: "pH", ar: "الـ pH" },
    steps: [
      { id: "phcurve", dur: 12, name: { en: "Fastest at pH 7", fr: "Plus rapide à pH 7", ar: "أقصى سرعة عند pH = 7" } },
      { id: "phsite", dur: 19, name: { en: "Other pH: the site's charges change, glucose is not held", fr: "Autre pH : les charges du site changent, le glucose n'est pas retenu", ar: "pH آخر: تتغير شحنات الموقع فلا يتثبت الغلوكوز" } },
    ],
  },
  {
    id: "temp",
    dur: 42,
    name: { en: "The temperature: the shape of the active site", fr: "La température : la forme du site actif", ar: "درجة الحرارة: بنية الموقع الفعال" },
    short: { en: "Temperature", fr: "Température", ar: "درجة الحرارة" },
    steps: [
      { id: "tcurve", dur: 12, name: { en: "Fastest near 35 °C, nothing at 60 °C", fr: "Plus rapide vers 35 °C, rien à 60 °C", ar: "أقصى سرعة قرب 35 °C ولا نشاط عند 60 °C" } },
      { id: "tsite", dur: 20, name: { en: "Cold: slow. Hot: the site loses its shape, for good", fr: "Froid : lent. Chaud : le site perd sa forme, pour de bon", ar: "البرودة: بطء. الحرارة المرتفعة: يفقد الموقع بنيته نهائيا" } },
      { id: "compare", dur: 10, name: { en: "pH and temperature compared", fr: "pH et température comparés", ar: "مقارنة تأثير الـ pH ودرجة الحرارة" } },
    ],
  },
];

export const PHASES: Phase[] = (() => {
  let t = 0;
  return SPEC.map((p) => {
    const start = t;
    let s = start;
    const steps: Step[] | undefined = p.steps?.map((st) => {
      const step = { id: st.id, start: s, end: s + st.dur, name: st.name };
      s += st.dur;
      return step;
    });
    t += p.dur;
    return { id: p.id, start, end: t, name: p.name, short: p.short, ...(steps ? { steps } : {}) };
  });
})();
export const DURATION = PHASES[PHASES.length - 1].end;

/** a phase or a step by its id */
export function span(id: string): { start: number; end: number } {
  for (const p of PHASES) {
    if (p.id === id) return p;
    const st = p.steps?.find((s) => s.id === id);
    if (st) return st;
  }
  throw new Error(`no phase or step ${id}`);
}
/** a stretch of time from a phase's (or step's) start */
export const T = (id: string, a: number, b: number): [number, number] => [span(id).start + a, span(id).start + b];
export const during = (id: string, t: number) => t >= span(id).start && t < span(id).end;

/** where each phase (or step) happens */
export const PHASE_LEVEL: Record<string, string> = {
  role: "illness",
  seeds: "seeds",
  exao: "exao",
  enzyme: "enzyme",
  site: "site",
  ph: "exao",
  phcurve: "exao",
  phsite: "site",
  temp: "exao",
  tcurve: "exao",
  tsite: "site",
  compare: "site",
};

// ── the illnesses ──
/** the two parts of the illnesses' scene: the intestine (lactase), the liver (glucose-6-phosphatase) */
export const liverAt = (t: number) => ramp(t, span("g6p").start - 0.6, span("g6p").start + 0.6);

// ── the wheat seeds ──
/** the 48 hours on starch agar */
export const T_GROW = T("agar", 1, 7);
export const hoursAt = (t: number) => Math.round(48 * ramp(t, T_GROW[0], T_GROW[1]));
export const T_IODINE = T("iodine", 0.5, 4);

// ── glucose oxidase ──
export const T_WORKS = T("works", 0.5, 9.5);
export const T_SPECIFIC = T("specific", 0.5, 7.5);

// ── the active site ──
export const T_IN = T("fit", 0.5, 4);
export const T_HBONDS = T("fit", 4.2, 6);
export const T_TAKE_H = T("change", 0.5, 3.5);
export const T_O2_IN = T("change", 4, 6.5);
export const T_OUT = T("change", 7, 9.8);
export const T_FRU_IN = T("nofit", 0.3, 3.2);
export const T_FRU_OUT = T("nofit", 4.2, 6.8);

// ── the oxygen probe ──
export type BenchStep = "o2" | "again" | "speed" | "fructose" | "phcurve" | "tcurve";
const BENCH_STEPS: BenchStep[] = ["o2", "again", "speed", "fructose", "phcurve", "tcurve"];
/** the run shown at time t: which experiment (a step on the bench) and how far into it (0 … runLen s, time-lapsed);
 *  between the bench's steps, the last one finished */
export function runAt(t: number, runLen: number): { step: BenchStep; runT: number } {
  const now = BENCH_STEPS.find((id) => during(id, t));
  if (now) {
    const sp = span(now);
    return { step: now, runT: runLen * ramp(t, sp.start + 0.6, sp.end - 0.8) };
  }
  const done = BENCH_STEPS.filter((id) => span(id).end <= t);
  return done.length ? { step: done[done.length - 1], runT: runLen } : { step: "o2", runT: 0 };
}

// ── the pH and the temperature at the active site ──
/** what the site is going through at time t: the pH, the temperature, and whether glucose comes to it now */
export interface SiteCondition {
  pH: number;
  temp: number;
  /** how broken the site's shape is by heat (0 … 1; it stays broken) */
  broken: number;
  /** a glucose's try: when it starts, and whether it is held */
  tryStart: number;
  held: boolean;
  /** how slowly it comes (1: as usual) */
  slow: number;
}
export function siteCondition(t: number): SiteCondition | null {
  const ph = span("phsite");
  const ts = span("tsite");
  const cmp = span("compare");
  if (t >= ph.start && t < ph.end) {
    const u = t - ph.start;
    if (u < 5) return { pH: 7, temp: 35, broken: 0, tryStart: ph.start + 0.3, held: true, slow: 1 };
    if (u < 10) return { pH: 3, temp: 35, broken: 0, tryStart: ph.start + 5.3, held: false, slow: 1 };
    if (u < 15) return { pH: 10, temp: 35, broken: 0, tryStart: ph.start + 10.3, held: false, slow: 1 };
    return { pH: 7, temp: 35, broken: 0, tryStart: ph.start + 15.3, held: true, slow: 1 };
  }
  if (t >= ts.start && t < cmp.end) {
    const u = t - ts.start;
    if (u < 7) return { pH: 7, temp: 10, broken: 0, tryStart: ts.start + 0.3, held: true, slow: 2.2 };
    const broken = ramp(t, ts.start + 7.3, ts.start + 10.5);
    if (u < 13.5) return { pH: 7, temp: 60, broken, tryStart: ts.start + 9.8, held: false, slow: 1 };
    return { pH: 7, temp: 35, broken: 1, tryStart: ts.start + 14.3, held: false, slow: 1 };
  }
  return null;
}

