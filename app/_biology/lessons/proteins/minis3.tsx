"use client";
// The small models of the translation levels' elements (tRNA, anticodon, subunits, sites, codons, chain), about 2 units
// across, for the corner window.

import { useFrame } from "@react-three/fiber";
import { useMemo, useState } from "react";
import * as THREE from "three";
import type { Vec3 } from "../../core/lesson";
import { Instances, Pen, textMaterial } from "../../view3d/inst";
import { C } from "../../view3d/materials";
import { BASE_COLOR } from "./bubble";
import { aaColor, type AA } from "./code";
import { Glow, ribosomeGeometry, riboMaterials } from "./parts";
import { RIBO_COLORS } from "./ribosome";
import { L_AA_SITE, trnaSequence } from "./trna";
import { centreOf, drawTrna, type TrnaPens } from "./trnaDraw";
import type { Base } from "./tx";

const std = (color: string, emissive = "#000000") => <meshStandardMaterial color={color} roughness={0.45} emissive={emissive} />;

/** a tRNA in its L shape, carrying its amino acid */
function TrnaModel({ codon = "AUG", aa = "Met", k = 0.13, at = [0, 0, 0], endGlow = false }: { codon?: string; aa?: AA; k?: number; at?: Vec3; endGlow?: boolean }) {
  const [pens] = useState<TrnaPens>(() => ({ ball: new Pen(null), stick: new Pen(null), anti: new Pen(null), end: endGlow ? new Pen(null) : undefined }));
  const m = useMemo(() => {
    const c = centreOf(0, new THREE.Vector3());
    return new THREE.Matrix4().makeTranslation(...at).multiply(new THREE.Matrix4().makeScale(k, k, k)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z));
  }, [k, at]);
  const aaAt = useMemo(() => new THREE.Vector3(...L_AA_SITE).applyMatrix4(m), [m]);
  useFrame(() => {
    drawTrna(pens, m, trnaSequence(codon), 0);
    pens.ball.done();
    pens.stick.done();
    pens.anti.done();
    pens.end?.done();
  });
  return (
    <group>
      <Instances kind="ball" max={80} pen={pens.ball} />
      <Instances kind="stick" max={160} pen={pens.stick} />
      <Instances kind="stick" max={4} pen={pens.anti} emissive={0.3} />
      {pens.end && <Instances kind="ball" max={6} pen={pens.end} emissive={0.4} />}
      <mesh position={aaAt} scale={k * 1.1}>
        <sphereGeometry args={[1, 20, 14]} />
        {std(aaColor(aa))}
      </mesh>
    </group>
  );
}

export const TrnaMini = () => <TrnaModel />;
export const AaSiteMini = () => <TrnaModel endGlow />;

/** a text floating in a small model */
function Word({ text, at, h, color = "#ffffff" }: { text: string; at: Vec3; h: number; color?: string }) {
  const m = useMemo(() => textMaterial(text, color), [text, color]);
  return <sprite position={at} material={m} scale={[h * (m.userData.aspect as number), h, 1]} />;
}

/** three nucleotides of an mRNA, with their letters */
export function Codon({ codon, color, y = 0, down = false }: { codon: string; color: string; y?: number; down?: boolean }) {
  return (
    <group position={[0, y, 0]}>
      {codon.split("").map((b, i) => {
        const x = (i - 1) * 0.55;
        return (
          <group key={i}>
            <mesh position={[x, 0, 0]}>
              <sphereGeometry args={[0.13, 16, 12]} />
              {std(color)}
            </mesh>
            <mesh position={[x, down ? -0.25 : 0.25, 0]}>
              <cylinderGeometry args={[0.06, 0.06, 0.5, 8]} />
              {std(BASE_COLOR[b as Base])}
            </mesh>
            <Word text={b} at={[x, down ? -0.3 : 0.3, 0.25]} h={0.28} />
          </group>
        );
      })}
      <mesh position={[0, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.05, 0.05, 1.3, 8]} />
        {std(color)}
      </mesh>
    </group>
  );
}

export const StartCodonMini = () => <Codon codon="AUG" color={RIBO_COLORS.start} />;
export const StopCodonMini = () => <Codon codon="UAA" color={RIBO_COLORS.stop} />;

