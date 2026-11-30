"use client";
// At the end of a lesson, the lesson that follows on (when it exists): one button.

import { ArrowRight } from "lucide-react";
import { useSyncExternalStore } from "react";
import { clock } from "../core/clock";
import type { Lesson } from "../core/lesson";
import { tx, useLang } from "../i18n";
import { STRINGS } from "../strings";

export function NextLesson({ lesson, lessons, onLesson }: { lesson: Lesson; lessons: Lesson[]; onLesson: (id: string, entry?: { level?: string; t?: number }) => void }) {
  const lang = useLang();
  const s = STRINGS[lang];
  const ended = useSyncExternalStore(
    clock.subscribe,
    () => clock.get().t >= lesson.duration - 0.05,
    () => false,
  );
  const next = lesson.next ? lessons.find((l) => l.id === lesson.next!.lesson) : null;
  if (!next || !ended) return null;
  return (
    <button
      type="button"
      onClick={() => onLesson(next.id, { level: lesson.next!.level, t: lesson.next!.t })}
      className="bio-phase bio-glass pointer-events-auto flex h-10 items-center gap-2 rounded-full ps-4 pe-3 text-[14px] font-semibold text-(--b-ink) hover:bg-(--b-hover)"
      data-testid="bio-next-lesson"
    >
      <span className="text-(--b-soft)">{s.next}</span>
      <span dir="auto">{tx(next.title, lang)}</span>
      <ArrowRight size={16} strokeWidth={2.4} className="rtl:rotate-180" />
    </button>
  );
}
