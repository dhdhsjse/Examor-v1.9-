import { describe, expect, it } from "vitest";
import { headerParts, headerTexts } from "../../_components/canvas/blocks/headerParts";
import { blockHeight, headerHeight } from "../blockLayout";
import { buildChrome, headerConfigOf, withoutLineSizeData } from "../pageChrome";
import { plainText } from "../richText";
import type { ExamDoc, HeaderBlock } from "../types";

const t = ((s: string) => s) as never;
const doc: ExamDoc = { version: 1, meta: { title: "Exam", lang: "ar", templateId: "" }, pages: [{ id: "p1" }], blocks: [] };
const header = (data: Record<string, string>) =>
  buildChrome(doc, 0, "header", t, { enabled: true, templateId: "header.exam-primary-dz", data }).find((b): b is HeaderBlock => b.type === "header")!;
type Line = { text: string; size: number; y: number; x: number };
const lines = (b: HeaderBlock) => headerParts(b, doc.meta, "exam", 0).flatMap((p) => ("size" in (p.el.props as object) ? [p.el.props as Line] : []));

describe("the size of the header texts", () => {
  it("is kept by the header and in its settings", () => {
    expect(header({}).textScale).toBeUndefined();
    const b = header({ textScale: "1.2" });
    expect(b.textScale).toBe(1.2);
    expect(headerConfigOf(b).data.textScale).toBe("1.2");
  });

  it("makes every text bigger, words sized one by one too, moving what is under it down: nothing runs into another text", () => {
    const school = "⁅s=16⁆ابتدائية المجاهد⁅/⁆";
    const normal = lines(header({ school }));
    const bigger = header({ school, textScale: "1.5" });
    const big = lines(bigger);
    expect(big.length).toBe(normal.length);
    for (const [i, l] of normal.entries()) {
      expect(big[i].size).toBeCloseTo(l.size * 1.5);
      expect(plainText(big[i].text)).toBe(plainText(l.text));
    }
    expect(big.find((l) => plainText(l.text) === "ابتدائية المجاهد")?.text).toContain("s=24");
    // each text starts below the bottom of the texts above it that it is under (same side of the page)
    const tallest = (l: Line) => Math.max(l.size, ...[...l.text.matchAll(/s=(\d+(?:\.\d+)?)/g)].map((m) => Number(m[1])));
    for (const a of big)
      for (const b of big)
        if (a !== b && b.y > a.y + 2 && Math.abs(a.x - b.x) < 1) expect(b.y, `${plainText(b.text)} under ${plainText(a.text)}`).toBeGreaterThanOrEqual(a.y + tallest(a) - 0.5);
    // and the header is taller; at the sizes the texts have (words sized by hand too) it keeps its height
    expect(blockHeight(bigger, 1, doc.meta)).toBeGreaterThan(blockHeight(header({ school }), 1, doc.meta));
    expect(blockHeight(header({ school }), 1, doc.meta)).toBe(headerHeight("exam-primary-dz"));
  });

  it("gives each text its own size: a field, or a text that shows none (the name line)", () => {
    const texts = headerTexts(header({}), doc.meta);
    const name = texts.find((x) => x.text.startsWith("الاسم واللقب"))!;
    expect(name.key).toMatch(/^line\.\d+$/);
    expect(texts.map((x) => x.key)).toContain("school");
    expect(new Set(texts.map((x) => x.key)).size).toBe(texts.length);
    const normal = lines(header({}));
    const b = header({ "size.school": "1.4", [`size.${name.key}`]: "1.2", textScale: "1.1" });
    expect(b.sizes).toEqual({ school: 1.4, [name.key]: 1.2 });
    expect(headerConfigOf(b).data["size.school"]).toBe("1.4");
    const big = lines(b);
    for (const [i, l] of normal.entries()) {
      const text = plainText(l.text);
      const k = text === "ابتدائية ..." ? 1.4 * 1.1 : text.startsWith("الاسم واللقب") ? 1.2 * 1.1 : 1.1;
      expect(big[i].size, text).toBeCloseTo(l.size * k);
    }
    // (another style: the sizes of the texts that show no field go, those of the fields stay)
    expect(withoutLineSizeData({ "size.school": "1.4", [`size.${name.key}`]: "1.2" })).toEqual({ "size.school": "1.4" });
  });

  it("writes the name line of the primary school header as on the paper: the label, then dots", () => {
    const name = headerTexts(header({}), doc.meta).find((x) => x.text.startsWith("الاسم واللقب"))!;
    expect(name.text).toMatch(/^الاسم واللقب : \.{20,}$/);
  });
});
