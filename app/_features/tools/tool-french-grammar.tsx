import { BlankIcon } from "@/app/_components/icons";
import { toolFeature } from "@/app/_features/core/toolFeature";
import type { ToolAction } from "@/app/_lib/tools";

const action: ToolAction = { kind: "block", type: "blank", preset: { text: "Complétez avec le bon déterminant :", content: "[Le] chat dort sur [la] chaise." } };

export const toolFrenchGrammar = toolFeature({
  id: "tool.french.grammar",
  action,
  label: "Grammar",
  icon: <BlankIcon />,
  tone: "emerald",
});
