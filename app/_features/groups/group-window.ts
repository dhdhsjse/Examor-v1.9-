import type { Group } from "@/app/_features/core/types";
import { windowControlsPanel } from "@/app/_features/panels/window-controls";
import { hasWindowControls } from "@/app/_lib/desktopWindow";

// Last in the top bar, 6px from the window edge (the bar's own padding, as on the start screen), centred in its height.
// Stays clickable above open dialogs (z-[60]), like a native title bar. `ms-1.5` keeps it clear of Export.
export const windowGroup: Group = {
  id: "group.window",
  order: 100,
  when: () => hasWindowControls(),
  className: "relative z-[60] ms-1.5 flex shrink-0 items-center",
  features: [windowControlsPanel],
};
