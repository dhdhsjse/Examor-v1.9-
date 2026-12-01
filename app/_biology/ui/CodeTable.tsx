"use client";
// The genetic code table, in a window at the side: the classic grid (first letter on the left, second on top, third on
// the right). The codon being read lights, and so do the other codons of its amino acid; a click on a codon picks its
// amino acid and lights all its codons (the code is redundant). Under the grid, the code's properties.

import { BookOpen, ChevronDown, Grid3x3, X } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { clock } from "../core/clock";
import type { Lesson, Tx } from "../core/lesson";
import { useView, view } from "../core/view";
import { tx, useLang } from "../i18n";
import { BASE_COLOR } from "../lessons/proteins/bubble";
import { AA_NAME, aaColor, type AA, START_CODON, translate } from "../lessons/proteins/code";
import { STRINGS } from "../strings";
import { AddTable, type TableOut } from "./AddTable";

const B = "UCAG";
const STOP_RED = "#ff453a";
const START_GREEN = "#30d158";

/** the code's properties, as in the course */
const PROPS: { name: Tx; text: Tx }[] = [
  {
    name: { en: "Universal", fr: "Universel", ar: "عالمية" },
    text: {
      en: "the same in almost all living things",
      fr: "le même chez presque tous les êtres vivants",
      ar: "نفسها عند كل الكائنات الحية تقريبا",
    },
  },
  {
    name: { en: "Redundant", fr: "Redondant", ar: "منحلة" },
    text: {
      en: "several codons for most amino acids",
      fr: "plusieurs codons par acide aminé",
      ar: "عدة رامزات لأغلب الأحماض الأمينية",
    },
  },
  {
    name: { en: "Unambiguous", fr: "Non ambigu", ar: "غير مبهمة" },
    text: {
      en: "a codon, one amino acid only",
      fr: "un codon, un seul acide aminé",
      ar: "كل رامزة توافق حمضا أمينيا واحدا",
    },
  },
  {
    name: { en: "Non-overlapping", fr: "Non chevauchant", ar: "غير متداخلة" },
    text: {
      en: "a nucleotide in one codon only",
      fr: "un nucléotide dans un seul codon",
      ar: "كل نيكليوتيدة في رامزة واحدة",
    },
  },
  {
    name: { en: "Without gaps", fr: "Sans ponctuation", ar: "بدون فواصل" },
    text: {
      en: "codons read one after another",
      fr: "codons lus à la suite",
      ar: "تُقرأ الرامزات متتالية",
    },
  },
];

const WORDS = {
  first: { en: "1st", fr: "1re", ar: "1" },
  second: { en: "2nd letter", fr: "2e lettre", ar: "الحرف الثاني" },
  third: { en: "3rd", fr: "3e", ar: "3" },
  firstLong: { en: "1st letter", fr: "1re lettre", ar: "الحرف الأول" },
  thirdLong: { en: "3rd letter", fr: "3e lettre", ar: "الحرف الثالث" },
  start: { en: "Start", fr: "Initiation", ar: "البدء" },
  stop: { en: "Stop", fr: "Stop", ar: "توقف" },
  codon: { en: "Codon", fr: "Codon", ar: "الرامزة" },
  codons: { en: "codons", fr: "codons", ar: "رامزات" },
  oneCodon: { en: "1 codon", fr: "1 codon", ar: "رامزة واحدة" },
  lesson: { en: "Lesson", fr: "Leçon", ar: "الدرس" },
} satisfies Record<string, Tx>;

const ALL = Array.from({ length: 64 }, (_, i) => B[i >> 4] + B[(i >> 2) & 3] + B[i & 3]);
const codonsOf = (aa: string) => ALL.filter((c) => translate(c) === aa);

