"use client";
// The small models of the protein-structure lesson's elements, about 2 units across.

import { useMemo } from "react";
import * as THREE from "three";
import type { Vec3 } from "../../core/lesson";
import { HEME_COLOR, HELIX_COLOR, IONIC_COLOR, LOOP_COLOR } from "./chain";
import { discGeometry, sickleGeometry } from "./blood";
import { coil, secondary, tertiary } from "./fold";
import { aminoAcid, IDX, type Part, type Side } from "./molecules";
import { CHAIN_COLORS, INS_A, INS_B, SS_COLOR } from "./proteins";
import { BETA_HELICES, KIND_COLOR } from "./seq";

const std = (color: string, emissive = "#000000") => <meshStandardMaterial color={color} roughness={0.45} emissive={emissive} />;
const ATOM = new THREE.SphereGeometry(1, 20, 14);
const BOND = new THREE.CylinderGeometry(1, 1, 1, 8);
const EL: Record<string, [string, number]> = { C: ["#8e8e93", 0.42], N: ["#5e9cff", 0.42], O: ["#ff453a", 0.42], H: ["#f2f2f7", 0.26], R: ["#30d158", 0.85] };

function Stick({ a, b, r, color }: { a: Vec3; b: Vec3; r: number; color: string }) {
  const { mid, q, len } = useMemo(() => {
    const A = new THREE.Vector3(...a);
    const B = new THREE.Vector3(...b);
    return {
      mid: A.clone().add(B).multiplyScalar(0.5),
      q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()),
      len: A.distanceTo(B),
    };
  }, [a, b]);
  return (
    <mesh geometry={BOND} position={mid} quaternion={q} scale={[r, len, r]}>
      {std(color)}
    </mesh>
  );
}

/** an amino acid in atoms; `only` keeps one group bright (the others dim) */
function Molecule({ side, only, scale = 0.32, at = [0, 0, 0], skip = [] }: { side: Side; only?: Part; scale?: number; at?: Vec3; skip?: number[] }) {
  const m = useMemo(() => aminoAcid(side), [side]);
  const dim = (p: Part) => only !== undefined && p !== only;
  return (
    <group position={at} scale={scale}>
      {m.atoms.map((a, i) =>
        skip.includes(i) ? null : (
          <mesh key={i} geometry={ATOM} position={a.p} scale={EL[a.el][1]}>
            <meshStandardMaterial color={EL[a.el][0]} roughness={0.45} transparent={dim(a.part)} opacity={dim(a.part) ? 0.25 : 1} />
          </mesh>
        ),
      )}
      {m.bonds.map(([i, j], k) => (skip.includes(i) || skip.includes(j) ? null : <Stick key={k} a={m.atoms[i].p} b={m.atoms[j].p} r={0.1} color="#d1d1d6" />))}
    </group>
  );
}

export const AminoAcidMini = () => <Molecule side="R" at={[-0.1, 0.35, 0]} />;
export const AmineMini = () => <Molecule side="R" only="amine" at={[0.2, 0.35, 0]} />;
export const CarboxylMini = () => <Molecule side="R" only="carboxyl" at={[-0.3, 0.35, 0]} />;
export const CalphaMini = () => <Molecule side="R" only="calpha" at={[-0.1, 0.35, 0]} />;
export const SideChainMini = () => <Molecule side="R" only="sidechain" at={[-0.1, 0.35, 0]} />;
export const GlyMini = () => <Molecule side="Gly" at={[-0.1, 0.2, 0]} />;
export const ValMini = () => <Molecule side="Val" at={[-0.1, 0.45, 0]} scale={0.28} />;
export const SerMini = () => <Molecule side="Ser" at={[-0.1, 0.5, 0]} scale={0.28} />;
export const GluMini = () => <Molecule side="Glu" at={[-0.1, 0.8, 0]} scale={0.24} />;
export const LysMini = () => <Molecule side="Lys" at={[-0.1, 0.9, 0]} scale={0.21} />;

