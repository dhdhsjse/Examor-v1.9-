import { OrderIcon } from "@/app/_components/icons";
import { toolFeature } from "@/app/_features/core/toolFeature";
import type { ToolAction } from "@/app/_lib/tools";

const action: ToolAction = { kind: "block", type: "order" };

export const toolQuestionOrder = toolFeature({
  id: "tool.question.order",
  action,
  label: "Put in order",
  icon: <OrderIcon />,
  tone: "indigo",
  tags: ["order", "sequence", "ordre", "رتب"],
});
