import type { Feature } from "@/app/_features/core/types";

// Back to the start screen (exam making or the labs). What the exam has that is not written yet is saved first.
export const fileHomeAction: Feature = {
  id: "action.file.home",
  kind: "menu-item",
  label: "Start screen",
  order: 0.4,
  run: (ctx) => {
    void ctx.shell
      .flushSave()
      .catch(() => false)
      .then(() => {
        window.location.assign(new URL("/", window.location.href).toString());
      });
  },
};