/** two amino acids joined by a peptide bond (yellow) */
export function PeptideBondMini() {
  const s = 0.3;
  const m = useMemo(() => aminoAcid("Gly"), []);
  const shift = m.atoms[IDX.C].p[0] + 1.4 - m.atoms[IDX.N].p[0];
  const c: Vec3 = [(m.atoms[IDX.C].p[0] - shift / 2) * s, m.atoms[IDX.C].p[1] * s, 0];
  const n: Vec3 = [(m.atoms[IDX.N].p[0] + shift / 2) * s, m.atoms[IDX.N].p[1] * s, 0];
  return (
    <group position={[0, 0.1, 0]}>
      <Molecule side="Gly" scale={s} at={[(-shift / 2) * s, 0, 0]} skip={[IDX.OH, IDX.HO]} />
      <Molecule side="Ala" scale={s} at={[(shift / 2) * s, 0, 0]} skip={[IDX.HN2]} />
      <Stick a={c} b={n} r={0.05} color="#ffd60a" />
    </group>
  );
}

export function WaterMini() {
  return (
    <group>
      <mesh geometry={ATOM} scale={0.5}>
        {std("#ff453a")}
      </mesh>
      {[-1, 1].map((sx) => (
        <mesh key={sx} geometry={ATOM} position={[sx * 0.55, -0.38, 0]} scale={0.3}>
          {std("#f2f2f7")}
        </mesh>
      ))}
    </group>
  );
}

/** a row of beads: a chain of amino acids (the primary structure) */
export function ChainMini() {
  const cols = [KIND_COLOR.neutral, KIND_COLOR.acidic, KIND_COLOR.neutral, KIND_COLOR.basic, KIND_COLOR.neutral, KIND_COLOR.neutral, KIND_COLOR.acidic];
  return (
    <group>
      {cols.map((c, i) => (
        <mesh key={i} geometry={ATOM} position={[(i - 3) * 0.3, 0.15 * Math.sin(i * 1.3), 0]} scale={0.13}>
          {std(c)}
        </mesh>
      ))}
      <Stick a={[-0.9, 0, 0]} b={[0.9, 0, 0]} r={0.03} color={LOOP_COLOR} />
    </group>
  );
}

/** an α helix, a hydrogen bond across a turn */
export function HelixMini() {
  const g = useMemo(() => {
    const pts = secondary(18, [[0, 17]]).map((p) => new THREE.Vector3(...p));
    const c = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / pts.length);
    pts.forEach((p) => p.sub(c).multiplyScalar(0.12));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.06, 8, false);
  }, []);
  return <mesh geometry={g}>{std(HELIX_COLOR, "#3a2000")}</mesh>;
}

export function HBondMini() {
  return (
    <group>
      <HelixMini />
      <Stick a={[-0.3, -0.25, 0.3]} b={[-0.3, 0.3, 0.3]} r={0.025} color="#f2f2f7" />
    </group>
  );
}

/** the folded β chain */
export function FoldedMini() {
  const g = useMemo(() => {
    const pts = tertiary(146, BETA_HELICES).map((p) => new THREE.Vector3(...p));
    const c = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / pts.length);
    pts.forEach((p) => p.sub(c).multiplyScalar(0.045));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 600, 0.045, 6, false);
  }, []);
  return <mesh geometry={g}>{std(CHAIN_COLORS.b1, "#0a2a3a")}</mesh>;
}

export function IonicMini() {
  return (
    <group>
      <mesh geometry={ATOM} position={[-0.5, 0, 0]} scale={0.3}>
        {std(KIND_COLOR.acidic)}
      </mesh>
      <mesh geometry={ATOM} position={[0.5, 0, 0]} scale={0.3}>
        {std(KIND_COLOR.basic)}
      </mesh>
      <Stick a={[-0.5, 0, 0]} b={[0.5, 0, 0]} r={0.08} color={IONIC_COLOR} />
    </group>
  );
}

export function HemeMini() {
  return (
    <group rotation={[0.9, 0, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0.4]}>
        <cylinderGeometry args={[0.8, 0.8, 0.18, 6]} />
        {std(HEME_COLOR, "#4a0a08")}
      </mesh>
      <mesh geometry={ATOM} scale={0.22}>
        {std("#ff9f0a", "#4a2a00")}
      </mesh>
    </group>
  );
}

