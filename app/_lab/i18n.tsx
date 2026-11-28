"use client";

import { createContext, useContext } from "react";
import { fill, type AppLang } from "@/app/_lang/appLang";
import { LAB_AR, LAB_FR } from "./strings";

// The Lab's own words (English is the key, as in the exam app), in the one language of the whole app (app/_lang/appLang.ts). In Arabic
// the Lab mirrors right to left (the section description asks for it); the scene itself keeps x to the right.
export type LabLang = AppLang;

export type LabT = (s: string, vars?: Record<string, string | number>) => string;

export function makeT(lang: LabLang): LabT {
  return (s, vars) => fill((lang === "fr" ? LAB_FR[s] : lang === "ar" ? LAB_AR[s] : undefined) ?? s, vars);
}

export const LabCtx = createContext<{ lang: LabLang; t: LabT }>({ lang: "en", t: makeT("en") });
export const useLab = () => useContext(LabCtx);
