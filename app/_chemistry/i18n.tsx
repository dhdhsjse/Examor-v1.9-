"use client";

import { createContext, useContext } from "react";
import { AR, EN, FR, type StringKey } from "./strings";

// The lab's language. Arabic mirrors the whole layout right to left (a decision of the lab; the exam app only turns the text).
// The choice is the lab's own; the first time, it starts from the exam app's language.

export type Lang = "en" | "fr" | "ar";
export const LANGS: readonly Lang[] = ["en", "fr", "ar"];
/** each language's name, written in itself */
export const LANG_NAME: Record<Lang, string> = {
  en: "English",
  fr: "Français",
  ar: "العربية",
};

const KEY = "examor.chemistry.lang";
const APP_KEY = "examBuilder.uiLang"; // read only, as the first guess

const isLang = (v: unknown): v is Lang => v === "en" || v === "fr" || v === "ar";

export function loadLang(): Lang {
  try {
    for (const k of [KEY, APP_KEY]) {
      const v = localStorage.getItem(k);
      if (isLang(v)) return v;
    }
    const nav = navigator.language.slice(0, 2);
    return isLang(nav) ? nav : "en";
  } catch {
    return "en";
  }
}

export function saveLang(l: Lang) {
  try {
    localStorage.setItem(KEY, l);
  } catch {}
}

export const dirOf = (l: Lang): "rtl" | "ltr" => (l === "ar" ? "rtl" : "ltr");

export type T = (key: StringKey, vars?: Record<string, string | number>) => string;

export function makeT(lang: Lang): T {
  const dict = lang === "fr" ? FR : lang === "ar" ? AR : EN;
  return (key, vars) => {
    const s: string = dict[key] ?? EN[key];
    return vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s;
  };
}

export interface I18n {
  lang: Lang;
  t: T;
  setLang(l: Lang): void;
}

export const I18nCtx = createContext<I18n>({
  lang: "en",
  t: makeT("en"),
  setLang: () => {},
});
export const useI18n = () => useContext(I18nCtx);
