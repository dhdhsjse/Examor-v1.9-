// The microscope as a number the scenes read in their frame loop: 0 light, 1 electron, crossing over in a short fade when
// the switch (or a new phase) changes it.

import { smooth } from "./math";
import { view } from "./view";

const FADE_MS = 900;

/** how much of the electron microscope's view is shown now (0 … 1) */
export function scopeMix(now = performance.now()): number {
  const s = view.get();
  const to = s.scope === "electron" ? 1 : 0;
  const from = s.scopeFrom === "electron" ? 1 : 0;
  const k = smooth((now - s.scopeAt) / FADE_MS);
  return from + (to - from) * k;
}
