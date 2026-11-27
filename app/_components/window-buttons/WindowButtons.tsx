"use client";

import { useEffect, useState } from "react";
import { closeWindow, minimizeWindow, toggleMaximizeWindow, watchMaximized } from "@/app/_lib/desktopWindow";

// The window's minimize / maximize / close buttons (the window has no native frame). One look everywhere: the editor's top bar,
// the start screen and the Labs hub. No background of their own: faint glyphs that come forward when the pointer reaches the
// group; each gets a soft rounded wash on hover, the close one the red of the exam card's pen. Always left-to-right, at the right
// edge, as Windows draws them. The caller places the group (in a bar, or floating over a corner) and shows it only in the desktop app.
export type WindowButtonLabels = { minimize: string; maximize: string; restore: string; close: string };

const btn =
  "grid h-6 w-[34px] place-items-center rounded-[7px] text-ink transition-colors duration-150 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent";
const plain = `${btn} hover:bg-ink/[0.08] active:bg-ink/[0.14]`;
const danger = `${btn} hover:bg-[#d94f3d] hover:text-white active:bg-[#b8402f] active:text-white`;
const glyph = { width: 10, height: 10, viewBox: "0 0 10 10", fill: "none", stroke: "currentColor", strokeWidth: 1.1, strokeLinecap: "round", "aria-hidden": true } as const;

export default function WindowButtons({ labels, className = "" }: { labels: WindowButtonLabels; className?: string }) {
  const [maximized, setMaximized] = useState(false);
  useEffect(() => watchMaximized(setMaximized), []);
  const maxLabel = maximized ? labels.restore : labels.maximize;
  return (
    <div dir="ltr" className={`flex gap-0.5 opacity-[0.42] transition-opacity duration-250 hover:opacity-100 focus-within:opacity-100 ${className}`}>
      <button type="button" className={plain} onClick={minimizeWindow} title={labels.minimize} aria-label={labels.minimize}>
        <svg {...glyph}>
          <path d="M1.5 5h7" />
        </svg>
      </button>
      <button type="button" className={plain} onClick={toggleMaximizeWindow} title={maxLabel} aria-label={maxLabel}>
        {maximized ? (
          <svg {...glyph}>
            <path d="M3.5 1.5h5v5M1.5 3.5h5v5h-5z" strokeLinejoin="round" />
          </svg>
        ) : (
          <svg {...glyph}>
            <rect x="1.5" y="1.5" width="7" height="7" rx="1.2" />
          </svg>
        )}
      </button>
      <button type="button" className={danger} onClick={closeWindow} title={labels.close} aria-label={labels.close}>
        <svg {...glyph}>
          <path d="M2 2l6 6M8 2l-6 6" />
        </svg>
      </button>
    </div>
  );
}
