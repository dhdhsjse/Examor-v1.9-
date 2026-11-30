"use client";
// The small models of the activation lesson's elements, about 2 units across.

import { useMemo } from "react";
import type { Vec3 } from "../../core/lesson";
import { blobGeometry } from "../../view3d/geometry";
import { textMaterial } from "../../view3d/inst";
import { aaColor } from "../proteins/code";
import { ATP_COLORS, ENZYME_COLOR } from "./station";

const std = (color: string, emissive = "#000000") => <meshStandardMaterial color={color} roughness={0.45} emissive={emissive} />;

function Word({ text, at, h }: { text: string; at: Vec3; h: number }) {
  const m = useMemo(() => textMaterial(text), [text]);
  return <sprite position={at} material={m} scale={[h * (m.userData.aspect as number), h, 1]} />;
}

function Bead({ at, r, color, word }: { at: Vec3; r: number; color: string; word?: string }) {
  return (
    <group>
      <mesh position={at}>
        <sphereGeometry args={[r, 20, 14]} />
        {std(color)}
      </mesh>
      {word && <Word text={word} at={[at[0], at[1] + r + 0.2, at[2] + 0.2]} h={0.24} />}
    </group>
  );
}

function Bar({ a, b, color = "#d1d1d6", r = 0.05 }: { a: Vec3; b: Vec3; color?: string; r?: number }) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const len = Math.hypot(d[0], d[1], d[2]);
  const ang = Math.atan2(d[1], d[0]) - Math.PI / 2;
  return (
    <mesh position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]} rotation={[0, 0, ang]}>
      <cylinderGeometry args={[r, r, len, 8]} />
      <meshStandardMaterial color={color} emissive={color === "#ffd60a" ? "#3a2c00" : "#000000"} />
    </mesh>
  );
}

/** the enzyme with its three sites ringed */
export function EnzymeMini({ rings = false }: { rings?: boolean }) {
  const g = useMemo(() => blobGeometry(1, 0.12, 21, 4), []);
  const sites: Vec3[] = [
    [0.3, 0.62, 0.38],
    [0.72, 0.2, 0.38],
    [-0.9, -0.25, 0.34],
  ];
  return (
    <group>
      <mesh geometry={g} scale={[1.05, 0.7, 0.42]}>
        {std(ENZYME_COLOR, "#0b2a5a")}
      </mesh>
      {sites.map((p, i) => (
        <mesh key={i} position={p}>
          <torusGeometry args={[0.13, rings ? 0.03 : 0.018, 8, 24]} />
          <meshStandardMaterial color="#cfe3ff" emissive={rings ? "#5a7aaa" : "#203048"} />
        </mesh>
      ))}
    </group>
  );
}
export const SitesMini = () => <EnzymeMini rings />;

export function AmpMini() {
  return (
    <group>
      <Bead at={[-0.7, -0.3, 0]} r={0.32} color={ATP_COLORS.adenine} word="A" />
      <Bead at={[0, 0.1, 0]} r={0.26} color={ATP_COLORS.ribose} />
      <Bead at={[0.6, 0.45, 0]} r={0.22} color={ATP_COLORS.phosphate} word="P" />
      <Bar a={[-0.7, -0.3, 0]} b={[0, 0.1, 0]} />
      <Bar a={[0, 0.1, 0]} b={[0.6, 0.45, 0]} />
    </group>
  );
}

export function PpMini() {
  return (
    <group>
      <Bead at={[-0.35, 0, 0]} r={0.28} color={ATP_COLORS.phosphate} word="P" />
      <Bead at={[0.35, 0, 0]} r={0.28} color={ATP_COLORS.phosphate} word="P" />
      <Bar a={[-0.35, 0, 0]} b={[0.35, 0, 0]} />
    </group>
  );
}

export function PhosphatesMini() {
  return (
    <group>
      <Bead at={[-0.55, 0.1, 0]} r={0.28} color={ATP_COLORS.phosphate} word="P" />
      <Bead at={[0.55, -0.1, 0]} r={0.28} color={ATP_COLORS.phosphate} word="P" />
    </group>
  );
}

/** the amino acid bonded (yellow) to its partner: AMP, or the tRNA's last A */
export function AaBondMini() {
  return (
    <group>
      <Bead at={[-0.55, 0, 0]} r={0.36} color={aaColor("Met")} word="Met" />
      <Bead at={[0.55, 0, 0]} r={0.3} color={ATP_COLORS.adenine} word="A" />
      <Bar a={[-0.55, 0, 0]} b={[0.55, 0, 0]} color="#ffd60a" r={0.08} />
    </group>
  );
}
