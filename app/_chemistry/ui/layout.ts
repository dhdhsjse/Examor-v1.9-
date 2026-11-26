import { useEffect, useState, useSyncExternalStore } from "react";

// The screen's layout: whether the side panels (Properties, the components' shelf) are shown — kept for next time — and
// full screen (the browser's, as in the physics Lab: it needs no permission in the desktop app).

export interface Panels {
  props: boolean;
  shelf: boolean;
}

const KEY = "examor.chemistry.panels";
const read = (): Panels => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Panels>;
    return { props: v.props !== false, shelf: v.shelf !== false };
  } catch {
    return { props: true, shelf: true };
  }
};

let state: Panels | null = null;
const listeners = new Set<() => void>();
const get = () => (state ??= typeof window === "undefined" ? { props: true, shelf: true } : read());

export const panels = {
  get,
  set(patch: Partial<Panels>) {
    state = { ...get(), ...patch };
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {}
    for (const l of listeners) l();
  },
  toggle(which: keyof Panels) {
    panels.set({ [which]: !get()[which] });
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
};
const SERVER: Panels = { props: true, shelf: true };
export const usePanels = () => useSyncExternalStore(panels.subscribe, get, () => SERVER);

/** full screen on or off */
export async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    // (refused: nothing to do)
  }
}

export function useFullscreen(): boolean {
  const [full, setFull] = useState(false);
  useEffect(() => {
    const f = () => setFull(!!document.fullscreenElement);
    f();
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);
  return full;
}
