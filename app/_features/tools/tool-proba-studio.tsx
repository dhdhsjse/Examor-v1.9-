import { ProbabilityTreeIcon } from "@/app/_components/icons";
import { toolFeature } from "@/app/_features/core/toolFeature";
import type { ToolAction } from "@/app/_lib/tools";

const action: ToolAction = { kind: "proba-studio" };

// Opens the Probability Studio: probability trees (built from their stages, with the products along the paths worked out),
// Venn diagrams, urns, dice, coins, spinners and cards, for the probability exercises of an exam.
export const toolProbaStudio = toolFeature({
  id: "tool.proba-studio",
  action,
  label: (t) => t("Probability trees"),
  icon: <ProbabilityTreeIcon />,
  tone: "indigo",
  tags: ["probability", "probabilité", "probabilités", "tree", "arbre", "arbre pondéré", "venn", "urne", "urn", "dé", "dice", "pièce", "coin", "roue", "spinner", "événement", "event", "احتمال", "احتمالات", "شجرة", "صندوق", "نرد"],
});
