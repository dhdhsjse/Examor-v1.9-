// The figures of the Geography pack (libraryPack.ts, category "geography"): drawn from settings, editable on the page.
import type { FigureDef } from "../types";
import { MAP_FIGURES } from "./maps";
import { NATURE_FIGURES } from "./nature";
import { POPULATION_FIGURES } from "./population";
import { TOOL_FIGURES } from "./tools";

export const GEOGRAPHY_FIGURES: FigureDef[] = [...TOOL_FIGURES, ...NATURE_FIGURES, ...POPULATION_FIGURES, ...MAP_FIGURES];
