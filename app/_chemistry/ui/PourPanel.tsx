"use client";

import { Check, Droplet, Droplets } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { specOf } from "../catalog/glass";
import type { Item } from "../core/bench";
import { volumeOf } from "../core/contents";
import { balanceReading } from "../core/instruments";
import { canPourFrom, pourUnit, receiverOf } from "../core/pour";
import { WASH_BOTTLE } from "../core/reagents";
import type { LabSnapshot } from "../core/store";
import { actions } from "../core/useLab";
import { labStore } from "../core/store";
import { SOLIDS } from "../core/solids";
import { colorOf } from "../core/measure";
import { levelAt, marksOf, readingOf, type Reading } from "../core/vessel";
import { useI18n, type T } from "../i18n";
import { drawItem } from "./draw";
import { labelOf } from "./Scene";
import { ui } from "./uiState";

// The pour being made: what from, what into, what the receiving glassware reads (to its own precision), a magnifier on its
// level, and two ways to pour (the choice is kept): realistic, with the hold-to-pour button; fast, an amount typed (or
// picked) poured exactly at once.
// Realistic: Pouring starts slowly and speeds up while held; it slows by itself as the level nears
// a graduation (or the mark), so the last millilitres go drop by drop; letting go stops it. Space holds it too; Shift (or the
// drop-by-drop button) pours drop by drop.

/** drops of about 0.05 mL, six a second */
const DROPS = 0.3;
/** how long the flow takes to reach its full rate, s */
const RAMP = 1.2;

/** the full rate of a rough pour from this source, mL/s (a solid: g/s, spatula-ful after spatula-ful) */
function fullRate(kind: string, unit: "mL" | "g"): number {
  if (unit === "g") return 1;
  if (kind === WASH_BOTTLE) return 3;
  if (specOf(kind).family === "dropper") return DROPS; // a dropper gives drops, nothing more
  const s = specOf(kind);
  if (s.source) return 12;
  switch (s.family) {
    case "beaker":
      return 15;
    case "cylinder":
      return 8;
    case "tube":
      return 3;
    default:
      return 10;
  }
}

/** what a reading says, in words */
export function readingText(r: Reading, t: T): string {
  const n = (v: number, d: number) => v.toFixed(d);
  switch (r.type) {
    case "approx":
      return t("reading.approx", { v: Math.round(r.mL * 10) / 10 });
    case "value":
      return t("reading.value", { v: n(r.mL, r.decimals) });
    case "mark":
      return t(r.state === "at" ? "reading.at" : r.state === "below" ? "reading.below" : "reading.above");
    case "aboveZero":
      return t("reading.aboveZero");
    case "belowScale":
      return t("reading.belowScale");
    default:
      return t("reading.none");
  }
}

type PourMode = "realistic" | "fast";
const MODE_KEY = "examor.chemistry.pourMode";
const loadMode = (): PourMode => {
  try {
    return localStorage.getItem(MODE_KEY) === "fast" ? "fast" : "realistic";
  } catch {
    return "realistic";
  }
};
/** a soluble solid poured from its jar into water, instant mixing (it dissolves at once): the bench draws it dissolving
 *  (once; not again within a second, while it is poured spoonful after spoonful) */
function markDissolving(source: string, target: string) {
  const snap = labStore.getSnapshot();
  const src = snap.bench.items.find((i) => i.id === source);
  const s = src ? SOLIDS[src.kind] : undefined;
  if (!src || !s?.dissolves || snap.bench.mixing === "realistic") return;
  const into = receiverOf(snap.bench.items, target);
  const rec = into ? snap.bench.items.find((i) => i.id === into) : undefined;
  if (!rec || !((rec.content?.liquids.H2O ?? 0) > 0)) return;
  const was = ui.get().dissolveFx;
  if (was && was.id === rec.id && Date.now() - was.at < 1000) return;
  ui.set({ dissolveFx: { id: rec.id, at: Date.now(), color: s.color } });
}

/** a dropper's drop, mL */
const DROP_ML = 0.05;

