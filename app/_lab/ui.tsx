"use client";

import { ChevronDown } from "lucide-react";
import { useState, type ReactNode } from "react";

// Small controls for the Lab panels, in Apple's look (lab.css gives the colour words their Apple colours on the Lab's
// root; light and dark follow the app).

/** a hairline field: white (raised in dark) with a thin edge; the accent's soft ring when it has the focus */
const FIELD = "bg-(--lab-field) shadow-[0_0_0_0.5px_rgb(0_0_0/0.14),0_1px_1px_rgb(0_0_0/0.04)]";
const FOCUS = "focus-within:ring-[3px] focus-within:ring-accent/40";

export function Section({ title, children, open: start = true, right }: { title: string; children: ReactNode; open?: boolean; right?: ReactNode }) {
  const [open, setOpen] = useState(start);
  return (
    <section className="border-b border-line px-4 py-2.5">
      <div className="flex items-center gap-1">
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex flex-1 items-center gap-1.5 text-start text-[13px] font-semibold tracking-[-0.01em] text-ink">
          {title}
          <ChevronDown size={14} strokeWidth={2.2} className={`text-faint transition-transform duration-200 ${open ? "" : "-rotate-90 rtl:rotate-90"}`} />
        </button>
        {right}
      </div>
      {open && <div className="mt-2 flex flex-col gap-1.5">{children}</div>}
    </section>
  );
}

export function Row({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="flex min-h-8 items-center gap-2 text-[12px] text-ink" title={hint}>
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
    <span className={`flex h-7 min-w-0 flex-1 items-center rounded-md px-2 transition-shadow ${FIELD} ${FOCUS} ${live ? "ring-2 ring-[#34c759]/60" : ""} ${disabled ? "opacity-50" : ""}`}>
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
        className="w-full min-w-0 bg-transparent text-end text-[12px] tabular-nums text-ink outline-none"
      />
      {unit && <span className="ms-1 shrink-0 text-[11px] text-faint">{unit}</span>}
    </span>
  );
}

export function Text({ value, onChange, placeholder, multiline }: { value: string; onChange: (v: string) => void; placeholder?: string; multiline?: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  const cls = `w-full rounded-md px-2 py-1.5 text-[12px] text-ink outline-none transition-shadow placeholder:text-faint focus:ring-[3px] focus:ring-accent/40 ${FIELD}`;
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
    <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)} className={`flex min-h-7 items-center gap-2 text-start text-[12px] text-ink ${disabled ? "opacity-40" : ""}`}>
      <span className="relative h-[20px] w-[32px] shrink-0 rounded-full transition-colors duration-200" style={{ background: checked ? "var(--lab-switch)" : "var(--lab-track)" }}>
        <span className={`absolute top-[2px] h-[16px] w-[16px] rounded-full bg-[#fff] shadow-[0_1px_3px_rgb(0_0_0/0.25)] transition-all duration-200 ${checked ? "start-[14px]" : "start-[2px]"}`} />
      </span>
      {label && <span className="truncate">{label}</span>}
    </button>
  );
}

export function Check({ checked, onChange, label, color }: { checked: boolean; onChange: (v: boolean) => void; label: string; color?: string }) {
  return (
    <button type="button" role="checkbox" aria-checked={checked} onClick={() => onChange(!checked)} className="flex min-h-6 items-center gap-2 text-start text-[12px] text-ink">
      <span className={`grid h-4 w-4 shrink-0 place-items-center rounded-[4px] transition-colors ${checked ? "bg-accent" : FIELD}`}>
        {checked && (
          <svg viewBox="0 0 10 10" width="10" height="10">
            <path d="M1.8 5.2 4 7.3 8.3 2.7" stroke="#fff" strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </span>
      {color && <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color }} />}
      <span className="truncate">{label}</span>
    </button>
  );
}

