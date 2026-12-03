import { FileText, FlaskConical, Image as ImageIcon, LibraryBig, Search, Shapes, SquareDashed } from "lucide-react";
import type { ReactNode } from "react";
import type { Ctx, Feature, Option, RailId } from "@/app/_features/core/types";
import { arabicGroup } from "@/app/_features/groups/group-arabic";
import { frenchGroup } from "@/app/_features/groups/group-french";
import { mathGroup } from "@/app/_features/groups/group-math";
import { physicsGroup } from "@/app/_features/groups/group-physics";
import { insertContentOption } from "@/app/_features/options/insert.content";
import { insertGraphsOption } from "@/app/_features/options/insert.graphs";
import { insertMediaOption } from "@/app/_features/options/insert.media";
import { insertQuestionsOption } from "@/app/_features/options/insert.questions";
import { layoutHeaderFooterOption } from "@/app/_features/options/layout.header-footer";
import { layoutMarginsOption } from "@/app/_features/options/layout.margins";
import { layoutPageBorderOption } from "@/app/_features/options/layout.page-border";
import { layoutPageFormatOption } from "@/app/_features/options/layout.page-format";
import { paperFontField } from "@/app/_features/fields/field-paper-font";
import type { Subject } from "@/app/_lib/subjects";

// The far-left rail and what the left panel shows for each item. Plain data, like the sections of the old toolbox: the features are
// the same objects, only gathered differently.
//  · "rows": the features of `options`, one row each, under their headings (with the panel's search above);
//  · "shapes": the gallery of shapes; "library": the Library (it has its own search); "find": Find and replace (Ctrl+F, Ctrl+H).
// `top`: drawn above the rows: the page thumbnails (Page) or the subject of the exam (Lab).
export type RailItem = {
  id: RailId;
  label: string; // English key
  icon: ReactNode;
  view: "rows" | "shapes" | "library" | "find";
  options?: (ctx: Ctx) => Option[];
  top?: "pages" | "subject";
};

const icon = (Icon: typeof Shapes) => <Icon size={20} strokeWidth={1.6} />;

// The tools of each subject (Lab): the chosen subject's, or every subject's under its name while the exam is "General".
const SUBJECT_TOOLS: { subject: Subject; features: Feature[] }[] = [
  { subject: "Math", features: mathGroup.features },
  { subject: "Physics", features: physicsGroup.features },
  { subject: "Arabic", features: arabicGroup.features },
  { subject: "French", features: frenchGroup.features },
];

const labOptions = (ctx: Ctx): Option[] =>
  SUBJECT_TOOLS.filter((s) => ctx.shell.subject === "General" || s.subject === ctx.shell.subject).map((s) => ({
    id: `option.lab.${s.subject.toLowerCase()}`,
    label: (t) => t("{subject} tools", { subject: t(s.subject) }),
    features: s.features,
  }));

export const railItems: RailItem[] = [
  { id: "fields", label: "Fields", icon: icon(SquareDashed), view: "rows", options: () => [{ ...insertQuestionsOption, label: undefined }] },
  { id: "content", label: "Content", icon: icon(ImageIcon), view: "rows", options: () => [insertContentOption, insertGraphsOption, insertMediaOption] },
  { id: "shapes", label: "Shapes", icon: icon(Shapes), view: "shapes" },
  {
    id: "page",
    label: "Page",
    icon: icon(FileText),
    view: "rows",
    top: "pages",
    options: () => [
      {
        id: "option.page.design",
        label: (t) => t("Page design"),
        features: [layoutPageFormatOption, layoutMarginsOption, layoutPageBorderOption, layoutHeaderFooterOption].flatMap((o) => o.features),
      },
      { id: "option.page.paper-font", label: (t) => t("Paper font"), features: [paperFontField] },
    ],
  },
  { id: "lab", label: "Lab", icon: icon(FlaskConical), view: "rows", top: "subject", options: labOptions },
  { id: "library", label: "Library", icon: icon(LibraryBig), view: "library" },
  { id: "find", label: "Find", icon: icon(Search), view: "find" },
];

export const railItem = (id: RailId) => railItems.find((r) => r.id === id) ?? railItems[0];

// Every feature the rail's panels hold (the Lab's of every subject), to find the one the Templates tab is showing.
export function findRailFeature(id: string | null, ctx: Ctx): Feature | undefined {
  if (!id) return undefined;
  const all = railItems.flatMap((r) => (r.id === "lab" ? SUBJECT_TOOLS.flatMap((s) => s.features) : (r.options?.(ctx).flatMap((o) => o.features) ?? [])));
  return all.find((f) => f.id === id);
}
