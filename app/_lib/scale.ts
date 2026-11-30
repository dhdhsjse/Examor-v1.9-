// Blocks drawn smaller (or larger) than their own size, as a picture is: `layout.scale`. A copy of the exam on a correction sheet is the exam's pages
// shrunk into the answer column, every block in the place it has on its page, so the pictures, the tables and what lies on them look exactly as in the
// exam. Such a block is laid out at its own size (its width on the page / scale) and drawn shrunk; what it takes on the page (x, y, width, height of its
// layout, and the height the editor measures) is the shrunk size. It is still a block: its text is typed in, its answers changed.
import type { Block, BlockLayout } from "./types";

/** How many times its own size a block is drawn (1: as it is) */
export const scaleOf = (b: { layout: BlockLayout }): number => {
  const k = b.layout.scale;
  return k && Number.isFinite(k) && k > 0 ? k : 1;
};

export const isScaled = (b: { layout: BlockLayout }) => Math.abs(scaleOf(b) - 1) > 1e-6;

/** The block at its own size (what is laid out and drawn before it is shrunk): the same block when it is not scaled */
export function unscaled<T extends Block>(b: T): T {
  const k = scaleOf(b);
  if (!isScaled(b)) return b;
  const { scale: _drop, ...layout } = b.layout;
  void _drop;
  return { ...b, layout: { ...layout, width: b.layout.width / k, height: b.layout.height / k } } as T;
}

/** `inner` (a block at its own size, at the place of `b`) drawn as `b` is: its size on the page is its own size × the scale of `b` */
export function rescaled<T extends Block>(inner: T, k: number): T {
  if (Math.abs(k - 1) <= 1e-6) {
    const { scale: _drop, ...layout } = inner.layout;
    void _drop;
    return { ...inner, layout } as T;
  }
  return { ...inner, layout: { ...inner.layout, width: inner.layout.width * k, height: inner.layout.height * k, scale: k } } as T;
}
