import { describe, expect, it } from "vitest";
import { primary, secondary, tertiary } from "../lessons/structure/fold";
import { AA1, ALPHA, ALPHA_HELICES, BETA, BETA_HELICES, helixOf, INSULIN_A, INSULIN_B, kindOf } from "../lessons/structure/seq";
import { CODONS } from "../lessons/proteins/trl";
import { translate } from "../lessons/proteins/code";

const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

describe("the chains", () => {
  it("have their real lengths and only the 20 amino acids", () => {
    expect(BETA.length).toBe(146);
    expect(ALPHA.length).toBe(141);
    expect(INSULIN_A.length).toBe(21);
    expect(INSULIN_B.length).toBe(30);
    for (const c of BETA + ALPHA + INSULIN_A + INSULIN_B) expect(AA1[c]).toBeDefined();
  });

  it("the β chain is the protein the protein synthesis lesson's gene codes for", () => {
    // the codons shown there after AUG: 1–12 and the end (Met taken off: β numbering starts at Val)
    const start = CODONS.slice(1, 12).map((c) => translate(c));
    expect(start).toEqual([...BETA.slice(0, 11)].map((c) => AA1[c]));
    expect(translate(CODONS[CODONS.length - 2])).toBe(AA1[BETA[145]]);
  });

  it("the sickle-cell place: Glu at 6 of the β chain", () => {
    expect(AA1[BETA[5]]).toBe("Glu");
  });

  it("insulin's cysteines are where the disulfide bridges are", () => {
    for (const k of [6, 7, 11, 20]) expect(INSULIN_A[k - 1]).toBe("C");
    for (const k of [7, 19]) expect(INSULIN_B[k - 1]).toBe("C");
  });

  it("classes as in the course", () => {
    expect(kindOf("Glu")).toBe("acidic");
    expect(kindOf("Lys")).toBe("basic");
    expect(kindOf("Gly")).toBe("neutral");
    expect(helixOf(BETA_HELICES, 4)).toBe(0);
    expect(helixOf(BETA_HELICES, 0)).toBe(-1);
  });
});

describe("the levels of structure", () => {
  for (const [name, seq, hel] of [
    ["β", BETA, BETA_HELICES],
    ["α", ALPHA, ALPHA_HELICES],
  ] as const) {
    it(`${name} chain: one place per amino acid at each level, a chain without breaks`, () => {
      for (const ps of [primary(seq.length), secondary(seq.length, [...hel]), tertiary(seq.length, [...hel])]) {
        expect(ps).toHaveLength(seq.length);
        for (const p of ps) for (const x of p) expect(Number.isFinite(x)).toBe(true);
        for (let i = 1; i < ps.length; i++) expect(dist(ps[i], ps[i - 1]), `${i}`).toBeLessThan(16);
      }
    });
  }

  it("primary: 3.8 Å from one amino acid to the next; tertiary: much more compact", () => {
    const p = primary(BETA.length);
    expect(dist(p[1], p[0])).toBeCloseTo(3.8, 5);
    const size = (ps: number[][]) => Math.max(...ps.map((a) => Math.hypot(a[0], a[1], a[2])));
    expect(size(tertiary(BETA.length, BETA_HELICES))).toBeLessThan(size(p) * 0.8);
  });
});

describe("the lesson", async () => {
  const { proteinStructure } = await import("../lessons/structure");
  const { peptideAt, aminoAcid, IDX } = await import("../lessons/structure/molecules");
  const { T_BOND, T_PAIR, T_THIRD } = await import("../lessons/structure/timing");
  const fs = await import("node:fs");
  const path = await import("node:path");

  it("the peptide bond: the second amino acid comes to a bond's length of the first, then the third", () => {
    const S = 1.25;
    const m = aminoAcid("Gly");
    const end = (at: number[], i: number) => [at[0] + m.atoms[i].p[0] * S, at[1] + m.atoms[i].p[1] * S, 0];
    const before = peptideAt(T_PAIR[1]);
    expect(dist(end(before.first, IDX.C), end(before.second, IDX.N))).toBeGreaterThan(4);
    const after = peptideAt(T_THIRD[1] + 1);
    expect(dist(end(after.first, IDX.C), end(after.second, IDX.N))).toBeCloseTo(1.75, 1);
    expect(dist(end(after.second, IDX.C), end(after.third, IDX.N))).toBeCloseTo(1.75, 1);
    expect(peptideAt(T_BOND[0] - 0.1).b).toBe(0);
  });

  it("every phase is shown at a level of the lesson, every name drawn is an element", () => {
    for (const p of proteinStructure.phases) expect(proteinStructure.levels[proteinStructure.phaseLevel![p.id]], p.id).toBeDefined();
    const dir = path.join(__dirname, "../lessons/structure");
    for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".tsx") && f !== "minis.tsx")) {
      const src = fs.readFileSync(path.join(dir, f), "utf8");
      for (const [, id] of src.matchAll(/\bid="([a-zA-Z0-9]+)"/g)) expect(proteinStructure.elements[id], `${f}: ${id}`).toBeDefined();
    }
    for (const e of Object.values(proteinStructure.elements)) {
      if (typeof e.deeper === "string") expect(proteinStructure.levels[e.deeper], e.id).toBeDefined();
    }
  });
});

