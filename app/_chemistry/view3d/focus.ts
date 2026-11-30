// Looking at one piece closely: the sides it can be seen from, and the one it is first seen from. No three.js here: the
// bench around the 3D view uses this without loading the 3D code.

import { specOf } from "../catalog/glass";
import type { Item } from "../core/bench";
import { volumeOf } from "../core/contents";
import { holdsLiquid } from "../core/vessel";

export type FocusView = "angle" | "front" | "back" | "left" | "right" | "top" | "level";
export const FOCUS_VIEWS: FocusView[] = ["angle", "front", "back", "left", "right", "top", "level"];

/** the piece looked at, the side it is seen from; `n` changes on each request (the same side asked again flies back to it) */
export interface Focus {
  id: string;
  view: FocusView;
  n: number;
}

/** the side a piece is first looked at from: a burette, a cylinder, a pipette, a tube holding liquid at eye level (where it
 *  is read); anything else at an angle */
export function defaultView(items: readonly Item[], id: string): FocusView {
  const it = items.find((i) => i.id === id);
  if (!it) return "angle";
  const s = specOf(it.kind);
  return holdsLiquid(it.kind) &&
    s.h > 140 &&
    volumeOf(it.content) > 0 &&
    ["burette", "cylinder", "pipetteVol", "pipetteGrad", "tube"].includes(s.family)
    ? "level"
    : "angle";
}
