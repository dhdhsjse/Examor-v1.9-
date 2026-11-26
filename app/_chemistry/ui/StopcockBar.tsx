"use client";

import { Droplet, Droplets, GripVertical, Lock, X } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { hasStopcock, specOf } from "../catalog/glass";
import { volumeOf } from "../core/contents";
import { closed } from "../core/gas";
import type { LabSnapshot } from "../core/store";
import { actions } from "../core/useLab";
import { readingOf } from "../core/vessel";
import { useI18n } from "../i18n";
import { readingText } from "./PourPanel";
import { ShakeButtons } from "./ContentsPanel";
import { labelOf } from "./Scene";
import { ui, useUi } from "./uiState";

// The stopcock (a burette's, a separating funnel's) as a small floating bar on the bench: its reading, the flow rate, one
// drop, hold to open. It opens when one is selected and stays open while other things are selected (the flask, to watch its
// colour), until it is closed; it can be dragged anywhere on the bench (where it was is kept for next time). A separating
// funnel closed by its stopper lets nothing out: the bar says so.

/** flow rates while held open, mL/s (a burette's; a separating funnel's wider bore: × SEP_FLOW) */
export const RATES = { slow: 0.1, medium: 0.5, fast: 2 } as const;
export const SEP_FLOW = 3;
export type Rate = keyof typeof RATES;
const POS_KEY = "examor.chemistry.stopcockBar";

