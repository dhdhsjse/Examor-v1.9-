// What the pen wrote or drew on a picture belongs to it: when the picture moves, its strokes go with it, on its page, where they were on it.
// A stroke is on a picture when more than half of its box is over the picture (the one it covers most, when it is over several).
import type { Block, BlockType, ExamDoc } from "./types";

/** The blocks that are pictures for this: what the pen draws on */
const PICTURES: BlockType[] = ["image", "graph", "equation"];

export const isPicture = (b: Block) => PICTURES.includes(b.type) && !b.meta?.role;
/** A stroke of the pen (brush, pencil, highlighter): a freehand shape */
export const isStroke = (b: Block) => b.type === "shape" && !!b.ink && !b.meta?.role;

const ON = 0.5;

function covered(s: Block, p: Block, height: (b: Block) => number): number {
  const w = Math.min(s.layout.x + s.layout.width, p.layout.x + p.layout.width) - Math.max(s.layout.x, p.layout.x);
  const h = Math.min(s.layout.y + s.layout.height, p.layout.y + height(p)) - Math.max(s.layout.y, p.layout.y);
  return w > 0 && h > 0 ? (w * h) / Math.max(1, s.layout.width * s.layout.height) : 0;
}

/** The strokes of the pen on each picture of `blocks` (by the picture's id) */
export function strokesOnPictures(blocks: Block[], height: (b: Block) => number): Map<string, Block[]> {
  const out = new Map<string, Block[]>();
  const pictures = blocks.filter(isPicture);
  if (!pictures.length) return out;
  for (const s of blocks) {
    if (!isStroke(s)) continue;
    let best: Block | null = null;
    let most = ON;
    for (const p of pictures) {
      if (p.layout.pageId !== s.layout.pageId) continue;
      const c = covered(s, p, height);
      if (c > most) {
        best = p;
        most = c;
      }
    }
    if (best) out.set(best.id, [...(out.get(best.id) ?? []), s]);
  }
  return out;
}

/**
 * `after` with the strokes that were on a picture in `before` moved as the picture moved (to its page, by as much), unless they were moved themselves.
 * The same document when no picture with strokes moved.
 */
export function carryStrokes(before: ExamDoc, after: ExamDoc, height: (b: Block) => number): ExamDoc {
  const on = strokesOnPictures(before.blocks, height);
  if (!on.size) return after;
  const now = new Map(after.blocks.map((b) => [b.id, b]));
  const was = new Map(before.blocks.map((b) => [b.id, b]));
  const moves = new Map<string, Block["layout"]>();
  for (const [id, strokes] of on) {
    const from = was.get(id);
    const to = now.get(id);
    if (!from || !to) continue;
    const dx = to.layout.x - from.layout.x;
    const dy = to.layout.y - from.layout.y;
    if (to.layout.pageId === from.layout.pageId && Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) continue;
    for (const s of strokes) {
      const cur = now.get(s.id);
      if (!cur || cur.layout.pageId !== s.layout.pageId || cur.layout.x !== s.layout.x || cur.layout.y !== s.layout.y) continue; // (moved itself)
      moves.set(s.id, { ...cur.layout, pageId: to.layout.pageId, x: cur.layout.x + dx, y: cur.layout.y + dy, z: Math.max(cur.layout.z ?? 0, (to.layout.z ?? 0) + 0.5) });
    }
  }
  if (!moves.size) return after;
  return { ...after, blocks: after.blocks.map((b) => (moves.has(b.id) ? ({ ...b, layout: moves.get(b.id)! } as Block) : b)) };
}
