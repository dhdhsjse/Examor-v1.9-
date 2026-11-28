import { TableIcon } from "@/app/_components/icons";
import { toolFeature } from "@/app/_features/core/toolFeature";
import type { ToolAction } from "@/app/_lib/tools";

const action: ToolAction = { kind: "block", type: "table" };

export const toolInsertTable = toolFeature({
  id: "tool.insert.table",
  action,
  label: "Table",
  icon: <TableIcon />,
  tone: "amber",
});
