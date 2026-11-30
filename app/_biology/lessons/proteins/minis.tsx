"use client";
// The small models in the corner window, one per element, each about 2 units across (the window turns them slowly).

import { useMemo } from "react";
import * as THREE from "three";
import type { Vec3 } from "../../core/lesson";
import { randDir, rng } from "../../core/math";
import { blobGeometry, pointIn, spreadOnSphere, tubeGeometry, walk } from "../../view3d/geometry";
import { C, dotTexture } from "../../view3d/materials";
import { Glow, Golgi, Mitochondrion, Pores, Ribosome, RoughER } from "./parts";

const std = (color: string, emissive = "#000000") => <meshStandardMaterial color={color} roughness={0.5} emissive={emissive} />;

/** a piece of membrane: two layers of phospholipids (heads and tails) with proteins through it */
export function MembraneMini() {
  const head = useMemo(() => new THREE.SphereGeometry(0.075, 12, 8), []);
  const tail = useMemo(() => new THREE.CylinderGeometry(0.018, 0.018, 0.3, 6), []);
  const prot = useMemo(() => blobGeometry(0.32, 0.06, 9, 3), []);
  const pts = useMemo(() => {
    const out: Vec3[] = [];
    for (let x = -6; x <= 6; x++) for (let z = -4; z <= 4; z++) out.push([x * 0.16, 0, z * 0.16]);
    return out;
  }, []);
  const set = (y: number, part: "head" | "tail") => (mesh: THREE.InstancedMesh | null) => {
    if (!mesh) return;
    const M = new THREE.Matrix4();
    pts.forEach((p, i) => {
      M.makeTranslation(p[0], part === "head" ? y : y - Math.sign(y) * 0.2, p[2]);
      mesh.setMatrixAt(i, M);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  return (
    <group rotation={[0.35, 0, 0]}>
      {[0.42, -0.42].map((y) => (
        <group key={y}>
          <instancedMesh ref={set(y, "head")} args={[head, undefined, pts.length]}>
            {std(C.membrane, "#0b3a55")}
          </instancedMesh>
          <instancedMesh ref={set(y, "tail")} args={[tail, undefined, pts.length]}>
            {std("#f2d38a")}
          </instancedMesh>
        </group>
      ))}
      <mesh geometry={prot} position={[0.35, 0, 0.1]} scale={[1, 1.9, 1]}>
        {std(C.protein, "#3a0614")}
      </mesh>
      <mesh geometry={prot} position={[-0.55, 0.12, -0.2]} scale={[0.8, 1.3, 0.8]}>
        {std("#ffd60a", "#3a2c00")}
      </mesh>
    </group>
  );
}

/** a drop of cytoplasm: ribosomes, mRNA, amino acids floating */
export function CytoplasmMini() {
  const shell = useMemo(() => blobGeometry(1.1, 0.06, 13, 4), []);
  const dots = useMemo(() => {
    const r = rng(5);
    return Array.from({ length: 14 }, () => pointIn(r, 0, 0.85));
  }, []);
  const strand = useMemo(() => tubeGeometry("minicyto", walk(4, [-0.5, 0, 0], 9, 0.14, 0.8), 0.03), []);
  return (
    <group>
      <Glow geometry={shell} color={C.membrane} power={2.2} strength={0.9} base={0.04} />
      {dots.map((p, i) => (i % 2 ? <Ribosome key={i} position={p} scale={0.09} /> : <AaDot key={i} p={p} />))}
      <mesh geometry={strand}>{std(C.mrna, "#5a3000")}</mesh>
    </group>
  );
}

function AaDot({ p }: { p: Vec3 }) {
  const tex = useMemo(() => dotTexture(), []);
  return (
    <sprite position={p} scale={0.16}>
      <spriteMaterial map={tex} color={C.aa} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </sprite>
  );
}

/** the nucleus: envelope with pores, chromatin, nucleolus */
export function NucleusMini() {
  const shell = useMemo(() => blobGeometry(1, 0.03, 2, 4), []);
  const pores = useMemo(() => spreadOnSphere(26, 1.01, 3), []);
  const fibres = useMemo(() => Array.from({ length: 5 }, (_, i) => tubeGeometry(`minichrom${i}`, walk(40 + i, [0, 0, 0], 20, 0.12, 0.8), 0.018, 5, 4)), []);
  const ball = useMemo(() => blobGeometry(0.3, 0.04, 6, 3), []);
  return (
    <group>
      <Glow geometry={shell} color={C.nucleus} power={2} strength={1.1} base={0.07} />
      <Pores points={pores} ring={0.06} tube={0.02} />
      {fibres.map((g, i) => (
        <mesh key={i} geometry={g}>
          {std(C.chromatin, "#5a1048")}
        </mesh>
      ))}
      <mesh geometry={ball} position={[0.25, -0.2, 0.15]}>
        {std(C.nucleolus, "#2a0e40")}
      </mesh>
    </group>
  );
}

export function RerMini() {
  return <RoughER center={[0, -2.6, 0]} radii={[2.4, 2.75, 3.1]} theta={[0.15, 0.62]} phi={[0, Math.PI * 2]} ribos={60} riboScale={0.045} seed={21} />;
}

export function RibosomeMini() {
  const strand = useMemo(
    () => tubeGeometry("miniribo", Array.from({ length: 9 }, (_, k): Vec3 => [-1.2 + k * 0.3, -0.55 + 0.05 * Math.sin(k), 0.1]), 0.05),
    [],
  );
  return (
    <group rotation={[0.2, 0.4, 0]}>
      <Ribosome scale={0.6} />
      <mesh geometry={strand}>{std(C.mrna, "#5a3000")}</mesh>
    </group>
  );
}

export function PolysomeMini() {
  const pts = useMemo(() => Array.from({ length: 13 }, (_, k): Vec3 => [-1.3 + k * 0.22, 0.18 * Math.sin(k * 0.7), 0.15 * Math.cos(k * 0.5)]), []);
  const strand = useMemo(() => tubeGeometry("minipoly", pts, 0.035), [pts]);
  const bead = useMemo(() => new THREE.SphereGeometry(0.05, 10, 8), []);
  const ribs = [0.15, 0.4, 0.65, 0.88];
  return (
    <group rotation={[0.3, 0.2, 0]}>
      <mesh geometry={strand}>{std(C.mrna, "#5a3000")}</mesh>
      {ribs.map((u, j) => {
        const x = -1.3 + u * 2.64;
        return (
          <group key={j} position={[x, 0.1, 0]}>
            <Ribosome scale={0.17} />
            {Array.from({ length: j * 2 + 1 }, (_, k) => (
              <mesh key={k} geometry={bead} position={[0.04 * Math.sin(k), 0.24 + k * 0.09, 0]}>
                {std("#ff7aa0", "#4a0818")}
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
}

const BASES: Record<string, string> = { A: "#30d158", U: "#bf5af2", G: "#ffd60a", C: "#64d2ff", T: "#ff453a" };

/** a single strand of nucleotides (ribose–phosphate backbone, one base each) */
export function MrnaMini() {
  const seq = "AUGGCUUUCAAA";
  const pts = useMemo(() => seq.split("").map((_, k): Vec3 => [-1.1 + k * 0.2, 0.12 * Math.sin(k * 0.6), 0]), []);
  const back = useMemo(() => tubeGeometry("minimrna", pts, 0.04), [pts]);
  const stick = useMemo(() => new THREE.BoxGeometry(0.09, 0.36, 0.09), []);
  return (
    <group rotation={[0.35, 0.3, 0]}>
      <mesh geometry={back}>{std(C.mrna, "#5a3000")}</mesh>
      {seq.split("").map((b, k) => (
        <mesh key={k} geometry={stick} position={[pts[k][0], pts[k][1] - 0.22, 0]}>
          {std(BASES[b], "#111111")}
        </mesh>
      ))}
    </group>
  );
}

export function MitoMini() {
  return <Mitochondrion rotation={[0.3, 0.2, 1.2]} scale={0.95} />;
}

export function GolgiMini() {
  return <Golgi rotation={[0.5, 0, 0.2]} scale={0.7} />;
}

/** an amino acid: the α carbon with its amine group, its carboxyl group, its hydrogen and its side chain R */
export function AminoAcidMini() {
  const atom = useMemo(() => new THREE.SphereGeometry(1, 24, 16), []);
  const bond = useMemo(() => new THREE.CylinderGeometry(0.05, 0.05, 1, 8), []);
  const atoms: { p: Vec3; r: number; c: string }[] = [
    { p: [0, 0, 0], r: 0.2, c: "#8e8e93" }, // Cα
    { p: [-0.62, 0.3, 0], r: 0.19, c: "#0a84ff" }, // N
    { p: [-0.95, 0.75, 0.1], r: 0.1, c: "#f5f5f7" },
    { p: [-1.05, -0.05, 0.1], r: 0.1, c: "#f5f5f7" },
    { p: [0.65, 0.3, 0], r: 0.2, c: "#8e8e93" }, // C of COOH
    { p: [0.85, 0.9, 0], r: 0.18, c: "#ff453a" }, // =O
    { p: [1.15, -0.05, 0], r: 0.18, c: "#ff453a" }, // OH
    { p: [1.55, 0.15, 0], r: 0.1, c: "#f5f5f7" },
    { p: [0, -0.1, 0.6], r: 0.1, c: "#f5f5f7" }, // H
    { p: [0, -0.75, -0.2], r: 0.28, c: C.aa }, // R
  ];
  const bonds: [number, number][] = [
    [0, 1],
    [1, 2],
    [1, 3],
    [0, 4],
    [4, 5],
    [4, 6],
    [6, 7],
    [0, 8],
    [0, 9],
  ];
  return (
    <group position={[-0.2, 0.1, 0]}>
      {atoms.map((a, i) => (
        <mesh key={i} geometry={atom} position={a.p} scale={a.r}>
          {std(a.c, i === 9 ? "#0a4018" : "#000000")}
        </mesh>
      ))}
      {bonds.map(([i, j], k) => {
        const a = new THREE.Vector3(...atoms[i].p);
        const b = new THREE.Vector3(...atoms[j].p);
        const mid = a.clone().add(b).multiplyScalar(0.5);
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
        return (
          <mesh key={k} geometry={bond} position={mid} quaternion={q} scale={[1, a.distanceTo(b), 1]}>
            {std("#d1d1d6")}
          </mesh>
        );
      })}
    </group>
  );
}

/** a protein: one chain of amino acids folded on itself */
export function ProteinMini() {
  const pts = useMemo(() => walk(17, [0, 0, 0], 34, 0.22, 0.85), []);
  const tube = useMemo(() => tubeGeometry("miniprot", pts, 0.07, 8, 5), [pts]);
  const bead = useMemo(() => new THREE.SphereGeometry(0.09, 12, 10), []);
  return (
    <group>
      <mesh geometry={tube}>{std(C.protein, "#3a0614")}</mesh>
      {pts.map((p, i) => (
        <mesh key={i} geometry={bead} position={p}>
          {std(i % 5 === 0 ? "#ffd60a" : "#ff7aa0", "#2a0410")}
        </mesh>
      ))}
    </group>
  );
}

/** a piece of the nuclear envelope: two membranes, a pore through both */
export function EnvelopeMini() {
  const cap = useMemo(() => new THREE.SphereGeometry(1, 48, 16, 0, Math.PI * 2, 0, 0.75), []);
  const cap2 = useMemo(() => new THREE.SphereGeometry(1.16, 48, 16, 0, Math.PI * 2, 0, 0.75), []);
  return (
    <group position={[0, -0.85, 0]} rotation={[0.25, 0, 0]}>
      <mesh geometry={cap}>
        <meshStandardMaterial color={C.nucleus} roughness={0.5} transparent opacity={0.55} side={THREE.DoubleSide} emissive="#2a0d3a" />
      </mesh>
      <mesh geometry={cap2}>
        <meshStandardMaterial color="#d9a6ff" roughness={0.5} transparent opacity={0.45} side={THREE.DoubleSide} emissive="#2a0d3a" />
      </mesh>
      <Pores points={[[0, 1.08, 0], [0.45, 0.98, 0.2], [-0.4, 0.98, -0.3]]} ring={0.12} tube={0.05} />
    </group>
  );
}

/** a pore complex: eight subunits around the channel, seen at a slant */
export function PoreMini() {
  const sub = useMemo(() => new THREE.SphereGeometry(0.22, 16, 12), []);
  const ring = useMemo(() => new THREE.TorusGeometry(0.62, 0.14, 12, 32), []);
  return (
    <group rotation={[0.45, 0, 0]}>
      <mesh geometry={ring}>{std(C.pore, "#3d1d55")}</mesh>
      {Array.from({ length: 8 }, (_, k) => {
        const a = (k / 8) * Math.PI * 2;
        return (
          <mesh key={k} geometry={sub} position={[Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0]}>
            {std("#f0d4ff", "#40205a")}
          </mesh>
        );
      })}
      <mesh position={[0, 0, 0]}>
        <cylinderGeometry args={[0.18, 0.18, 0.5, 16]} />
        <meshStandardMaterial color={C.mrna} roughness={0.4} emissive="#5a3000" />
      </mesh>
    </group>
  );
}

/** chromatin: DNA wound on nucleosomes, like beads on a string */
export function ChromatinMini() {
  const pts = useMemo(() => Array.from({ length: 16 }, (_, k): Vec3 => [-1.1 + k * 0.15, 0.35 * Math.sin(k * 0.8), 0.35 * Math.cos(k * 0.8)]), []);
  const tube = useMemo(() => tubeGeometry("minichromatin", pts, 0.03), [pts]);
  const nuc = useMemo(() => new THREE.CylinderGeometry(0.16, 0.16, 0.13, 20), []);
  return (
    <group rotation={[0.3, 0.3, 0]}>
      <mesh geometry={tube}>{std(C.chromatin, "#5a1048")}</mesh>
      {pts
        .filter((_, k) => k % 3 === 1)
        .map((p, k) => (
          <mesh key={k} geometry={nuc} position={p} rotation={[0, 0, 1.57]}>
            {std("#c48bff", "#2a0e40")}
          </mesh>
        ))}
    </group>
  );
}

export function NucleolusMini() {
  const ball = useMemo(() => blobGeometry(0.75, 0.1, 6, 4), []);
  const gran = useMemo(() => {
    const r = rng(9);
    return Array.from({ length: 40 }, () => {
      const d = randDir(r);
      const s = 0.62 + r() * 0.2;
      return [d[0] * s, d[1] * s, d[2] * s] as Vec3;
    });
  }, []);
  const g = useMemo(() => new THREE.IcosahedronGeometry(0.08, 1), []);
  return (
    <group>
      <mesh geometry={ball}>{std(C.nucleolus, "#24093a")}</mesh>
      {gran.map((p, i) => (
        <mesh key={i} geometry={g} position={p}>
          {std("#b76ee6", "#2a0c40")}
        </mesh>
      ))}
    </group>
  );
}

export function NucleoplasmMini() {
  const shell = useMemo(() => blobGeometry(1.05, 0.04, 5, 4), []);
  const dots = useMemo(() => {
    const r = rng(12);
    return Array.from({ length: 30 }, () => pointIn(r, 0, 0.9));
  }, []);
  const tex = useMemo(() => dotTexture(), []);
  const keys = Object.values(BASES);
  return (
    <group>
      <Glow geometry={shell} color={C.nucleus} power={2} strength={1} base={0.06} />
      {dots.map((p, i) => (
        <sprite key={i} position={p} scale={0.12}>
          <spriteMaterial map={tex} color={keys[i % 4]} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </sprite>
      ))}
    </group>
  );
}

/** a gene being transcribed: the DNA opened in a bubble, the enzyme on it, the mRNA leaving */
export function TranscriptionMini() {
  const helix = (phase: number, open: (x: number) => number): Vec3[] =>
    Array.from({ length: 40 }, (_, k): Vec3 => {
      const x = -1.2 + k * 0.06;
      const a = x * 7 + phase;
      const r = 0.16 + open(x);
      return [x, r * Math.cos(a), r * Math.sin(a)];
    });
  const bubble = (x: number) => 0.22 * Math.exp(-((x - 0.1) ** 2) / 0.08);
  const s1 = useMemo(() => tubeGeometry("minitx1", helix(0, bubble), 0.025), []);
  const s2 = useMemo(() => tubeGeometry("minitx2", helix(Math.PI, bubble), 0.025), []);
  const rna = useMemo(
    () => tubeGeometry("minitxr", Array.from({ length: 10 }, (_, k): Vec3 => [0.05 - k * 0.09, 0.3 + k * 0.08, 0.12 * Math.sin(k)]), 0.03),
    [],
  );
  return (
    <group rotation={[0.25, 0.3, 0]}>
      <mesh geometry={s1}>{std("#ff6fd8", "#4a0c3c")}</mesh>
      <mesh geometry={s2}>{std("#5ac8fa", "#0b3a55")}</mesh>
      <mesh position={[0.1, 0, 0]}>
        <sphereGeometry args={[0.36, 24, 16]} />
        <meshStandardMaterial color="#5ac8fa" roughness={0.4} transparent opacity={0.45} emissive="#0b3a55" />
      </mesh>
      <mesh geometry={rna}>{std(C.mrna, "#5a3000")}</mesh>
    </group>
  );
}
