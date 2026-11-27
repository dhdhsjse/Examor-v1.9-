import { describe, expect, it } from "vitest";
import { capDefaults, capOf, ceramicCode, electrolyticSize, filmCode, fmtC, planeC } from "../study/capacitor";
import { STUDY_AR, STUDY_EN, STUDY_FR } from "../study/texts";

const keys = (t: object, at = ""): string[] =>
  Object.entries(t).flatMap(([k, v]) => (v && typeof v === "object" ? keys(v, `${at}${k}.`) : [`${at}${k}`]));

describe("study of parts: the capacitor", () => {
  it("the plane capacitor follows C = ε0·εr·S/d", () => {
    // 225 cm², 2 mm of air: 8.85e-12 × 0.0225 / 0.002 ≈ 99.6 pF
    expect(planeC(225, 2, "air")).toBeCloseTo(99.56e-12, 13);
    // twice the gap halves C; glass (εr 6) multiplies it by 6
    expect(planeC(225, 4, "air") / planeC(225, 2, "air")).toBeCloseTo(0.5);
    expect(planeC(225, 2, "glass") / planeC(225, 2, "air")).toBeCloseTo(6);
    expect(capOf(capDefaults())).toBeCloseTo(planeC(225, 2, "air"));
  });

  it("values and codes are printed as on real parts", () => {
    expect(fmtC(99.56e-12)).toBe("99.6 pF");
    expect(fmtC(1000e-6)).toBe("1 mF");
    expect(fmtC(470e-6)).toBe("470 µF");
    expect(fmtC(100e-9)).toBe("100 nF");
    expect(ceramicCode(100e-9)).toBe("104");
    expect(ceramicCode(1e-9)).toBe("102");
    expect(ceramicCode(100e-12)).toBe("101");
    expect(ceramicCode(10e-12)).toBe("10");
    expect(filmCode(100e-9)).toBe("100n");
    expect(filmCode(1e-6)).toBe("1µ");
  });

  it("a bigger electrolytic (more C·U) is a bigger can", () => {
    const small = electrolyticSize(1e-6, 6.3);
    const big = electrolyticSize(4700e-6, 63);
    expect(big.r).toBeGreaterThan(small.r);
    expect(big.h).toBeGreaterThan(small.h);
  });

  it("every Study text has a French and an Arabic translation", () => {
    for (const t of [STUDY_FR, STUDY_AR]) {
      expect(keys(t)).toEqual(keys(STUDY_EN));
      expect(keys(t).length).toBeGreaterThan(40);
    }
  });
});
