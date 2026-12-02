"use client";
// The oxygen-probe bench's two windows. The bench: with or without the enzyme, glucose or fructose, its concentration,
// one or two injections, the pH, the temperature; run; keep the run's initial speed. The results: the speeds kept, as
// a table and as a curve against the glucose concentration, the pH or the temperature; both can go to an exam.

import { Check, FilePlus2, Play, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { saveToExamLibrary } from "@/app/_labkit/examLibrary";
import { clock, useAfter } from "../../core/clock";
import type { Tx } from "../../core/lesson";
import { tx, useLang } from "../../i18n";
import { drawSpeed, type Look } from "./chart";
import { DOSES, initialSpeed, type RunConfig, STANDARD } from "./exao";
import { exaoStore, type ResultRow, seriesRows, useExao } from "./exaoState";
import { span } from "./timing";

type Lang = "en" | "fr" | "ar";
const W = {
  bench: { en: "Oxygen probe (ExAO)", fr: "Sonde à dioxygène (ExAO)", ar: "مسبار الأكسجين (التجريب المدعم بالحاسوب)" },
  results: { en: "Results: initial speeds", fr: "Résultats : vitesses initiales", ar: "النتائج: السرعات الابتدائية" },
  enzyme: { en: "Enzyme", fr: "Enzyme", ar: "الإنزيم" },
  with: { en: "With", fr: "Avec", ar: "بوجود" },
  without: { en: "Without", fr: "Sans", ar: "بدون" },
  substrate: { en: "Injected", fr: "Injecté", ar: "المادة المحقونة" },
  glucose: { en: "Glucose", fr: "Glucose", ar: "غلوكوز" },
  fructose: { en: "Fructose", fr: "Fructose", ar: "فركتوز" },
  dose: { en: "Concentration", fr: "Concentration", ar: "التركيز" },
  doses: { en: "Injections", fr: "Injections", ar: "عدد الحقن" },
  temp: { en: "Temperature", fr: "Température", ar: "درجة الحرارة" },
  run: { en: "Run", fr: "Lancer", ar: "تشغيل" },
  keep: { en: "Keep its speed", fr: "Garder sa vitesse", ar: "الاحتفاظ بسرعته" },
  speed: { en: "Initial speed", fr: "Vitesse initiale", ar: "السرعة الابتدائية" },
  against: { en: "Speed against", fr: "Vitesse en fonction de", ar: "السرعة بدلالة" },
  none: { en: "Run the bench, then keep each run's speed.", fr: "Lancez le banc, puis gardez la vitesse de chaque essai.", ar: "شغّل التجربة ثم احتفظ بسرعة كل محاولة." },
  curve: { en: "Curve to the exam", fr: "Courbe vers l'examen", ar: "المنحنى إلى الاختبار" },
  added: { en: "Added to the exam's images", fr: "Ajoutée aux images de l'examen", ar: "أضيفت إلى صور الاختبار" },
  clear: { en: "Clear", fr: "Effacer", ar: "مسح" },
  course: { en: "lesson", fr: "leçon", ar: "الدرس" },
} satisfies Record<string, Tx>;
export const BENCH_TITLE = W.bench;
export const RESULTS_TITLE = W.results;

type XVar = "dose" | "pH" | "temp";
const X: Record<XVar, { name: Tx; unit: string; max: number; step: number }> = {
  dose: { name: { en: "[glucose]", fr: "[glucose]", ar: "[غلوكوز]" }, unit: "mmol/L", max: 5, step: 1 },
  pH: { name: { en: "pH", fr: "pH", ar: "pH" }, unit: "", max: 14, step: 2 },
  temp: { name: { en: "Temperature", fr: "Température", ar: "درجة الحرارة" }, unit: "°C", max: 80, step: 10 },
};
const axisName = (x: XVar, lang: Lang) => `${tx(X[x].name, lang)}${X[x].unit ? ` (${X[x].unit})` : ""}`;

/** the run whose speed is kept: the user's (if run), or the lesson's first experiment */
const shownRun = (): RunConfig => exaoStore.get().manual ?? STANDARD;

function Seg<T extends string | number | boolean>({ value, options, onChange, testid }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void; testid: string }) {
  return (
    <div className="flex rounded-full bg-(--b-field) p-0.5" role="radiogroup" data-testid={testid}>
      {options.map((o) => (
        <button
          key={String(o.v)}
          type="button"
          role="radio"
          aria-checked={value === o.v}
          onClick={() => onChange(o.v)}
          className={`flex-1 rounded-full px-2 py-0.5 text-[12px] font-semibold ${value === o.v ? "bg-[#0a84ff] text-white" : "text-(--b-ink-2) hover:text-(--b-ink)"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 text-[12px]">
      <span className="w-[92px] shrink-0 text-(--b-ink-2)" dir="auto">
        {label}
      </span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function BenchPanel() {
  const lang = useLang();
  const { draft, manual, results } = useExao();
  const run = manual ?? STANDARD;
  const kept = results.some((r) => !r.lesson && JSON.stringify(r.cfg) === JSON.stringify(run));
  return (
    <div className="flex flex-col gap-2 px-3 pb-3" data-testid="bio-exao">
      <Row label={tx(W.enzyme, lang)}>
        <Seg value={draft.enzyme} onChange={(v) => exaoStore.setDraft({ enzyme: v })} options={[
            { v: true, label: tx(W.with, lang) },
            { v: false, label: tx(W.without, lang) },
          ]} testid="bio-exao-enzyme" />
      </Row>
      <Row label={tx(W.substrate, lang)}>
        <Seg value={draft.substrate} onChange={(v) => exaoStore.setDraft({ substrate: v })} options={[{ v: "glucose", label: tx(W.glucose, lang) }, { v: "fructose", label: tx(W.fructose, lang) }]} testid="bio-exao-substrate" />
      </Row>
      <Row label={tx(W.dose, lang)}>
        <select
          value={draft.dose}
          onChange={(e) => exaoStore.setDraft({ dose: Number(e.target.value) })}
          className="w-full rounded-lg border border-(--b-sep) bg-(--b-field) px-2 py-1 text-[12px] text-(--b-ink)"
          data-testid="bio-exao-dose"
          dir="ltr"
        >
          {DOSES.map((d) => (
            <option key={d} value={d}>
              {d} mmol/L
            </option>
          ))}
        </select>
      </Row>
      <Row label={tx(W.doses, lang)}>
        <Seg value={draft.doses} onChange={(v) => exaoStore.setDraft({ doses: v })} options={[{ v: 1 as const, label: "1" }, { v: 2 as const, label: "2" }]} testid="bio-exao-doses" />
      </Row>
      <Row label={`pH ${draft.pH.toFixed(1)}`}>
        <input type="range" min={2} max={12} step={0.5} value={draft.pH} onChange={(e) => exaoStore.setDraft({ pH: Number(e.target.value) })} className="w-full accent-[#4da3ff]" dir="ltr" aria-label="pH" data-testid="bio-exao-ph" />
      </Row>
      <Row label={`${tx(W.temp, lang)} ${draft.temp} °C`}>
        <input type="range" min={0} max={80} step={1} value={draft.temp} onChange={(e) => exaoStore.setDraft({ temp: Number(e.target.value) })} className="w-full accent-[#4da3ff]" dir="ltr" aria-label={tx(W.temp, lang)} data-testid="bio-exao-temp" />
      </Row>
      <div className="flex gap-2">
        <button type="button" onClick={() => exaoStore.run()} className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#0a84ff] text-[13px] font-semibold text-white hover:bg-[#0077ed]" data-testid="bio-exao-run">
          <Play size={13} strokeWidth={2.6} />
          {tx(W.run, lang)}
        </button>
        <button
          type="button"
          disabled={kept}
          onClick={() => exaoStore.keep(shownRun())}
          className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-full bg-(--b-field) text-[12.5px] font-semibold hover:bg-(--b-field-hover) disabled:opacity-50"
          data-testid="bio-exao-keep"
        >
          {kept ? <Check size={13} strokeWidth={2.6} /> : null}
          {tx(W.keep, lang)}
        </button>
      </div>
      <div className="text-[12px] text-(--b-ink-2)" dir="auto">
        {tx(W.speed, lang)}:{" "}
        <b className="tabular-nums text-[#30d158]" dir="ltr">
          {initialSpeed(run)} mg/L/min
        </b>
      </div>
    </div>
  );
}

/** the rows shown: the user's, and the lesson's series once the lesson has run it */
function useRows(): ResultRow[] {
  const { results } = useExao();
  const a = useAfter(span("speed").end);
  const b = useAfter(span("phcurve").end);
  const c = useAfter(span("tcurve").end);
  const t = c ? span("tcurve").end : b ? span("phcurve").end : a ? span("speed").end : 0;
  return [...seriesRows(t), ...results];
}

/** the rows that make one curve against x: those whose other two settings are the most common (one factor changed) */
function curveRows(rows: ResultRow[], x: XVar): ResultRow[] {
  const others = (["dose", "pH", "temp"] as XVar[]).filter((v) => v !== x);
  const key = (r: ResultRow) => `${r.cfg.substrate}|${r.cfg.enzyme}|${others.map((v) => r.cfg[v]).join("|")}`;
  const count = new Map<string, number>();
  for (const r of rows) count.set(key(r), (count.get(key(r)) ?? 0) + 1);
  let best = "";
  for (const [k, n] of count) if (!best || n > (count.get(best) ?? 0)) best = k;
  const seen = new Set<number>();
  return rows.filter((r) => key(r) === best && !seen.has(r.cfg[x]) && (seen.add(r.cfg[x]), true));
}

function Chart({ rows, x, look, lang }: { rows: ResultRow[]; x: XVar; look: Look; lang: Lang }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    drawSpeed(c.getContext("2d")!, c.width, c.height, curveRows(rows, x).map((r) => ({ x: r.cfg[x], y: r.vi })), axisName(x, lang), X[x].max, X[x].step, look);
  }, [rows, x, look, lang]);
  return <canvas ref={ref} width={672} height={392} className="w-full" data-testid="bio-exao-chart" />;
}

export function ResultsPanel() {
  const lang = useLang();
  const rows = useRows();
  const [x, setX] = useState<XVar>("dose");
  const [notice, setNotice] = useState(false);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(false), 2200);
    return () => clearTimeout(id);
  }, [notice]);
  const toExam = async () => {
    const c = document.createElement("canvas");
    c.width = 960;
    c.height = 560;
    drawSpeed(c.getContext("2d")!, c.width, c.height, curveRows(rows, x).map((r) => ({ x: r.cfg[x], y: r.vi })), axisName(x, lang), X[x].max, X[x].step, "paper");
    const r = await saveToExamLibrary({ id: `bio-enzymes-speed-${x}`, name: `${tx(W.against, lang)} ${axisName(x, lang)}`, kind: "image", subjects: ["Sciences"], cycles: ["lycee"], src: c.toDataURL("image/png"), ratio: c.width / c.height });
    setNotice(r !== "failed");
  };
  return (
    <div className="flex flex-col gap-2 px-3 pb-3" data-testid="bio-results">
      <Row label={tx(W.against, lang)}>
        <Seg value={x} onChange={setX} options={(Object.keys(X) as XVar[]).map((v) => ({ v, label: tx(X[v].name, lang) }))} testid="bio-results-x" />
      </Row>
      {rows.length ? (
        <>
          <Chart rows={rows} x={x} look="panel" lang={lang} />
          <table className="w-full border-collapse text-[11.5px]" dir="ltr">
            <thead>
              <tr className="text-(--b-soft)">
                <th className="py-1 text-start font-semibold">[S]</th>
                <th className="px-1 py-1 text-center font-semibold">pH</th>
                <th className="px-1 py-1 text-center font-semibold">°C</th>
                <th className="px-1 py-1 text-end font-semibold">Vi</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-(--b-sep)">
                  <td className="py-1 tabular-nums">
                    {r.cfg.dose} {r.cfg.substrate === "fructose" ? tx(W.fructose, lang).toLowerCase() : ""}
                    {!r.cfg.enzyme ? ` · ${tx(W.without, lang).toLowerCase()} ${tx(W.enzyme, lang).toLowerCase()}` : ""}
                  </td>
                  <td className="px-1 py-1 text-center tabular-nums">{r.cfg.pH}</td>
                  <td className="px-1 py-1 text-center tabular-nums">{r.cfg.temp}</td>
                  <td className="px-1 py-1 text-end font-semibold tabular-nums text-[#30d158]">{r.vi}</td>
                  <td className="w-6 text-end">
                    {r.lesson ? (
                      <span className="text-[10px] text-(--b-soft)">{tx(W.course, lang)}</span>
                    ) : (
                      <button type="button" aria-label={tx(W.clear, lang)} onClick={() => exaoStore.remove(r.id)} className="grid h-5 w-5 place-items-center rounded-full text-(--b-ink-2) hover:bg-(--b-hover)">
                        <Trash2 size={11} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <button type="button" onClick={toExam} className="flex h-8 items-center justify-center gap-1.5 rounded-full bg-(--b-field) text-[12.5px] font-semibold hover:bg-(--b-field-hover)" data-testid="bio-results-curve">
            {notice ? <Check size={13} strokeWidth={2.6} /> : <FilePlus2 size={13} strokeWidth={2.4} />}
            {notice ? tx(W.added, lang) : tx(W.curve, lang)}
          </button>
        </>
      ) : (
        <p className="text-[12px] text-(--b-ink-2)" dir="auto">
          {tx(W.none, lang)}
        </p>
      )}
    </div>
  );
}

/** the results as an exam table (blank: the speeds left for the students) */
export function resultsOut(lang: Lang, blank: boolean) {
  const t = clock.get().t;
  const rows = [...seriesRows(t), ...exaoStore.get().results];
  const head = [`[S] (mmol/L)`, tx(W.substrate, lang), "pH", `${tx(W.temp, lang)} (°C)`, tx(W.enzyme, lang), `Vi (mg/L/min)`];
  const cells = rows.map((r) => [String(r.cfg.dose), tx(W[r.cfg.substrate], lang), String(r.cfg.pH), String(r.cfg.temp), tx(r.cfg.enzyme ? W.with : W.without, lang), blank ? "" : String(r.vi)]);
  return { id: "bio-enzymes-results", name: tx(W.results, lang), cells: [head, ...cells] };
}
