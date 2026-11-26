"use client";
// Electricity Lab: the language is the exam app's (its menu writes "examBuilder.uiLang"). As in the exam app, Arabic does
// not mirror the layout: `html lang="ar"` makes the words read right to left (globals.css, "Arabic interface").

import { useEffect, useSyncExternalStore } from "react";
import { applyStrings } from "../strings";
import { CATALOG } from "./catalog";

export type Lang = "en" | "fr" | "ar";
const APP_KEY = "examBuilder.uiLang";
const isLang = (v: unknown): v is Lang => v === "en" || v === "fr" || v === "ar";

export function readAppLang(): Lang {
  try {
    const v = localStorage.getItem(APP_KEY);
    if (isLang(v)) return v;
    const nav = navigator.language.slice(0, 2);
    return isLang(nav) ? nav : "en";
  } catch {
    return "en";
  }
}

let lang: Lang = "en";
const listeners = new Set<() => void>();

export function setLang(l: Lang) {
  if (typeof document !== "undefined") document.documentElement.lang = l;
  if (l === lang) return;
  lang = l;
  applyStrings(l);
  listeners.forEach((f) => f());
}

export const currentLang = () => lang;

const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};
export const useLang = () => useSyncExternalStore(subscribe, () => lang, () => "en" as Lang);

/** a number with its unit ("4.5 V", "0–12 V", "2000 W") */
const QUANTITY = /[−±+]?\d[\d.,]*(?:\s?[–-]\s?\d[\d.,]*)?(?:\s?(?:k?Ω|[mµk]?(?:Wh|Hz|[AVFHW])|g|s|°C?)\b)?(?:\s?[~⎓])?/gu;
const ARABIC = /[؀-ۿ]/;

/** Arabic mixed with Latin: a quantity keeps "4.5 V" in its order (left-to-right isolate), and a text whose first letter is
 * Latin ("Y1 فولط") still reads right to left (right-to-left mark in front), as in the exam app */
export function arabicText(s: string): string {
  if (!ARABIC.test(s)) return s;
  const out = s.replace(QUANTITY, (q) => (/\p{L}|Ω/u.test(q) ? `\u2066${q.replace(/ /g, "\u00a0").replace(/–/g, "\u2060–\u2060")}\u2069` : q));
  const first = /\p{L}/u.exec(out)?.[0];
  return first && !ARABIC.test(first) ? `\u200f${out}` : out;
}

/** a catalogue text (part name, setting, option, ready bench…) in the language in use */
export const L = (s: string): string => {
  if (lang === "en") return s;
  const t = CATALOG[s]?.[lang] ?? s;
  return lang === "ar" ? arabicText(t) : t;
};

/** follows the exam app's language: read on mount, and again when it may have changed (another window, coming back) */
export function useAppLang(): Lang {
  useEffect(() => {
    const read = () => setLang(readAppLang());
    read();
    const onStorage = (e: StorageEvent) => (e.key === null || e.key === APP_KEY) && read();
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", read);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", read);
    };
  }, []);
  return useLang();
}
