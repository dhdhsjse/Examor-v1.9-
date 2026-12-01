// How finely the lab draws, kept on this computer: "auto" (fewer pixels when frames come slowly, more when they come
// fast; drawn at most 30 times a second if even that is too slow), "low" for weak school computers (no smoothing of
// edges, fewer pixels, at most 30 frames a second), "high" (sharp, every frame). What moves still moves on time: the
// scenes are functions of the lesson time.

import { useSyncExternalStore } from "react";

export type Quality = "auto" | "low" | "high";
const KEY = "examor.biology.quality";

const read = (): Quality => {
  try {
    const q = localStorage.getItem(KEY);
    if (q === "auto" || q === "low" || q === "high") return q;
  } catch {
    // (nothing kept: private browsing)
  }
  return "auto";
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
      // (not kept)
    }
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
};

export const useQuality = () => useSyncExternalStore(quality.subscribe, quality.get, () => "auto" as Quality);