/** a codon of the mRNA and the anticodon of a tRNA facing it */
export function AnticodonMini() {
  return (
    <group>
      <Codon codon="AUG" color={C.mrna} y={-0.6} />
      <Codon codon="UAC" color="#ac8eff" y={0.6} down />
    </group>
  );
}

/** a ribosome with one subunit lit */
function Subunit({ which }: { which: "small" | "large" }) {
  const g = ribosomeGeometry();
  const m = useMemo(() => riboMaterials(), []);
  const dim = useMemo(() => new THREE.MeshStandardMaterial({ color: "#8e8e93", transparent: true, opacity: 0.18, depthWrite: false }), []);
  return (
    <group scale={0.9} position={[0, 0.4, 0]}>
      <mesh geometry={g.large} material={which === "large" ? m.large : dim} />
      <mesh geometry={g.small} material={which === "small" ? m.small : dim} />
    </group>
  );
}
export const SmallSubunitMini = () => <Subunit which="small" />;
export const LargeSubunitMini = () => <Subunit which="large" />;

/** the large subunit over two tRNAs, its sites P and A */
export function SitesMini() {
  const shell = useMemo(() => new THREE.SphereGeometry(1, 32, 20), []);
  return (
    <group>
      <group scale={[1.15, 0.8, 0.9]} position={[0, 0.35, 0]}>
        <Glow geometry={shell} color={RIBO_COLORS.large} power={1.6} strength={0.9} base={0.05} />
      </group>
      <TrnaModel codon="AUG" aa="Met" k={0.075} at={[-0.28, -0.1, 0]} />
      <TrnaModel codon="GUG" aa="Val" k={0.075} at={[0.28, -0.1, 0]} />
      <Word text="P" at={[-0.32, 0.85, 0.5]} h={0.36} color="#fff3c4" />
      <Word text="A" at={[0.32, 0.85, 0.5]} h={0.36} color="#fff3c4" />
    </group>
  );
}

const CHAIN: AA[] = ["Met", "Val", "His", "Leu", "Thr", "Pro", "Glu", "Glu"];

/** a peptide chain: amino acids joined one after the other */
export function ChainMini() {
  const pts = useMemo(() => CHAIN.map((_, i): Vec3 => [-1 + i * 0.29, 0.25 * Math.sin(i * 1.4), 0.25 * Math.cos(i * 1.1)]), []);
  return (
    <group>
      {pts.map((p, i) => (
        <group key={i}>
          <mesh position={p}>
            <sphereGeometry args={[0.13, 18, 12]} />
            {std(aaColor(CHAIN[i]))}
          </mesh>
          {i > 0 && <Bar a={pts[i - 1]} b={p} r={0.035} color="#ffd60a" />}
        </group>
      ))}
    </group>
  );
}

/** two amino acids and the peptide bond between them */
export function PeptideBondMini() {
  const a: Vec3 = [-0.55, 0, 0];
  const b: Vec3 = [0.55, 0, 0];
  return (
    <group>
      <mesh position={a}>
        <sphereGeometry args={[0.35, 24, 16]} />
        {std(aaColor("Met"))}
      </mesh>
      <mesh position={b}>
        <sphereGeometry args={[0.35, 24, 16]} />
        {std(aaColor("Val"))}
      </mesh>
      <Bar a={a} b={b} r={0.09} color="#ffd60a" />
      <Word text="Met" at={[-0.55, 0.6, 0]} h={0.26} />
      <Word text="Val" at={[0.55, 0.6, 0]} h={0.26} />
    </group>
  );
}

function Bar({ a, b, r, color }: { a: Vec3; b: Vec3; r: number; color: string }) {
  const A = new THREE.Vector3(...a);
  const B = new THREE.Vector3(...b);
  const d = B.clone().sub(A);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  return (
    <mesh position={A.add(B).multiplyScalar(0.5)} quaternion={q}>
      <cylinderGeometry args={[r, r, d.length(), 10]} />
      <meshStandardMaterial color={color} emissive="#3a2c00" />
    </mesh>
  );
}
