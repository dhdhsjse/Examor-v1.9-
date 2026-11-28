import { EquationIcon } from "@/app/_components/icons";
import { toolFeature } from "@/app/_features/core/toolFeature";
import type { ToolAction } from "@/app/_lib/tools";

const action: ToolAction = { kind: "block", type: "equation" };

export const toolInsertEquation = toolFeature({
  id: "tool.insert.equation",
  action,
  label: "Equation",
  icon: <EquationIcon />,
  tone: "amber",
});
