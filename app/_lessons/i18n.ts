import { fill, type AppLang } from "@/app/_lang/appLang";
import { AR, EN, FR, type StringKey } from "./strings";

// The player's words in the app's language (app/_lang/appLang.ts: one choice for the whole app).

export type T = (key: StringKey, vars?: Record<string, string | number>) => string;

export function makeT(lang: AppLang): T {
  const dict = lang === "fr" ? FR : lang === "ar" ? AR : EN;
  return (key, vars) => fill(dict[key] ?? EN[key], vars);
}

export const dirOf = (l: AppLang): "rtl" | "ltr" => (l === "ar" ? "rtl" : "ltr");
