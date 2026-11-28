import { PenLinesIcon } from "@/app/_components/icons";
import { toolFeature } from "@/app/_features/core/toolFeature";
import type { ToolAction } from "@/app/_lib/tools";

const action: ToolAction = { kind: "block", type: "open", preset: { text: "Dictée", lines: 10, points: 5 } };

export const toolFrenchDictation = toolFeature({
  id: "tool.french.dictation",
  action,
  label: "Dictation",
  icon: <PenLinesIcon />,
  tone: "emerald",
});
