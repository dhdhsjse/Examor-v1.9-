import { BookIcon } from "@/app/_components/icons";
import { toolFeature } from "@/app/_features/core/toolFeature";
import type { ToolAction } from "@/app/_lib/tools";

const action: ToolAction = { kind: "block", type: "text", preset: { style: "body", text: "Lisez attentivement le texte suivant, puis répondez aux questions." } };

export const toolFrenchReadingText = toolFeature({
  id: "tool.french.reading-text",
  action,
  label: "Reading text",
  icon: <BookIcon />,
  tone: "emerald",
});
