"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { resolveLabel } from "@/app/_features/core/FeatureRenderer";
import type { Ctx, Section } from "@/app/_features/core/types";

// The sections as compact rows (like Figma's layer rows): icon, label, chevron. Clicking one opens it.
export default function SectionList({ sections, ctx, onOpen }: { sections: Section[]; ctx: Ctx; onOpen: (id: string) => void }) {
  const Chevron = ctx.dir === "rtl" ? ChevronLeft : ChevronRight;
  return (
    <ul role="list" className="ui-items ui-slide-back flex flex-col gap-px p-2">
      {[...sections]
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        .map((s) => (
          <li key={s.id}>
            <button
              type="button"
              onClick={() => onOpen(s.id)}
              className="ui-row group flex h-8 w-full items-center gap-2 rounded-[8px] px-2 text-start text-xs font-medium text-ink transition outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent"
            >
              <span className="ui-icon grid size-4 shrink-0 place-items-center text-muted">{s.icon}</span>
              <span className="min-w-0 flex-1 truncate">{resolveLabel(s.label, ctx.t)}</span>
              <Chevron size={12} strokeWidth={2} aria-hidden className="shrink-0 text-faint transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-muted rtl:group-hover:-translate-x-0.5" />
            </button>
          </li>
        ))}
    </ul>
  );
}
