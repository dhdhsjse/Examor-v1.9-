import { describe, expect, it } from "vitest";
import { stepAt } from "../core/clock";
import { hBonds, nucleotide } from "../lessons/proteins/chem";
import { PHASES } from "../lessons/proteins/timing";
import {
  activeX,
  type Base,
  codingAt,
  madeBy,
  MRNA,
  N_MRNA,
  N_POL,
  openAt,
  polAt,
  rnaFor,
  stepOf,
  tau,
  templateAt,
  xOf,
} from "../lessons/proteins/tx";

describe("the gene and its mRNA", () => {
  it("is the β-globin start and end: AUG … UAA, whole codons", () => {
    expect(MRNA.startsWith("AUGGUGCAUCUGACUCCUGAGGAG")).toBe(true);
    expect(MRNA.endsWith("UAA")).toBe(true);
    expect(N_MRNA % 3).toBe(0);
    expect(MRNA).not.toContain("T");
  });

  it("the template strand pairs with the other strand, and the mRNA with the template", () => {
    const pair: Record<string, string> = { A: "T", T: "A", G: "C", C: "G" };
    for (let x = -30; x <= 90; x++) {
      const c = codingAt(x);
      const t = templateAt(x);
      if (c === null) {
        expect(t).toBeNull();
        continue;
      }
      expect(t).toBe(pair[c]);
    }
    for (let k = 0; k < N_MRNA; k++) expect(rnaFor(templateAt(xOf(k))!)).toBe(MRNA[k]);
  });

  it("the mRNA has the non-template strand's sequence with U for T", () => {
    for (let k = 0; k < N_MRNA; k++) expect(MRNA[k]).toBe(codingAt(xOf(k)) === "T" ? "U" : codingAt(xOf(k)));
  });
});

describe("transcription in time", () => {
  it("joins the nucleotides one after the other during elongation, all by 31 s", () => {
    for (let k = 1; k < N_MRNA; k++) expect(tau(k)).toBeGreaterThan(tau(k - 1));
    expect(tau(0)).toBeGreaterThan(4.8);
    expect(tau(N_MRNA - 1)).toBeCloseTo(31);
    expect(madeBy(0)).toBe(0);
    expect(madeBy(40)).toBe(N_MRNA);
  });

  it("the step being done matches the nucleotides made", () => {
    for (let t = 5; t < 31; t += 0.37) {
      const { k, u } = stepOf(t);
      expect(madeBy(t)).toBe(k);
      expect(u).toBeGreaterThanOrEqual(0);
      expect(u).toBeLessThan(1);
    }
  });

  it("the enzyme only moves forward, without jumps", () => {
    let last = activeX(0);
    for (let t = 0; t <= 40; t += 0.01) {
      const a = activeX(t);
      expect(a).toBeGreaterThanOrEqual(last - 1e-9);
      expect(a - last).toBeLessThan(0.2);
      last = a;
    }
  });

  it("the DNA is closed before and after, open around the enzyme during", () => {
    for (let x = -30; x <= 90; x++) {
      expect(openAt(x, 0)).toBe(0);
      expect(openAt(x, 40)).toBe(0);
    }
    const a = activeX(15);
    expect(openAt(Math.round(a) - 4, 15)).toBe(1);
    expect(openAt(Math.round(a) + 12, 15)).toBe(0);
    expect(openAt(Math.round(a) - 20, 15)).toBe(0);
  });

  it("every polymerase on the gene has finished by the end of transcription", () => {
    for (let j = 0; j < N_POL; j++) expect(polAt(j, 40).x).toBe(40);
  });

  it("transcription's steps follow each other inside its phase", () => {
    const tx = PHASES[0];
    const steps = tx.steps!;
    expect(steps[0].start).toBe(tx.start);
    expect(steps[steps.length - 1].end).toBe(tx.end);
    for (let i = 1; i < steps.length; i++) expect(steps[i].start).toBe(steps[i - 1].end);
    expect(stepAt(PHASES, 3)?.id).toBe("tx-init");
    expect(stepAt(PHASES, 20)?.id).toBe("tx-elong");
    expect(stepAt(PHASES, 35)?.id).toBe("tx-term");
    expect(stepAt(PHASES, 60)).toBeNull();
  });
});

describe("nucleotides", () => {
  const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

  it("pairs are held by 2 (A–T, A–U) or 3 (G–C) hydrogen bonds", () => {
    expect(hBonds("A", "U")).toBe(2);
    expect(hBonds("T", "A")).toBe(2);
    expect(hBonds("G", "C")).toBe(3);
    expect(hBonds("C", "G")).toBe(3);
    expect(hBonds("A", "C")).toBe(0);
  });

  it("the paired atoms face each other at hydrogen-bond distance", () => {
    const pairs: [Base, Base][] = [
      ["A", "U"],
      ["T", "A"],
      ["G", "C"],
      ["C", "G"],
      ["A", "T"],
    ];
    for (const [l, r] of pairs) {
      const L = nucleotide(l, "deoxyribose", "left");
      const R = nucleotide(r, "ribose", "right");
      expect(L.at.pair.length).toBe(hBonds(l, r));
      L.at.pair.forEach((i, j) => {
        const d = dist(L.atoms[i].p, R.atoms[R.at.pair[j]].p);
        expect(d).toBeGreaterThan(2.6);
        expect(d).toBeLessThan(3.3);
      });
    }
  });

  it("ribose has an oxygen on carbon 2′, deoxyribose does not", () => {
    const o = (n: ReturnType<typeof nucleotide>, part: string) => n.atoms.filter((a) => a.part === part && a.el === "O").length;
    expect(o(nucleotide("U", "ribose", "right"), "ribose")).toBe(o(nucleotide("A", "deoxyribose", "left"), "deoxyribose") + 1);
  });

  it("bonds have chemical lengths", () => {
    for (const b of ["A", "G", "C", "T", "U"] as Base[]) {
      const n = nucleotide(b, b === "U" ? "ribose" : "deoxyribose", "right");
      for (const bond of n.bonds) {
        const d = dist(n.atoms[bond.a].p, n.atoms[bond.b].p);
        expect(d).toBeGreaterThan(0.9);
        expect(d).toBeLessThan(1.7);
      }
    }
  });
});
