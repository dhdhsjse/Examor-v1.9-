// Every lesson of the lab, in the order of the lesson menu.

import type { Lesson } from "../core/lesson";
import { activation } from "./activation";
import { geneticCode } from "./code";
import { proteinSynthesis } from "./proteins";

export const LESSONS: Lesson[] = [proteinSynthesis, geneticCode, activation];
