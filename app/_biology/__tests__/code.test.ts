import { describe, expect, it } from "vitest";
import { phaseAt } from "../core/clock";
import * as R from "../lessons/code/read";
import { DURATION, PHASES } from "../lessons/code/timing";
import { translate } from "../lessons/proteins/code";
import { cycleStart, CODONS, readingAt, STOP, T_RELEASE, T_SMALL } from "../lessons/proteins/trl";

describe("the genetic code lesson", () => {
  it("phases follow one another to the end", () => {
    expect(PHASES[0].start).toBe(0);
    for (let i = 1; i < PHASES.length; i++) expect(PHASES[i].start).toBe(PHASES[i - 1].end);
    expect(PHASES[PHASES.length - 1].end).toBe(DURATION);
  });

  it("the strand's codons are the lesson's codons, after a part with no AUG", () => {
    expect(R.LEADER).not.toContain("AUG");
    for (let c = 0; c <= STOP; c++) expect(R.STRAND.slice(R.firstNt(c), R.firstNt(c) + 3)).toBe(CODONS[c]);
  });

  it("the frame slides one nucleotide at a time to AUG, then three by three", () => {
    expect(R.frameAt(R.T_SCAN0).slot).toBe(1);
    // settled between steps: a whole number of nucleotides each step
    for (let i = 0; i < R.N_LEAD - 1; i++) expect(R.frameAt(R.T_SCAN0 + i * R.SCAN_STEP + 0.25).slot).toBeCloseTo(2 + i, 5);
    expect(R.frameAt(R.LOCK[0])).toEqual({ slot: R.codonSlot(0), codon: 0 });
    for (let c = 1; c <= STOP; c++) {
      expect(R.MOVE_FROM[c]).toBeGreaterThan(R.LOCK[c - 1] + R.BOND[1] - 1e-9);
      expect(R.LOCK[c]).toBeGreaterThan(R.MOVE_FROM[c]);
      expect(R.frameAt(R.LOCK[c] + 0.01).codon).toBe(c);
      const step = R.codonSlot(c) - R.codonSlot(c - 1);
      expect(step).toBe(c === 12 ? 3 + R.CUT_W : 3);
    }
  });

  it("the stop codon is read in the stop phase and brings no amino acid", () => {
    expect(phaseAt(PHASES, R.LOCK[STOP]).id).toBe("stop");
    expect(R.beadAt(STOP, DURATION)).toBe(0);
    expect(translate(CODONS[STOP])).toBe("Stop");
  });

  it("each group shows codons of one amino acid that differ", () => {
    for (const g of R.GROUPS) {
      const codons = g.codons.map((c) => CODONS[c]);
      for (const c of codons) expect(translate(c)).toBe(g.aa);
      expect(new Set(codons).size).toBeGreaterThan(1);
      expect(phaseAt(PHASES, g.at[0]).id).toBe("redund");
    }
  });

  it("the table reads the codon under the frame, then each group's codons", () => {
    expect(R.readingAt(10)).toBeNull();
    expect(R.readingAt(R.LOCK[5] + 0.5)).toBe(5);
    expect(R.readingAt(R.LOCK[STOP] + 1)).toBe(STOP);
    expect(R.readingAt(R.GROUPS[1].at[0] + 1)).toBe(R.GROUPS[1].codons[0]);
  });
});

describe("the code table in protein synthesis", () => {
  it("reads AUG at initiation, the A-site codon in each cycle, then the stop codon", () => {
    expect(readingAt(T_SMALL[0] - 0.1)).toBeNull();
    expect(readingAt(T_SMALL[0] + 1)).toBe(0);
    expect(readingAt(cycleStart(3)! + 0.5)).toBe(3);
    expect(readingAt(T_RELEASE[0])).toBe(STOP);
    expect(readingAt(T_RELEASE[1] + 1)).toBeNull();
  });
});
