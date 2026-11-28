"use client";

import { createContext, useContext } from "react";
import { APP_LANGS, fill, saveAppLang, useAppLang, type AppLang } from "@/app/_lang/appLang";
import { AR, EN, FR, type StringKey } from "./strings";

// The lab's language: the one choice of the whole app (app/_lang/appLang.ts); changed here, it changes everywhere. Arabic mirrors the
// whole layout right to left (a decision of the lab; the exam app only turns the text).

export type Lang = AppLang;
export const LANGS: readonly Lang[] = APP_LANGS.map((l) => l.value);
/** each language's name, written in itself */
export const LANG_NAME = Object.fromEntries(APP_LANGS.map((l) => [l.value, l.label])) as Record<Lang, string>;

export const useLang = useAppLang;
export const saveLang = saveAppLang;

export const dirOf = (l: Lang): "rtl" | "ltr" => (l === "ar" ? "rtl" : "ltr");

export type T = (key: StringKey, vars?: Record<string, string | number>) => string;

export function makeT(lang: Lang): T {
  const dict = lang === "fr" ? FR : lang === "ar" ? AR : EN;
  return (key, vars) => {
    return fill(dict[key] ?? EN[key], vars);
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