export function StopcockBar({ snap }: { snap: LabSnapshot }) {
  const { t, lang } = useI18n();
  const id = useUi().stopcock;
  const item = id ? snap.bench.items.find((i) => i.id === id && hasStopcock(i.kind)) : undefined;
  const sep = !!item && specOf(item.kind).family === "sepFunnel";
  const shut = sep && closed(snap.bench.items, item);
  const [rate, setRate] = useState<Rate>("medium");
  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    try {
      const v = JSON.parse(localStorage.getItem(POS_KEY) ?? "null") as { x: number; y: number } | null;
      if (v && Number.isFinite(v.x) && Number.isFinite(v.y)) return v;
    } catch {}
    return { x: 96, y: 150 };
  });
  const box = useRef<HTMLDivElement>(null);
  const hold = useRef<{ last: number; raf: number } | null>(null);
  const [open, setOpen] = useState(false);

  const v = volumeOf(item?.content);
  const empty = !item || v <= (specOf(item.kind).film ?? 0) + 1e-6 || shut;
  const stop = () => {
    if (hold.current) cancelAnimationFrame(hold.current.raf);
    hold.current = null;
    setOpen(false);
    if (item && ui.get().flowFrom === item.id) ui.set({ flowFrom: null });
  };
  const start = () => {
    if (!item || hold.current || empty) return;
    actions.beginGesture();
    ui.set({ flowFrom: item.id, flowSlow: rate === "slow" });
    setOpen(true);
    const bid = item.id;
    const r = RATES[rate] * (sep ? SEP_FLOW : 1);
    // (the first frame only starts the count)
    hold.current = { last: -1, raf: 0 };
    const tick = (time: number) => {
      const h = hold.current;
      if (!h) return;
      const dt = h.last < 0 ? 0 : Math.min(0.1, (time - h.last) / 1000);
      h.last = time;
      if (dt > 0) actions.buretteFlow(bid, r * dt, true);
      h.raf = requestAnimationFrame(tick);
    };
    hold.current.raf = requestAnimationFrame(tick);
  };
  useEffect(() => () => stop(), []); // eslint-disable-line react-hooks/exhaustive-deps

  // dragged by its handle, kept inside the bench
  const drag = (e: ReactPointerEvent) => {
    e.preventDefault();
    const host = box.current?.parentElement?.getBoundingClientRect();
    const me = box.current?.getBoundingClientRect();
    if (!host || !me) return;
    const sx = e.clientX - pos.x;
    const sy = e.clientY - pos.y;
    let last = pos;
    const move = (ev: PointerEvent) => {
      last = {
        x: Math.max(0, Math.min(host.width - me.width, ev.clientX - sx)),
        y: Math.max(0, Math.min(host.height - me.height, ev.clientY - sy)),
      };
      setPos(last);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      try {
        localStorage.setItem(POS_KEY, JSON.stringify(last));
      } catch {}
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  if (!item) return null;
  return (
    <div
      ref={box}
      className="absolute z-30 flex items-center gap-2 rounded-full border border-(--c-edge) bg-(--c-panel) py-1.5 ps-1.5 pe-2 shadow-(--c-shadow-lg)"
      style={{ left: pos.x, top: pos.y }}
      role="group"
      aria-label={t("burette.stopcock")}
      data-testid="stopcock-bar"
    >
      <span
        className="grid h-8 w-6 cursor-grab place-items-center rounded-full text-(--c-soft) hover:bg-(--c-hover) active:cursor-grabbing"
        onPointerDown={drag}
        title={labelOf(item.kind, lang, t)}
        data-testid="stopcock-grip"
      >
        <GripVertical size={15} />
      </span>
      <span className="min-w-[76px] text-sm font-extrabold whitespace-nowrap" dir="auto" data-testid="stopcock-reading">
        {readingText(readingOf(item.kind, v), t)}
      </span>
      {shut && (
        <span className="flex items-center gap-1 text-xs font-bold whitespace-nowrap text-(--c-soft)" data-testid="stopcock-shut">
          <Lock size={13} />
          {t("stopcock.stoppered")}
        </span>
      )}
      {shut && <ShakeButtons item={item} compact />}
      <div
        className="flex rounded-full border border-(--c-edge) bg-(--c-paper) p-0.5 text-[11px] font-bold"
        role="group"
        aria-label={t("burette.rate")}
      >
        {(Object.keys(RATES) as Rate[]).map((r) => (
          <button
            key={r}
            type="button"
            aria-pressed={rate === r}
            onClick={() => setRate(r)}
            title={t("burette.rate")}
            data-testid={`rate-${r}`}
            className={`h-7 rounded-full px-2 ${rate === r ? "bg-(--c-panel) text-(--c-ink) shadow-sm" : "text-(--c-soft) hover:text-(--c-ink)"}`}
          >
            {t(`rate.${r}`)}
          </button>
        ))}
      </div>
      <button
        type="button"
        disabled={empty}
        onClick={() => actions.buretteFlow(item.id, 0.05)}
        aria-label={t("burette.drop")}
        title={t("burette.drop")}
        data-testid="burette-drop"
        className="flex h-8 items-center gap-1 rounded-full border border-(--c-edge) px-2.5 text-xs font-bold enabled:hover:bg-(--c-hover) disabled:opacity-40"
      >
        <Droplet size={14} />
        {t("burette.drop")}
      </button>
      <button
        type="button"
        disabled={empty}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          start();
        }}
        onPointerUp={stop}
        onPointerCancel={stop}
        onLostPointerCapture={stop}
        data-testid="burette-hold"
        className={`sticker flex h-8 items-center gap-1.5 rounded-full border-[1.5px] border-(--c-line) px-3 text-xs font-extrabold select-none disabled:opacity-40 ${open ? "bg-(--c-accent) text-white" : "bg-(--c-blue) text-(--c-ink)"}`}
      >
        <Droplets size={14} />
        {t("burette.hold")}
      </button>
      <button
        type="button"
        onClick={() => ui.set({ stopcock: null })}
        aria-label={t("dialog.close")}
        title={t("dialog.close")}
        data-testid="stopcock-close"
        className="grid h-7 w-7 place-items-center rounded-full text-(--c-soft) hover:bg-(--c-hover) hover:text-(--c-ink)"
      >
        <X size={14} />
      </button>
    </div>
  );
}
