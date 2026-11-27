"use client";

import { Check, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

export type MenuEntry =
  | "-"
  | {
      id: string;
      label: string;
      icon?: LucideIcon;
      shortcut?: string;
      /** a choice that is on (a tick before it) */
      checked?: boolean;
      /** not working yet: shown greyed */
      disabled?: boolean;
      onSelect?: () => void;
    };

/** A menu of the top bar: its button, and the list under it (closed by a choice, a click elsewhere or Escape). */
export function Menu({ label, entries, testid }: { label: string; entries: MenuEntry[]; testid: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        data-testid={testid}
        onClick={() => setOpen((o) => !o)}
        className={`h-9 rounded-full px-3 text-sm font-semibold transition-colors ${open ? "bg-(--c-hover) text-(--c-ink)" : "text-(--c-soft) hover:bg-(--c-hover) hover:text-(--c-ink)"}`}
      >
        {label}
      </button>
      {open && (
        <div
          role="menu"
          className="absolute start-0 top-full z-50 mt-1.5 min-w-[230px] rounded-2xl border border-(--c-edge) bg-(--c-panel) p-1.5 text-[13.5px] shadow-(--c-shadow-lg)"
        >
          {entries.map((e, i) =>
            e === "-" ? (
              <div key={`sep${i}`} role="separator" className="my-1 h-px bg-(--c-edge)" />
            ) : (
              <MenuItem
                key={e.id}
                entry={e}
                onDone={() => {
                  setOpen(false);
                  e.onSelect?.();
                }}
              />
            ),
          )}
        </div>
      )}
    </div>
  );
}

function MenuItem({ entry, onDone }: { entry: Exclude<MenuEntry, "-">; onDone: () => void }) {
  const Icon = entry.icon;
  let lead: ReactNode = <span className="w-4" />;
  if (entry.checked !== undefined)
    lead = <span className="grid w-4 place-items-center">{entry.checked && <Check size={15} strokeWidth={2.2} />}</span>;
  else if (Icon) lead = <Icon size={16} className="text-(--c-soft)" />;
  return (
    <button
      type="button"
      role={entry.checked !== undefined ? "menuitemcheckbox" : "menuitem"}
      aria-checked={entry.checked}
      disabled={entry.disabled}
      data-testid={`menu-${entry.id}`}
      onClick={onDone}
      className="flex h-9 w-full items-center gap-2.5 rounded-xl px-3 text-start font-semibold text-(--c-ink) enabled:hover:bg-(--c-hover) disabled:opacity-40"
    >
      {lead}
      <span className="flex-1">{entry.label}</span>
      {entry.shortcut && (
        <span dir="ltr" className="text-[11px] text-(--c-soft)">
          {entry.shortcut}
        </span>
      )}
    </button>
  );
}
