"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { APP_LANGS, fill, type AppLang } from "@/app/_lang/appLang";
import { AR, FR } from "./uiStrings";

// Language of the app itself (menus, panels, buttons): the one choice of the whole app (app/_lang/appLang.ts). The exam paper has its
// own language.
export type UiLang = AppLang;
export const UI_LANGS = APP_LANGS;

type Vars = Record<string, string | number>;
export type T = (text: string, vars?: Vars) => string;

// The English text is the key: missing translations fall back to English.
// "{name}" in the text is replaced by vars.name.
export function translate(lang: UiLang, text: string, vars?: Vars): string {
  const out = (lang === "fr" ? FR[text] : lang === "ar" ? AR[text] : undefined) ?? text;
  const filled = fill(out, vars);
  return lang === "ar" ? rtlStart(filled) : filled;
}

// An Arabic text whose first letter is Latin ("pH و pKa", "{element} له 5 روابط", "Del — حذف") would be read
// left-to-right, its words in the wrong order: a right-to-left mark (invisible) in front makes it read as Arabic.
const FIRST_LETTER = /[A-Za-zÀ-ɏͰ-Ͽ؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/;
function rtlStart(s: string): string {
  const first = FIRST_LETTER.exec(s)?.[0];
  return first && !/[؀-﻿]/.test(first) && /[؀-ۿ]/.test(s) ? `‏${s}` : s;
}

// The layout is the same in every language: in Arabic the panels and tools stay where they are and
// only the words read right-to-left (globals.css, "Arabic interface").
interface UiValue {
  lang: UiLang;
  t: T;
}

const UiContext = createContext<UiValue>({ lang: "en", t: (s, v) => translate("en", s, v) });

export function UiProvider({ lang, children }: { lang: UiLang; children: ReactNode }) {
  const value = useMemo<UiValue>(() => ({ lang, t: (s, v) => translate(lang, s, v) }), [lang]);
  return <UiContext value={value}>{children}</UiContext>;
}

// `t("Save exam…")` → the text in the app's language.
export const useUi = () => useContext(UiContext);
export const useT = () => useContext(UiContext).t;
