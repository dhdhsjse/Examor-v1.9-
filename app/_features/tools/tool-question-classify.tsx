import { ClassifyIcon } from "@/app/_components/icons";
import { toolFeature } from "@/app/_features/core/toolFeature";
import type { ToolAction } from "@/app/_lib/tools";

const action: ToolAction = { kind: "block", type: "classify" };

export const toolQuestionClassify = toolFeature({
  id: "tool.question.classify",
  action,
  label: "Sort into groups",
  icon: <ClassifyIcon />,
  tone: "indigo",
  tags: ["classify", "sort", "classer", "صنف"],
});
