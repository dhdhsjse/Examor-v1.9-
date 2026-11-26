"use client";

import { Check, ChevronUp, Pause, Play, RotateCcw, Snail, StepForward } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ClockState } from "../core/store";
import { TIME_SCALES, formatClock } from "../core/time";
import { actions } from "../core/useLab";
import { useI18n } from "../i18n";

/** The time bar: Reset, Play, Pause, Step, the clock, Slow and the speed. Media controls read left to right in every language. */
export function Dock({ clock }: { clock: ClockState }) {
  const { t } = useI18n();
  return (
    <div
      dir="ltr"
      className="flex items-center gap-1 rounded-full border border-(--c-edge) bg-(--c-panel) p-1.5 shadow-(--c-shadow-lg)"
      data-testid="dock"
    >
      <RoundButton label={t("dock.reset")} onClick={actions.reset} testid="reset">
        <RotateCcw size={18} />
      </RoundButton>
      <button
        type="button"
        onClick={actions.play}
        aria-label={t("dock.play")}
        title={t("dock.play")}
        aria-pressed={clock.playing}
        data-testid="play"
        className={`sticker grid h-12 w-12 place-items-center rounded-full border-[1.5px] border-(--c-line) bg-(--c-green) text-(--c-ink) ${clock.playing ? "ring-4 ring-(--c-run)/30" : ""}`}
      >
        <Play size={20} className="fill-current" />
      </button>
      <RoundButton label={t("dock.pause")} onClick={actions.pause} pressed={!clock.playing && clock.ticks > 0} testid="pause">
        <Pause size={18} />
      </RoundButton>
      <RoundButton label={t("dock.step")} onClick={actions.step} testid="step">
        <StepForward size={18} />
      </RoundButton>
      <span className="mx-1 h-7 w-px bg-(--c-edge)" />
      <div className="min-w-[84px] px-2 text-center">
        <div className="text-[15px] leading-tight font-extrabold" data-testid="clock">
          {formatClock(clock.t)}
        </div>
        <div className="text-[10px] leading-tight font-bold tracking-wider text-(--c-soft) uppercase">{t("dock.time")}</div>
      </div>
      <span className="mx-1 h-7 w-px bg-(--c-edge)" />
      <RoundButton label={t("dock.slow")} onClick={actions.toggleSlow} pressed={clock.slow} testid="slow">
        <Snail size={18} />
      </RoundButton>
      <SpeedPicker scale={clock.timeScale} />
    </div>
  );
}

function RoundButton({
  label,
  onClick,
  pressed,
  testid,
  children,
}: {
  label: string;
  onClick: () => void;
  pressed?: boolean;
  testid: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      data-testid={testid}
      className={`grid h-10 w-10 place-items-center rounded-full ${pressed ? "bg-(--c-yellow) text-(--c-ink)" : "text-(--c-soft) hover:bg-(--c-hover) hover:text-(--c-ink)"}`}
    >
      {children}
    </button>
  );
}

/** ×10 ▴: the speed, chosen from a small list above the bar. */
function SpeedPicker({ scale }: { scale: number }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <div ref={box} className="relative me-0.5">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${t("dock.speed")} ×${scale}`}
        title={t("dock.speed")}
        data-testid="speed"
        className="flex h-10 items-center gap-1 rounded-full bg-(--c-yellow) ps-3.5 pe-2.5 text-sm font-extrabold text-(--c-ink)"
      >
        ×{scale}
        <ChevronUp size={14} className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div
          role="listbox"
          aria-label={t("dock.speed")}
          className="absolute end-0 bottom-full mb-2 w-28 rounded-2xl border border-(--c-edge) bg-(--c-panel) p-1.5 shadow-(--c-shadow-lg)"
        >
          {TIME_SCALES.map((s) => (
            <button
              key={s}
              type="button"
              role="option"
              aria-selected={s === scale}
              data-testid={`speed-${s}`}
              onClick={() => {
                actions.setTimeScale(s);
                setOpen(false);
              }}
              className="flex h-8 w-full items-center justify-between rounded-xl px-3 text-sm font-bold hover:bg-(--c-hover)"
            >
              ×{s}
              {s === scale && <Check size={14} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
