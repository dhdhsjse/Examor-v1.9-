import { OpenQuestionIcon } from "@/app/_components/icons";
import { toolFeature } from "@/app/_features/core/toolFeature";
import type { ToolAction } from "@/app/_lib/tools";

const action: ToolAction = { kind: "block", type: "open" };

export const toolQuestionOpen = toolFeature({
  id: "tool.question.open",
  action,
  label: "Open question",
  icon: <OpenQuestionIcon />,
  tone: "indigo",
});
