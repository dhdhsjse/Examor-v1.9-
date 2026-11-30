"use client";
// The small models of the genetic code lesson's elements, about 2 units across.

import { useMemo } from "react";
import type { Vec3 } from "../../core/lesson";
import { textMaterial } from "../../view3d/inst";
import { C } from "../../view3d/materials";
import { BASE_COLOR } from "../proteins/bubble";
import { aaColor, type AA, translate } from "../proteins/code";
import { Codon } from "../proteins/minis3";
import { RIBO_COLORS } from "../proteins/ribosome";

const std = (color: string, emissive = "#000000") => <meshStandardMaterial color={color} roughness={0.45} emissive={emissive} />;

function Word({ text, at, h, color = "#ffffff" }: { text: string; at: Vec3; h: number; color?: string }) {
  const m = useMemo(() => textMaterial(text, color), [text, color]);
  return <sprite position={at} material={m} scale={[h * (m.userData.aspect as number), h, 1]} />;
}

/** the four bases of the mRNA, the four letters of its message */
export function BasesMini() {
  return (
    <group>
      {(["A", "U", "G", "C"] as const).map((b, i) => {
        const x = (i - 1.5) * 0.55;
        return (
          <group key={b}>
            <mesh position={[x, -0.45, 0]}>
              <sphereGeometry args={[0.14, 16, 12]} />
              {std(C.mrna)}
            </mesh>
            <mesh position={[x, -0.05, 0]}>
              <cylinderGeometry args={[0.08, 0.08, 0.7, 10]} />
              {std(BASE_COLOR[b])}
            </mesh>
            <Word text={b} at={[x, 0.55, 0.2]} h={0.36} color={BASE_COLOR[b]} />
          </group>
        );
      })}
    </group>
  );
}

export const CodonMini = () => <Codon codon="GUG" color={C.mrna} />;

/** a codon in its reading frame */
export function FrameMini() {
  const bar = (p: Vec3, len: number, vertical: boolean) => (
    <mesh position={p} rotation={[0, 0, vertical ? 0 : Math.PI / 2]}>
      <cylinderGeometry args={[0.035, 0.035, len, 8]} />
      <meshStandardMaterial color="#ffffff" emissive="#9a9a9a" />
    </mesh>
  );
  return (
    <group>
      <Codon codon="GUG" color={C.mrna} />
      {bar([0, -0.3, 0.15], 1.75, false)}
      {bar([0, 0.75, 0.15], 1.75, false)}
      {bar([-0.875, 0.225, 0.15], 1.05, true)}
      {bar([0.875, 0.225, 0.15], 1.05, true)}
    </group>
  );
}

const B = "UCAG";

/** the code table: 16 cells of 4 lines, each line the colour of its amino acid */
export function CodeTableMini() {
  const lines = useMemo(() => {
    const out: { p: Vec3; color: string }[] = [];
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++)
        for (let k = 0; k < 4; k++) {
          const codon = B[i] + B[j] + B[k];
          const aa = translate(codon);
          const color = aa === "Stop" ? RIBO_COLORS.stop : codon === "AUG" ? RIBO_COLORS.start : aaColor(aa as AA);
          out.push({ p: [(j - 1.5) * 0.46, 0.92 - (i * 4 + k) * 0.105 - i * 0.04, 0], color });
        }
    return out;
  }, []);
  return (
    <group>
      {lines.map((l, n) => (
        <mesh key={n} position={l.p}>
          <boxGeometry args={[0.42, 0.085, 0.06]} />
          {std(l.color)}
        </mesh>
      ))}
    </group>
  );
}
