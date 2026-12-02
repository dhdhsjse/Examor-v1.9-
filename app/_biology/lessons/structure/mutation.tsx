"use client";
// Structure and function of proteins — sickle cell, the cause (a diagram): the start of the β-globin gene (the same
// gene as in the protein synthesis lesson), codons 1 to 8, for a healthy person (HbA) and a sick one (HbS). One letter
// of codon 6 is changed in the DNA (A → T on the coding strand: GAG → GTG), so in the mRNA (GAG → GUG), so the 6th
// amino acid of the β chain is valine instead of glutamic acid: an acidic amino acid replaced by a neutral, non-polar one.

import { useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import * as THREE from "three";
import { clock, useAfter } from "../../core/clock";
import type { Tx, Vec3 } from "../../core/lesson";
import { ramp } from "../../core/math";
import { tx, useLang } from "../../i18n";
import { Instances, MovingLabel, Pen, textMaterial, TextPool, Texts } from "../../view3d/inst";
import { Pick } from "../../view3d/Pick";
import { BASE_COLOR } from "../proteins/bubble";
import { type AA, translate } from "../proteins/code";
import { CODONS } from "../proteins/trl";
import { KIND_COLOR, kindOf } from "./seq";
import { T_MUT_AA, T_MUT_DNA, T_MUT_RNA } from "./timing";

/** codons 1 … 8 of the mRNA (codon 0 is AUG, the start: its methionine is taken off) */
export const MRNA8 = CODONS.slice(1, 9);
/** the sickle-cell mRNA: codon 6, its middle letter A → U */
export const MRNA8_S = MRNA8.map((c, i) => (i === 5 ? c[0] + "U" + c[2] : c));
const dnaOf = (c: string) => c.replace(/U/g, "T");

const X0 = -22;
const DX = 7.2;
const xOf = (codon: number, letter: number) => X0 + codon * DX + (letter - 1) * 2.05;
/** the two blocks: healthy (top), sick (bottom) */
const BLOCK_Y = { A: 9.5, S: -10.5 } as const;
const ROW = { dna: 4, rna: 0.8, aa: -3.6 } as const;
const SIX = 5;

const tiles = { dna: new Pen(null), rna: new Pen(null) };
const beads = new Pen(null);
const frames = new Pen(null);
const letters = new Texts();
const A = new THREE.Vector3();

/** the change seen so far (0 … 1) for each row of the sick block */
const changed = (t: number) => ({ dna: ramp(t, T_MUT_DNA[0], T_MUT_DNA[1]), rna: ramp(t, T_MUT_RNA[0], T_MUT_RNA[1]), aa: ramp(t, T_MUT_AA[0], T_MUT_AA[1]) });

export function MutationScene() {
  useFrame(({ camera }) => {
    const t = clock.get().t;
    letters.toward.copy(camera.position).normalize();
    const ch = changed(t);
    for (const who of ["A", "S"] as const) {
      const y = BLOCK_Y[who];
      for (let c = 0; c < 8; c++) {
        const sick = who === "S" && c === SIX;
        // DNA (coding strand) and mRNA: a tile per letter
        for (const row of ["dna", "rna"] as const) {
          const k = sick ? ch[row] : 0;
          const word = row === "dna" ? dnaOf(MRNA8[c]) : MRNA8[c];
          const after = row === "dna" ? dnaOf(MRNA8_S[c]) : MRNA8_S[c];
          for (let l = 0; l < 3; l++) {
            const base = k > 0.5 && l === 1 ? after[l] : word[l];
            const flash = l === 1 && sick ? Math.sin(k * Math.PI) : 0;
            A.set(xOf(c, l), y + ROW[row], 0);
            tiles[row].box(A, 1.85 + flash * 0.6, 1.85 + flash * 0.6, 0.4, BASE_COLOR[base as keyof typeof BASE_COLOR]);
            letters.put(base, A, 1.2, "#ffffff", 0.5);
          }
        }
        // the amino acid
        const aaA = translate(MRNA8[c]) as AA;
        const aaS = translate(MRNA8_S[c]) as AA;
        const aa = sick && ch.aa > 0.5 ? aaS : aaA;
        const swell = sick ? Math.sin(ch.aa * Math.PI) * 0.6 : 0;
        A.set(xOf(c, 1), y + ROW.aa, 0);
        beads.ball(A, 1.55 + swell, KIND_COLOR[kindOf(aa)]);
        letters.put(aa, A, 1.15, "#ffffff", 1.8);
        // the charge of glutamic acid (lost with valine)
        if (aa === "Glu") letters.put("−", A.set(xOf(c, 1) + 1.9, y + ROW.aa + 1.3, 0), 1.6, "#ff453a", 1);
      }
      // codon 6 framed
      frames.box(A.set(xOf(SIX, 1), y + (ROW.dna + ROW.aa) / 2, -0.4), 7, ROW.dna - ROW.aa + 3.8, 0.2, "#ffd60a");
    }
    tiles.dna.done();
    tiles.rna.done();
    beads.done();
    frames.done();
    letters.done();
  });
  return (
    <group>
      <Pick id="gene">
        <Instances kind="box" max={48} pen={tiles.dna} emissive={0.12} />
      </Pick>
      <Pick id="mrna">
        <Instances kind="box" max={48} pen={tiles.rna} emissive={0.12} />
      </Pick>
      <Pick id="aminoacid">
        <Instances kind="ball" max={16} pen={beads} emissive={0.2} />
      </Pick>
      <Instances kind="box" max={2} pen={frames} emissive={0.4} opacity={0.18} />
      <TextPool max={150} pool={letters} />
      <RowNames />
      <MutationLabels />
    </group>
  );
}

const W: Record<string, Tx> = {
  healthy: { en: "Healthy person: HbA", fr: "Personne saine : HbA", ar: "شخص سليم: HbA" },
  sick: { en: "Sick person: HbS", fr: "Personne malade : HbS", ar: "شخص مريض: HbS" },
  dna: { en: "DNA (coding strand)", fr: "ADN (brin codant)", ar: "ADN (السلسلة غير المستنسخة)" },
  rna: { en: "mRNA", fr: "ARNm", ar: "ARNm" },
  aa: { en: "β chain", fr: "Chaîne β", ar: "السلسلة β" },
  codon: { en: "codon", fr: "codon", ar: "الرامزة" },
};

function Word({ at, text, color, h }: { at: Vec3; text: string; color: string; h: number }) {
  const m = useMemo(() => textMaterial(text, color, 56), [text, color]);
  return <sprite position={at} material={m} scale={[h * (m.userData.aspect as number), h, 1]} renderOrder={6} />;
}

/** the blocks' titles, the rows' names (left), the codons' numbers (above) */
function RowNames() {
  const lang = useLang();
  const left = X0 - 9.5;
  return (
    <group>
      {(["A", "S"] as const).map((who) => (
        <group key={who}>
          <Word at={[left + 2, BLOCK_Y[who] + 8, 0]} text={tx(who === "A" ? W.healthy : W.sick, lang)} color={who === "A" ? "#30d158" : "#ff9f0a"} h={1.6} />
          {(["dna", "rna", "aa"] as const).map((r) => (
            <Word key={r} at={[left, BLOCK_Y[who] + ROW[r], 0]} text={tx(W[r], lang)} color="#a1a1a6" h={1.1} />
          ))}
          {Array.from({ length: 8 }, (_, c) => (
            <Word key={c} at={[xOf(c, 1), BLOCK_Y[who] + ROW.dna + 2.2, 0]} text={String(c + 1)} color={c === SIX ? "#ffd60a" : "#8e8e93"} h={1} />
          ))}
        </group>
      ))}
    </group>
  );
}

function MutationLabels() {
  const dnaChanged = useAfter(T_MUT_DNA[1]);
  const aaChanged = useAfter(T_MUT_AA[1]);
  return (
    <group>
      <MovingLabel id="glu6" where={(_t, out) => out.set(xOf(SIX, 1), BLOCK_Y.A + ROW.aa - 4.6, 0)} />
      <MovingLabel id="mutation" visible={dnaChanged} where={(_t, out) => out.set(xOf(SIX, 1) + 4.2, BLOCK_Y.S + ROW.dna + 0.5, 0)} />
      <MovingLabel id="val6" visible={aaChanged} where={(_t, out) => out.set(xOf(SIX, 1), BLOCK_Y.S + ROW.aa - 4.6, 0)} />
    </group>
  );
}
