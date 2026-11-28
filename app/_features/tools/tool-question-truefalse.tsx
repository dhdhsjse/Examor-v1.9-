import { TrueFalseIcon } from "@/app/_components/icons";
import { toolFeature } from "@/app/_features/core/toolFeature";
import type { ToolAction } from "@/app/_lib/tools";

const action: ToolAction = { kind: "block", type: "truefalse" };

export const toolQuestionTrueFalse = toolFeature({
  id: "tool.question.truefalse",
  action,
  label: "True / False",
  icon: <TrueFalseIcon />,
  tone: "indigo",
});
