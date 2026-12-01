"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { APP_LANGS, saveAppLang, type AppLang } from "@/app/_lang/appLang";
import type { Strings } from "./strings";

// The language of the app, chosen from the start screen: a frosted pill in the bottom corner (where the page starts: left, right in Arabic)
// with a globe and the language's name, and above it a menu of the languages, each written in itself, the one in use ticked. The choice is
// the app's (appLang.ts): the start screen, the editor and the labs all follow it.
export function LangSwitch({ lang, s }: { lang: AppLang; s: Strings }) {
  const [open, setOpen] = useState(false);
  const pill = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const current = APP_LANGS.find((l) => l.value === lang) ?? APP_LANGS[0];

  // open: the language in use has the focus; a press anywhere else or Esc closes it (Esc gives the focus back to the pill)
  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus();
    const down = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!menu.current?.contains(t) && !pill.current?.contains(t)) setOpen(false);
    };
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      pill.current?.focus();
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  const choose = (v: AppLang) => {
    setOpen(false);
    if (v !== lang) saveAppLang(v);
    pill.current?.focus();
  };

  // up and down go through the languages, round and round; Home / End to the first / last; Tab leaves the menu
  const onMenuKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const items = [...(menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ?? [])];
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    const go = (i: number) => {
      e.preventDefault();
      items[(i + items.length) % items.length]?.focus();
    };
    if (e.key === "ArrowDown") go(at + 1);
    else if (e.key === "ArrowUp") go(at - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(items.length - 1);
    else if (e.key === "Tab") setOpen(false);
  };

  return (
    <div className="lang-switch">
      {open && (
        <div ref={menu} role="menu" aria-label={s.language} className="lang-menu" onKeyDown={onMenuKey}>
          <div className="lang-menu-title" aria-hidden="true">
            {s.language}
          </div>
          {APP_LANGS.map((l) => (
            <button
              key={l.value}
              type="button"
              role="menuitemradio"
              aria-checked={l.value === lang}
              lang={l.value}
              className="lang-item"
              onClick={() => choose(l.value)}
            >
              <span className="lang-check" aria-hidden="true">
                {l.value === lang && (
                  <svg viewBox="0 0 16 16">
                    <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </span>
              <span dir={l.value === "ar" ? "rtl" : "ltr"}>{l.label}</span>
            </button>
          ))}
        </div>
      )}
      <button
        ref={pill}
        type="button"
        className="lang-pill"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${s.language}: ${current.label}`}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        <svg className="lang-globe" viewBox="0 0 20 20" aria-hidden="true">
          <g fill="none" stroke="currentColor" strokeWidth="1.4">
            <circle cx="10" cy="10" r="7.5" />
            <ellipse cx="10" cy="10" rx="3.3" ry="7.5" />
            <path d="M2.8 7.5h14.4M2.8 12.5h14.4" />
          </g>
        </svg>
        <span lang={current.value}>{current.label}</span>
        <svg className="lang-chevron" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M3 7.5L6 4.5l3 3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  );
}
