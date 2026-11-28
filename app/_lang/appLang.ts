"use client";

import { useSyncExternalStore } from "react";

// The language of the app's interface: one choice for the whole app (the start screen, the exam editor and every lab read it, and any of
// them can change it). The exam paper has its own language. Saved in the browser; changed in another window, or while this one was in
// the background, it is followed when the window comes back to the front. Imports nothing of the app, so the labs can use it too.

export type AppLang = "en" | "fr" | "ar";

/** each language, its name written in itself */
export const APP_LANGS: readonly { value: AppLang; label: string }[] = [
  { value: "en", label: "English" },
  { value: "fr", label: "Français" },
  { value: "ar", label: "العربية" },
];

const KEY = "examBuilder.uiLang";

export const isAppLang = (v: unknown): v is AppLang => v === "en" || v === "fr" || v === "ar";

/** the saved choice; the first time, the browser's language when it is one of ours, else English */
export function loadAppLang(): AppLang {
  try {
    const saved = localStorage.getItem(KEY);
    if (isAppLang(saved)) return saved;
    const nav = navigator.language.slice(0, 2);
    return isAppLang(nav) ? nav : "en";
  } catch {
    return "en";
  }
}

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((f) => f());

export function saveAppLang(lang: AppLang) {
  try {
    localStorage.setItem(KEY, lang);
  } catch {}
  notify();
}

/** calls `f` whenever the language may have changed: here, in another window, or while this one was in the background */
export function subscribeAppLang(f: () => void): () => void {
  if (listeners.size === 0 && typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", notify);
  }
  listeners.add(f);
  return () => {
    listeners.delete(f);
    if (listeners.size === 0 && typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", notify);
    }
  };
}
function onStorage(e: StorageEvent) {
  if (e.key === null || e.key === KEY) notify();
}

/** the app's language, following its changes. (The screens that use it are drawn in the browser only, never hydrated; drawn on a server,
 *  as some tests do, it reads what is saved there too, English when nothing is.) */
export const useAppLang = (): AppLang => useSyncExternalStore(subscribeAppLang, loadAppLang, loadAppLang);

/** "{name}" in a text replaced by vars.name (a name not in vars is left as it is) */
export const fill = (text: string, vars?: Record<string, string | number>): string =>
  vars ? text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : text;
