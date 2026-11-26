"use client";
// Electricity Lab: the bench clock's controls — start / pause, speed, reset, and the bench time.

import { Pause, Play, RotateCcw } from "lucide-react";
import { clockStore, fmtClock, useClock } from "../core/clock";
import { S } from "../strings";

const SPEEDS = [0.001, 0.01, 0.1, 1, 10, 60];

export function ClockDock() {
  const c = useClock();
  return (
    <div className="pointer-events-auto absolute bottom-4 left-4 flex items-center gap-2 rounded-2xl bg-(--e-glass) px-3 py-2 shadow-(--e-shadow) backdrop-blur" data-testid="clock">
      <button
        title={c.running ? S.clock.pause : S.clock.play}
        onClick={() => clockStore.set({ running: !c.running })}
        className={`flex h-8 w-8 items-center justify-center rounded-full ${c.running ? "bg-(--e-field) text-(--e-ink)" : "bg-(--e-accent) text-(--e-on-accent)"}`}
      >
        {c.running ? <Pause size={15} /> : <Play size={15} />}
      </button>
      <span className="w-16 text-center text-[14px] font-extrabold tabular-nums" data-testid="clock-time">
        {fmtClock(c.t)}
      </span>
      <div className="flex rounded-full bg-(--e-field) p-0.5 text-[11px] font-bold" title={S.clock.speed}>
        {SPEEDS.map((s) => (
          <button key={s} onClick={() => clockStore.set({ speed: s })} className={`rounded-full px-2 py-0.5 ${c.speed === s ? "bg-(--e-panel) shadow-sm" : "text-(--e-soft)"}`}>
            ×{s}
          </button>
        ))}
      </div>
      <button title={S.clock.reset} onClick={() => clockStore.reset()} className="flex h-8 w-8 items-center justify-center rounded-full text-(--e-ink-2) hover:bg-(--e-hover)">
        <RotateCcw size={15} />
      </button>
    </div>
  );
}
