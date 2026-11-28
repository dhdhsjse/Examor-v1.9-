import { ImageIcon } from "@/app/_components/icons";
import { toolFeature } from "@/app/_features/core/toolFeature";
import type { ToolAction } from "@/app/_lib/tools";

const action: ToolAction = { kind: "importImage" };

export const toolInsertImage = toolFeature({
  id: "tool.insert.image",
  action,
  label: "Image",
  icon: <ImageIcon />,
  tone: "amber",
});
