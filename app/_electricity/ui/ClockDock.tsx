"use client";
// Electricity Lab: the bench clock's controls — start / pause, speed, reset, and the bench time.

import { Pause, Play, RotateCcw } from "lucide-react";
import { clockStore, fmtClock, useClock } from "../core/clock";
import { S } from "../strings";
import { IconButton, Segmented } from "./kit";

const SPEEDS = [0.001, 0.01, 0.1, 1, 10, 60];

export function ClockDock() {
  const c = useClock();
  return (
    <div className="e-glass pointer-events-auto absolute bottom-4 left-4 flex items-center gap-2 rounded-full py-1.5 pe-2 ps-1.5" data-testid="clock">
      <button
        title={c.running ? S.clock.pause : S.clock.play}
        aria-label={c.running ? S.clock.pause : S.clock.play}
        onClick={() => clockStore.set({ running: !c.running })}
        className={`grid h-9 w-9 place-items-center rounded-full transition-colors ${c.running ? "bg-(--e-field) text-(--e-ink) hover:bg-(--e-field-hover)" : "bg-(--e-accent) text-(--e-on-accent) hover:bg-(--e-accent-hover)"}`}
      >
        {c.running ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" className="translate-x-px" />}
      </button>
      <span className="w-16 text-center text-[15px] font-semibold tabular-nums tracking-[-0.01em]" data-testid="clock-time">
        {fmtClock(c.t)}
      </span>
      <div title={S.clock.speed}>
        <Segmented
          label={S.clock.speed}
          size="sm"
          value={c.speed}
          onChange={(s) => clockStore.set({ speed: s })}
          options={SPEEDS.map((s) => ({ value: s, label: `×${s}` }))}
        />
      </div>
      <IconButton title={S.clock.reset} onClick={() => clockStore.reset()}>
        <RotateCcw size={15} />
      </IconButton>
    </div>
  );
}