export function OxygenMini() {
  return (
    <group>
      {[-0.32, 0.32].map((x) => (
        <mesh key={x} geometry={ATOM} position={[x, 0, 0]} scale={0.45}>
          {std("#ff453a", "#5a0a08")}
        </mesh>
      ))}
    </group>
  );
}

/** hemoglobin: four folded chains together */
export function HemoglobinMini() {
  const parts: [Vec3, string][] = [
    [[-0.42, 0.42, 0.2], CHAIN_COLORS.a1],
    [[0.42, -0.42, 0.2], CHAIN_COLORS.a2],
    [[0.42, 0.42, -0.2], CHAIN_COLORS.b1],
    [[-0.42, -0.42, -0.2], CHAIN_COLORS.b2],
  ];
  return (
    <group>
      {parts.map(([p, c], i) => (
        <mesh key={i} geometry={ATOM} position={p} scale={0.52}>
          {std(c)}
        </mesh>
      ))}
    </group>
  );
}

const oneChain = (key: keyof typeof CHAIN_COLORS) =>
  function ChainOf() {
    return (
      <group>
        <mesh geometry={ATOM} scale={0.7}>
          {std(CHAIN_COLORS[key])}
        </mesh>
        <group position={[0.1, 0, 0.6]}>
          <HemeMini />
        </group>
      </group>
    );
  };
export const AlphaMini = oneChain("a1");
export const BetaMini = oneChain("b1");

/** insulin: chain A over chain B, the bridges between them */
export function InsulinMini() {
  return (
    <group>
      <Stick a={[-0.8, 0.35, 0]} b={[0.5, 0.35, 0]} r={0.09} color={INS_A} />
      <Stick a={[-0.9, -0.35, 0]} b={[0.9, -0.35, 0]} r={0.09} color={INS_B} />
      {[-0.4, 0.35].map((x) => (
        <Stick key={x} a={[x, 0.35, 0]} b={[x, -0.35, 0]} r={0.05} color={SS_COLOR} />
      ))}
    </group>
  );
}
export const InsulinAMini = () => <Stick a={[-0.9, 0, 0]} b={[0.9, 0, 0]} r={0.12} color={INS_A} />;
export const InsulinBMini = () => <Stick a={[-0.9, 0, 0]} b={[0.9, 0, 0]} r={0.12} color={INS_B} />;

export function DisulfideMini() {
  return (
    <group>
      {[-0.4, 0.4].map((x) => (
        <mesh key={x} geometry={ATOM} position={[x, 0, 0]} scale={0.38}>
          {std("#ffd60a", "#3a3000")}
        </mesh>
      ))}
      <Stick a={[-0.4, 0, 0]} b={[0.4, 0, 0]} r={0.12} color={SS_COLOR} />
    </group>
  );
}

// ── the electrophoresis bench ──

/** the gel in its tank of buffer, a row of spots */
export function GelMini({ spots = false }: { spots?: boolean }) {
  return (
    <group rotation={[0.55, -0.3, 0]}>
      <mesh position={[0, -0.12, 0]}>
        <boxGeometry args={[2, 0.2, 1.1]} />
        <meshStandardMaterial color="#3a8dde" transparent opacity={0.45} />
      </mesh>
      <mesh position={[0, 0.03, 0]}>
        <boxGeometry args={[1.5, 0.08, 0.9]} />
        <meshStandardMaterial color="#dfeefa" transparent opacity={0.8} />
      </mesh>
      {spots &&
        [-0.5, 0, 0.45].map((x, i) => (
          <mesh key={x} position={[x, 0.08, -0.2 + i * 0.2]}>
            <cylinderGeometry args={[0.09, 0.09, 0.02, 16]} />
            {std("#a64dff", "#3a1060")}
          </mesh>
        ))}
    </group>
  );
}
export const SpotsMini = () => <GelMini spots />;
export const BufferMini = () => <GelMini />;

