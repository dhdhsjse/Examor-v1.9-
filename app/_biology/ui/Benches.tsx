"use client";
// The experiments of a lesson, each replayed on its own (a bench): a menu in the top bar lists them; picking one goes to
// its level and plays only its stretch of the timeline; a bar under the phase title names it, replays it, and leaves it.

import { Check, ChevronDown, FlaskConical, RotateCcw, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { clock } from "../core/clock";
import type { Lesson } from "../core/lesson";
import { useView, view } from "../core/view";
import { tx, useLang } from "../i18n";
import { STRINGS } from "../strings";

/** the stretch of time of an experiment (its phase, or its step), ending just before the next one begins (stopped
 *  on its very end, the view would show the next phase's first moment) */
function rangeOf(lesson: Lesson, phase: string): [number, number] | null {
  for (const p of lesson.phases) {
    if (p.id === phase) return [p.start, p.end - 0.05];
    const st = p.steps?.find((s) => s.id === phase);
    if (st) return [st.start, st.end - 0.05];
  }
  return null;
}

/** start an experiment on its own: its level, its stretch of time, playing */
export function startBench(lesson: Lesson, id: string) {
  const e = lesson.experiments?.find((x) => x.id === id);
  const r = e && rangeOf(lesson, e.phase);
  if (!e || !r) return;
  view.set({ bench: id });
  clock.pause();
  clock.setRange(r);
  clock.seek(r[0]);
  if (view.get().level !== e.level && lesson.levels[e.level]) view.dive(e.level, [0, 0, 0]);
  clock.play();
}

export function leaveBench() {
  view.set({ bench: null });
  clock.setRange(null);
}

export function ExperimentsMenu({ lesson }: { lesson: Lesson }) {
  const lang = useLang();
  const s = STRINGS[lang];
  const bench = useView((v) => v.bench);
  const [open, setOpen] = useState(false);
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
  if (!lesson.experiments?.length) return null;
  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        title={s.experiments}
        onClick={() => setOpen((o) => !o)}
        className={`bio-glass flex h-9 items-center gap-1.5 rounded-full ps-3 pe-2.5 text-[13px] font-semibold hover:bg-(--b-hover) ${bench ? "text-[#4da3ff]" : ""}`}
        data-testid="bio-experiments"
      >
        <FlaskConical size={15} strokeWidth={2.2} className={bench ? "" : "text-(--b-soft)"} />
        <span className="max-sm:hidden">{s.experiments}</span>
        <ChevronDown size={14} strokeWidth={2.4} className="text-(--b-soft)" />
      </button>
      {open && (
        <div role="menu" className="bio-glass absolute start-0 top-11 z-20 flex min-w-[260px] flex-col rounded-xl p-1">
          {lesson.experiments.map((e) => (
            <button
              key={e.id}
              type="button"
              role="menuitemradio"
              aria-checked={bench === e.id}
              onClick={() => {
                setOpen(false);
                startBench(lesson, e.id);
              }}
              className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-start text-[13px] hover:bg-(--b-hover)"
              data-testid={`bio-exp-${e.id}`}
            >
              <Check size={14} strokeWidth={2.6} className={bench === e.id ? "text-(--b-accent)" : "invisible"} />
              <span className="flex-1 font-medium" dir="auto">
                {tx(e.name, lang)}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** the experiment being replayed alone: its name, replay, leave */
export function BenchBar({ lesson }: { lesson: Lesson }) {
  const lang = useLang();
  const s = STRINGS[lang];
  const bench = useView((v) => v.bench);
  const e = lesson.experiments?.find((x) => x.id === bench);
  if (!e) return null;
  return (
    <div className="bio-glass pointer-events-auto mt-2 flex h-8 items-center gap-1 rounded-full ps-3 pe-1 text-[12.5px]" data-testid="bio-bench">
      <FlaskConical size={14} strokeWidth={2.2} className="text-[#4da3ff]" />
      <span className="px-1 font-semibold" dir="auto">
        {tx(e.name, lang)}
      </span>
      <button
        type="button"
        title={s.replay}
        aria-label={s.replay}
        onClick={() => startBench(lesson, e.id)}
        className="grid h-6 w-6 place-items-center rounded-full text-(--b-ink-2) hover:bg-(--b-hover)"
        data-testid="bio-bench-replay"
      >
        <RotateCcw size={13} strokeWidth={2.4} />
      </button>
      <button
        type="button"
        title={s.wholeLesson}
        aria-label={s.wholeLesson}
        onClick={leaveBench}
        className="grid h-6 w-6 place-items-center rounded-full text-(--b-ink-2) hover:bg-(--b-hover)"
        data-testid="bio-bench-leave"
      >
        <X size={14} strokeWidth={2.4} />
      </button>
    </div>
  );
}
