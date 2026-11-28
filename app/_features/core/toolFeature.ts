import type { ToolAction } from "@/app/_lib/tools";
import type { Feature } from "./types";

// A tool tile that puts something on the page: a click runs `action`, and dragging the tile drops the same action where it lands.
export const toolFeature = ({ action, ...feature }: Omit<Feature, "kind" | "dragPayload" | "run"> & { action: ToolAction }): Feature => ({
  ...feature,
  kind: "tool",
  dragPayload: action,
  run: (ctx) => ctx.shell.runTool(action),
});
