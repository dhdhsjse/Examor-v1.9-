import { useSyncExternalStore } from "react";
import { shown } from "./shown";
import { labStore, type LabSnapshot } from "./store";

/** The store's snapshot in a component (it renders again when the snapshot changes): what the screen shows of it
 *  (core/shown.ts: the running clock's changes as often as this computer can draw them, every other change at once). */
export function useLab(): LabSnapshot {
  return useSyncExternalStore(shown.subscribe, shown.get, shown.get);
}

export const actions = labStore.actions;