const electrode = (color: string, plus: boolean) =>
  function ElectrodeMini() {
    return (
      <group>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.06, 0.06, 1.8, 10]} />
          {std(color, color)}
        </mesh>
        <mesh position={[0, 0.45, 0]}>
          <sphereGeometry args={[0.28, 20, 14]} />
          {std(color)}
        </mesh>
        <mesh position={[0, 0.45, 0.29]}>
          <boxGeometry args={[0.28, 0.06, 0.01]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
        {plus && (
          <mesh position={[0, 0.45, 0.29]}>
            <boxGeometry args={[0.06, 0.28, 0.01]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
        )}
      </group>
    );
  };
export const CathodeMini = electrode("#5e9cff", false);
export const AnodeMini = electrode("#ff453a", true);

export function GeneratorMini() {
  return (
    <group rotation={[0.2, -0.4, 0]}>
      <mesh>
        <boxGeometry args={[1.6, 0.9, 0.6]} />
        {std("#3a3a3c")}
      </mesh>
      <mesh position={[-0.25, 0.1, 0.31]}>
        <planeGeometry args={[0.7, 0.32]} />
        <meshBasicMaterial color="#30d158" />
      </mesh>
      <mesh position={[0.5, 0.1, 0.31]}>
        <circleGeometry args={[0.09, 16]} />
        <meshBasicMaterial color="#30d158" />
      </mesh>
    </group>
  );
}

export function WellsMini() {
  return (
    <group rotation={[0.6, 0, 0]}>
      <mesh>
        <boxGeometry args={[1.6, 0.1, 1.2]} />
        <meshStandardMaterial color="#dfeefa" transparent opacity={0.7} />
      </mesh>
      {[-0.42, -0.14, 0.14, 0.42].map((z) => (
        <mesh key={z} position={[0, 0.05, z]}>
          <boxGeometry args={[0.06, 0.04, 0.2]} />
          {std("#1c1c1e")}
        </mesh>
      ))}
    </group>
  );
}

export function PipetteMini() {
  return (
    <group rotation={[0, 0, 0.5]}>
      <mesh position={[0, -0.45, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.14, 0.9, 16, 1, true]} />
        <meshStandardMaterial color="#e5e5ea" transparent opacity={0.7} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.45, 0]}>
        <cylinderGeometry args={[0.18, 0.18, 0.9, 16]} />
        {std("#5e5ce6")}
      </mesh>
    </group>
  );
}

