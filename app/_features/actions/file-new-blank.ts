import type { Feature } from "@/app/_features/core/types";

// File → New exam: an empty exam at once, with the header, footer and page of the current one (which stays in My exams).
// "New from template…" starts from a model.
export const fileNewBlankAction: Feature = {
  id: "action.file.new-blank",
  kind: "menu-item",
  label: "New exam",
  hotkey: "Ctrl+N",
  order: 0.8,
  run: (ctx) => ctx.shell.newBlankExam(),
};
