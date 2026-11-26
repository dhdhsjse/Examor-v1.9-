"use client";

import { ChevronDown, ChevronRight } from "lucide-react";
import { useState, type ReactNode } from "react";

// Small controls for the Lab panels, in the app's own tokens (light and dark follow the app).

export function Section({ title, children, open: start = true, right }: { title: string; children: ReactNode; open?: boolean; right?: ReactNode }) {
  const [open, setOpen] = useState(start);
  return (
    <section className="border-b border-line px-3 py-2.5">
      <div className="flex items-center gap-1">
        <button type="button" onClick={() => setOpen(!open)} className="flex flex-1 items-center gap-1 text-start text-[11px] font-semibold uppercase tracking-wide text-muted hover:text-ink">
          {open ? <ChevronDown size={13} /> : <ChevronRight size={13} className="rtl:rotate-180" />}
          {title}
        </button>
        {right}
      </div>
      {open && <div className="mt-2 flex flex-col gap-1.5">{children}</div>}
    </section>
  );
}

export function Row({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="flex min-h-7 items-center gap-2 text-xs text-ink" title={hint}>
      <span className="w-[42%] shrink-0 truncate text-muted">{label}</span>
      <span className="flex min-w-0 flex-1 items-center gap-1">{children}</span>
    </label>
  );
}

export function Num({ value, onChange, unit, step = 0.1, min, max, disabled, live }: { value: number; onChange: (v: number) => void; unit?: string; step?: number; min?: number; max?: number; disabled?: boolean; live?: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? (Number.isFinite(value) ? String(+value.toPrecision(6)) : "");
  const commit = (s: string) => {
    setDraft(null);
    const v = Number(s.replace(",", "."));
    if (!Number.isFinite(v)) return;
    const c = Math.min(max ?? Infinity, Math.max(min ?? -Infinity, v));
    if (c !== value) onChange(c);
  };
  return (
    <span className={`flex h-7 min-w-0 flex-1 items-center rounded-md bg-subtle px-2 ring-1 ring-transparent focus-within:ring-accent ${live ? "ring-emerald-400/60" : ""} ${disabled ? "opacity-50" : ""}`}>
      <input
        dir="ltr"
        disabled={disabled}
        value={shown}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          if (e.key === "Escape") setDraft(null);
          if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            const v = +(value + (e.key === "ArrowUp" ? step : -step) * (e.shiftKey ? 10 : 1)).toPrecision(10);
            onChange(Math.min(max ?? Infinity, Math.max(min ?? -Infinity, v)));
          }
        }}
        className="w-full min-w-0 bg-transparent text-xs tabular-nums text-ink outline-none"
      />
      {unit && <span className="ms-1 shrink-0 text-[11px] text-faint">{unit}</span>}
    </span>
  );
}

export function Text({ value, onChange, placeholder, multiline }: { value: string; onChange: (v: string) => void; placeholder?: string; multiline?: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  const cls = "w-full rounded-md bg-subtle px-2 py-1.5 text-xs text-ink outline-none ring-1 ring-transparent focus:ring-accent";
  const common = {
    value: draft ?? value,
    placeholder,
    onChange: (e: { target: { value: string } }) => setDraft(e.target.value),
    onBlur: () => {
      if (draft !== null && draft !== value) onChange(draft);
      setDraft(null);
    },
  };
  return multiline ? <textarea rows={3} className={`${cls} resize-y`} {...common} /> : <input className={`${cls} h-7`} {...common} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} />;
}

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label?: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)} className={`flex min-h-7 items-center gap-2 text-start text-xs text-ink ${disabled ? "opacity-50" : ""}`}>
      <span className={`relative h-[18px] w-[30px] shrink-0 rounded-full transition-colors ${checked ? "bg-accent" : "bg-black/15"}`}>
        <span className={`absolute top-[2px] h-[14px] w-[14px] rounded-full bg-white shadow transition-all ${checked ? "start-[14px]" : "start-[2px]"}`} />
      </span>
      {label && <span className="truncate">{label}</span>}
    </button>
  );
}

