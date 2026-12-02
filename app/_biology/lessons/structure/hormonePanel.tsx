"use client";
// Insulin and glucagon compared, in a window at the side: where each is made, its amino acids and chains, its bridges,
// its shape, its receptor, its effect; and the two sequences, each amino acid coloured by its class.

import type { Tx } from "../../core/lesson";
import { tx, useLang } from "../../i18n";
import { GLUCAGON_COLOR } from "./hormones";
import { INS_A } from "./proteins";
import { AA1, GLUCAGON, INSULIN_A, INSULIN_B, KIND_COLOR, kindOf } from "./seq";

type Lang = "en" | "fr" | "ar";
export const HORMONES_TITLE: Tx = { en: "Insulin and glucagon", fr: "Insuline et glucagon", ar: "الأنسولين والغلوكاغون" };
const HEAD: Tx[] = [
  { en: "", fr: "", ar: "" },
  { en: "Insulin", fr: "Insuline", ar: "الأنسولين" },
  { en: "Glucagon", fr: "Glucagon", ar: "الغلوكاغون" },
];
/** each row: its name, insulin, glucagon; `blank`: left empty in the students' copy */
const ROWS: { name: Tx; ins: Tx; glu: Tx; blank?: boolean }[] = [
  {
    name: { en: "Made by", fr: "Sécrétée par", ar: "تفرزه" },
    ins: { en: "β cells of the islets of Langerhans", fr: "les cellules β des îlots de Langerhans", ar: "الخلايا β لجزر لانغرهانس" },
    glu: { en: "α cells of the islets of Langerhans", fr: "les cellules α des îlots de Langerhans", ar: "الخلايا α لجزر لانغرهانس" },
  },
  { name: { en: "Amino acids", fr: "Acides aminés", ar: "عدد الأحماض الأمينية" }, ins: { en: "51", fr: "51", ar: "51" }, glu: { en: "29", fr: "29", ar: "29" } },
  {
    name: { en: "Chains", fr: "Chaînes", ar: "عدد السلاسل" },
    ins: { en: "2 (A: 21, B: 30)", fr: "2 (A : 21, B : 30)", ar: "2 (A: 21، B: 30)" },
    glu: { en: "1", fr: "1", ar: "1" },
  },
  { name: { en: "Disulfide bridges", fr: "Ponts disulfure", ar: "الجسور ثنائية الكبريت" }, ins: { en: "3", fr: "3", ar: "3" }, glu: { en: "0", fr: "0", ar: "0" } },
  {
    name: { en: "Shape", fr: "Forme", ar: "البنية الفراغية" },
    ins: { en: "a compact globule", fr: "un globule compact", ar: "كروية مدمجة" },
    glu: { en: "mostly one α helix", fr: "surtout une hélice α", ar: "حلزون α في معظمها" },
    blank: true,
  },
  {
    name: { en: "Binds to", fr: "Se fixe sur", ar: "تتثبت على" },
    ins: { en: "the insulin receptor", fr: "le récepteur de l'insuline", ar: "مستقبل الأنسولين" },
    glu: { en: "the glucagon receptor", fr: "le récepteur du glucagon", ar: "مستقبل الغلوكاغون" },
    blank: true,
  },
  {
    name: { en: "Blood sugar", fr: "Glycémie", ar: "نسبة السكر في الدم" },
    ins: { en: "lowers it", fr: "la fait baisser", ar: "تخفضها" },
    glu: { en: "raises it", fr: "la fait augmenter", ar: "ترفعها" },
    blank: true,
  },
];

function Sequence({ label, seq, color }: { label: string; seq: string; color: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[11px] font-semibold" style={{ color }} dir="auto">
        {label}
      </span>
      <div className="flex flex-wrap gap-[2px] font-mono text-[10.5px] font-bold" dir="ltr">
        {[...seq].map((c, i) => (
          <span key={i} title={`${AA1[c]} ${i + 1}`} className="grid h-[15px] w-[13px] place-items-center rounded-[3px] text-white" style={{ background: KIND_COLOR[kindOf(AA1[c])] }}>
            {c}
          </span>
        ))}
      </div>
    </div>
  );
}

export function HormonesPanel() {
  const lang = useLang();
  return (
    <div className="flex flex-col gap-2.5 px-3 pb-3" data-testid="bio-hormones">
      <table className="w-full border-collapse text-[11.5px]">
        <thead>
          <tr className="text-(--b-soft)">
            {HEAD.map((h, i) => (
              <th key={i} className="py-1 pe-1 text-start font-semibold" dir="auto" style={{ color: i === 1 ? INS_A : i === 2 ? GLUCAGON_COLOR : undefined }}>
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
              <td className="py-1 pe-1" dir="auto">
                {tx(r.ins, lang)}
              </td>
              <td className="py-1" dir="auto">
                {tx(r.glu, lang)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Sequence label={`${tx(HEAD[1], lang)} A`} seq={INSULIN_A} color={INS_A} />
      <Sequence label={`${tx(HEAD[1], lang)} B`} seq={INSULIN_B} color={INS_A} />
      <Sequence label={tx(HEAD[2], lang)} seq={GLUCAGON} color={GLUCAGON_COLOR} />
    </div>
  );
}

/** the comparison for an exam (blank: the shape, receptor and effect left for the students) */
export function hormonesOut(lang: Lang, blank: boolean) {
  const rows = ROWS.map((r) => [tx(r.name, lang), blank && r.blank ? "" : tx(r.ins, lang), blank && r.blank ? "" : tx(r.glu, lang)]);
  return { id: "bio-hormones", name: tx(HORMONES_TITLE, lang), cells: [HEAD.map((h) => tx(h, lang)), ...rows] };
}
