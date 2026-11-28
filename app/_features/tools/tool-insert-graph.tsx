import { GraphIcon } from "@/app/_components/icons";
import { toolFeature } from "@/app/_features/core/toolFeature";
import type { ToolAction } from "@/app/_lib/tools";

const action: ToolAction = { kind: "block", type: "graph" };

export const toolInsertGraph = toolFeature({
  id: "tool.insert.graph",
  action,
  label: "Graph",
  icon: <GraphIcon />,
  tone: "amber",
});
