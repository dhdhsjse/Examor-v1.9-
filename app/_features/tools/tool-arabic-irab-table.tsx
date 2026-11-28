import { TableIcon } from "@/app/_components/icons";
import { toolFeature } from "@/app/_features/core/toolFeature";
import type { ToolAction } from "@/app/_lib/tools";

const action: ToolAction = { kind: "asset", assetId: "table-irab" };

export const toolArabicIrabTable = toolFeature({
  id: "tool.arabic.irab-table",
  action,
  label: "I'rab table",
  icon: <TableIcon />,
  tone: "emerald",
});