/** a pop-up button (a native select with Apple's two chevrons) */
export function Select<T extends string>({ value, options, onChange, disabled }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; disabled?: boolean }) {
  return (
    <select disabled={disabled} value={value} onChange={(e) => onChange(e.target.value as T)} className={`lab-popup h-7 w-full min-w-0 cursor-pointer rounded-md text-[12px] font-medium text-ink outline-none transition-shadow focus-visible:ring-[3px] focus-visible:ring-accent/40 disabled:cursor-default disabled:opacity-50 ${FIELD}`}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

/** a segmented control: the one chosen is raised */
export function Seg<T extends string>({ value, options, onChange, size = "sm" }: { value: T; options: { value: T; label: ReactNode; title?: string }[]; onChange: (v: T) => void; size?: "sm" | "md" }) {
  return (
    <span role="group" className="inline-flex max-w-full gap-0.5 rounded-[9px] bg-(--lab-track) p-[2px]">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          title={o.title}
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`flex items-center justify-center gap-1 rounded-[7px] ${size === "md" ? "h-7 px-3.5 whitespace-nowrap" : "min-h-6 px-2 py-[3px] text-center leading-[1.15]"} text-[12px] font-medium transition-[background-color,color,box-shadow] duration-200 ${value === o.value ? "bg-(--lab-knob) text-ink shadow-[0_1px_3px_rgb(0_0_0/0.14),0_0_0_0.5px_rgb(0_0_0/0.04)]" : "text-muted hover:text-ink"}`}
        >
          {o.label}
        </button>
      ))}
    </span>
  );
}

export function IconBtn({ title, onClick, children, active, disabled, className = "" }: { title: string; onClick?: () => void; children: ReactNode; active?: boolean; disabled?: boolean; className?: string }) {
  return (
    <button type="button" title={title} aria-label={title} aria-pressed={active} disabled={disabled} onClick={onClick} className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-accent/40 disabled:opacity-30 disabled:hover:bg-transparent ${active ? "bg-accent-soft text-accent-strong" : "text-ink hover:bg-hover"} ${className}`}>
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
      className={`flex h-8 items-center justify-center gap-1.5 rounded-lg px-3.5 text-[13px] font-medium transition-[background-color,filter] outline-none focus-visible:ring-[3px] focus-visible:ring-accent/40 disabled:opacity-40 ${primary ? "bg-accent text-white shadow-[0_1px_2px_rgb(0_0_0/0.14)] hover:brightness-110" : danger ? "bg-(--lab-red-soft) text-(--lab-red) hover:brightness-95" : "bg-(--lab-track) text-ink hover:bg-(--lab-track-hover)"}`}
    >
      {children}
    </button>
  );
}

// ---------- Apple-style panel ----------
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
    <section aria-label={title} className="border-b border-line last:border-b-0">
      <h3>
        <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex h-11 w-full items-center gap-2 px-4 text-start outline-none transition-colors hover:bg-hover focus-visible:bg-hover">
          <span className="text-[13px] font-semibold tracking-[-0.01em] text-ink">{title}</span>
          <ChevronDown size={15} strokeWidth={2.2} aria-hidden className={`ms-auto text-faint transition-transform ${slide} ${open ? "" : "-rotate-90 rtl:rotate-90"}`} />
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
    <div className="overflow-hidden rounded-[12px] bg-subtle">
      <div className="flex flex-col divide-y divide-line">{children}</div>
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
    <span className={`flex h-8 ${width} items-center rounded-lg px-2.5 transition-shadow duration-150 ${FIELD} ${FOCUS} ${live ? "ring-2 ring-[#34c759]/60" : ""} ${disabled ? "opacity-50" : ""}`}>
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

/** An on / off switch (green when on, as on Apple's) */
export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)} className="relative h-[24px] w-[40px] shrink-0 rounded-full outline-none transition-colors duration-200 focus-visible:ring-[3px] focus-visible:ring-accent/40 disabled:opacity-40" style={{ background: checked ? "var(--lab-switch)" : "var(--lab-track)" }}>
      <span className={`absolute top-[2px] h-[20px] w-[20px] rounded-full bg-[#fff] shadow-[0_1px_3px_rgb(0_0_0/0.25),0_0_0_0.5px_rgb(0_0_0/0.04)] transition-all duration-200 ${checked ? "start-[18px]" : "start-[2px]"}`} />
    </button>
  );
}

/** A choice between two or three things, side by side: the one chosen is raised */
export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex gap-0.5 rounded-[9px] bg-(--lab-track) p-[2px]">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`flex h-7 min-w-0 flex-1 items-center justify-center rounded-[7px] ${options.length > 3 ? "px-1 text-[11px]" : "px-2.5 text-xs"} whitespace-nowrap transition-[background-color,color,box-shadow] duration-200 ease-out outline-none focus-visible:ring-2 focus-visible:ring-accent ${value === o.value ? "bg-(--lab-knob) font-semibold text-ink shadow-[0_1px_3px_rgb(0_0_0/0.14),0_0_0_0.5px_rgb(0_0_0/0.04)]" : "font-medium text-muted hover:text-ink"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
