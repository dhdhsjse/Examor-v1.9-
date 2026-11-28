"use client";

import { memo, useMemo, useRef, useState } from "react";
import DrawTools from "@/app/_components/workspace/DrawTools";
import EraserTools from "@/app/_components/workspace/EraserTools";
import { SelectIcon } from "@/app/_components/workspace/ToolRail";
import { InkCapture, finishInk, inkModel, shapeToInk, strokeSeed, type InkPoint, type InkTool } from "@/app/_lib/ink/engine";
import { eraserCursor } from "@/app/_lib/ink/eraser";
import { eraseMarks, finishMark, readInk, type InkMark, type InkView } from "@/app/_lib/ink/marks";
import type { EraserTool } from "@/app/_lib/ink/useEraserTool";
import type { InkTools } from "@/app/_lib/ink/useInkTools";
import { UiProvider, useT, type UiLang } from "@/app/_lib/uiLang";

// The page's Draw tool over a lab's scene (the Mechanics and Chemistry Labs): the brush, pencil and highlighter with their color,
// size and smoothing, and the eraser, the same buttons and bubbles as the exam's tool bar. The strokes are kept in the scene's units
// (app/_lib/ink/marks), so they move and zoom with the experiment, and are saved and undone with it by the lab.

export type InkMode = "draw" | "eraser";

