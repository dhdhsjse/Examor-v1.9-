import type { Group } from "@/app/_features/core/types";
import { tabLibraryToggle } from "@/app/_features/toggles/tab-library";
import { tabPropertiesToggle } from "@/app/_features/toggles/tab-properties";

export const tabsGroup: Group = {
  id: "group.tabs",
  order: 10,
  className: "mx-2 mt-2 mb-1 flex h-7 shrink-0 items-center rounded-[9px] bg-track p-0.5",
  indicator: "knob",
  features: [tabPropertiesToggle, tabLibraryToggle],
};