describe("amphoteric amino acids and electrophoresis", async () => {
  const { pHi, chargeAt, formAt, protonated, AA_KEYS } = await import("../lessons/structure/ph");
  const { spotX } = await import("../lessons/structure/gel");
  const { PHASES, T_RUN } = await import("../lessons/structure/timing");

  it("pHi from the pKa, as in the course's tables", () => {
    expect(pHi("Gly")).toBeCloseTo(5.97, 2);
    expect(pHi("Glu")).toBeCloseTo(3.22, 2);
    expect(pHi("Asp")).toBeCloseTo(2.77, 2);
    expect(pHi("Lys")).toBeCloseTo(9.74, 2);
    expect(pHi("Arg")).toBeCloseTo(10.76, 2);
    expect(pHi("His")).toBeCloseTo(7.59, 2);
  });

  it("below the pHi a cation, at it a dipolar ion, above it an anion: for every amino acid", () => {
    for (const k of AA_KEYS) {
      const phi = pHi(k);
      expect(formAt(k, phi - 0.5), k).toBe("cation");
      expect(formAt(k, phi), k).toBe("dipolar");
      expect(formAt(k, phi + 0.5), k).toBe("anion");
      // the charge only goes down as the pH rises
      let q = chargeAt(k, 0);
      for (let ph = 0; ph <= 14; ph += 0.1) {
        expect(chargeAt(k, ph)).toBeLessThanOrEqual(q);
        q = chargeAt(k, ph);
      }
    }
  });

  it("the forms of the course", () => {
    expect(protonated("Gly", 2)).toMatchObject({ acooh: true, anh2: true });
    expect(protonated("Gly", 6)).toMatchObject({ acooh: false, anh2: true });
    expect(protonated("Gly", 11)).toMatchObject({ acooh: false, anh2: false });
    expect(chargeAt("Lys", 1)).toBe(2);
    expect(chargeAt("Glu", 13)).toBe(-2);
  });

  it("at pH 6: glutamic acid to the anode, lysine to the cathode, glycine stays", () => {
    const end = T_RUN[1] + 1;
    expect(spotX("Glu", 6, end)).toBeGreaterThan(3);
    expect(spotX("Lys", 6, end)).toBeLessThan(-3);
    expect(Math.abs(spotX("Gly", 6, end))).toBeLessThan(0.01);
    // before the current: all at the deposit; never off the gel
    expect(spotX("Glu", 6, T_RUN[0] - 1)).toBe(0);
    for (const k of AA_KEYS) for (const ph of [1, 7, 14]) expect(Math.abs(spotX(k, ph, end))).toBeLessThan(16);
  });

  it("the phases follow one another without gaps", () => {
    for (let i = 1; i < PHASES.length; i++) expect(PHASES[i].start).toBe(PHASES[i - 1].end);
  });
});

describe("denaturation", async () => {
  const { coil, tertiary } = await import("../lessons/structure/fold");
  it("the denatured chain: the same chain (3.8 Å from one to the next), no longer compact", () => {
    const c = coil(BETA.length);
    expect(c).toHaveLength(BETA.length);
    for (let i = 1; i < c.length; i++) expect(dist(c[i], c[i - 1])).toBeCloseTo(3.8, 5);
    const size = (ps: number[][]) => Math.max(...ps.map((a) => Math.hypot(a[0], a[1], a[2])));
    expect(size(c)).toBeGreaterThan(size(tertiary(BETA.length, BETA_HELICES)) * 1.3);
    expect(size(c)).toBeLessThan(80);
  });
});

describe("sickle cell and the hormones", async () => {
  const { MRNA8, MRNA8_S } = await import("../lessons/structure/mutation");
  const { spotX } = await import("../lessons/structure/gel");
  const { chargeOf } = await import("../lessons/structure/ph");
  const { GEL_RUNS, autoPh, PHASES } = await import("../lessons/structure/timing");
  const { GLUCAGON } = await import("../lessons/structure/seq");

  it("codon 6: GAG → GUG, glutamic acid → valine; the rest of the chain the same", () => {
    expect(MRNA8[5]).toBe("GAG");
    expect(MRNA8_S[5]).toBe("GUG");
    expect(translate(MRNA8[5])).toBe("Glu");
    expect(translate(MRNA8_S[5])).toBe("Val");
    expect(MRNA8.map((c) => AA1[BETA[MRNA8.indexOf(c)]] && translate(c))).toEqual([...BETA.slice(0, 8)].map((c) => AA1[c]));
    MRNA8.forEach((c, i) => i !== 5 && expect(MRNA8_S[i]).toBe(c));
  });

  it("hemoglobin at pH 8.6: both toward the anode, HbS less far than HbA", () => {
    const end = GEL_RUNS.hb.run[1] + 0.5;
    const hb = PHASES.find((p) => p.id === "sickle")!.steps!.find((s) => s.id === "hbgel")!;
    expect(autoPh(hb.start + 1, 6)).toBe(8.6);
    const a = spotX("HbA", 8.6, end);
    const s = spotX("HbS", 8.6, end);
    expect(a).toBeGreaterThan(s);
    expect(s).toBeGreaterThan(0);
    expect(chargeOf("HbA", 8.6)).toBe(-1);
    expect(chargeOf("HbS", 5)).toBe(1);
  });

  it("glucagon: 29 amino acids", () => {
    expect(GLUCAGON).toHaveLength(29);
    for (const c of GLUCAGON) expect(AA1[c]).toBeDefined();
  });
});