export function PourPanel({ snap, source, target }: { snap: LabSnapshot; source: string | null; target: string | null }) {
  const { t, lang } = useI18n();
  const [mode, setModeState] = useState<PourMode>(loadMode);
  const setMode = (m: PourMode) => {
    setModeState(m);
    try {
      localStorage.setItem(MODE_KEY, m);
    } catch {}
  };
  const [amount, setAmount] = useState("");
  const items = snap.bench.items;
  const src = items.find((i) => i.id === source) ?? null;
  const receiverId = target ? receiverOf(items, target) : null;
  const rec = items.find((i) => i.id === receiverId) ?? null;
  const [drops, setDrops] = useState(false);
  const [holding, setHolding] = useState(false);
  const hold = useRef<{ start: number; last: number; raf: number } | null>(null);
  const shift = useRef(false);
  // the latest bench for the pouring loop
  const live = useRef({ items, drops });
  useEffect(() => {
    live.current = { items, drops };
  }, [items, drops]);

  const stop = () => {
    if (hold.current) cancelAnimationFrame(hold.current.raf);
    hold.current = null;
    setHolding(false);
    const p = ui.get().pour;
    if (p?.flowing) ui.set({ pour: { ...p, flowing: false } });
  };

  const start = () => {
    if (!src || !target || !rec || hold.current) return;
    actions.beginGesture();
    const now = performance.now();
    hold.current = { start: now, last: now, raf: 0 };
    setHolding(true);
    const p = ui.get().pour;
    if (p) ui.set({ pour: { ...p, flowing: true } });
    const tick = (time: number) => {
      const h = hold.current;
      if (!h) return;
      const dt = Math.min(0.1, (time - h.last) / 1000);
      h.last = time;
      const cur = live.current.items;
      const s = cur.find((i) => i.id === source);
      const r = cur.find((i) => i.id === receiverId);
      if (!s || !r || !canPourFrom(s, cur)) {
        stop();
        return;
      }
      const unit = pourUnit(s);
      const full = fullRate(s.kind, unit);
      const least = unit === "g" ? 0.05 : DROPS;
      let rate = Math.max(least, full * Math.min(1, ((time - h.start) / 1000 / RAMP) ** 2));
      if (live.current.drops || shift.current) rate = least;
      // slower and slower as the level nears the next graduation (or the mark)
      const v = volumeOf(r.content);
      const next = marksOf(r.kind)
        .filter((m) => m.long || specOf(r.kind).family === "volumetric")
        .map((m) => m.mL)
        .filter((m) => m > v + 0.01)
        .sort((a, b) => a - b)[0];
      if (unit === "mL" && next !== undefined && next - v < full * 0.8) rate = Math.min(rate, Math.max(DROPS, (next - v) * 1.5));
      if (dt > 0) {
        actions.pour(source!, target!, rate * dt);
        markDissolving(source!, target!);
      }
      h.raf = requestAnimationFrame(tick);
    };
    hold.current.raf = requestAnimationFrame(tick);
  };

  // Space holds the pour, Shift makes it drop by drop, Escape ends it
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "Shift") shift.current = true;
      if (e.key === " " && !e.repeat) {
        e.preventDefault();
        e.stopImmediatePropagation();
        start();
      }
      if (e.key === "Escape") {
        stop();
        ui.setTool("select");
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === "Shift") shift.current = false;
      if (e.key === " ") stop();
    };
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", up, true);
    return () => {
      window.removeEventListener("keydown", down, true);
      window.removeEventListener("keyup", up, true);
    };
  });
  useEffect(() => () => stop(), []);

  const name = (i: Item | null) => (i ? labelOf(i.kind, lang, t) : "?");
  const unit = src ? pourUnit(src) : "mL";
  const dropper = !!src && specOf(src.kind).family === "dropper";
  // on a balance, what it reads; else what the glassware reads
  const pan = rec && rec.rel.t === "on" ? items.find((i) => i.id === (rec.rel as { target: string }).target && i.kind === "balance") : undefined;
  const reading = pan ? `${balanceReading(items, pan.id).toFixed(2)} g` : rec ? readingText(readingOf(rec.kind, volumeOf(rec.content)), t) : "";

  return (
    <div className="flex items-stretch gap-3 rounded-3xl border border-(--c-edge) bg-(--c-panel) p-3 shadow-(--c-shadow-lg)" data-testid="pour-panel">
      {rec && <Magnifier item={rec} />}
      <div className="flex min-w-[220px] flex-col justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[13px] font-extrabold" data-testid="pour-route">
          <Droplets size={15} className="shrink-0 text-(--c-accent-ink)" />
          <span className="truncate">{name(src)}</span>
          <span className="text-(--c-soft)">→</span>
          <span className="truncate">{target ? name(items.find((i) => i.id === target) ?? null) : "?"}</span>
        </div>
        {rec && (
          <div className="text-2xl leading-none font-extrabold" data-testid="pour-reading" dir="auto">
            {reading}
          </div>
        )}
        <div className="flex rounded-full border border-(--c-edge) bg-(--c-paper) p-0.5 text-xs font-bold" role="group" aria-label={t("pour.mode")}>
          {(["realistic", "fast"] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
              data-testid={`pour-mode-${m}`}
              className={`h-7 flex-1 rounded-full px-3 ${mode === m ? "bg-(--c-panel) text-(--c-ink) shadow-sm" : "text-(--c-soft) hover:text-(--c-ink)"}`}
            >
              {t(m === "fast" ? "pour.fast" : "pour.realistic")}
            </button>
          ))}
        </div>
        {mode === "fast" && src && (
          <FastPour
            unit={dropper ? "drops" : unit}
            amount={amount}
            setAmount={setAmount}
            disabled={!rec}
            onPour={(v) => {
              actions.pourExact(src.id, target!, dropper ? v * DROP_ML : v);
              markDissolving(src.id, target!);
            }}
          />
        )}
        <div className="flex items-center gap-2">
          {mode === "realistic" && (
            <button
              type="button"
              disabled={!src || !rec}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                start();
              }}
              onPointerUp={stop}
              onPointerCancel={stop}
              onLostPointerCapture={stop}
              data-testid="pour-hold"
              className={`sticker flex h-11 flex-1 items-center justify-center gap-2 rounded-full border-[1.5px] border-(--c-line) px-4 text-sm font-extrabold select-none disabled:opacity-40 ${holding ? "bg-(--c-accent) text-white" : "bg-(--c-blue) text-(--c-ink)"}`}
            >
              <Droplets size={17} />
              {t("pour.hold")}
            </button>
          )}
          {mode === "realistic" && (
            <IconToggle on={drops} onClick={() => setDrops((d) => !d)} label={t("pour.drops")} testid="pour-drops">
              <Droplet size={16} />
            </IconToggle>
          )}
          {mode === "fast" && <div className="flex-1" />}
          <button
            type="button"
            onClick={() => ui.setTool("select")}
            aria-label={t("pour.done")}
            title={t("pour.done")}
            data-testid="pour-done"
            className="grid h-10 w-10 place-items-center rounded-full border border-(--c-edge) text-(--c-soft) hover:bg-(--c-hover) hover:text-(--c-ink)"
          >
            <Check size={17} />
          </button>
        </div>
      </div>
    </div>
  );
}

