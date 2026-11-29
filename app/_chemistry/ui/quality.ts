import { useSyncExternalStore } from "react";

// How finely the 3D lab draws: high (shadows, reflections, sharp on fine screens) or low (for weak school computers: no
// shadows, no reflections, one pixel per pixel). Kept on this computer, not with the bench.

export type Quality = "high" | "low";
const KEY = "examor.chemistry.quality";

const read = (): Quality => {
  try {
    return localStorage.getItem(KEY) === "low" ? "low" : "high";
  } catch {
    return "high";
  }
};

let now: Quality | null = null;
const listeners = new Set<() => void>();

export const quality = {
  get: (): Quality => (now ??= read()),
  set(q: Quality) {
    now = q;
    try {
      localStorage.setItem(KEY, q);
    } catch {
      // (not kept: private browsing)
    }
    for (const l of listeners) l();
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
};

export const useQuality = () => useSyncExternalStore(quality.subscribe, quality.get, quality.get);
