import { describe, expect, it } from "vitest";
import { phaseAt } from "../core/clock";
import { DURATION, PHASES, stainedAt, T_ADNASE_EAT, T_BURST, T_PROTEINS_GONE, T_SPREAD, T_STAIN, T_UNWIND } from "../lessons/dna/timing";

describe("the structural unity of DNA: timeline", () => {
  it("phases follow one another to the end, named in the three languages", () => {
    expect(PHASES[0].start).toBe(0);
    for (let i = 1; i < PHASES.length; i++) expect(PHASES[i].start).toBe(PHASES[i - 1].end);
    expect(PHASES[PHASES.length - 1].end).toBe(DURATION);
    for (const p of PHASES) for (const l of ["en", "fr", "ar"] as const) expect(p.name[l].length).toBeGreaterThan(0);
  });

  it("the genetic material is stained, then loses its colour to ADNase", () => {
    expect(stainedAt(0)).toBe(0);
    expect(stainedAt(T_STAIN[1] + 1)).toBe(1);
    expect(phaseAt(PHASES, T_ADNASE_EAT[0]).id).toBe("adnase");
    expect(stainedAt(T_ADNASE_EAT[1])).toBe(0);
  });

  it("each experiment happens in its own phase", () => {
    expect(phaseAt(PHASES, T_PROTEINS_GONE[0]).id).toBe("protease");
    expect(phaseAt(PHASES, T_UNWIND[1]).id).toBe("protease");
    expect(phaseAt(PHASES, T_BURST[0]).id).toBe("burst");
    expect(T_SPREAD[1]).toBeLessThanOrEqual(DURATION);
  });
});

describe("the structural unity of DNA: the lesson", async () => {
  const { dnaUnity } = await import("../lessons/dna");
  const { cellUnit } = await import("../lessons/cells");
  const { deeperOf } = await import("../core/lesson");
  it("follows the cell lesson, and its levels open from the cells", () => {
    expect(cellUnit.next?.lesson).toBe(dnaUnity.id);
    expect(deeperOf(dnaUnity, "nucleus", "cells")).toBe("chromosome");
    expect(deeperOf(dnaUnity, "bacterium", "cells")).toBe("burst");
  });
});

describe("the structural unity of DNA: analysis, Chargaff, the helix", async () => {
  const { dnaUnity } = await import("../lessons/dna");
  const T = await import("../lessons/dna/timing");
  const { twistAt } = await import("../lessons/dna/helix");
  it("each phase happens at a level of the lesson", () => {
    for (const p of T.PHASES) expect(dnaUnity.levels[dnaUnity.phaseLevel![p.id]], p.id).toBeDefined();
  });
  it("the piece taken apart has as much A as T and as much G as C", () => {
    const all = T.STRAND1 + T.STRAND2;
    const n = (b: string) => all.split(b).length - 1;
    expect(n("A")).toBe(n("T"));
    expect(n("G")).toBe(n("C"));
  });
  it("Chargaff's window opens with its phase, at the levels it belongs to", () => {
    const ch = dnaUnity.panels!.find((p) => p.id === "chargaff")!;
    expect(ch.from).toBe(T.PHASES.find((p) => p.id === "chargaff")!.start);
    for (const p of dnaUnity.panels!) for (const l of p.levels) expect(dnaUnity.levels[l]).toBeDefined();
  });
  it("the helix is a flat ladder at first in its phase, twisted at the end (and finished before)", () => {
    expect(twistAt(T.T_LADDER[0] + 0.1)).toBe(0);
    expect(twistAt(T.T_TWIST[1])).toBe(1);
    expect(twistAt(10)).toBe(1);
  });
});

describe("the structural unity of DNA: transgenesis and the benches", async () => {
  const { dnaUnity } = await import("../lessons/dna");
  const T = await import("../lessons/dna/timing");
  const { clock } = await import("../core/clock");
  it("transgenesis happens in order inside its phase", () => {
    const p = T.PHASES.find((x) => x.id === "transgenesis")!;
    const seq = [T.T_RAT, T.T_DNA, T.T_CUT, T.T_LOAD, T.T_EGG, T.T_NEEDLE_IN, T.T_GENE_IN, T.T_NEEDLE_OUT, T.T_BORN, T.T_GROW];
    for (const [a, b] of seq) expect(a >= p.start && b <= p.end && a < b).toBe(true);
    for (let i = 1; i < seq.length; i++) expect(seq[i][0]).toBeGreaterThanOrEqual(seq[i - 1][0]);
  });
  it("every experiment has its phase and its level", () => {
    for (const e of dnaUnity.experiments!) {
      expect(dnaUnity.phases.some((p) => p.id === e.phase || p.steps?.some((s) => s.id === e.phase)), e.id).toBe(true);
      expect(dnaUnity.levels[e.level], e.id).toBeDefined();
    }
  });
  it("a stretch played alone keeps the time inside it, and stops at its end", () => {
    clock.load(172);
    clock.setRange([32, 48]);
    clock.seek(5);
    expect(clock.get().t).toBe(32);
    clock.seek(47.95);
    clock.play();
    clock.tick(1);
    expect(clock.get().t).toBe(48);
    expect(clock.get().playing).toBe(false);
    clock.play();
    expect(clock.get().t).toBe(32);
    clock.setRange(null);
    clock.seek(100);
    expect(clock.get().t).toBe(100);
  });
});

describe("DNA calculations", async () => {
  const C = await import("../lessons/dna/calc");
  it("from the % of one base: A = T, G = C, A + G = 50 %", () => {
    const d = C.derive({ base: "G", pct: 20, pairs: 1000 });
    expect(d.pct).toEqual({ A: 30, T: 30, G: 20, C: 20 });
    expect(d.pct.A + d.pct.G).toBe(50);
    expect(d.nucleotides).toBe(2000);
    expect(d.count).toEqual({ A: 600, T: 600, G: 400, C: 400 });
  });
  it("length, turns and hydrogen bonds from the number of pairs", () => {
    const d = C.derive({ base: "A", pct: 30, pairs: 100 });
    expect(d.length).toBeCloseTo(34, 9);
    expect(d.turns).toBe(10);
    // 60 A–T pairs (2 bonds), 40 G–C pairs (3 bonds)
    expect(d.hbonds).toBe(2 * 60 + 3 * 40);
  });
  it("a % is possible from 0 to 50 only", () => {
    expect(C.pctOk(0)).toBe(true);
    expect(C.pctOk(50)).toBe(true);
    expect(C.pctOk(50.1)).toBe(false);
    expect(C.pctOk(-1)).toBe(false);
  });
  it("the helix drawn has the make-up asked for, its strands complementary", () => {
    const { s1, s2 } = C.sequence({ base: "A", pct: 30, pairs: 20 });
    expect(s1.length).toBe(20);
    const at = [...s1].filter((b) => b === "A" || b === "T").length;
    expect(at).toBe(12);
    const pair: Record<string, string> = { A: "T", T: "A", G: "C", C: "G" };
    for (let i = 0; i < s1.length; i++) expect(s2[i]).toBe(pair[s1[i]]);
    expect(C.sequence({ base: "A", pct: 30, pairs: 5000 }).s1.length).toBe(C.MAX_DRAWN);
  });
});
