"use client";
// Biology Lab: the language is the one of the whole app (app/_lang/appLang.ts). As in the other labs, Arabic does not mirror
// the layout: `html lang="ar"` makes the words read right to left (globals.css, "Arabic interface").

import { useEffect, useSyncExternalStore } from "react";
import { loadAppLang, subscribeAppLang, type AppLang } from "@/app/_lang/appLang";
import type { Tx } from "./core/lesson";

export type Lang = AppLang;

let lang: Lang = "en";
const listeners = new Set<() => void>();

function setLang(l: Lang) {
  if (typeof document !== "undefined") document.documentElement.lang = l;
  if (l === lang) return;
  lang = l;
  listeners.forEach((f) => f());
}

const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};

export const currentLang = () => lang;
export const useLang = () => useSyncExternalStore(subscribe, () => lang, () => "en" as Lang);

/** follows the app's language: read on mount, and again whenever it may have changed */
export function useAppLang(): Lang {
  useEffect(() => {
    const read = () => setLang(loadAppLang());
    read();
    return subscribeAppLang(read);
  }, []);
  return useLang();
}

/** a text in a language */
export const tx = (t: Tx, l: Lang = lang): string => t[l] || t.en;
