"use client";
// The comparison table, at the side of the comparison level: one column per cell, one row per part (yes, no, or a word),
// the parts shared by all first. A click on a row lights that part in every cell (again: off). It scrolls when the screen
// is short, folds to its title, and closes (the "Table" switch in the top bar opens it again).

import { Check, ChevronDown, Columns3, Minus, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { Lesson } from "../core/lesson";
import { useView, view } from "../core/view";
import { tx, useLang } from "../i18n";
import { STRINGS } from "../strings";
import { AddTable, type TableOut } from "./AddTable";

export function CompareTable({ lesson }: { lesson: Lesson }) {
  const lang = useLang();
  const s = STRINGS[lang];
  const level = useView((v) => v.level);
  const marked = useView((v) => v.marked);
  const open = useView((v) => v.compareTable);
  const [folded, setFolded] = useState(false);
  const c = lesson.compare;
  const shown = !!c && level === c.level;
  // leaving the comparison: nothing stays lit
  useEffect(() => {
    if (!shown && view.get().marked) view.set({ marked: null });
  }, [shown]);
  if (!c || !shown || !open) return null;
  const key = (ids: string[]) => ids.join(",");
  const on = marked ? key(marked) : "";
  return (
    <section
      className="bio-card bio-glass pointer-events-auto flex max-h-full min-h-0 w-[330px] flex-col overflow-hidden rounded-2xl"
      aria-label={tx(c.name, lang)}
      data-testid="bio-compare"
    >
      <header className="flex shrink-0 items-center gap-2 px-3 pt-2.5 pb-2">
        <Columns3 size={15} strokeWidth={2.2} className="text-(--b-soft)" />
        <h2 className="flex-1 text-[14px] font-semibold" dir="auto">
          {tx(c.name, lang)}
        </h2>
        <AddTable make={(blank) => compareOut(lesson, lang, blank)} />
        <button
          type="button"
          aria-expanded={!folded}
          title={tx(c.name, lang)}
          onClick={() => setFolded((f) => !f)}
          className="grid h-6 w-6 place-items-center rounded-full text-(--b-ink-2) hover:bg-(--b-hover)"
          data-testid="bio-compare-fold"
        >
          <ChevronDown size={15} strokeWidth={2.4} className={folded ? "-rotate-90 rtl:rotate-90" : ""} />
        </button>
        <button
          type="button"
          aria-label={s.close}
          title={s.close}
          onClick={() => view.set({ compareTable: false, marked: null })}
          className="grid h-6 w-6 place-items-center rounded-full text-(--b-ink-2) hover:bg-(--b-hover)"
          data-testid="bio-compare-close"
        >
          <X size={14} strokeWidth={2.4} />
        </button>
      </header>
      {!folded && (
        // the table scrolls inside the window when the window is taller than the room it has
        <div className="min-h-0 overflow-y-auto pb-2" data-testid="bio-compare-body">
          <table className="w-full border-collapse text-[12px]">
            <thead className="sticky top-0 z-[1] bg-[#1c1c1e] shadow-[0_1px_0_rgb(255_255_255/0.08)]">
              <tr className="text-(--b-soft)">
                <th />
                {c.columns.map((col, i) => (
                  <th key={i} className="px-1 py-1.5 text-center font-semibold" dir="auto">
                    {tx(col, lang)}
                  </th>
                ))}
              </tr>
            </thead>
            {c.groups.map((g, gi) => (
              <tbody key={gi}>
                <tr>
                  <td colSpan={c.columns.length + 1} className="px-4 pt-2 pb-1 text-[11px] font-semibold tracking-wide text-(--b-soft) uppercase" dir="auto">
                    {tx(g.name, lang)}
                  </td>
                </tr>
                {g.rows.map((r, ri) => {
                  const active = on === key(r.ids);
                  return (
                    <tr
                      key={ri}
                      onClick={() => view.set({ marked: active ? null : r.ids })}
                      className={`cursor-pointer border-t border-(--b-sep) ${active ? "bg-(--b-accent-soft)" : "hover:bg-(--b-hover)"}`}
                      data-testid="bio-compare-row"
                    >
                      <td className={`px-4 py-1.5 font-medium ${active ? "text-[#4da3ff]" : "text-(--b-ink)"}`} dir="auto">
                        {tx(r.name, lang)}
                      </td>
                      {r.has.map((h, i) => (
                        <td key={i} className="px-1 py-1.5 text-center">
                          {h === true ? (
                            <Check size={15} strokeWidth={2.6} className="inline text-[#30d158]" />
                          ) : h === false ? (
                            <Minus size={15} strokeWidth={2.2} className="inline text-(--b-faint)" />
                          ) : (
                            <span className="text-[11px] leading-tight text-(--b-ink-2)" dir="auto">
                              {tx(h, lang)}
                            </span>
                          )}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            ))}
          </table>
        </div>
      )}
    </section>
  );
}

/** the comparison for an exam: the parts in rows (by group), the cells in columns, + or − (or the word); blank: the marks
 *  left for the students */
function compareOut(lesson: Lesson, lang: "en" | "fr" | "ar", blank: boolean): TableOut {
  const c = lesson.compare!;
  const rows: string[][] = [["", ...c.columns.map((x) => tx(x, lang))]];
  for (const g of c.groups) {
    rows.push([tx(g.name, lang), ...c.columns.map(() => "")]);
    for (const r of g.rows) rows.push([tx(r.name, lang), ...r.has.map((h) => (blank ? "" : h === true ? "+" : h === false ? "−" : tx(h, lang)))]);
  }
  return { id: `bio-${lesson.id}-compare`, name: `${tx(lesson.title, lang)} · ${tx(lesson.levels[c.level].name, lang)}`, cells: rows };
}
