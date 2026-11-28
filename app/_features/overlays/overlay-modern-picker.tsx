"use client";

import { Check, X } from "lucide-react";
import { useEffect, useRef } from "react";
import type { Feature } from "@/app/_features/core/types";
import { MODERN_PALETTES, savePalette, setModernPicker, usePalette, useModernPicker, type ModernPalette } from "@/app/_lib/theme";
import { useT } from "@/app/_lib/uiLang";

// File → Appearance → Modern…: the palettes of the Modern look, each a card of its six colours (darkest first, as on its reference),
// the one in use marked. A click puts the Modern look on with that palette and closes; Escape or a click outside closes without a change.
function ModernPicker() {
  const t = useT();
  const open = useModernPicker();
  const current = usePalette();
  const modernOn = typeof document !== "undefined" && document.documentElement.dataset.skin === "modern";
  const first = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setModernPicker(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;
  const choose = (p: ModernPalette) => {
    savePalette(p);
    setModernPicker(false);
  };

  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-black/40 p-6" onPointerDown={(e) => e.target === e.currentTarget && setModernPicker(false)}>
      <div role="dialog" aria-modal="true" aria-label={t("Modern colours")} className="ui-menu w-full max-w-[680px] rounded-[20px] p-5 text-ink">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-[15px] font-semibold">{t("Modern colours")}</h2>
            <p className="mt-1 text-xs leading-snug text-muted">{t("Pick the colours of the Modern look. You can change them any time here.")}</p>
          </div>
          <button
            type="button"
            onClick={() => setModernPicker(false)}
            title={t("Close")}
            aria-label={t("Close")}
            className="grid size-7 shrink-0 place-items-center rounded-full bg-track text-muted transition hover:bg-track-hover hover:text-ink active:scale-90"
          >
            <X size={14} strokeWidth={2} aria-hidden />
          </button>
        </div>

        <div className="ui-items mt-4 grid grid-cols-3 gap-3">
          {MODERN_PALETTES.map((p, i) => {
            const inUse = modernOn && p.id === current;
            return (
              <button
                key={p.id}
                ref={i === 0 ? first : undefined}
                type="button"
                aria-pressed={inUse}
                onClick={() => choose(p.id)}
                className={`ui-lift group flex flex-col overflow-hidden rounded-[14px] bg-surface text-start outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  inUse ? "shadow-[0_0_0_2px_var(--color-accent-strong)]" : "ui-card"
                }`}
              >
                {/* the reference card: its colours as rounded bands, darkest at the top */}
                <span className="keep-ink flex h-[132px] flex-col gap-1 p-2" style={{ background: p.swatches[0] }}>
                  {p.swatches.slice(1).map((c) => (
                    <span key={c} className="min-h-0 flex-1 rounded-full transition-transform duration-300 group-hover:translate-x-0.5" style={{ background: c }} />
                  ))}
                </span>
                <span className="flex items-center gap-2 px-3 py-2.5">
                  <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{p.name}</span>
                  {inUse && (
                    <span className="flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent-strong">
                      <Check size={11} strokeWidth={2.6} aria-hidden /> {t("In use")}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export const modernPickerOverlay: Feature = {
  id: "overlay.modern-picker",
  kind: "overlay",
  label: "Modern colours",
  render: () => <ModernPicker />,
};
