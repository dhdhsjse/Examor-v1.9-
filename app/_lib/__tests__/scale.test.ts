import { describe, expect, it } from "vitest";
import { blockHeight, fitTextboxes } from "../blockLayout";
import { createBlock } from "../blocks";
import { rescaled, scaleOf, unscaled } from "../scale";
import { newEmbedded, settleTextboxes, syncEmbedded } from "../textboxSlots";
import type { ExamDoc, TextBlock, TextboxBlock } from "../types";

const meta = { lang: "fr" } as ExamDoc["meta"];
const K = 0.6;

describe("a block drawn shrunk", () => {
  const text = createBlock("text", "fr", "p1", { text: "Une phrase assez longue pour aller sur deux lignes au moins dans ce bloc étroit.", style: "body", width: 220 }) as TextBlock;
  const small = rescaled(text, K);

  it("takes its own size shrunk on the page, and is laid out at its own size", () => {
    expect(scaleOf(small)).toBe(K);
    expect(small.layout.width).toBeCloseTo(220 * K, 6);
    expect(unscaled(small).layout.width).toBeCloseTo(220, 6);
    expect(unscaled(small).layout.scale).toBeUndefined();
    expect(scaleOf(text)).toBe(1);
    expect(unscaled(text)).toBe(text);
  });

  it("is as tall as its own height, shrunk (its lines wrap as in the exam)", () => {
    expect(blockHeight(small, 1, meta)).toBeCloseTo(blockHeight(text, 1, meta) * K, 6);
  });

  it("is back to its own size when scaled by 1", () => {
    expect(rescaled(unscaled(small), 1).layout.scale).toBeUndefined();
  });
});

describe("a text box drawn shrunk", () => {
  const box = (): TextboxBlock => {
    const b = createBlock("textbox", "fr", "p1", { width: 300, sizing: "auto-height" }) as TextboxBlock;
    return { ...b, layout: { ...b.layout, x: 40, y: 100 }, text: "Q", content: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Question" }] }] } };
  };
  const withTable = (b: TextboxBlock): ExamDoc => {
    const { block, slotContent } = newEmbedded(b, "table", "fr", undefined);
    const content = { type: "doc", content: [...(b.content?.content ?? []), ...slotContent] };
    return settleTextboxes(syncEmbedded({ meta, pages: [{ id: "p1" }], blocks: [{ ...b, content }, block] } as unknown as ExamDoc));
  };

  it("fits its text at its own size, shrunk", () => {
    const full = fitTextboxes({ meta, pages: [{ id: "p1" }], blocks: [box()] } as unknown as ExamDoc).blocks[0];
    const small = fitTextboxes({ meta, pages: [{ id: "p1" }], blocks: [rescaled(box(), K)] } as unknown as ExamDoc).blocks[0];
    expect(small.layout.height).toBeCloseTo(full.layout.height * K, 6);
  });

  it("shrinks the blocks in its text as much, in their places", () => {
    const big = withTable(box());
    const b0 = big.blocks.find((b) => b.type === "textbox")!;
    const t0 = big.blocks.find((b) => b.type === "table")!;
    // the same box shrunk: its table follows
    const small = settleTextboxes({ ...big, blocks: big.blocks.map((b) => (b.type === "textbox" ? rescaled(b, K) : b)) });
    const b1 = small.blocks.find((b) => b.type === "textbox")!;
    const t1 = small.blocks.find((b) => b.type === "table")!;
    expect(scaleOf(t1)).toBeCloseTo(K, 6);
    expect(t1.layout.width).toBeCloseTo(t0.layout.width * K, 6);
    expect(t1.layout.x - b1.layout.x).toBeCloseTo((t0.layout.x - b0.layout.x) * K, 6);
    expect(t1.layout.y - b1.layout.y).toBeCloseTo((t0.layout.y - b0.layout.y) * K, 6);
    expect(blockHeight(b1, 1, meta)).toBeCloseTo(blockHeight(b0, 1, meta) * K, 4);
  });
});
