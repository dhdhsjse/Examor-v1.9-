import { BlankIcon } from "@/app/_components/icons";
import { toolFeature } from "@/app/_features/core/toolFeature";
import type { ToolAction } from "@/app/_lib/tools";

const action: ToolAction = { kind: "block", type: "blank" };

export const toolQuestionBlank = toolFeature({
  id: "tool.question.blank",
  action,
  label: "Fill the blank",
  icon: <BlankIcon />,
  tone: "indigo",
});