export function SprayMini() {
  return (
    <group>
      <mesh>
        <cylinderGeometry args={[0.3, 0.3, 0.9, 20]} />
        {std("#8e8e93")}
      </mesh>
      <mesh position={[0.45, 0.35, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <coneGeometry args={[0.3, 0.6, 20, 1, true]} />
        <meshBasicMaterial color="#a64dff" transparent opacity={0.4} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

// ── denaturation, sickle cell, hormones ──

/** the β chain come apart: a loose coil */
export function DenaturedMini() {
  const g = useMemo(() => {
    const pts = coil(146).map((p) => new THREE.Vector3(...p).multiplyScalar(0.028));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 500, 0.035, 6, false);
  }, []);
  return <mesh geometry={g}>{std(LOOP_COLOR)}</mesh>;
}

export function HeatMini() {
  return (
    <group position={[0, 0.1, 0]}>
      <mesh position={[0, 0.25, 0]}>
        <capsuleGeometry args={[0.16, 1.4, 6, 16]} />
        <meshStandardMaterial color="#e5e5ea" transparent opacity={0.3} depthWrite={false} />
      </mesh>
      <mesh position={[0, -0.6, 0]}>
        <sphereGeometry args={[0.28, 20, 14]} />
        {std("#ff453a", "#5a0a08")}
      </mesh>
      <mesh position={[0, -0.05, 0]}>
        <cylinderGeometry args={[0.08, 0.08, 1.1, 12]} />
        {std("#ff453a", "#5a0a08")}
      </mesh>
    </group>
  );
}

/** a codon's three letters, the middle one changed */
export function MutationMini() {
  return (
    <group>
      {(
        [
          [-0.6, "#ff453a"],
          [0, "#30d158"],
          [0.6, "#ff453a"],
        ] as const
      ).map(([x, c]) => (
        <mesh key={x} position={[x, 0, 0]} scale={x === 0 ? 1.25 : 1}>
          <boxGeometry args={[0.5, 0.5, 0.15]} />
          {std(c, x === 0 ? "#0a3a12" : "#000000")}
        </mesh>
      ))}
    </group>
  );
}

/** hemoglobin S: the four chains, a valine patch on each β */
export function HbSMini() {
  return (
    <group>
      <HemoglobinMini />
      {[
        [0.85, 0.85, -0.2],
        [-0.85, -0.85, -0.2],
      ].map((p, i) => (
        <mesh key={i} position={p as Vec3}>
          <sphereGeometry args={[0.18, 16, 12]} />
          {std("#ffd60a", "#3a3000")}
        </mesh>
      ))}
    </group>
  );
}
export const PatchMini = HbSMini;

/** a fibre: molecules two by two, twisted */
export function FibreMini() {
  return (
    <group rotation={[0, 0, 0.2]}>
      {Array.from({ length: 10 }, (_, j) => {
        const a = (j >> 1) * 0.6 + (j & 1) * Math.PI;
        return (
          <mesh key={j} position={[-1 + (j >> 1) * 0.5, 0.28 * Math.cos(a), 0.28 * Math.sin(a)]}>
            <sphereGeometry args={[0.24, 16, 12]} />
            {std(j % 2 ? CHAIN_COLORS.b1 : CHAIN_COLORS.a1)}
          </mesh>
        );
      })}
    </group>
  );
}

export function RbcMini() {
  const g = useMemo(() => discGeometry(), []);
  return (
    <mesh geometry={g} scale={0.24} rotation={[1.1, 0, 0.3]}>
      {std("#e0303a", "#5a0a0e")}
    </mesh>
  );
}
export function SickleMini() {
  const g = useMemo(() => sickleGeometry(), []);
  return (
    <mesh geometry={g} scale={0.22} rotation={[0.3, 0.3, 0]}>
      {std("#b8323a", "#3a0608")}
    </mesh>
  );
}
export function CapillaryMini() {
  return (
    <mesh rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[0.45, 0.45, 2, 24, 1, true]} />
      <meshStandardMaterial color="#ff8a8a" transparent opacity={0.35} side={THREE.DoubleSide} depthWrite={false} />
    </mesh>
  );
}
export function BlockageMini() {
  const g = useMemo(() => sickleGeometry(), []);
  return (
    <group>
      <CapillaryMini />
      {[-0.5, 0, 0.5].map((x) => (
        <mesh key={x} geometry={g} scale={0.1} position={[x, -0.15, 0]} rotation={[0, 0, x]}>
          {std("#b8323a", "#3a0608")}
        </mesh>
      ))}
    </group>
  );
}

/** glucagon: one chain, mostly an α helix */
export function GlucagonMini() {
  const g = useMemo(() => {
    const pts = secondary(26, [[0, 25]]).map((p) => new THREE.Vector3(...p));
    const c = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / pts.length);
    pts.forEach((p) => p.sub(c).multiplyScalar(0.11));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.06, 8, false);
  }, []);
  return <mesh geometry={g}>{std("#5ee0c0", "#0a3a2a")}</mesh>;
}

export function InsulinReceptorMini() {
  return (
    <group position={[0, 0.2, 0]}>
      <mesh rotation={[Math.PI, 0, 0]}>
        <sphereGeometry args={[0.7, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
        <meshStandardMaterial color="#64d2ff" side={THREE.DoubleSide} roughness={0.4} />
      </mesh>
      <mesh position={[0, -0.9, 0]}>
        <cylinderGeometry args={[0.12, 0.12, 0.8, 12]} />
        {std("#64d2ff")}
      </mesh>
    </group>
  );
}
export function GlucagonReceptorMini() {
  return (
    <group position={[0, 0.2, 0]}>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.4, 0.4, 1.8, 24, 1, true, Math.PI, Math.PI]} />
        <meshStandardMaterial color="#ffb340" side={THREE.DoubleSide} roughness={0.4} />
      </mesh>
      {[-0.5, 0.5].map((x) => (
        <mesh key={x} position={[x, -0.75, 0]}>
          <cylinderGeometry args={[0.1, 0.1, 0.8, 12]} />
          {std("#ffb340")}
        </mesh>
      ))}
    </group>
  );
}
