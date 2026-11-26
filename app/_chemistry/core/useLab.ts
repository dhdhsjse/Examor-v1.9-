import { useSyncExternalStore } from "react";
import { labStore, type LabSnapshot } from "./store";

/** The store's snapshot in a component (it renders again when the snapshot changes). */
export function useLab(): LabSnapshot {
  return useSyncExternalStore((cb) => labStore.subscribe(cb), labStore.getSnapshot, labStore.getSnapshot);
}

export const actions = labStore.actions;
