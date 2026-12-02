"use client";
// The pH and the temperature compared, in a window at the side (as the course asks: how they are alike, how they
// differ): what each acts on, what it does to the active site, whether the enzyme gets its activity back.

import type { Tx } from "../../core/lesson";
import { tx, useLang } from "../../i18n";

type Lang = "en" | "fr" | "ar";
export const COMPARE_TITLE: Tx = { en: "pH and temperature compared", fr: "pH et température comparés", ar: "مقارنة تأثير الـ pH ودرجة الحرارة" };
const HEAD: Tx[] = [
  { en: "", fr: "", ar: "" },
  { en: "pH", fr: "pH", ar: "الـ pH" },
  { en: "Temperature", fr: "Température", ar: "درجة الحرارة" },
];
const ROWS: { name: Tx; ph: Tx; temp: Tx; blank?: boolean }[] = [
  {
    name: { en: "Best activity", fr: "Activité maximale", ar: "النشاط الأعظمي" },
    ph: { en: "at pH 7 (its optimum pH)", fr: "à pH 7 (son pH optimal)", ar: "عند pH = 7 (الـ pH الأمثل)" },
    temp: { en: "near 35 °C (its optimum temperature)", fr: "vers 35 °C (sa température optimale)", ar: "قرب 35 °C (درجة الحرارة المثلى)" },
  },
  {
    name: { en: "Acts on", fr: "Agit sur", ar: "يؤثر على" },
    ph: {
      en: "the electric charges of the side chains (–COO⁻, –NH₃⁺) of the site's amino acids",
      fr: "les charges électriques des chaînes latérales (–COO⁻, –NH₃⁺) des acides aminés du site",
      ar: "الحالة الكهربائية للجذور (–COO⁻، –NH₃⁺) لأحماض الموقع الأمينية",
    },
    temp: {
      en: "the weak bonds (hydrogen, ionic) that hold the enzyme's fold, and how fast molecules move",
      fr: "les liaisons faibles (hydrogène, ioniques) qui maintiennent le repliement, et l'agitation des molécules",
      ar: "الروابط الضعيفة (الهيدروجينية والشاردية) التي تثبت الانطواء، وسرعة حركة الجزيئات",
    },
    blank: true,
  },
  {
    name: { en: "Away from the best", fr: "Loin de l'optimum", ar: "بعيدا عن الأمثل" },
    ph: {
      en: "the site's charges and shape change: the substrate is not held, no complex",
      fr: "les charges et la forme du site changent : le substrat n'est pas retenu, pas de complexe",
      ar: "تتغير شحنات الموقع وبنيته: لا تتثبت الركيزة ولا يتشكل المعقد",
    },
    temp: {
      en: "cold: everything slower, the site intact; hot (above about 50 °C): the site loses its shape: denatured",
      fr: "froid : tout ralentit, le site intact ; chaud (au-delà d'environ 50 °C) : le site perd sa forme : dénaturée",
      ar: "البرودة: يتباطأ كل شيء والموقع سليم؛ الحرارة المرتفعة (فوق حوالي 50 °C): يفقد الموقع بنيته: تمسخ",
    },
    blank: true,
  },
  {
    name: { en: "Back to the best", fr: "Retour à l'optimum", ar: "العودة إلى الأمثل" },
    ph: {
      en: "active again (reversible), unless the pH was extreme (denatured)",
      fr: "de nouveau active (réversible), sauf si le pH était extrême (dénaturée)",
      ar: "يعود النشاط (عكوس)، إلا إذا كان الـ pH متطرفا (تمسخ)",
    },
    temp: {
      en: "after cold: active again (reversible); after heat: still inactive (irreversible)",
      fr: "après le froid : de nouveau active (réversible) ; après la chaleur : toujours inactive (irréversible)",
      ar: "بعد البرودة: يعود النشاط (عكوس)؛ بعد الحرارة المرتفعة: يبقى غير نشط (غير عكوس)",
    },
    blank: true,
  },
  {
    name: { en: "Alike", fr: "Ressemblance", ar: "أوجه الشبه" },
    ph: {
      en: "Both act on the 3D shape of the enzyme, so of its active site: the activity depends on it.",
      fr: "Les deux agissent sur la structure 3D de l'enzyme, donc de son site actif : l'activité en dépend.",
      ar: "كلاهما يؤثر على البنية الفراغية للإنزيم وبالتالي على موقعه الفعال: يتوقف عليها النشاط.",
    },
    temp: { en: "", fr: "", ar: "" },
    blank: true,
  },
];

export function ComparePanel() {
  const lang = useLang();
  return (
    <div className="flex flex-col gap-2 px-3 pb-3" data-testid="bio-heatph">
      <table className="w-full border-collapse text-[11.5px]">
        <thead>
          <tr className="text-(--b-soft)">
            {HEAD.map((h, i) => (
              <th key={i} className="py-1 pe-1 text-start font-semibold" dir="auto">
                {tx(h, lang)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ROWS.map((r, i) => (
            <tr key={i} className="border-t border-(--b-sep) align-top">
              <td className="py-1 pe-1 font-medium text-(--b-ink-2)" dir="auto">
                {tx(r.name, lang)}
              </td>
              {tx(r.temp, lang) ? (
                <>
                  <td className="py-1 pe-1" dir="auto">
                    {tx(r.ph, lang)}
                  </td>
                  <td className="py-1" dir="auto">
                    {tx(r.temp, lang)}
                  </td>
                </>
              ) : (
                <td className="py-1" colSpan={2} dir="auto">
                  {tx(r.ph, lang)}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** the comparison as an exam table (blank: what they act on, what they do, and how alike, left for the students) */
export function compareOut(lang: Lang, blank: boolean) {
  const rows = ROWS.map((r) => [tx(r.name, lang), blank && r.blank ? "" : tx(r.ph, lang), blank && r.blank ? "" : tx(r.temp, lang)]);
  return { id: "bio-enzymes-heatph", name: tx(COMPARE_TITLE, lang), cells: [HEAD.map((h) => tx(h, lang)), ...rows] };
}
