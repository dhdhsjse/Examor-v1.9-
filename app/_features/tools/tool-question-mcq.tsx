import { McqIcon } from "@/app/_components/icons";
import { toolFeature } from "@/app/_features/core/toolFeature";
import type { ToolAction } from "@/app/_lib/tools";

const action: ToolAction = { kind: "block", type: "mcq" };

export const toolQuestionMcq = toolFeature({
  id: "tool.question.mcq",
  action,
  label: "Multiple choice",
  icon: <McqIcon />,
  tone: "indigo",
});
