import { useSyncExternalStore } from "react";

// How finely the 3D lab draws: high (shadows, reflections, sharp on fine screens) or low (for weak school computers: no
// shadows, no reflections, no smoothing of edges, one pixel per pixel). Kept on this computer, not with the bench. Until it
// is chosen, it is chosen from the computer: low on a weak graphics chip (an older integrated one, drawing in software) or a
// computer with few cores or little memory.

export type Quality = "high" | "low";
const KEY = "examor.chemistry.quality";

/** the graphics chips that cannot draw the high quality smoothly */
const WEAK_GPU = /swiftshader|llvmpipe|software|basic render|intel.*\b(hd|uhd) graphics\b|mali-[gt]\d{2}\b|adreno \(tm\) [3-5]\d{2}\b|powervr/i;

/** whether this computer is a weak one (worked out once) */
export function weakComputer(): boolean {
  try {
    const nav = navigator as Navigator & { deviceMemory?: number };
    if ((nav.hardwareConcurrency && nav.hardwareConcurrency <= 2) || (nav.deviceMemory && nav.deviceMemory <= 2)) return true;
    const gl = document.createElement("canvas").getContext("webgl");
    if (!gl) return true;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return WEAK_GPU.test(name);
  } catch {
    return false;
  }
}

const read = (): Quality => {
  try {
    const kept = localStorage.getItem(KEY);
    if (kept === "low" || kept === "high") return kept;
  } catch {
    // (nothing kept: private browsing)
  }
  return weakComputer() ? "low" : "high";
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
