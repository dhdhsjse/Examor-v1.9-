import { DiagramIcon } from "@/app/_components/icons";
import { toolFeature } from "@/app/_features/core/toolFeature";
import type { ToolAction } from "@/app/_lib/tools";

const action: ToolAction = { kind: "library" };

export const toolInsertDiagram = toolFeature({
  id: "tool.insert.diagram",
  action,
  label: "Diagram",
  icon: <DiagramIcon />,
  tone: "amber",
});
