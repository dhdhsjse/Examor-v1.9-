import { describe, expect, it } from "vitest";
import { blankLike } from "../newExam";
import { buildChrome, chromeConfig, setChrome } from "../pageChrome";
import { buildDoc, templateById } from "../templates";
import type { ExamDoc, HeaderBlock } from "../types";

const t = ((s: string) => s) as never;

describe("File → New exam", () => {
  it("starts an empty exam with the header, footer and page of the current one", () => {
    let current: ExamDoc = { ...buildDoc(templateById("blank-fr")), examId: "old" };
    current = { ...current, meta: { ...current.meta, title: "Physique 3AS", fontFamily: "Simplified Arabic", accent: "#e08a12" } };
    current.pages = [{ ...current.pages[0], margins: { top: 38, right: 38, bottom: 38, left: 38 }, border: { style: "single", color: "#111827", width: 1, inset: 24 } }];
    const header = { enabled: true, templateId: "header.exam-primary-dz", data: { school: "ابتدائية المجاهد", district: "البرج 07", textScale: "1.4", "size.school": "1.2" } };
    current = setChrome(current, "header", header, current.pages[0].id, t);
    current = setChrome(current, "footer", { enabled: true, templateId: "footer.page-number", data: {} }, undefined, t);
    // (an exam with something in it)
    current = { ...current, blocks: [...current.blocks, { ...current.blocks[0], id: "q1", meta: undefined } as never] };

    const fresh = blankLike(current, t);
    expect(fresh.examId).not.toBe("old");
    expect(fresh.meta).toMatchObject({ title: "Untitled exam", lang: "fr", fontFamily: "Simplified Arabic", accent: "#e08a12" });
    expect(fresh.pages).toHaveLength(1);
    expect(fresh.pages[0]).toMatchObject({ margins: current.pages[0].margins, border: current.pages[0].border });
    expect(chromeConfig(fresh, 0, "header")).toEqual(header);
    expect(chromeConfig(fresh, 0, "footer")?.templateId).toBe("footer.page-number");
    // only its header and footer on the page, the header drawn as in the old exam
    expect(fresh.blocks.every((b) => b.meta?.role)).toBe(true);
    const h = fresh.blocks.find((b): b is HeaderBlock => b.type === "header")!;
    const before = buildChrome(current, 0, "header", t).find((b): b is HeaderBlock => b.type === "header")!;
    expect({ fields: h.fields, textScale: h.textScale, sizes: h.sizes, lang: h.lang }).toEqual({ fields: before.fields, textScale: before.textScale, sizes: before.sizes, lang: before.lang });
  });
});
