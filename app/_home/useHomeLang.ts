"use client";

import { useSyncExternalStore } from "react";
import { loadAppLang, subscribeAppLang, type AppLang } from "@/app/_lang/appLang";
import { HOME_STRINGS } from "./strings";

// The interface language is saved in the browser, so the pre-rendered page has none (null): nothing shows until it is read, and the
// entrance animation never starts in the wrong language. Changed with the switch in the corner (LangSwitch), or in another window, the page
// follows it at once.
export function useHomeLang() {
  const lang = useSyncExternalStore<AppLang | null>(subscribeAppLang, loadAppLang, () => null);
  return {
    ready: lang !== null,
    lang: lang ?? "en",
    s: HOME_STRINGS[lang ?? "en"],
    dir: lang === "ar" ? ("rtl" as const) : ("ltr" as const),
  };
}
