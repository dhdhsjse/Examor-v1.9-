import type { LabStore } from "./store";

/** The longest real moment one frame may count (s): a tab left in the background does not jump ahead when it comes back. */
const MAX_FRAME = 0.25;

/** Drives the store's time with animation frames: each frame tells it how much real time passed. Returns the cancel. */
export function startClock(
  store: LabStore,
  frame: (cb: (now: number) => void) => number = requestAnimationFrame,
  cancel: (id: number) => void = cancelAnimationFrame,
): () => void {
  let last: number | null = null;
  let id = 0;
  let stopped = false;
  const loop = (now: number) => {
    if (stopped) return;
    if (last !== null) {
      const dt = Math.min(MAX_FRAME, Math.max(0, (now - last) / 1000));
      store.actions.advanceReal(dt);
      // realistic mixing goes on in real time, playing or not
      store.actions.advanceMixing(dt);
    }
    last = now;
    id = frame(loop);
  };
  id = frame(loop);
  return () => {
    stopped = true;
    cancel(id);
  };
}
