import { GraphIcon } from "@/app/_components/icons";
import { toolFeature } from "@/app/_features/core/toolFeature";
import type { ToolAction } from "@/app/_lib/tools";

const action: ToolAction = { kind: "block", type: "graph" };

export const toolMathGraph = toolFeature({
  id: "tool.math.graph",
  action,
  label: "Function graph",
  icon: <GraphIcon />,
  tone: "emerald",
});
