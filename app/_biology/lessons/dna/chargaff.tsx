"use client";
// Chargaff's results, in a window at the side: the share of each base in the DNA of several species. In every one
// A ≈ T and G ≈ C (A/T and G/C close to 1), while (A + T)/(G + C) changes from one species to another.

import type { Tx } from "../../core/lesson";
import { tx, useLang } from "../../i18n";
import { BASE_COLOR } from "../proteins/bubble";

type B = "A" | "T" | "G" | "C";

/** % of each base (classic values of Chargaff's tables) */
export const SPECIES: { name: Tx; pct: Record<B, number> }[] = [
  { name: { en: "Human", fr: "Homme", ar: "الإنسان" }, pct: { A: 30.9, T: 29.4, G: 19.9, C: 19.8 } },
  { name: { en: "Ox", fr: "Bœuf", ar: "الثور" }, pct: { A: 28.2, T: 27.8, G: 21.5, C: 22.5 } },
  { name: { en: "Sea urchin", fr: "Oursin", ar: "قنفذ البحر" }, pct: { A: 32.8, T: 32.1, G: 17.7, C: 17.3 } },
  { name: { en: "Wheat", fr: "Blé", ar: "القمح" }, pct: { A: 27.3, T: 27.1, G: 22.7, C: 22.8 } },
  { name: { en: "Yeast", fr: "Levure", ar: "الخميرة" }, pct: { A: 31.3, T: 32.9, G: 18.7, C: 17.1 } },
  { name: { en: "E. coli (bacterium)", fr: "E. coli (bactérie)", ar: "E. coli (بكتيريا)" }, pct: { A: 24.7, T: 23.6, G: 26.0, C: 25.7 } },
];

const BASES: B[] = ["A", "T", "G", "C"];
const W = {
  title: { en: "Chargaff's results (% of each base)", fr: "Résultats de Chargaff (% de chaque base)", ar: "نتائج شارغاف (% لكل قاعدة)" },
  species: { en: "Species", fr: "Espèce", ar: "النوع" },
};
const f2 = (x: number) => x.toFixed(2);

export function ChargaffPanel() {
  const lang = useLang();
  return (
    <div className="flex flex-col gap-2 px-3 pb-3" data-testid="bio-chargaff">
      <table className="w-full border-collapse text-[11.5px]">
        <thead>
          <tr className="text-(--b-soft)">
            <th className="py-1 text-start font-semibold" dir="auto">
              {tx(W.species, lang)}
            </th>
            {BASES.map((b) => (
              <th key={b} className="px-1 py-1 text-center font-bold" style={{ color: BASE_COLOR[b] }}>
                {b}
              </th>
            ))}
            <th className="px-1 py-1 text-center font-semibold">A/T</th>
            <th className="px-1 py-1 text-center font-semibold">G/C</th>
            <th className="px-1 py-1 text-center font-semibold" dir="ltr">
              (A+T)/(G+C)
            </th>
          </tr>
        </thead>
        <tbody>
          {SPECIES.map((s, i) => (
            <tr key={i} className="border-t border-(--b-sep)">
              <td className="py-1 pe-1 font-medium" dir="auto">
                {tx(s.name, lang)}
              </td>
              {BASES.map((b) => (
                <td key={b} className="px-1 py-1 text-center tabular-nums text-(--b-ink-2)">
                  {s.pct[b]}
                </td>
              ))}
              <td className="px-1 py-1 text-center font-semibold tabular-nums text-[#30d158]">{f2(s.pct.A / s.pct.T)}</td>
              <td className="px-1 py-1 text-center font-semibold tabular-nums text-[#30d158]">{f2(s.pct.G / s.pct.C)}</td>
              <td className="px-1 py-1 text-center tabular-nums text-(--b-ink-2)">{f2((s.pct.A + s.pct.T) / (s.pct.G + s.pct.C))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {/* one bar per species: the four bases side by side, A beside T, G beside C */}
      <div className="flex flex-col gap-1.5" dir="ltr">
        {SPECIES.map((s, i) => (
          <div key={i} className="flex h-2.5 overflow-hidden rounded-full" title={tx(s.name, lang)}>
            {BASES.map((b) => (
              <div key={b} style={{ width: `${s.pct[b]}%`, background: BASE_COLOR[b] }} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export const CHARGAFF_TITLE = W.title;

/** Chargaff's table for an exam: the species and their %; blank: the ratios left for the students to work out */
export function chargaffOut(lang: "en" | "fr" | "ar", blank: boolean) {
  const head = [tx(W.species, lang), "A %", "T %", "G %", "C %", "A/T", "G/C", "(A+T)/(G+C)"];
  const rows = SPECIES.map((s) => [
    tx(s.name, lang),
    ...BASES.map((b) => String(s.pct[b])),
    ...(blank ? ["", "", ""] : [f2(s.pct.A / s.pct.T), f2(s.pct.G / s.pct.C), f2((s.pct.A + s.pct.T) / (s.pct.G + s.pct.C))]),
  ]);
  return { id: "bio-chargaff", name: tx(W.title, lang), cells: [head, ...rows] };
}
