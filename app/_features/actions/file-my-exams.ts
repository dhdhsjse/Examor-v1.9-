import type { Feature } from "@/app/_features/core/types";

export const fileMyExamsAction: Feature = {
  id: "action.file.my-exams",
  kind: "menu-item",
  label: "My exams…",
  order: 0.5,
  run: (ctx) => ctx.shell.showMyExams(),
};
