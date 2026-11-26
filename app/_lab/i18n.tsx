"use client";

import { createContext, useContext } from "react";
import { LAB_AR, LAB_FR } from "./strings";

// The Lab's own words (English is the key, as in the exam app). In Arabic the Lab mirrors right to left
// (the section description asks for it); the scene itself keeps x to the right.
export type LabLang = "en" | "fr" | "ar";
const KEY = "examBuilder.uiLang"; // the same choice as the rest of the app

export function loadLabLang(): LabLang {
  try {
    const s = localStorage.getItem(KEY);
    if (s === "en" || s === "fr" || s === "ar") return s;
    const nav = navigator.language.slice(0, 2);
    return nav === "fr" || nav === "ar" ? nav : "en";
  } catch {
    return "en";
  }
}

export function saveLabLang(l: LabLang) {
  try {
    localStorage.setItem(KEY, l);
  } catch {}
}

export type LabT = (s: string, vars?: Record<string, string | number>) => string;

export function makeT(lang: LabLang): LabT {
  return (s, vars) => {
    const out = (lang === "fr" ? LAB_FR[s] : lang === "ar" ? LAB_AR[s] : undefined) ?? s;
    return vars ? out.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : out;
  };
}

export const LabCtx = createContext<{ lang: LabLang; t: LabT }>({ lang: "en", t: makeT("en") });
export const useLab = () => useContext(LabCtx);
