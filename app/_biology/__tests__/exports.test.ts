import { describe, expect, it } from "vitest";
import { textbook } from "../core/photo";
import { chargaffOut, SPECIES } from "../lessons/dna/chargaff";
import { codeTableOut } from "../ui/CodeTable";

/** a W × H picture filled with one colour */
function picture(W: number, H: number, rgb: [number, number, number]) {
  const data = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) data.set([...rgb, 255], i * 4);
  return { width: W, height: H, data, colorSpace: "srgb" } as unknown as ImageData;
}

describe("pictures on white", () => {
  // (ImageData is a browser thing: the test gives it a stand-in)
  globalThis.ImageData ??= class {
    data: Uint8ClampedArray;
    constructor(
      public width: number,
      public height: number,
    ) {
      this.data = new Uint8ClampedArray(width * height * 4);
    }
  } as unknown as typeof ImageData;

  it("black becomes white", () => {
    const out = textbook(picture(4, 4, [0, 0, 0]));
    expect([...out.data.slice(20, 24)]).toEqual([255, 255, 255, 255]);
  });
  it("a bright glow keeps its colour, a little darker, on white", () => {
    const out = textbook(picture(4, 4, [0, 210, 255]));
    const [r, g, b] = out.data.slice(20, 23);
    expect(r).toBeLessThan(10);
    expect(b).toBeGreaterThan(g);
    expect(b).toBeLessThan(255);
  });
});

describe("tables for exams", () => {
  it("the genetic code: a header, 16 rows of four codons, the first and third letters", () => {
    const t = codeTableOut("en", false);
    expect(t.cells.length).toBe(17);
    expect(t.cells[0]).toHaveLength(6);
    expect(t.cells[1].slice(1, 5)).toEqual(["UUU Phe", "UCU Ser", "UAU Tyr", "UGU Cys"]);
    expect(t.cells.some((r) => r.includes("UAA Stop"))).toBe(true);
    // blank: the codons kept, their amino acids left out
    expect(codeTableOut("fr", true).cells[1][1]).toBe("UUU …");
  });
  it("Chargaff's table: blank leaves the ratios for the students", () => {
    const full = chargaffOut("en", false);
    const blank = chargaffOut("ar", true);
    expect(full.cells.length).toBe(SPECIES.length + 1);
    expect(full.cells[1][5]).not.toBe("");
    expect(blank.cells[1].slice(5)).toEqual(["", "", ""]);
    expect(blank.cells[1][1]).toBe(String(SPECIES[0].pct.A));
  });
});