export function Check({ checked, onChange, label, color }: { checked: boolean; onChange: (v: boolean) => void; label: string; color?: string }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className="flex min-h-6 items-center gap-2 text-start text-xs text-ink">
      <span className={`grid h-3.5 w-3.5 shrink-0 place-items-center rounded-[4px] border ${checked ? "border-accent bg-accent" : "border-black/25 bg-white"}`}>
        {checked && (
          <svg viewBox="0 0 10 10" width="9" height="9">
            <path d="M1.5 5.2 4 7.5 8.5 2.5" stroke="#fff" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          </svg>
        )}
      </span>
      {color && <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color }} />}
      <span className="truncate">{label}</span>
    </button>
  );
}

export function Select<T extends string>({ value, options, onChange, disabled }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; disabled?: boolean }) {
  return (
    <select disabled={disabled} value={value} onChange={(e) => onChange(e.target.value as T)} className="h-7 w-full min-w-0 rounded-md bg-subtle px-1.5 text-xs text-ink outline-none ring-1 ring-transparent focus:ring-accent disabled:opacity-50">
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function Seg<T extends string>({ value, options, onChange, size = "sm" }: { value: T; options: { value: T; label: ReactNode; title?: string }[]; onChange: (v: T) => void; size?: "sm" | "md" }) {
  return (
    <span className="inline-flex rounded-lg bg-subtle p-0.5 ring-1 ring-line">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          title={o.title}
          onClick={() => onChange(o.value)}
          className={`flex items-center gap-1 rounded-md ${size === "md" ? "h-7 px-3" : "h-6 px-2"} text-xs font-medium transition-colors ${value === o.value ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"}`}
        >
          {o.label}
        </button>
      ))}
    </span>
  );
}

export function IconBtn({ title, onClick, children, active, disabled, className = "" }: { title: string; onClick?: () => void; children: ReactNode; active?: boolean; disabled?: boolean; className?: string }) {
  return (
    <button type="button" title={title} aria-label={title} disabled={disabled} onClick={onClick} className={`grid h-8 w-8 shrink-0 place-items-center rounded-md transition-colors disabled:opacity-40 ${active ? "bg-accent-soft text-accent-strong" : "text-ink hover:bg-hover"} ${className}`}>
      {children}
    </button>
  );
}

export function Btn({ children, onClick, primary, danger, disabled, title }: { children: ReactNode; onClick?: () => void; primary?: boolean; danger?: boolean; disabled?: boolean; title?: string }) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-7 items-center justify-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors disabled:opacity-40 ${primary ? "bg-accent text-white hover:brightness-110" : danger ? "text-red-600 hover:bg-red-50" : "bg-subtle text-ink ring-1 ring-line hover:bg-hover"}`}
    >
      {children}
    </button>
  );
}

// ---------- Apple-style panel (the look of the Graph Studio's panels, Lab copies) ----------
// A panel is a list of folding sections whose titles are always in sight; inside, settings sit in rounded grey groups,
// one row each: its name on the left, its control on the right (a white field with a hairline, a switch, a segmented choice).

/** which panes were opened or closed by hand (by title): they stay so when the panel is built again (another selection) */
const paneOpen = new Map<string, boolean>();

export function Pane({ title, open: start = true, children }: { title: string; open?: boolean; children: ReactNode }) {
  const [open, setOpenState] = useState(() => paneOpen.get(title) ?? start);
  const setOpen = (fn: (o: boolean) => boolean) =>
    setOpenState((o) => {
      const v = fn(o);
      paneOpen.set(title, v);
      return v;
    });
  const slide = "duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none";
  return (
    <section aria-label={title} className="border-b border-line/70 last:border-b-0">
      <h3>
        <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex h-10 w-full items-center gap-2 px-4 text-start outline-none transition-colors hover:bg-subtle/70 focus-visible:bg-subtle">
          <span className="text-[13px] font-semibold tracking-[-0.01em] text-ink">{title}</span>
          <ChevronDown size={15} strokeWidth={2} aria-hidden className={`ms-auto text-muted transition-transform ${slide} ${open ? "" : "-rotate-90 rtl:rotate-90"}`} />
        </button>
      </h3>
      <div inert={!open} className={`grid transition-[grid-template-rows,opacity] ${slide} ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
        <div className="min-h-0 overflow-hidden">
          <div className="flex flex-col gap-3 px-4 pt-0.5 pb-4">{children}</div>
        </div>
      </div>
    </section>
  );
}

