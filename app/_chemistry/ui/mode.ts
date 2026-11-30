import { createContext, useContext } from "react";
import { AUTOSAVE_FILE, writeAutosave } from "../core/autosave";
import type { BenchDoc, ClockState } from "../core/store";

// The chemistry lab comes in two: the 3D lab (/chemistry/3d) and the 2D lab with its diagrams (/chemistry). Everything but
// the bench is the same code (top bar, Properties, shelf, store, files, My labs); each keeps its own bench being worked on,
// and a bench can be taken from one to the other (View menu).

export type LabMode = "2d" | "3d";

export const ModeCtx = createContext<LabMode>("2d");
export const useMode = () => useContext(ModeCtx);

/** each lab's own page */
export const LAB_PATH: Record<LabMode, string> = { "2d": "/chemistry", "3d": "/chemistry/3d" };

/** where each lab keeps the bench being worked on (the 2D lab's file is the one it always had) */
export const autosaveFileOf = (mode: LabMode) => (mode === "3d" ? "autosave/bench3d.json" : AUTOSAVE_FILE);

/** This bench opened in the other lab: it becomes that lab's bench being worked on, then its page opens. */
export async function openInOther(mode: LabMode, bench: BenchDoc, clock: ClockState): Promise<void> {
  const other: LabMode = mode === "3d" ? "2d" : "3d";
  await writeAutosave(autosaveFileOf(other), bench, clock);
  window.location.assign(new URL(LAB_PATH[other], window.location.href).toString());
}
