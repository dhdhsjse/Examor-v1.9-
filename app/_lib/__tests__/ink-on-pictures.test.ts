import { describe, expect, it } from "vitest";
import { createBlock } from "../blocks";
import { carryStrokes, strokesOnPictures } from "../inkOnPictures";
import type { Block, BlockType, ExamDoc } from "../types";

const at = (type: BlockType, id: string, x: number, y: number, w: number, h: number, extra: object = {}, pageId = "p1"): Block => {
  const b = createBlock(type, "fr", pageId, extra);
  return { ...b, id, layout: { ...b.layout, pageId, x, y, width: w, height: h } } as Block;
};
const stroke = (id: string, x: number, y: number, w = 60, h = 20) => at("shape", id, x, y, w, h, { shape: "freehand", ink: "pencil" });
const photo = at("image", "photo", 100, 100, 300, 200, { src: "data:image/png;base64,AAAA", ratio: 1.5 });
const height = (b: Block) => b.layout.height;
const doc = (blocks: Block[]): ExamDoc => ({ version: 1, meta: { title: "t", lang: "fr", templateId: "t" }, pages: [{ id: "p1" }, { id: "p2" }], blocks });
const moved = (d: ExamDoc, id: string, layout: Partial<Block["layout"]>): ExamDoc => ({ ...d, blocks: d.blocks.map((b) => (b.id === id ? ({ ...b, layout: { ...b.layout, ...layout } } as Block) : b)) });
const of = (d: ExamDoc, id: string) => d.blocks.find((b) => b.id === id)!.layout;

describe("what the pen drew on a picture", () => {
  const on = stroke("on", 150, 150);
  const half = stroke("half", 370, 150); // (only a little of it over the picture)
  const off = stroke("off", 500, 500);
  const frame = at("shape", "frame", 150, 150, 60, 20, { shape: "rect" }); // (a shape, not a stroke of the pen)
  const before = doc([photo, on, half, off, frame]);

  it("is the strokes more than half over it", () => {
    expect(strokesOnPictures(before.blocks, height).get("photo")?.map((b) => b.id)).toEqual(["on"]);
  });

  it("moves with the picture, by as much, and stays over it", () => {
    const after = carryStrokes(before, moved(before, "photo", { x: 140, y: 400, z: 3 }), height);
    expect(of(after, "on")).toMatchObject({ x: 190, y: 450, pageId: "p1" });
    expect(of(after, "on").z).toBeGreaterThan(3);
    expect(of(after, "half")).toMatchObject({ x: 370, y: 150 });
    expect(of(after, "off")).toMatchObject({ x: 500, y: 500 });
    expect(of(after, "frame")).toMatchObject({ x: 150, y: 150 });
  });

  it("goes to the page the picture goes to", () => {
    const after = carryStrokes(before, moved(before, "photo", { pageId: "p2", y: 50 }), height);
    expect(of(after, "on")).toMatchObject({ pageId: "p2", x: 150, y: 100 });
  });

  it("is left alone when it was moved itself (moved together with the picture)", () => {
    const both = moved(moved(before, "photo", { y: 300 }), "on", { y: 360 });
    expect(of(carryStrokes(before, both, height), "on").y).toBe(360);
  });

  it("changes nothing when the picture did not move", () => {
    const same = moved(before, "off", { y: 600 });
    expect(carryStrokes(before, same, height)).toBe(same);
  });
});
