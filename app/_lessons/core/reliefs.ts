import aures from "./reliefs/aures.json";

// The reliefs: regions shown in 3D on their real land (app/_lessons/maps.md, section 6). Each is one JSON spec in reliefs/: what
// scripts/gen-lesson-relief.py fetches and bakes (its centre, scale, sun and levels) and what lessons name on it (its `places`, for
// labels and pulses, and its `paths`, for glowing lines; [longitude, latitude]). A lesson shows one as the diorama model
// "<name>-relief". A new region: its JSON here and one line below; no code.

export interface ReliefSpec {
  title: string;
  origin: readonly number[];
  /** metres of land for one metre of the model */
  unit: number;
  exaggerate: number;
  sun: { az: number; el: number };
  levels: readonly { name: string; box: readonly number[]; imagery: number; terrain: number; px: number; grid: number }[];
  places: Record<string, readonly number[]>;
  paths: Record<string, readonly (readonly number[])[]>;
}

const all = { aures };
export const RELIEFS: Record<keyof typeof all, ReliefSpec> = all;
export type ReliefName = keyof typeof RELIEFS;
