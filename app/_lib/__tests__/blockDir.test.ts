import { describe, expect, it } from "vitest";
import { blockFonts, blockLang, blockMeta } from "../blockLayout";
import { createBlock } from "../blocks";
import type { Block, ExamMeta } from "../types";

const fr: ExamMeta = { title: "Exam", lang: "fr", templateId: "" };

describe("a block's own writing direction", () => {
  it("writes a question right to left, in Arabic, on an exam in French (and the other way round)", () => {
    const q = { ...createBlock("mcq", "fr", "p1"), dir: "rtl" } as Block;
    expect(blockLang(q, fr)).toBe("ar");
    expect(blockFonts(q, fr)).toMatchObject({ lang: "ar", rtl: true });
    expect(blockMeta(q, fr).lang).toBe("ar");
    const back = { ...createBlock("truefalse", "ar", "p1"), dir: "ltr" } as Block;
    expect(blockFonts(back, { ...fr, lang: "ar" })).toMatchObject({ lang: "fr", rtl: false });
  });

  it("on Auto, writes a block typed in Arabic on an exam in French in Arabic, never a formula of an Arabic exam in French", () => {
    const q = { ...createBlock("mcq", "fr", "p1"), text: "عنوان النص هو" } as Block;
    expect(blockLang(q, fr)).toBe("ar");
    expect(blockLang({ ...q, dir: "ltr" } as Block, fr)).toBe("fr");
    const formula = { ...createBlock("open", "ar", "p1"), text: "f(x) = 2x + 1" } as Block;
    expect(blockLang(formula, { ...fr, lang: "ar" })).toBe("ar");
  });

  it("follows the exam without one", () => {
    const q = createBlock("open", "fr", "p1");
    expect(blockLang(q, fr)).toBe("fr");
    expect(blockMeta(q, fr)).toBe(fr);
  });
});
