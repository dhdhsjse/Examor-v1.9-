// What the screen shows of the store, so the lab stays smooth on a weak computer. Every change is shown at once, except the
// ones the running clock makes by itself (time going on, realistic mixing): those are shown only as often as this computer
// can draw them — measured as it goes — so drawing them never takes all its time (the 3D view still turns smoothly, a click
// still answers at once). The simulation is not touched: it still moves by whole fixed ticks, whatever is shown.

import { labStore, type LabSnapshot, type LabStore } from "./store";

/** the longest a change made by the clock waits to be shown, ms */
const MAX_WAIT = 250;

export function createShown(store: LabStore, now: () => number = () => performance.now()) {
  let shown = store.getSnapshot();
  const listeners = new Set<() => void>();
  let byClock = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  /** how long showing a change takes here (the screen drawing it), ms, smoothed; when the last one was shown */
  let cost = 0;
  let last = -Infinity;

  const show = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    const next = store.getSnapshot();
    if (next === shown) return;
    shown = next;
    const t0 = now();
    for (const l of listeners) l();
    // (the screen is drawn once the listeners have asked it to: measured just after)
    queueMicrotask(() => {
      const took = now() - t0;
      cost = cost ? cost * 0.7 + took * 0.3 : took;
      last = now();
    });
  };

  store.subscribe(() => {
    if (!byClock) return show();
    if (timer) return;
    // (as often as it can: it rests at least twice as long as drawing takes, so most of its time stays free)
    const wait = Math.min(MAX_WAIT, Math.max(0, last + cost * 2 - now()));
    if (wait <= 0) show();
    else timer = setTimeout(show, wait);
  });

  return {
    get: (): LabSnapshot => shown,
    subscribe(l: () => void) {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    /** runs what the clock does by itself: what it changes is shown when there is time */
    byClock(fn: () => void) {
      byClock++;
      try {
        fn();
      } finally {
        byClock--;
      }
    },
    /** how long showing a change takes here, ms (for tests and the 3D view's test hook) */
    cost: () => cost,
  };
}

export const shown = createShown(labStore);
