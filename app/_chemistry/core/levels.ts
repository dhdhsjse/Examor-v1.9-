// The school years and streams of the Algerian lycée program the lab follows (the ministry's yearly plans: 1AS July 2019,
// 2AS July 2019, 3AS September 2022). The year picked filters the shelf: only what that year's program uses is shown.

export type LevelId = "1L" | "1S" | "2" | "3S" | "3M";

/** In the order the picker shows them. */
export const LEVELS: readonly LevelId[] = ["1L", "1S", "2", "3S", "3M"];

/** What a new bench opens on. */
export const DEFAULT_LEVEL: LevelId = "3S";

export const isLevel = (v: unknown): v is LevelId => typeof v === "string" && (LEVELS as readonly string[]).includes(v);
