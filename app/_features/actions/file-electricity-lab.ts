import type { Feature } from "@/app/_features/core/types";

// Opens the Electricity Lab (its own page). What the exam has that is not written yet is saved first.
export const fileElectricityLabAction: Feature = {
  id: "action.file.electricity-lab",
  kind: "menu-item",
  label: "Electricity Lab…",
  order: 0.6,
  run: (ctx) => {
    void ctx.shell
      .flushSave()
      .catch(() => false)
      .then(() => {
        // a page of its own (a full load: the editor and the lab do not share their state)
        window.location.assign(new URL("/electricity", window.location.href).toString());
      });
  },
};
