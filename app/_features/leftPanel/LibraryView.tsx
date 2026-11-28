"use client";

import { ArrowLeft, ArrowRight, FileText } from "lucide-react";
import { useEffect, useRef } from "react";
import { resolveLabel } from "@/app/_features/core/FeatureRenderer";
import type { Ctx, Feature, LibraryTemplate } from "@/app/_features/core/types";
import { iconBtn } from "@/app/_features/core/ui";
import LibraryCard from "./LibraryCard";

interface Props {
  ctx: Ctx;
  feature: Feature;
  onBack: () => void;
  onChoose: (template: LibraryTemplate) => void;
}

// The templates a tool offers, as cards. Choosing one inserts it; the back button leaves without inserting.
export default function LibraryView({ ctx, feature, onBack, onChoose }: Props) {
  const backRef = useRef<HTMLButtonElement>(null);
  useEffect(() => backRef.current?.focus(), []);

  const BackIcon = ctx.dir === "rtl" ? ArrowRight : ArrowLeft;
  const label = resolveLabel(feature.label, ctx.t);
  const templates = feature.library?.templates ?? [];

  return (
    <div role="region" aria-label={label} className="ui-slide-in flex flex-col">
      <div className="sticky top-0 z-10 flex h-9 items-center gap-1 border-b border-line bg-surface/95 px-1.5 backdrop-blur">
        <button ref={backRef} type="button" onClick={onBack} aria-label={ctx.t("Back")} title={ctx.t("Back")} className={iconBtn}>
          <BackIcon aria-hidden />
        </button>
        <span className="truncate text-xs font-semibold text-ink">{label}</span>
        <span className="truncate text-xs text-faint">· {ctx.t("Choose a template")}</span>
      </div>
      {templates.length === 0 ? (
        <div className="flex flex-col items-center gap-2 px-3 py-8 text-center">
          <span className="ui-empty-art grid size-10 place-items-center rounded-[12px] bg-subtle text-faint">
            <FileText size={18} strokeWidth={1.6} aria-hidden />
          </span>
          <p className="text-xs text-faint">{ctx.t("No templates available")}</p>
        </div>
      ) : (
        <div className="ui-items grid grid-cols-2 gap-2 p-2">
          {templates.map((tpl) => (
            <LibraryCard key={tpl.id} ctx={ctx} template={tpl} onChoose={() => onChoose(tpl)} />
          ))}
        </div>
      )}
    </div>
  );
}
