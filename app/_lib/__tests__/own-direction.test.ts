import { describe, expect, it } from "vitest";
import { ownRtl, wrapRich } from "../measure";

const base = { family: "Arial", size: 14, bold: false, italic: false, underline: false, color: "#000" };
const lines = (text: string) => wrapRich(text, 400, base, 20);

describe("the direction a text takes by itself (as the editor shows it while it is typed)", () => {
  it("is right to left when its first letter is Arabic, whatever comes before it (numbers, brackets)", () => {
    expect(ownRtl(lines("(5,د)"))).toBe(true);
    expect(ownRtl(lines("12 - النقطة A"))).toBe(true);
  });

  it("is left to right when its first letter is French", () => {
    expect(ownRtl(lines("A(2,3) و د"))).toBe(false);
  });

  it("is not decided by numbers and signs alone", () => {
    expect(ownRtl(lines("6 + ... = 76"))).toBeNull();
    expect(ownRtl(lines(""))).toBeNull();
  });
});
