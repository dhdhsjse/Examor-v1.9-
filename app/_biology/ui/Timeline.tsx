"use client";
// The lesson's timeline: play / pause, phase by phase back and forth, the track (one segment per phase, drag to any
// moment, click a phase's name to jump to its start), the time, and the speed.

import { Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { clock, phaseAt, SPEEDS, useClock } from "../core/clock";
import type { Lesson } from "../core/lesson";
import { fmtTime } from "../core/math";
import { tx, useLang } from "../i18n";
import { STRINGS } from "../strings";

export function Timeline({ lesson }: { lesson: Lesson }) {
  const lang = useLang();
  const s = STRINGS[lang];
  const { t, playing, speed, duration, range } = useClock();
  const phases = lesson.phases;
  const cur = phaseAt(phases, t);
  const curIdx = phases.indexOf(cur);
  const track = useRef<HTMLDivElement>(null);
  const resume = useRef(false);

  const at = (clientX: number) => {
    const r = track.current!.getBoundingClientRect();
    return Math.min(Math.max((clientX - r.left) / r.width, 0), 1) * duration;
  };
  const prev = () => {
    // back to this phase's start, or to the one before when already there
    const i = t - cur.start > 1 ? curIdx : Math.max(curIdx - 1, 0);
    clock.seek(phases[i].start);
  };
  const next = () => clock.seek(curIdx < phases.length - 1 ? phases[curIdx + 1].start : duration);

  return (
    <div
      className="bio-glass pointer-events-auto grid w-[min(980px,calc(100vw-32px))] grid-cols-[auto_auto_auto_minmax(0,1fr)_auto_auto] items-center gap-x-2 gap-y-0.5 rounded-2xl px-3 pt-2.5 pb-1.5"
      dir="ltr"
      data-testid="bio-timeline"
    >
        <IconButton label={s.prevPhase} onClick={prev} testid="bio-prev">
          <SkipBack size={16} strokeWidth={2.2} />
        </IconButton>
        <button
          type="button"
          aria-label={playing ? s.pause : s.play}
          title={playing ? s.pause : s.play}
          onClick={() => clock.toggle()}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-(--b-ink) text-[#000] transition-transform active:scale-95"
          data-testid="bio-play"
        >
          {playing ? <Pause size={16} fill="currentColor" strokeWidth={0} /> : <Play size={16} fill="currentColor" strokeWidth={0} className="ms-0.5" />}
        </button>
        <IconButton label={s.nextPhase} onClick={next} testid="bio-next">
          <SkipForward size={16} strokeWidth={2.2} />
        </IconButton>

        <div
          ref={track}
          role="slider"
          tabIndex={0}
          aria-label={s.timeline}
          aria-valuemin={0}
          aria-valuemax={duration}
          aria-valuenow={Math.round(t)}
          aria-valuetext={`${fmtTime(t)} · ${tx(cur.name, lang)}`}
          className="relative mx-2 h-8 min-w-0 flex-1 cursor-pointer touch-none"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            resume.current = clock.get().playing;
            clock.pause();
            clock.seek(at(e.clientX));
          }}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) clock.seek(at(e.clientX));
          }}
          onPointerUp={(e) => {
            e.currentTarget.releasePointerCapture(e.pointerId);
            if (resume.current) clock.play();
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") clock.seek(t - (e.shiftKey ? 10 : 2));
            else if (e.key === "ArrowRight") clock.seek(t + (e.shiftKey ? 10 : 2));
            else return;
            e.preventDefault();
            e.stopPropagation();
          }}
          data-testid="bio-track"
        >
          {/* the stretch played alone (an experiment replayed on its own) */}
          {range && (
            <div
              className="pointer-events-none absolute inset-y-0.5 rounded-lg border border-[#4da3ff]/70 bg-[#0a84ff]/15"
              style={{ left: `${(range[0] / duration) * 100}%`, width: `${((range[1] - range[0]) / duration) * 100}%` }}
              data-testid="bio-range"
            />
          )}
          {phases.map((p) => {
            const l = (p.start / duration) * 100;
            const w = ((p.end - p.start) / duration) * 100;
            const fill = Math.min(Math.max((t - p.start) / (p.end - p.start), 0), 1);
            return (
              <div key={p.id} className="absolute top-1/2 h-1.5 -translate-y-1/2 px-px" style={{ left: `${l}%`, width: `${w}%` }}>
                <div className="relative h-full overflow-hidden rounded-full bg-(--b-track)">
                  <div className={`absolute inset-y-0 left-0 rounded-full ${p === cur ? "bg-(--b-accent)" : "bg-(--b-ink-2)"}`} style={{ width: `${fill * 100}%` }} />
                  {/* the phase's steps: thin marks between them */}
                  {p.steps?.slice(1).map((st) => (
                    <div
                      key={st.id}
                      className="absolute inset-y-0 w-[2px] -translate-x-1/2 bg-[#000]/70"
                      style={{ left: `${((st.start - p.start) / (p.end - p.start)) * 100}%` }}
                    />
                  ))}
                </div>
              </div>
            );
          })}
          <div
            className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#ffffff] shadow-[0_1px_4px_rgb(0_0_0/0.5)]"
            style={{ left: `${(t / duration) * 100}%` }}
          />
        </div>

        <span className="w-[84px] shrink-0 text-end text-[12px] font-medium text-(--b-soft)" data-testid="bio-time">
          {fmtTime(t)} / {fmtTime(duration)}
        </span>
        <Speed value={speed} label={s.speed} />

      {/* the phases' names under their segments: a click goes to the phase's start */}
      <div className="relative col-start-4 mx-2 h-4">
        {phases.map((p, i) => (
          <button
            key={p.id}
            type="button"
            title={tx(p.name, lang)}
            onClick={() => clock.seek(p.start)}
            className={`absolute top-0 truncate px-1 text-center text-[11px] leading-4 transition-colors ${i === curIdx ? "font-semibold text-(--b-ink)" : "text-(--b-faint) hover:text-(--b-soft)"}`}
            style={{ left: `${(p.start / duration) * 100}%`, width: `${((p.end - p.start) / duration) * 100}%` }}
            data-testid={`bio-phase-${p.id}`}
          >
            <span dir="auto">{tx(p.short ?? p.name, lang)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function IconButton({ label, onClick, children, testid }: { label: string; onClick: () => void; children: React.ReactNode; testid?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-(--b-ink-2) transition-colors hover:bg-(--b-hover) hover:text-(--b-ink)"
      data-testid={testid}
    >
      {children}
    </button>
  );
}

/** the speed: a small menu above the button */
function Speed({ value, label }: { value: number; label: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener("pointerdown", away);
    return () => window.removeEventListener("pointerdown", away);
  }, [open]);
  return (
    <div ref={box} className="relative shrink-0">
      <button
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="h-7 min-w-[46px] rounded-full bg-(--b-field) px-2.5 text-[12px] font-semibold text-(--b-ink) transition-colors hover:bg-(--b-field-hover)"
        data-testid="bio-speed"
      >
        {value}×
      </button>
      {open && (
        <div role="menu" className="bio-glass absolute end-0 bottom-9 z-10 flex flex-col rounded-xl p-1">
          {SPEEDS.map((v) => (
            <button
              key={v}
              type="button"
              role="menuitemradio"
              aria-checked={v === value}
              onClick={() => {
                clock.setSpeed(v);
                setOpen(false);
              }}
              className={`rounded-lg px-4 py-1 text-end text-[13px] ${v === value ? "bg-(--b-accent) text-[#fff]" : "text-(--b-ink) hover:bg-(--b-hover)"}`}
            >
              {v}×
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
