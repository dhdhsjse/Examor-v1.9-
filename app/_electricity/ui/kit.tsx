"use client";
// Electricity Lab: the interface's building blocks, in Apple's manner — grouped rows, switches, segmented controls,
// pop-up menus, buttons and sheets. Colours come from the lab's variables (electricity.css).

import { ChevronsUpDown, X } from "lucide-react";
import type { ReactNode } from "react";
import { S } from "../strings";

/** a small grey heading over a group */
export function Caption({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-center gap-2 px-1 text-[12px] font-semibold text-(--e-soft)">
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {right}
    </div>
  );
}

/** rows in one rounded grey block, a hairline between them */
export function Group({ children, testid, className = "" }: { children: ReactNode; testid?: string; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-xl bg-(--e-group) ${className}`} data-testid={testid}>
      <div className="flex flex-col divide-y divide-(--e-sep)">{children}</div>
    </div>
  );
}

/** a row of a group: the name on the left, the value or control on the right */
export function Row({ label, children, strong }: { label: ReactNode; children?: ReactNode; strong?: boolean }) {
  return (
    <div className="flex min-h-9 items-center justify-between gap-3 px-3 py-1 text-[13px]">
      <span className={`min-w-0 truncate ${strong ? "font-semibold text-(--e-ink)" : "text-(--e-ink)"}`}>{label}</span>
      <div className="flex min-w-0 shrink-0 items-center gap-2">{children}</div>
    </div>
  );
}

/** a value shown in a row */
export function Value({ children, testid }: { children: ReactNode; testid?: string }) {
  return (
    <span className="truncate text-[13px] font-medium tabular-nums text-(--e-soft)" data-testid={testid}>
      {children}
    </span>
  );
}

/** an on/off switch */
export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      title={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-10 shrink-0 rounded-full transition-colors duration-200 ${checked ? "bg-[#34c759]" : "bg-(--e-field-hover)"}`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-[#ffffff] shadow-[0_1px_3px_rgb(0_0_0/0.25),0_0_0_0.5px_rgb(0_0_0/0.04)] transition-[inset-inline-start] duration-200 ${checked ? "start-[18px]" : "start-0.5"}`}
      />
    </button>
  );
}

/** a segmented control: one of a few choices */
export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
  size = "md",
  stretch,
}: {
  value: T;
  options: { value: T; label: ReactNode; title?: string; testid?: string }[];
  onChange: (v: T) => void;
  label: string;
  size?: "sm" | "md";
  stretch?: boolean;
}) {
  return (
    <div role="group" aria-label={label} className={`${stretch ? "flex" : "inline-flex"} shrink-0 gap-0.5 rounded-[9px] bg-(--e-field) p-0.5`}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          title={o.title}
          aria-pressed={value === o.value}
          data-testid={o.testid}
          onClick={() => onChange(o.value)}
          className={`flex min-w-0 items-center justify-center gap-1 whitespace-nowrap rounded-[7px] transition-[background-color,color,box-shadow] duration-150 ${stretch ? "flex-1" : ""} ${
            size === "sm" ? "h-6 px-2 text-[11px]" : "h-7 px-2.5 text-[12px]"
          } ${value === o.value ? "bg-(--e-knob) font-semibold text-(--e-ink) shadow-[0_1px_3px_rgb(0_0_0/0.12),0_0_0_0.5px_rgb(0_0_0/0.04)]" : "font-medium text-(--e-soft) hover:text-(--e-ink)"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** a pop-up menu (the system's own list), shown as its value with up and down chevrons */
export function Popup<T extends string | number>({
  value,
  options,
  onChange,
  label,
  small,
}: {
  value: T | undefined;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
  small?: boolean;
}) {
  return (
    <span className="relative inline-flex min-w-0 items-center">
      <select
        aria-label={label}
        value={value === undefined ? "" : String(value)}
        onChange={(e) => {
          const o = options.find((x) => String(x.value) === e.target.value);
          if (o) onChange(o.value);
        }}
        className={`min-w-0 max-w-[170px] cursor-pointer appearance-none truncate rounded-[7px] bg-(--e-field) ps-2.5 pe-6 font-medium text-(--e-ink) outline-none hover:bg-(--e-field-hover) ${
          small ? "h-6 text-[12px]" : "h-7 text-[13px]"
        }`}
      >
        {options.map((o) => (
          <option key={String(o.value)} value={String(o.value)}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronsUpDown size={12} strokeWidth={2.2} aria-hidden className="pointer-events-none absolute end-1.5 text-(--e-soft)" />
    </span>
  );
}

type Variant = "filled" | "gray" | "tinted" | "plain" | "destructive";
const VARIANT: Record<Variant, string> = {
  filled: "bg-(--e-accent) text-(--e-on-accent) hover:bg-(--e-accent-hover)",
  gray: "bg-(--e-field) text-(--e-ink) hover:bg-(--e-field-hover)",
  tinted: "bg-(--e-accent-soft) text-(--e-accent-ink) hover:brightness-95",
  plain: "text-(--e-accent-ink) hover:bg-(--e-hover)",
  destructive: "text-(--e-red-ink) hover:bg-(--e-red-soft)",
};

/** a push button */
export function Button({
  variant = "gray",
  onClick,
  icon,
  children,
  title,
  disabled,
  small,
  className = "",
  testid,
}: {
  variant?: Variant;
  onClick: () => void;
  icon?: ReactNode;
  children?: ReactNode;
  title?: string;
  disabled?: boolean;
  small?: boolean;
  className?: string;
  testid?: string;
}) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      data-testid={testid}
      className={`flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-medium transition-[background-color,filter] disabled:opacity-40 ${
        small ? "h-7 px-3 text-[12px]" : "h-8 px-3.5 text-[13px]"
      } ${VARIANT[variant]} ${className}`}
    >
      {icon}
      {children}
    </button>
  );
}

/** a round button with only an icon */
export function IconButton({
  title,
  onClick,
  children,
  active,
  disabled,
  size = 8,
  testid,
}: {
  title: string;
  onClick: () => void;
  children: ReactNode;
  active?: boolean;
  disabled?: boolean;
  size?: 7 | 8 | 9;
  testid?: string;
}) {
  const box = size === 7 ? "h-7 w-7" : size === 9 ? "h-9 w-9" : "h-8 w-8";
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      data-testid={testid}
      className={`grid ${box} shrink-0 place-items-center rounded-full transition-colors disabled:opacity-35 disabled:hover:bg-transparent ${
        active ? "bg-(--e-accent-soft) text-(--e-accent-ink)" : "text-(--e-ink-2) hover:bg-(--e-hover)"
      }`}
    >
      {children}
    </button>
  );
}

/** an action of the selected part: an icon in a round well, its name under it */
export function Action({
  icon,
  label,
  onClick,
  on,
  danger,
  title,
}: {
  icon: ReactNode;
  label: string;
  onClick: () => void;
  on?: boolean;
  danger?: boolean;
  title?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      aria-label={label}
      className="group flex min-w-0 flex-col items-center gap-1 rounded-xl px-0.5 py-1"
      title={title ?? label}
    >
      <span
        className={`grid h-10 w-10 place-items-center rounded-full transition-colors ${
          danger
            ? "bg-(--e-red-soft) text-(--e-red-ink) group-hover:bg-(--e-red-soft-hover)"
            : on
              ? "bg-(--e-accent) text-(--e-on-accent)"
              : "bg-(--e-field) text-(--e-ink) group-hover:bg-(--e-field-hover)"
        }`}
      >
        {icon}
      </span>
      <span className={`line-clamp-2 w-full text-center text-[11px] leading-tight ${danger ? "text-(--e-red-ink)" : "text-(--e-ink-2)"}`}>
        {label}
      </span>
    </button>
  );
}

/** a dialog: a sheet over the lab, its title in the middle, a close button */
export function Sheet({
  title,
  onClose,
  children,
  width = 460,
  testid,
}: {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  width?: number;
  testid?: string;
}) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-(--e-overlay) backdrop-blur-[2px]" onClick={onClose}>
      <div
        className="flex max-h-[72vh] flex-col overflow-hidden rounded-[20px] bg-(--e-panel) shadow-(--e-shadow-lg)"
        style={{ width }}
        onClick={(e) => e.stopPropagation()}
        data-testid={testid}
        role="dialog"
      >
        <div className="relative flex h-13 shrink-0 items-center justify-center px-12">
          <div className="truncate text-[15px] font-semibold">{title}</div>
          <button
            type="button"
            className="absolute end-3 grid h-7 w-7 place-items-center rounded-full bg-(--e-field) text-(--e-soft) hover:bg-(--e-field-hover)"
            onClick={onClose}
            title={S.close}
            aria-label={S.close}
          >
            <X size={14} strokeWidth={2.4} />
          </button>
        </div>
        <div className="flex min-h-0 flex-col gap-3 overflow-y-auto px-4 pb-4">{children}</div>
      </div>
    </div>
  );
}

/** a slider with its name and value over it */
export function Slider({
  label,
  value,
  min,
  max,
  step,
  shown,
  onChange,
  width = 150,
  testid,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  shown: string;
  onChange: (v: number) => void;
  width?: number;
  testid?: string;
}) {
  const pct = `${((value - min) / (max - min || 1)) * 100}%`;
  return (
    <label className="flex flex-col gap-0.5 text-[12px]" style={{ width }}>
      <span className="flex justify-between gap-2">
        <span className="truncate text-(--e-ink-2)">{label}</span>
        <span className="shrink-0 font-medium tabular-nums text-(--e-soft)">{shown}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        data-testid={testid}
        onChange={(e) => onChange(Number(e.target.value))}
        className="e-range w-full"
        style={{ "--p": pct } as React.CSSProperties}
      />
    </label>
  );
}
