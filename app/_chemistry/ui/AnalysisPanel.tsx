"use client";

import { Check, Plus, X } from "lucide-react";
import { check, expectedOf, tablesOf, type Progress } from "../core/analysis";
import { FORMULA, NEEDS_SPECIES, QUANTITIES, type Answer, type Quantity } from "../core/answers";
import type { Item } from "../core/bench";
import { addedOf } from "../core/contents";
import { SOLIDS } from "../core/solids";
import { SPECIES } from "../core/species";
import { actions } from "../core/useLab";
import { useI18n } from "../i18n";
import { Section, sig } from "./ContentsPanel";
import { Equation, Formula } from "./format";

// The analysis of a container (step 8): the progress table of each reaction in it (with "Show what's inside"), and the
// student's own calculations, checked (✓ / ✗, ±2 %) only when "Show what's inside" is on; the answers are kept with the bench.

const formulaOf = (id: string) => SOLIDS[id]?.formula ?? SPECIES[id]?.formula ?? id;
const mmol = (mol: number) => sig(mol * 1000);

export function AnalysisSections({ item, items, inside }: { item: Item; items: Item[]; inside: boolean }) {
  const tables = inside ? tablesOf(item.content) : [];
  return (
    <>
      {tables.map((p) => (
        <ProgressSection key={p.id} p={p} half={item.content?.half?.[p.id]} />
      ))}
      <CalcSection item={item} items={items} inside={inside} />
    </>
  );
}

