// Drawings over a lab's scene (the Mechanics and Chemistry Labs): the strokes of the page's brush, pencil and highlighter, kept in
// the scene's own units (metres, millimetres…) so they move and zoom with the experiment. The stroke is drawn, smoothed and rubbed
// out in screen pixels (the engine's steps are pixels); only what is kept is in scene units. No React here. Unit-tested.
import { finishInk, inkToShape, shapeToInk, INK_TOOLS, type InkPoint, type InkTool, type Smoothing } from "./engine";
import { cutStroke, type EraserMode } from "./eraser";

/**
 * A stroke over a scene: its box (x, y = the smallest corner, scene units), its points as fractions of the box with their
 * pressure, its width in scene units, and `px` = screen pixels per scene unit when it was drawn (it is drawn at that zoom's look,
 * then scaled with the view).
 */
export type InkMark = {
  id: string;
  tool: InkTool;
  color: string;
  size: number;
  px: number;
  x: number;
  y: number;
  w: number;
  h: number;
  adj: number[];
  pressure: number[];
};

/** Scene → screen: X = a·x + e, Y = d·y + f (d < 0 when the scene's y goes up, as in the Mechanics Lab) */
export type InkView = { a: number; d: number; e: number; f: number };

export const newInkId = () => `ink-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export const toScreen = (v: InkView, x: number, y: number) => ({ x: v.a * x + v.e, y: v.d * y + v.f });
export const toScene = (v: InkView, X: number, Y: number) => ({ x: (X - v.e) / v.a, y: (Y - v.f) / v.d });

/** A mark from its points in scene units */
function markOf(points: readonly InkPoint[], base: Pick<InkMark, "tool" | "color" | "size" | "px">, id = newInkId()): InkMark | null {
  const box = inkToShape(points, base.size);
  return box ? { id, tool: base.tool, color: base.color, size: base.size, px: base.px, ...box } : null;
}

/** The points of a mark, in scene units */
export const markPoints = (m: InkMark): InkPoint[] => shapeToInk(m.adj, m.pressure, m.w, m.h).map((q) => ({ x: m.x + q.x, y: m.y + q.y, p: q.p }));

/** A finished stroke: the pointer's way on the screen (as InkCapture took it), smoothed in pixels, kept in scene units. */
export function finishMark(screenPoints: readonly InkPoint[], view: InkView, hand: { tool: InkTool; color: string; size: number; smoothing: Smoothing }): InkMark | null {
  const done = finishInk(screenPoints, hand.tool, hand.smoothing);
  if (!done.length) return null;
  const px = Math.abs(view.a);
  return markOf(
    done.map((q) => ({ ...toScene(view, q.x, q.y), p: q.p })),
    { tool: hand.tool, color: hand.color, size: hand.size / px, px },
  );
}

/**
 * The eraser along `path` (screen px, `radius` px around it) over the marks: "partial" cuts the strokes where it goes (a piece keeps
 * the stroke's id, the others get new ones), "stroke" takes whole strokes it touches. null when nothing changed.
 */
export function eraseMarks(marks: readonly InkMark[], path: readonly { x: number; y: number }[], radius: number, mode: EraserMode, view: InkView): InkMark[] | null {
  let changed = false;
  const k = Math.abs(view.a);
  const out = marks.flatMap((m) => {
    const screen = inkToShape(
      markPoints(m).map((q) => ({ ...toScreen(view, q.x, q.y), p: q.p })),
      m.size * k,
    );
    if (!screen) return [m];
    const pieces = cutStroke({ ...screen, strokeWidth: m.size * k }, path, radius);
    if (!pieces) return [m];
    changed = true;
    if (mode === "stroke") return [];
    return pieces.flatMap((piece, i) => {
      const pts = shapeToInk(piece.adj, piece.pressure, piece.w, piece.h).map((q) => ({ ...toScene(view, piece.x + q.x, piece.y + q.y), p: q.p }));
      const next = markOf(pts, m, i === 0 ? m.id : newInkId());
      return next ? [next] : [];
    });
  });
  return changed ? out : null;
}

const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** The marks of a saved experiment or bench: whatever is broken is left out. */
export function readInk(v: unknown): InkMark[] {
  if (!Array.isArray(v)) return [];
  return v.filter((m): m is InkMark => {
    if (!m || typeof m !== "object") return false;
    const o = m as Record<string, unknown>;
    return (
      typeof o.id === "string" &&
      INK_TOOLS.includes(o.tool as InkTool) &&
      typeof o.color === "string" &&
      [o.size, o.px, o.x, o.y, o.w, o.h].every(finite) &&
      (o.size as number) > 0 &&
      (o.px as number) > 0 &&
      Array.isArray(o.adj) &&
      o.adj.every(finite) &&
      Array.isArray(o.pressure) &&
      o.pressure.every(finite)
    );
  });
}
