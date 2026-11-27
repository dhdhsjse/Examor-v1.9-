// Electricity Lab: taking a photo of the bench for an exam. The 3D view registers its canvas here; a photo can be taken
// with every reading hidden (displays blank, needles at rest, oscilloscope screens empty) for a question where students
// must read or predict the values themselves.

import { useSyncExternalStore } from "react";

const view: { canvas: HTMLCanvasElement | null; redraw: (() => void) | null } = { canvas: null, redraw: null };
let hide = false;
/** a photo is being taken: moving current dots are left out */
let inPhoto = false;
const listeners = new Set<() => void>();

export const photoView = {
  register(canvas: HTMLCanvasElement, redraw: () => void) {
    view.canvas = canvas;
    view.redraw = redraw;
  },
  unregister(canvas: HTMLCanvasElement) {
    if (view.canvas === canvas) {
      view.canvas = null;
      view.redraw = null;
    }
  },
};

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export const useHideReadings = () => useSyncExternalStore(subscribe, () => hide, () => false);
export const useInPhoto = () => useSyncExternalStore(subscribe, () => inPhoto, () => false);

const frames = (n: number) => new Promise<void>((resolve) => {
  const step = (k: number) => (k ? requestAnimationFrame(() => step(k - 1)) : resolve());
  step(n);
});

/** the bench as a PNG data URL (null when there is no 3D view) */
export async function takePhoto(hideReadings = false): Promise<{ url: string; w: number; h: number } | null> {
  if (!view.canvas) return null;
  inPhoto = true;
  hide = hideReadings;
  listeners.forEach((l) => l());
  try {
    view.redraw?.();
    await frames(4);
    view.redraw?.();
    await frames(2);
    const c = view.canvas;
    return { url: c.toDataURL("image/png"), w: c.width, h: c.height };
  } finally {
    inPhoto = false;
    hide = false;
    listeners.forEach((l) => l());
    view.redraw?.();
  }
}

// ---- the exam app's light or dark look (data-theme on <html>) -------------------------------------------------------
const themeSubscribe = (l: () => void) => {
  const mo = new MutationObserver(l);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => mo.disconnect();
};
const isDark = () => document.documentElement.dataset.theme === "dark";
export const useDarkLook = () => useSyncExternalStore(themeSubscribe, isDark, () => false);

/** the colour around the bench: dark with the dark look, light in photos for exams */
export function useBenchBackground(): string {
  const dark = useDarkLook();
  const photo = useInPhoto();
  return dark && !photo ? "#141922" : "#e9edf3";
}