function ProgressSection({ p, half }: { p: Progress; half?: number }) {
  const { t } = useI18n();
  const cell = (col: Progress["columns"][number], v: number) => (col.solvent ? t("analysis.excess") : mmol(v));
  const during = (col: Progress["columns"][number]) =>
    col.solvent ? t("analysis.excess") : `${mmol(col.n0)} ${col.side === "r" ? "−" : "+"} ${col.k === 1 ? "" : col.k}x`;
  return (
    <section className="border-b border-(--c-edge) p-4" data-testid="progress">
      <h3 className="label-caps mb-2">{t("analysis.progress")}</h3>
      <div className="mb-2 text-[12.5px] font-bold">
        <Equation eq={p.equation} />
      </div>
      <div className="thin-scroll overflow-x-auto rounded-xl border border-(--c-edge)">
        <table className="w-full text-[11.5px]" dir="ltr">
          <thead className="bg-(--c-paper) text-(--c-soft)">
            <tr>
              <th className="px-2 py-1.5 text-start font-bold">{t("analysis.state")}</th>
              <th className="px-2 py-1.5 text-start font-bold">x</th>
              {p.columns.map((col) => (
                <th key={`${col.side}${col.id}`} className="whitespace-nowrap px-2 py-1.5 text-end font-bold text-(--c-ink)">
                  <Formula f={formulaOf(col.id)} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="font-semibold">
            <tr className="border-t border-(--c-edge)">
              <td className="px-2 py-1.5">{t("analysis.initial")}</td>
              <td className="px-2 py-1.5">0</td>
              {p.columns.map((col) => (
                <td key={col.id} className="whitespace-nowrap px-2 py-1.5 text-end">
                  {cell(col, col.n0)}
                </td>
              ))}
            </tr>
            <tr className="border-t border-(--c-edge)">
              <td className="px-2 py-1.5">{t("analysis.during")}</td>
              <td className="px-2 py-1.5">x</td>
              {p.columns.map((col) => (
                <td key={col.id} className="whitespace-nowrap px-2 py-1.5 text-end">
                  {during(col)}
                </td>
              ))}
            </tr>
            <tr className="border-t border-(--c-edge)">
              <td className="px-2 py-1.5">{t("analysis.final")}</td>
              <td className="px-2 py-1.5">
                x<sub>f</sub>
              </td>
              {p.columns.map((col) => (
                <td key={col.id} className="whitespace-nowrap px-2 py-1.5 text-end" data-testid={`final-${col.id}`}>
                  {cell(col, col.nf)}
                  {col.gas && <span className="text-(--c-soft)"> ↑</span>}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <div className="mt-1.5 text-[11px] text-(--c-soft)">{t("analysis.unit")}</div>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[12.5px]" dir="ltr" data-testid="progress-values">
        <dt className="font-bold">
          x<sub>f</sub>
        </dt>
        <dd className="text-end font-semibold">{mmol(p.xf)} mmol</dd>
        <dt className="font-bold">
          x<sub>max</sub>
        </dt>
        <dd className="text-end font-semibold">{mmol(p.xmax)} mmol</dd>
        <dt className="font-bold">τ</dt>
        <dd className="text-end font-semibold" data-testid="tau">
          {p.tau === null ? "—" : sig(p.tau)}
        </dd>
        {p.Qr !== undefined && (
          <>
            <dt className="font-bold">
              Q<sub>r</sub> · K
            </dt>
            <dd className="text-end font-semibold">
              {sig(p.Qr)} · {sig(p.K!)}
            </dd>
          </>
        )}
        {half !== undefined && (
          <>
            <dt className="font-bold">t½</dt>
            <dd className="text-end font-semibold">{sig(half)} s</dd>
          </>
        )}
      </dl>
      <div className="mt-2 text-[12.5px] font-bold" data-testid="limiting">
        {p.limiting ? (
          <>
            {t("analysis.limiting")} : <Formula f={formulaOf(p.limiting)} />
          </>
        ) : (
          t("analysis.stoich")
        )}
      </div>
    </section>
  );
}

function CalcSection({ item, items, inside }: { item: Item; items: Item[]; inside: boolean }) {
  const { t } = useI18n();
  const answers = item.answers ?? [];
  const species = item.content ? Object.keys(addedOf(item.content)) : [];
  const set = (k: number, a: Partial<Answer>) =>
    actions.setAnswers(
      item.id,
      answers.map((x, i) => (i === k ? { ...x, ...a } : x)),
    );
  const input = "h-8 min-w-0 rounded-full border border-(--c-edge) bg-(--c-paper) px-2.5 text-xs font-bold outline-none";
  return (
    <Section title={t("calc.title")} testid="calc">
      <div className="space-y-3">
        {answers.map((a, k) => {
          const ok = inside ? check(a, expectedOf(items, item.id, a.q, a.sp)) : null;
          return (
            <div key={k} className="rounded-2xl border border-(--c-edge) bg-(--c-paper) p-2.5" data-testid="answer">
              <div className="flex items-center gap-1.5">
                <select
                  value={a.q}
                  onChange={(e) => set(k, { q: e.target.value as Quantity, v: "" })}
                  aria-label={t("calc.title")}
                  data-testid="answer-q"
                  className={`${input} flex-1 bg-(--c-panel)`}
                >
                  {QUANTITIES.map((q) => (
                    <option key={q} value={q}>
                      {t(`calc.q.${q}`)}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    actions.setAnswers(
                      item.id,
                      answers.filter((_, i) => i !== k),
                    )
                  }
                  aria-label={t("calc.remove")}
                  title={t("calc.remove")}
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-(--c-soft) hover:bg-(--c-hover) hover:text-(--c-ink)"
                >
                  <X size={14} />
                </button>
              </div>
              <div className="mt-1 px-1 text-[11px] text-(--c-soft)" dir="ltr">
                {FORMULA[a.q].f}
              </div>
              <div className="mt-1.5 flex items-center gap-1.5" dir="ltr">
                {(NEEDS_SPECIES.has(a.q) || a.q === "limiting") && (
                  <select
                    value={a.q === "limiting" ? a.v : (a.sp ?? "")}
                    onChange={(e) => (a.q === "limiting" ? set(k, { v: e.target.value }) : set(k, { sp: e.target.value }))}
                    aria-label={t("calc.species")}
                    data-testid="answer-sp"
                    className={`${input} flex-1`}
                  >
                    <option value="">—</option>
                    {species.map((sp) => (
                      <option key={sp} value={sp}>
                        {formulaOf(sp)}
                      </option>
                    ))}
                  </select>
                )}
                {a.q !== "limiting" && (
                  <>
                    <input
                      value={a.v}
                      inputMode="decimal"
                      onChange={(e) => set(k, { v: e.target.value })}
                      placeholder="0"
                      aria-label={t(`calc.q.${a.q}`)}
                      data-testid="answer-v"
                      className={`${input} flex-1 text-end select-text`}
                    />
                    {FORMULA[a.q].unit && <span className="text-xs font-semibold text-(--c-soft)">{FORMULA[a.q].unit}</span>}
                  </>
                )}
                {ok !== null && (
                  <span
                    className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${ok ? "bg-(--c-green) text-(--c-green-ink)" : "bg-(--c-pink) text-(--c-red-ink)"}`}
                    title={ok ? t("calc.right") : t("calc.wrong")}
                    aria-label={ok ? t("calc.right") : t("calc.wrong")}
                    data-testid={ok ? "answer-right" : "answer-wrong"}
                  >
                    {ok ? <Check size={14} /> : <X size={14} />}
                  </span>
                )}
              </div>
            </div>
          );
        })}
        <button
          type="button"
          onClick={() => actions.setAnswers(item.id, [...answers, { q: "xmax", v: "" }])}
          data-testid="answer-add"
          className="flex h-8 items-center gap-1.5 rounded-full border border-(--c-edge) px-3 text-xs font-bold hover:bg-(--c-hover)"
        >
          <Plus size={14} />
          {t("calc.add")}
        </button>
      </div>
    </Section>
  );
}
