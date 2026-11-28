import { TableIcon } from "@/app/_components/icons";
import { toolFeature } from "@/app/_features/core/toolFeature";
import type { ToolAction } from "@/app/_lib/tools";

const action: ToolAction = { kind: "asset", assetId: "table-conjugation" };

export const toolFrenchConjugation = toolFeature({
  id: "tool.french.conjugation",
  action,
  label: "Conjugation",
  icon: <TableIcon />,
  tone: "emerald",
});
