import type { Feature } from "@/app/_features/core/types";
import { setModernPicker } from "@/app/_lib/theme";

// The Modern look: its own colours and soft light on the desk. It opens the choice of its palettes (Midnight Rose, Deep Teal…). (globals.css, `[data-skin="modern"]`).
export const themeModernAction: Feature = {
  id: "action.theme.modern",
  kind: "menu-item",
  label: "Modern…",
  order: 23,
  checked: (ctx) => ctx.shell.themeMode === "modern",
  run: () => setModernPicker(true),
};