export function CodeTable({ lesson, onLesson }: { lesson: Lesson; onLesson: (id: string) => void }) {
  const lang = useLang();
  const s = STRINGS[lang];
  const level = useView((v) => v.level);
  const open = useView((v) => v.codeTable);
  const picked = useView((v) => v.codeAa);
  const code = lesson.code;
  // a lesson whose scene shows the table itself starts with the window folded
  const [folded, setFolded] = useState(!!code?.folded);
  // the codon being read, as a string (renders only when it changes)
  const key = useSyncExternalStore(
    clock.subscribe,
    () => {
      const r = code?.reading(clock.get().t);
      return r ? `${r.codon}|${r.n}` : "";
    },
    () => "",
  );
  if (!code || !open || !code.levels.includes(level)) return null;
  const [reading, num] = key ? key.split("|") : [null, ""];
  const readAa = reading ? translate(reading) : null;
  const link = code.lesson && code.lesson !== lesson.id ? code.lesson : null;
  const w = (k: keyof typeof WORDS) => tx(WORDS[k], lang);

  return (
    <section className="bio-card bio-glass pointer-events-auto flex w-[348px] flex-col overflow-hidden rounded-2xl" data-testid="bio-code">
      <header className="flex items-center gap-2 px-3 pt-2.5 pb-2">
        <Grid3x3 size={15} strokeWidth={2.2} className="text-(--b-soft)" />
        <h2 className="flex-1 text-[14px] font-semibold" dir="auto">
          {s.code}
        </h2>
        {link && (
          <button
            type="button"
            onClick={() => onLesson(link)}
            className="flex h-6 items-center gap-1 rounded-full bg-(--b-field) px-2.5 text-[12px] font-semibold text-(--b-ink-2) hover:bg-(--b-field-hover) hover:text-(--b-ink)"
            data-testid="bio-code-lesson"
          >
            <BookOpen size={13} strokeWidth={2.2} />
            {w("lesson")}
          </button>
        )}
        <AddTable make={(blank) => codeTableOut(lang, blank)} />
        <button
          type="button"
          aria-expanded={!folded}
          title={s.code}
          onClick={() => setFolded((f) => !f)}
          className="grid h-6 w-6 place-items-center rounded-full text-(--b-ink-2) hover:bg-(--b-hover)"
        >
          <ChevronDown size={15} strokeWidth={2.4} className={folded ? "-rotate-90 rtl:rotate-90" : ""} />
        </button>
        <button
          type="button"
          aria-label={s.close}
          title={s.close}
          onClick={() => view.set({ codeTable: false, codeAa: null })}
          className="grid h-6 w-6 place-items-center rounded-full text-(--b-ink-2) hover:bg-(--b-hover)"
          data-testid="bio-code-close"
        >
          <X size={14} strokeWidth={2.4} />
        </button>
      </header>

      {/* the codon being read */}
      <div className="mx-3 mb-2 flex h-7 items-center gap-2 rounded-lg bg-(--b-group) px-2.5 text-[12.5px]" data-testid="bio-code-reading">
        {reading ? (
          <>
            <span className="text-(--b-soft)" dir="auto">
              {w("codon")} {num}
            </span>
            <span className="font-mono font-bold tracking-wider" dir="ltr">
              {reading}
            </span>
            <span className="text-(--b-faint)">→</span>
            {readAa === "Stop" ? (
              <span className="font-semibold" style={{ color: STOP_RED }} dir="auto">
                {w("stop")}
              </span>
            ) : (
              <span className="font-semibold" dir="auto">
                <span style={{ color: aaColor(readAa as AA) }}>{readAa}</span>
                <span className="text-(--b-ink-2)"> · {tx(AA_NAME[readAa as AA], lang)}</span>
              </span>
            )}
          </>
        ) : (
          <span className="text-(--b-faint)">—</span>
        )}
      </div>

      {!folded && (
        <div className="flex flex-col gap-2 overflow-y-auto px-3 pb-3">
          <Grid reading={reading} readAa={readAa} picked={picked} lang={lang} />
          {picked && (
            <div className="flex items-center gap-2 rounded-lg bg-(--b-group) px-2.5 py-1.5 text-[12.5px]" data-testid="bio-code-picked">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: picked === "Stop" ? STOP_RED : aaColor(picked as AA) }} />
              <span className="flex-1 font-semibold" dir="auto">
                {picked === "Stop" ? w("stop") : `${picked} · ${tx(AA_NAME[picked as AA], lang)}`}
              </span>
              <span className="text-(--b-soft)" dir="auto">
                {codonsOf(picked).length === 1 ? w("oneCodon") : `${codonsOf(picked).length} ${w("codons")}`}
              </span>
              <button
                type="button"
                aria-label={s.close}
                onClick={() => view.set({ codeAa: null })}
                className="grid h-5 w-5 place-items-center rounded-full text-(--b-soft) hover:bg-(--b-hover)"
              >
                <X size={12} strokeWidth={2.6} />
              </button>
            </div>
          )}
          <ul className="flex flex-col divide-y divide-(--b-sep) overflow-hidden rounded-lg bg-(--b-group) text-[11.5px] leading-snug" data-testid="bio-code-props">
            {PROPS.map((p) => (
              <li key={p.name.en} className="truncate px-2.5 py-[3px]" dir="auto">
                <span className="font-semibold text-(--b-ink)">{tx(p.name, lang)}</span>
                <span className="text-(--b-ink-2)">{lang === "fr" ? " : " : ": "}{tx(p.text, lang)}</span>
              </li>
            ))}
            <li className="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-2.5 py-[3px]">
              <span dir="auto">
                <span className="font-semibold" style={{ color: START_GREEN }}>
                  {w("start")}
                </span>{" "}
                <span className="font-mono" dir="ltr">
                  AUG
                </span>{" "}
                <span className="text-(--b-ink-2)">(Met)</span>
              </span>
              <span dir="auto">
                <span className="font-semibold" style={{ color: STOP_RED }}>
                  {w("stop")}
                </span>{" "}
                <span className="font-mono" dir="ltr">
                  UAA UAG UGA
                </span>
              </span>
            </li>
          </ul>
        </div>
      )}
    </section>
  );
}

