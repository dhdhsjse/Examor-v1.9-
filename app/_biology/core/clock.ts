"use client";
// The lesson's clock: one time `t` (seconds at ×1) for every level. Everything on screen is a function of it, so pausing
// freezes the scene and dragging the timeline back shows exactly what was there. The 3D scenes read it in their frame
// loop (clock.get().t, no React render); the timeline subscribes to it.

import { useSyncExternalStore } from "react";
import type { Phase, Step } from "./lesson";

export interface ClockState {
  t: number;
  playing: boolean;
  speed: number;
  duration: number;
  /** a stretch of the lesson played alone (an experiment replayed on its own): time stays inside it */
  range: [number, number] | null;
}

export const SPEEDS = [0.25, 0.5, 1, 2, 4] as const;

let state: ClockState = { t: 0, playing: false, speed: 1, duration: 60, range: null };
const lo = () => state.range?.[0] ?? 0;
const hi = () => state.range?.[1] ?? state.duration;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((f) => f());

function set(patch: Partial<ClockState>) {
  state = { ...state, ...patch };
  notify();
}

export const clock = {
  get: () => state,
  subscribe(f: () => void) {
    listeners.add(f);
    return () => void listeners.delete(f);
  },
  /** a new lesson: back to the start, paused */
  load(duration: number) {
    set({ t: 0, playing: false, duration, range: null });
  },
  play() {
    // at the end, play starts again from the beginning (of the stretch played alone, if any)
    set({ playing: true, t: state.t >= hi() - 1e-3 ? lo() : state.t });
  },
  /** play only this stretch of the lesson (null: the whole lesson again) */
  setRange(range: [number, number] | null) {
    set({ range, t: range ? Math.min(Math.max(state.t, range[0]), range[1]) : state.t });
  },
  pause() {
    if (state.playing) set({ playing: false });
  },
  toggle() {
    if (state.playing) clock.pause();
    else clock.play();
  },
  seek(t: number) {
    set({ t: Math.min(Math.max(t, lo()), hi()) });
  },
  setSpeed(speed: number) {
    set({ speed });
  },
  /** moves the time on by `dt` real seconds (called every animation frame) */
  tick(dt: number) {
    if (!state.playing) return;
    const t = state.t + dt * state.speed;
    if (t >= hi()) set({ t: hi(), playing: false });
    else set({ t });
  },
};

/** runs the clock on animation frames while mounted */
export function startClock(): () => void {
  let last = performance.now();
  let raf = 0;
  const loop = (now: number) => {
    // a long gap (the window was hidden) is not played as one jump
    clock.tick(Math.min((now - last) / 1000, 0.1));
    last = now;
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(raf);
}

export const useClock = () => useSyncExternalStore(clock.subscribe, clock.get, clock.get);

/** the phase going on at time t (the last one at the very end) */
export function phaseAt(phases: readonly Phase[], t: number): Phase {
  for (const p of phases) if (t < p.end) return p;
  return phases[phases.length - 1];
}

/** the phase going on now; renders only when it changes */
export function usePhase(phases: readonly Phase[]): Phase {
  return useSyncExternalStore(
    clock.subscribe,
    () => phaseAt(phases, state.t),
    () => phases[0],
  );
}

/** the step of the phase going on at time t, if the phase has steps */
export function stepAt(phases: readonly Phase[], t: number): Step | null {
  const p = phaseAt(phases, t);
  if (!p.steps) return null;
  for (const s of p.steps) if (t < s.end) return s;
  return p.steps[p.steps.length - 1];
}

/** the step going on now; renders only when it changes */
export function useStep(phases: readonly Phase[]): Step | null {
  return useSyncExternalStore(
    clock.subscribe,
    () => stepAt(phases, state.t),
    () => null,
  );
}

/** whether the lesson time has reached `at`; renders only when that changes */
export function useAfter(at: number): boolean {
  return useSyncExternalStore(
    clock.subscribe,
    () => state.t >= at,
    () => false,
  );
}
