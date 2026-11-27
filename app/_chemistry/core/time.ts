// Simulated time. It only ever moves by whole fixed ticks, so a given simulated time is always the same state whatever the
// speed or the frame rate: the speed only says how many ticks a real second holds.

/** One tick of simulated time, s. */
export const TIMESTEP = 0.1;

/** The speeds offered: simulated seconds per real second. */
export const TIME_SCALES: readonly number[] = [1, 2, 5, 10, 20, 50, 100];

/** "Slow" plays at this fraction of the speed chosen. */
export const SLOW_FACTOR = 0.25;

/** Step: this much simulated time, from a paused clock, s. */
export const STEP_SECONDS = 1;

/** At most this many ticks in one real moment (a tab left in the background does not freeze the page when it comes back). */
export const MAX_TICKS_PER_ADVANCE = 5000;

/** The time of a tick count, s (computed, never summed, so it never drifts). */
export const timeOf = (ticks: number) => Math.round(ticks * TIMESTEP * 1000) / 1000;

/** 00:00, or 1:02:03 past an hour. */
export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds + 1e-9));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${String(m).padStart(2, "0")}:${ss}`;
}