/** A stroke as SVG: its outline (a brush also has its hairs), in the coordinates of its points. */
function InkSvgStroke({ tool, points, color, size, seed = 1 }: { tool: InkTool; points: InkPoint[]; color: string; size: number; seed?: number }) {
  const model = useMemo(() => inkModel(tool, points, size, seed), [tool, points, size, seed]);
  if (!model.body) return null;
  if (tool === "highlighter") return <path d={model.body} fill={color} opacity={0.55} />;
  if (tool === "pencil") return <path d={model.body} fill={color} opacity={0.92} />;
  return (
    <g>
      <path d={model.body} fill={color} />
      <path d={model.body} fill="none" stroke="#000" strokeWidth={Math.min(0.8, size * 0.05)} opacity={0.18} />
      {model.bristles.map((b, i) => (
        <polyline key={i} points={b.points.join(" ")} fill="none" stroke={b.light ? "#fff" : "#000"} strokeWidth={b.width} opacity={b.alpha} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </g>
  );
}

/** A kept stroke: drawn at the look it had (its points in the pixels of the zoom it was drawn at), then placed by the view. */
const Mark = memo(function Mark({ mark, view }: { mark: InkMark; view: InkView }) {
  const points = useMemo(() => shapeToInk(mark.adj, mark.pressure, mark.w * mark.px, mark.h * mark.px), [mark]);
  const seed = useMemo(() => strokeSeed(mark.adj), [mark.adj]);
  // (the place is worked out here, not by a transform of the whole layer: scenes in kilometres need the numbers of JavaScript)
  const at = `translate(${view.a * mark.x + view.e} ${view.d * mark.y + view.f}) scale(${view.a / mark.px} ${view.d / mark.px})`;
  return (
    <g transform={at}>
      <InkSvgStroke tool={mark.tool} points={points} color={mark.color} size={mark.size * mark.px} seed={seed} />
    </g>
  );
});

/**
 * The drawings over a scene. Put it in the box that holds the scene (it fills it). With a mode it takes the pointer: Draw draws
 * a stroke, Eraser rubs out; the wheel still goes to the scene (zoom, scroll). Without one it only shows the drawings.
 */
export function InkLayer({
  marks: raw,
  view,
  mode,
  ink,
  eraser,
  dark,
  onAdd,
  onErase,
  onEraseEnd,
  className = "absolute inset-0 z-10",
}: {
  marks: unknown;
  view: InkView;
  mode: InkMode | null;
  ink: InkTools;
  eraser: EraserTool;
  /** On a dark scene the highlighter is see-through (it cannot darken what is under it) */
  dark?: boolean;
  onAdd: (mark: InkMark) => void;
  /** The eraser changed the drawings (many times in one rub: the first of a rub starts one Undo step) */
  onErase: (marks: InkMark[], first: boolean) => void;
  /** A rub that changed something is over */
  onEraseEnd?: () => void;
  className?: string;
}) {
  const marks = useMemo(() => readInk(raw), [raw]);
  const svg = useRef<SVGSVGElement>(null);
  const [live, setLive] = useState<{ points: InkPoint[]; tool: InkTool; color: string; size: number } | null>(null);
  const local = (e: { clientX: number; clientY: number }) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const startInk = (e: React.PointerEvent) => {
    const hand = { tool: ink.tool, ...ink.settings[ink.tool] };
    const p0 = local(e);
    const capture = new InkCapture(p0.x, p0.y, hand.smoothing, 1, e.timeStamp, e.pointerType === "pen" ? e.pressure : undefined);
    let frame = 0;
    const show = () => {
      frame = 0;
      setLive({ points: finishInk(capture.points, hand.tool, hand.smoothing), tool: hand.tool, color: hand.color, size: hand.size });
    };
    const follow = (ev: PointerEvent) => {
      const all = ev.getCoalescedEvents?.() ?? [];
      for (const c of all.length ? all : [ev]) {
        const p = local(c);
        capture.add(p.x, p.y, c.timeStamp, c.pointerType === "pen" ? c.pressure : undefined);
      }
      if (!frame) frame = requestAnimationFrame(show);
    };
    const release = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", follow);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      cancelAnimationFrame(frame);
      setLive(null);
      const p = local(ev);
      capture.end(p.x, p.y);
      const mark = finishMark(capture.points, view, hand);
      if (mark) onAdd(mark);
    };
    window.addEventListener("pointermove", follow);
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    show();
  };

  const startErase = (e: React.PointerEvent) => {
    let now = marks;
    let changed = false;
    let last = local(e);
    const rub = (from: { x: number; y: number }, to: { x: number; y: number }) => {
      const next = eraseMarks(now, [from, to], eraser.size / 2, eraser.mode, view);
      if (!next) return;
      now = next;
      onErase(next, !changed);
      changed = true;
    };
    const move = (ev: PointerEvent) => {
      const p = local(ev);
      rub(last, p);
      last = p;
    };
    const release = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      if (changed) onEraseEnd?.();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    rub(last, last);
  };

  // The wheel goes on to what is under the drawings (the scene zooms or scrolls as always).
  const passWheel = (e: React.WheelEvent) => {
    const el = svg.current;
    if (!el) return;
    const was = el.style.pointerEvents;
    el.style.pointerEvents = "none";
    const under = document.elementFromPoint(e.clientX, e.clientY);
    el.style.pointerEvents = was;
    under?.dispatchEvent(new WheelEvent("wheel", e.nativeEvent));
  };

  const high = marks.filter((m) => m.tool === "highlighter");
  const rest = marks.filter((m) => m.tool !== "highlighter");
  const blend = dark ? undefined : ("multiply" as const);
  return (
    <div className={`pointer-events-none ${className}`} dir="ltr">
      {/* highlighters darken what is under them, like a marker; the other tools cover it */}
      <svg className="absolute inset-0 h-full w-full overflow-visible" style={{ mixBlendMode: blend }} aria-hidden>
        {high.map((m) => (
          <Mark key={m.id} mark={m} view={view} />
        ))}
        {live?.tool === "highlighter" && <InkSvgStroke {...live} />}
      </svg>
      <svg
        ref={svg}
        className="absolute inset-0 h-full w-full overflow-visible touch-none"
        data-ink-surface={mode ? "" : undefined}
        data-testid="lab-ink"
        style={{ pointerEvents: mode ? "auto" : "none", cursor: mode === "eraser" ? eraserCursor(eraser.size) : mode ? "crosshair" : undefined }}
        onPointerDown={(e) => {
          if (e.button !== 0 || !mode) return;
          e.preventDefault();
          if (mode === "draw") startInk(e);
          else startErase(e);
        }}
        onWheel={passWheel}
        onContextMenu={(e) => e.preventDefault()}
      >
        {rest.map((m) => (
          <Mark key={m.id} mark={m} view={view} />
        ))}
        {live && live.tool !== "highlighter" && <InkSvgStroke {...live} />}
      </svg>
    </div>
  );
}

function Bar({ mode, onMode, ink, eraser, below, select, className, button, dark, alignEnd }: Omit<InkBarProps, "lang">) {
  const t = useT();
  return (
    <div className={`flex w-max items-center gap-0.5 ${className ?? "relative"}`} dir="ltr" data-testid="lab-ink-bar">
      {select && (
        <button type="button" onClick={() => onMode(null)} aria-pressed={!mode} title={t("Select and move")} aria-label={t("Select and move")} data-testid="ink-select" className={button(!mode)}>
          <SelectIcon />
        </button>
      )}
      <DrawTools open={mode === "draw"} ink={ink} onOpen={() => onMode("draw")} onDark={dark} below={below} alignEnd={alignEnd} plain />
      <EraserTools open={mode === "eraser"} eraser={eraser} onOpen={() => onMode("eraser")} shortcut="E" button={button} below={below} plain />
    </div>
  );
}

type InkBarProps = {
  mode: InkMode | null;
  onMode: (mode: InkMode | null) => void;
  ink: InkTools;
  eraser: EraserTool;
  /** The language of the lab (the buttons and bubbles say it in that language) */
  lang: UiLang;
  /** The bubbles open under the bar (a bar at the top of the scene) */
  below?: boolean;
  /** A Select button first (back to the lab's own tools) */
  select?: boolean;
  /** The bar's own look and place (the lab's glass or panel; it is `relative` when none is given: the bubbles hang from it) */
  className?: string;
  /** The look of a button, in hand or not */
  button: (on: boolean) => string;
  /** A dark bar: the drawing tools are lit, not shaded, under the mouse */
  dark?: boolean;
  /** The bubbles hang from the bar's right end (a bar near the right of the screen) */
  alignEnd?: boolean;
};

/** The bar of the Draw tool in a lab: [Select] · brush, pencil, highlighter · eraser. */
export function InkBar({ lang, ...props }: InkBarProps) {
  return (
    <UiProvider lang={lang}>
      <Bar {...props} />
    </UiProvider>
  );
}
