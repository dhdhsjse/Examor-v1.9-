"use client";

import { useSyncExternalStore } from "react";
import { loadAppLang, type AppLang } from "@/app/_lang/appLang";
import { HOME_STRINGS } from "./strings";

// The interface language is saved in the browser, so the pre-rendered page has none (null): nothing shows until it is read, and the
// entrance animation never starts in the wrong language. It does not change while this page is open.
const noSubscribe = () => () => {};
export function useHomeLang() {
  const lang = useSyncExternalStore<AppLang | null>(noSubscribe, loadAppLang, () => null);
  return {
    ready: lang !== null,
    lang: lang ?? "en",
    s: HOME_STRINGS[lang ?? "en"],
    dir: lang === "ar" ? ("rtl" as const) : ("ltr" as const),
  };
}