/** the 4 × 4 grid of 16 cells, four codons each */
function Grid({ reading, readAa, picked, lang }: { reading: string | null; readAa: string | null; picked: string | null; lang: "en" | "fr" | "ar" }) {
  const w = (k: keyof typeof WORDS) => tx(WORDS[k], lang);
  return (
    <div dir="ltr" className="flex flex-col gap-1 text-[11.5px]" data-testid="bio-code-grid">
      <div className="grid grid-cols-[20px_repeat(4,1fr)_14px] items-end gap-x-1 text-center">
        <span className="text-[10px] font-semibold text-(--b-faint)" title={w("firstLong")}>
          {w("first")}
        </span>
        <span className="col-span-4 text-[10.5px] font-semibold text-(--b-soft)" dir="auto">
          {w("second")}
        </span>
        <span className="text-[10px] font-semibold text-(--b-faint)" title={w("thirdLong")}>
          {w("third")}
        </span>
        <span />
        {B.split("").map((b) => (
          <span key={b} className="font-mono text-[13px] font-bold" style={{ color: BASE_COLOR[b as "U"] }}>
            {b}
          </span>
        ))}
        <span />
      </div>
      {B.split("").map((f) => (
        <div key={f} className="grid grid-cols-[20px_repeat(4,1fr)_14px] gap-x-1">
          <span className="grid place-items-center rounded-md bg-(--b-group) font-mono text-[13px] font-bold" style={{ color: BASE_COLOR[f as "U"] }}>
            {f}
          </span>
          {B.split("").map((sB) => (
            <div key={sB} className="flex flex-col overflow-hidden rounded-md bg-(--b-group) py-px">
              {B.split("").map((th) => (
                <Line key={th} codon={f + sB + th} reading={reading} readAa={readAa} picked={picked} />
              ))}
            </div>
          ))}
          <span className="flex flex-col py-px">
            {B.split("").map((th) => (
              <span key={th} className="flex h-[16px] items-center justify-center font-mono text-[10.5px] font-bold" style={{ color: BASE_COLOR[th as "U"] }}>
                {th}
              </span>
            ))}
          </span>
        </div>
      ))}
    </div>
  );
}

function Line({ codon, reading, readAa, picked }: { codon: string; reading: string | null; readAa: string | null; picked: string | null }) {
  const aa = translate(codon);
  const stop = aa === "Stop";
  const start = codon === START_CODON;
  const color = stop ? STOP_RED : aaColor(aa as AA);
  const isRead = codon === reading;
  const twin = !isRead && readAa !== null && aa === readAa;
  const pick = picked !== null && aa === picked;
  const bg = isRead ? `${color}66` : pick ? `${color}40` : twin ? `${color}22` : "transparent";
  return (
    <button
      type="button"
      onClick={() => view.set({ codeAa: picked === aa ? null : aa })}
      className={`flex h-[16px] items-center justify-between px-1.5 text-start hover:bg-(--b-hover) ${isRead ? "outline outline-1 -outline-offset-1 outline-white/80" : ""}`}
      style={{ background: bg }}
      data-codon={codon}
      data-state={isRead ? "read" : pick ? "picked" : twin ? "twin" : undefined}
    >
      <span className={`font-mono tracking-wide ${isRead ? "font-bold text-(--b-ink)" : "text-(--b-ink-2)"}`}>{codon}</span>
      <span className="font-semibold" style={{ color: start ? START_GREEN : color }}>
        {stop ? "Stop" : aa}
      </span>
    </button>
  );
}

const CODE_WORDS = {
  first: { en: "1st letter", fr: "1re lettre", ar: "الحرف الأول" },
  third: { en: "3rd letter", fr: "3e lettre", ar: "الحرف الثالث" },
  title: { en: "The genetic code", fr: "Le code génétique", ar: "الشفرة الوراثية" },
} satisfies Record<string, Tx>;

/** the classic table for an exam: first letter in rows, second in columns, third on the right; each cell a codon and its
 *  amino acid (left out for the students in the blank one) */
export function codeTableOut(lang: "en" | "fr" | "ar", blank: boolean): TableOut {
  const head = [`${tx(CODE_WORDS.first, lang)}`, "U", "C", "A", "G", tx(CODE_WORDS.third, lang)];
  const rows: string[][] = [];
  for (const f of B)
    for (const th of B)
      rows.push([
        th === "U" ? f : "",
        ...[...B].map((sc) => {
          const codon = f + sc + th;
          const aa = translate(codon);
          return blank ? `${codon} …` : `${codon} ${aa === "Stop" ? "Stop" : aa}`;
        }),
        th,
      ]);
  return { id: "bio-code-table", name: tx(CODE_WORDS.title, lang), cells: [head, ...rows] };
}
