"use client";
// "Add to the exam" for a window's table: an ordinary table in the exam editor's library (the teacher edits it in Table
// Studio), filled in, or with the answers left blank for the students.

import { FilePlus2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { saveToExamLibrary } from "@/app/_labkit/examLibrary";
import { useLang } from "../i18n";
import { STRINGS } from "../strings";

export interface TableOut {
  /** stays the same for the same table (added again, it replaces itself) */
  id: string;
  name: string;
  /** the first row is the header */
  cells: string[][];
}

export function AddTable({ make }: { make: (blank: boolean) => TableOut }) {
  const lang = useLang();
  const s = STRINGS[lang];
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener("pointerdown", away);
    return () => window.removeEventListener("pointerdown", away);
  }, [open]);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 2400);
    return () => clearTimeout(id);
  }, [notice]);
  const add = async (blank: boolean) => {
    setOpen(false);
    const t = make(blank);
    const r = await saveToExamLibrary({ id: t.id + (blank ? "-blank" : ""), name: t.name + (blank ? ` · ${s.tableBlank}` : ""), kind: "table", subjects: ["Sciences"], cycles: ["lycee"], cells: t.cells });
    setNotice(r !== "failed" ? s.addedToExam : s.exportFailed);
  };
  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        title={s.addTable}
        aria-label={s.addTable}
        onClick={() => setOpen((o) => !o)}
        className="grid h-6 w-6 place-items-center rounded-full text-(--b-ink-2) hover:bg-(--b-hover)"
        data-testid="bio-add-table"
      >
        <FilePlus2 size={14} strokeWidth={2.2} />
      </button>
      {open && (
        <div role="menu" className="bio-glass absolute end-0 top-8 z-30 flex min-w-[200px] flex-col rounded-xl p-1">
          <span className="px-2.5 pt-1.5 pb-1 text-[11px] font-semibold tracking-wide text-(--b-soft) uppercase" dir="auto">
            {s.addTable}
          </span>
          {([false, true] as const).map((blank) => (
            <button
              key={String(blank)}
              type="button"
              role="menuitem"
              onClick={() => add(blank)}
              className="rounded-lg px-2.5 py-1.5 text-start text-[13px] hover:bg-(--b-hover)"
              data-testid={`bio-add-table-${blank ? "blank" : "filled"}`}
            >
              <span dir="auto">{blank ? s.tableBlank : s.tableFilled}</span>
            </button>
          ))}
        </div>
      )}
      {notice && (
        <div className="bio-glass absolute end-0 top-8 z-30 rounded-lg px-3 py-1.5 text-[12.5px] whitespace-nowrap" role="status" data-testid="bio-add-table-notice">
          <span dir="auto">{notice}</span>
        </div>
      )}
    </div>
  );
}
