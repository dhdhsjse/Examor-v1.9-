"use client";

import Buttons from "@/app/_components/window-buttons/WindowButtons";
import { hasWindowControls } from "@/app/_lib/desktopWindow";
import type { Strings } from "./strings";

// The start screen's and the Labs hub's window buttons: the editor's (app/_components/window-buttons), floating over the page's
// top corner so nothing below moves, with a thin strip along the top edge that moves the window. Only in the desktop app.
export function WindowButtons({ s }: { s: Strings }) {
  if (!hasWindowControls()) return null;
  return (
    <>
      <div className="win-drag" data-tauri-drag-region="" aria-hidden="true" />
      <Buttons labels={s} className="win-buttons" />
    </>
  );
}
