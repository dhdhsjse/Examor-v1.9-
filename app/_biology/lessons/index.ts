// Every lesson of the lab, in the order of the lesson menu (the program's order: 2AS, then 3AS).

import type { Lesson } from "../core/lesson";
import { activation } from "./activation";
import { cellUnit } from "./cells";
import { dnaUnity } from "./dna";
import { geneticCode } from "./code";
import { proteinSynthesis } from "./proteins";
import { proteinStructure } from "./structure";
import { enzymeActivity } from "./enzymes";
import { immunityStyle } from "./immunity";
import { humoral } from "./humoral";
import { cellular } from "./cellular";
import { selfNonSelf } from "./self";

export const LESSONS: Lesson[] = [cellUnit, dnaUnity, proteinSynthesis, geneticCode, activation, proteinStructure, enzymeActivity, selfNonSelf, humoral, cellular, immunityStyle];
