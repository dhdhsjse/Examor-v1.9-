import { MatchIcon } from "@/app/_components/icons";
import { toolFeature } from "@/app/_features/core/toolFeature";
import type { ToolAction } from "@/app/_lib/tools";

const action: ToolAction = { kind: "block", type: "match" };

export const toolQuestionMatch = toolFeature({
  id: "tool.question.match",
  action,
  label: "Matching",
  icon: <MatchIcon />,
  tone: "indigo",
  tags: ["match", "link", "relier", "اربط"],
});
