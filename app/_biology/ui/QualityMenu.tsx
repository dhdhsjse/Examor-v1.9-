"use client";
// How finely the lab draws (auto, low for a weak computer, high), in a small menu of the top bar; kept on this computer.

import { Check, Gauge } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { type Quality, quality, useQuality } from "../core/quality";
import { useLang } from "../i18n";
import { STRINGS } from "../strings";

export function QualityMenu() {
  const lang = useLang();
  const s = STRINGS[lang];
  const q = useQuality();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        title={`${s.quality} · ${s.qualities[q]}`}
        onClick={() => setOpen((o) => !o)}
        className="grid h-7 w-7 place-items-center rounded-full text-(--b-ink-2) hover:bg-(--b-hover) hover:text-(--b-ink)"
        data-testid="bio-quality"
      >
        <Gauge size={15} strokeWidth={2.2} />
      </button>
      {open && (
        <div role="menu" className="bio-glass absolute end-0 top-10 z-20 flex min-w-[220px] flex-col rounded-xl p-1">
          <span className="px-2.5 pt-1.5 pb-1 text-[11px] font-semibold tracking-wide text-(--b-soft) uppercase" dir="auto">
            {s.quality}
          </span>
          {(["auto", "low", "high"] as Quality[]).map((v) => (
            <button
              key={v}
              type="button"
              role="menuitemradio"
              aria-checked={q === v}
              onClick={() => {
                setOpen(false);
                quality.set(v);
              }}
              className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-start text-[13px] hover:bg-(--b-hover)"
              data-testid={`bio-quality-${v}`}
            >
              <Check size={14} strokeWidth={2.6} className={q === v ? "text-(--b-accent)" : "invisible"} />
              <span dir="auto">{s.qualities[v]}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