function IconToggle({
  on,
  onClick,
  label,
  testid,
  children,
}: {
  on: boolean;
  onClick: () => void;
  label: string;
  testid: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      aria-label={label}
      title={label}
      data-testid={testid}
      className={`grid h-10 w-10 place-items-center rounded-full border ${on ? "border-(--c-line) bg-(--c-yellow) text-(--c-ink)" : "border-(--c-edge) text-(--c-soft) hover:text-(--c-ink)"}`}
    >
      {children}
    </button>
  );
}

/** a round window onto the receiving glassware, magnified round its liquid's level */
function Magnifier({ item }: { item: Item }) {
  const { t } = useI18n();
  const mL = volumeOf(item.content);
  const level = levelAt(item.kind, mL);
  const fam = specOf(item.kind).family;
  const zoom = fam === "beaker" || fam === "erlenmeyer" || fam === "round" ? 2.6 : 4;
  const lay = drawItem(item.kind, {
    dir: 1,
    liquid: mL > 0 ? { level, color: colorOf(item.content!) } : undefined,
  });
  const R = 58;
  return (
    <svg width={R * 2} height={R * 2} className="scene shrink-0" role="img" aria-label={t("pour.magnifier")} data-testid="magnifier">
      <defs>
        <clipPath id="chem-loupe">
          <circle cx={R} cy={R} r={R - 2} />
        </clipPath>
      </defs>
      <circle cx={R} cy={R} r={R - 2} fill="var(--c-paper)" />
      <g clipPath="url(#chem-loupe)">
        <g transform={`translate(${R} ${R}) scale(${zoom}) translate(0 ${Math.max(level, 6)})`}>
          {lay.back}
          {lay.front}
        </g>
      </g>
      <circle cx={R} cy={R} r={R - 2} fill="none" stroke="var(--c-line)" strokeWidth={3} />
    </svg>
  );
}

/** the fast pour: an amount (typed, or one of the usual ones) poured exactly at once */
function FastPour({
  unit,
  amount,
  setAmount,
  disabled,
  onPour,
}: {
  unit: "mL" | "g" | "drops";
  amount: string;
  setAmount: (v: string) => void;
  disabled: boolean;
  onPour: (v: number) => void;
}) {
  const { t } = useI18n();
  const presets = unit === "drops" ? [1, 2, 3, 5] : unit === "g" ? [0.1, 0.5, 1, 2, 5] : [1, 5, 10, 20, 50];
  const v = Number(amount.replace(",", "."));
  const ok = amount.trim() !== "" && Number.isFinite(v) && v > 0;
  return (
    <div className="space-y-1.5" data-testid="pour-fast">
      <div className="flex flex-wrap gap-1" dir="ltr">
        {presets.map((p) => (
          <button
            key={p}
            type="button"
            disabled={disabled}
            onClick={() => onPour(p)}
            data-testid={`pour-preset-${p}`}
            className="h-7 rounded-full border border-(--c-edge) px-2.5 text-xs font-bold hover:bg-(--c-hover) disabled:opacity-40"
          >
            {p} {unit === "drops" ? t("pour.dropsUnit") : unit}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-1.5" dir="ltr">
        <input
          value={amount}
          inputMode="decimal"
          onChange={(e) => setAmount(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && ok && !disabled && onPour(v)}
          placeholder="0"
          aria-label={t("pour.amount")}
          data-testid="pour-amount"
          className="h-9 w-24 rounded-full border border-(--c-edge) bg-(--c-paper) px-3 text-end text-sm font-bold outline-none select-text"
        />
        <span className="text-xs font-semibold text-(--c-soft)">{unit === "drops" ? t("pour.dropsUnit") : unit}</span>
        <button
          type="button"
          disabled={disabled || !ok}
          onClick={() => onPour(v)}
          data-testid="pour-go"
          className="sticker flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full border-[1.5px] border-(--c-line) bg-(--c-blue) px-3 text-sm font-extrabold disabled:opacity-40"
        >
          <Droplets size={16} />
          {t("pour.go")}
        </button>
      </div>
    </div>
  );
}
