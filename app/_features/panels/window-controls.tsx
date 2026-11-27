"use client";

import WindowButtons from "@/app/_components/window-buttons/WindowButtons";
import type { Feature } from "@/app/_features/core/types";

// Minimize / maximize / close at the end of the top bar (the window has no native frame): the same faint buttons as the start
// screen and the Labs hub. Only in the desktop app (its group is hidden in a browser).
export const windowControlsPanel: Feature = {
  id: "panel.window-controls",
  kind: "panel",
  label: "Window controls",
  render: ({ ctx }) => <WindowButtons labels={{ minimize: ctx.t("Minimize"), maximize: ctx.t("Maximize"), restore: ctx.t("Restore down"), close: ctx.t("Close") }} />,
};
