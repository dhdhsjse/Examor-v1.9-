"use client";
// Pictures for exams: the view as it is shown (its level, its moment, the camera, the microscope), on white like a
// textbook figure, cropped; with the parts' names, with numbers and a key, or with no labels (for the students to name
// them). To the exam editor's images ("My images"), or to a PNG file.

import { ImageDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { type ExamImage, saveToExamLibrary } from "@/app/_labkit/examLibrary";
import { savePicture } from "@/app/_labkit/labFiles";
import type { Lesson } from "../core/lesson";
import { capture, type LabelMode } from "../core/photo";
import { view } from "../core/view";
import { tx, useLang } from "../i18n";
import { STRINGS } from "../strings";

/** the exam library's levels from the lesson's year (2AS, 3AS…: secondary school) */
const cycles = () => ["lycee"];

export function ExportMenu({ lesson }: { lesson: Lesson }) {
  const lang = useLang();
  const s = STRINGS[lang];
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 2600);
    return () => clearTimeout(id);
  }, [notice]);

  const go = async (mode: LabelMode, to: "exam" | "file") => {
    setOpen(false);
    setBusy(true);
    try {
      const level = lesson.levels[view.get().level];
      const pic = await capture(mode, (id) => (lesson.elements[id] ? tx(lesson.elements[id].name, lang) : id), lang === "ar");
      if (!pic) return setNotice(s.nothingToExport);
      const what = `${tx(lesson.title, lang)} · ${level ? tx(level.name, lang) : ""}`;
      if (to === "file") {
        await savePicture(await (await fetch(pic.url)).blob(), `${what}.png`, "png");
        return;
      }
      const item: ExamImage = {
        // the same view exported again (same lesson, level and labels) replaces itself
        id: `bio-${lesson.id}-${view.get().level}-${mode}`,
        name: `${what} · ${s.exportMode[mode]}`,
        kind: "image",
        subjects: ["Sciences"],
        cycles: cycles(),
        src: pic.url,
        ratio: pic.w / pic.h,
      };
      setNotice((await saveToExamLibrary(item)) !== "failed" ? s.addedToExam : s.exportFailed);
    } finally {
      setBusy(false);
    }
  };

  const item = (label: string, onClick: () => void, testid: string) => (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className="flex items-center rounded-lg px-2.5 py-1.5 text-start text-[13px] hover:bg-(--b-hover)"
      data-testid={testid}
    >
      <span dir="auto">{label}</span>
    </button>
  );

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        title={s.exportPicture}
        disabled={busy}
        onClick={() => setOpen((o) => !o)}
        className="grid h-7 w-7 place-items-center rounded-full text-(--b-ink-2) hover:bg-(--b-hover) hover:text-(--b-ink) disabled:opacity-50"
        data-testid="bio-export"
      >
        <ImageDown size={15} strokeWidth={2.2} />
      </button>
      {open && (
        <div role="menu" className="bio-glass absolute end-0 top-10 z-20 flex min-w-[250px] flex-col rounded-xl p-1">
          <span className="px-2.5 pt-1.5 pb-1 text-[11px] font-semibold tracking-wide text-(--b-soft) uppercase" dir="auto">
            {s.toExam}
          </span>
          {item(s.exportMode.names, () => go("names", "exam"), "bio-export-names")}
          {item(s.exportMode.numbers, () => go("numbers", "exam"), "bio-export-numbers")}
          {item(s.exportMode.none, () => go("none", "exam"), "bio-export-none")}
          <div className="my-1 h-px bg-(--b-sep)" />
          {item(s.toFile, () => go("names", "file"), "bio-export-file")}
        </div>
      )}
      {notice && (
        <div className="bio-glass absolute end-0 top-10 z-20 rounded-lg px-3 py-1.5 text-[12.5px] whitespace-nowrap" role="status" data-testid="bio-export-notice">
          <span dir="auto">{notice}</span>
        </div>
      )}
    </div>
  );
}
