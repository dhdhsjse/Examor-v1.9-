import { ChartColumn } from "lucide-react";
import { toolFeature } from "@/app/_features/core/toolFeature";
import type { ToolAction } from "@/app/_lib/tools";

const action: ToolAction = { kind: "chart-studio" };

// Opens the Chart Studio: bars, a line or a pie, made from a short list of names and values. The chart goes on the page as a picture that
// the Studio opens again (double-click).
export const toolChartStudio = toolFeature({
  id: "tool.chart-studio",
  action,
  label: (t) => t("Chart Studio"),
  icon: <ChartColumn size={18} strokeWidth={1.7} />,
  tone: "emerald",
  tags: ["chart", "graphique", "diagramme", "pie", "camembert", "circulaire", "secteurs", "bar", "barres", "bâtons", "line", "courbe", "statistics", "statistiques", "رسم", "مخطط", "إحصاء", "أعمدة", "دائري"],
});
