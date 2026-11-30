import { describe, expect, it } from "vitest";
import { anticodonUnder, translate } from "../lessons/proteins/code";
import { AAS, chainAt, codonNumber, CODONS, CUT_AFTER, cycleAt, N_CODONS, pAt, SKIPPED_AA, STOP, T_STOP_IN, trnaAt } from "../lessons/proteins/trl";
import { ANTICODON, ELL, CLOVER, N_TRNA, PAIRS, trnaSequence } from "../lessons/proteins/trna";

describe("the genetic code", () => {
  it("has 64 codons: 61 for amino acids, 3 stops, AUG for methionine", () => {
    const B = "UCAG";
    let stops = 0;
    for (const a of B) for (const b of B) for (const c of B) if (translate(a + b + c) === "Stop") stops++;
    expect(stops).toBe(3);
    expect(translate("AUG")).toBe("Met");
    expect(translate("UGG")).toBe("Trp");
    expect(translate("GAG")).toBe("Glu");
    expect(translate("GUG")).toBe("Val");
  });

  it("the anticodon under AUG is UAC (as in the course)", () => {
    expect(anticodonUnder("AUG")).toBe("UAC");
  });
});

describe("β-globin's translation", () => {
  it("reads Met Val His Leu Thr Pro Glu Glu Lys Ser Ala Val … Leu Ala His Lys Tyr His, then stops", () => {
    expect(AAS.join(" ")).toBe("Met Val His Leu Thr Pro Glu Glu Lys Ser Ala Val Leu Ala His Lys Tyr His");
    expect(translate(CODONS[STOP])).toBe("Stop");
    expect(CODONS.slice(0, STOP).every((c) => translate(c) !== "Stop")).toBe(true);
  });

  it("makes 147 amino acids, 146 without the methionine (β-globin)", () => {
    expect(AAS.length + SKIPPED_AA).toBe(147);
    expect(codonNumber(CUT_AFTER + 1)).toBe(142);
    expect(codonNumber(STOP)).toBe(148);
  });

  it("the ribosome moves forward codon by codon, never back, the stop codon ending in the A site", () => {
    let last = pAt(0);
    for (let t = 0; t <= 150; t += 0.02) {
      const p = pAt(t);
      expect(p).toBeGreaterThanOrEqual(last - 1e-9);
      expect(p - last).toBeLessThan(0.2);
      last = p;
    }
    expect(pAt(T_STOP_IN + 0.1)).toBe(STOP - 1);
    expect(T_STOP_IN).toBeLessThanOrEqual(125);
  });

  it("the chain grows by one amino acid at each peptide bond, to the full chain at the end", () => {
    let last = chainAt(0).n;
    for (let t = 0; t <= 150; t += 0.05) {
      const n = chainAt(t).n;
      expect(n).toBeGreaterThanOrEqual(last);
      expect(n - last).toBeLessThanOrEqual(1);
      last = n;
    }
    expect(chainAt(150).n).toBe(STOP);
  });

  it("each tRNA comes in during its codon's cycle and leaves after", () => {
    for (let c = 1; c < STOP; c++) {
      if (c === CUT_AFTER + 1) continue;
      const cyc = (t: number) => cycleAt(t)?.j;
      let seenIn = false;
      for (let t = 60; t < 135; t += 0.05) if (trnaAt(c, t).come > 0 && trnaAt(c, t).come < 1) seenIn ||= cyc(t) === c;
      expect(seenIn).toBe(true);
      expect(trnaAt(c, 149).leave).toBe(1);
    }
    expect(N_CODONS).toBe(19);
  });
});

describe("tRNA", () => {
  it("has its 76 nucleotides placed in both shapes", () => {
    for (let i = 1; i <= N_TRNA; i++) {
      expect(ELL.p[i]).toBeDefined();
      expect(CLOVER.p[i]).toBeDefined();
    }
  });

  it("stems pair complementary bases (G–U allowed), and the anticodon pairs with its codon", () => {
    const ok = new Set(["AU", "UA", "GC", "CG", "GU", "UG"]);
    const s = trnaSequence("AUG");
    for (const [a, b] of PAIRS) expect(ok.has(s[a - 1] + s[b - 1])).toBe(true);
    // read under the codon (36, 35, 34): UAC
    expect(ANTICODON.map((i) => s[i - 1]).reverse().join("")).toBe("UAC");
  });

  it("paired bases sit side by side in the L (about one unit apart)", () => {
    for (const [a, b] of PAIRS) {
      const d = Math.hypot(...ELL.p[a].map((v, k) => v - ELL.p[b][k]));
      expect(d).toBeGreaterThan(0.8);
      expect(d).toBeLessThan(1.6);
    }
  });
});