/** A rounded grey group of rows */
export function Group({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-2xl bg-subtle">
      <div className="flex flex-col divide-y divide-line/70">{children}</div>
    </div>
  );
}

/** One row of a group: its name (and a short line under it) on the left, its control on the right */
export function Line({ label, note, children, live }: { label: ReactNode; note?: ReactNode; children: ReactNode; live?: string }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3 px-3.5 py-1.5" title={live}>
      <span className="flex min-w-0 flex-col">
        <span className="text-[13px] leading-snug tracking-[-0.01em] text-ink">{label}</span>
        {note && <span className="text-[11px] leading-snug text-muted">{note}</span>}
      </span>
      <div className="flex shrink-0 items-center gap-2">{children}</div>
    </div>
  );
}

/** A number typed in a white field with a hairline, its unit after it; ↑/↓ change it by a step (Shift ×10) */
export function Field({ value, onChange, unit, step = 0.1, min, max, disabled, live, label, width = "w-[86px]" }: { value: number; onChange: (v: number) => void; unit?: string; step?: number; min?: number; max?: number; disabled?: boolean; live?: boolean; label: string; width?: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? (Number.isFinite(value) ? String(+value.toPrecision(6)) : "");
  const clamp = (v: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, v));
  const commit = (s: string) => {
    setDraft(null);
    const v = Number(s.replace(",", "."));
    if (!Number.isFinite(v)) return;
    const c = clamp(v);
    if (c !== value) onChange(c);
  };
  return (
    <span className={`flex h-8 ${width} items-center rounded-lg bg-white px-2.5 shadow-[0_0_0_1px_rgba(0,0,0,0.07)] transition-shadow duration-150 focus-within:shadow-[0_0_0_2px_var(--color-accent,#4f46e5)] ${live ? "shadow-[0_0_0_2px_rgba(16,185,129,0.55)]" : ""} ${disabled ? "opacity-50" : ""}`}>
      <input
        dir="ltr"
        aria-label={label}
        disabled={disabled}
        value={shown}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          if (e.key === "Escape") setDraft(null);
          if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            setDraft(null);
            onChange(clamp(+(value + (e.key === "ArrowUp" ? step : -step) * (e.shiftKey ? 10 : 1)).toPrecision(10)));
          }
        }}
        className="w-full min-w-0 bg-transparent text-end text-[13px] tabular-nums text-ink outline-none"
      />
      {unit && <span className="ms-1.5 shrink-0 text-xs text-muted">{unit}</span>}
    </span>
  );
}

/** An on / off switch */
export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)} className="relative h-[24px] w-[40px] shrink-0 rounded-full outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-40" style={{ background: checked ? "var(--color-accent, #4f46e5)" : "rgba(120,120,128,0.24)" }}>
      <span className={`absolute top-[2px] h-[20px] w-[20px] rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.25)] transition-all duration-200 ${checked ? "start-[18px]" : "start-[2px]"}`} />
    </button>
  );
}

/** A choice between two or three things, side by side: the one chosen is white */
export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex gap-0.5 rounded-[10px] bg-black/[0.06] p-[3px]">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`flex h-7 min-w-0 flex-1 items-center justify-center rounded-[8px] px-2.5 text-xs whitespace-nowrap transition-[background-color,color,box-shadow] duration-200 ease-out outline-none focus-visible:ring-2 focus-visible:ring-accent ${value === o.value ? "bg-white font-semibold text-ink shadow-[0_1px_3px_rgba(0,0,0,0.12)]" : "font-medium text-muted hover:text-ink"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
