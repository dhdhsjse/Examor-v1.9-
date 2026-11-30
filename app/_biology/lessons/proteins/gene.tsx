"use client";
// Protein synthesis, level 3: the gene (1 unit = 13.6 nm, the β-globin gene ≈ 1600 base pairs ≈ 0.54 µm). Several RNA
// polymerases run along it one after the other, each pulling its own mRNA, short near the start of the gene, long near
// its end (polytranscription, the "Christmas tree" of the electron micrographs). Each mRNA comes off at the end region.

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { clock } from "../../core/clock";
import type { Vec3 } from "../../core/lesson";
import { rng } from "../../core/math";
import { tubeGeometry } from "../../view3d/geometry";
import { Label } from "../../view3d/Label";
import { MovingLabel } from "../../view3d/inst";
import { C, dotTexture } from "../../view3d/materials";
import { Pick } from "../../view3d/Pick";
import { Glow } from "./parts";
import { GENE_LEN, N_POL, polAt } from "./tx";

export const GENE_COLORS = { promoter: "#63e6be", terminator: "#ff6482", pol: "#5ac8fa" } as const;

const X0 = -26;
const X1 = 66;
/** the DNA's axis: a gentle curve through the nucleoplasm */
export const dnaAt = (x: number, out = new THREE.Vector3()) => out.set(x, 1.4 * Math.sin(x * 0.075 + 0.4), 1.8 * Math.sin(x * 0.045 + 1.2));
const DNA_PTS: Vec3[] = Array.from({ length: 93 }, (_, i) => dnaAt(X0 + i).toArray() as Vec3);
const part = (a: number, b: number): Vec3[] => Array.from({ length: Math.round((b - a) * 2) + 1 }, (_, i) => dnaAt(a + i / 2).toArray() as Vec3);

/** the side polymerase j sits on and its mRNA leaves to: up and down in turn, a little toward or away from the viewer,
 *  so the tree reads from the front */
function sideOf(j: number) {
  const b = [-0.45, 0.1, 0.5][j % 3];
  const s = j % 2 ? -1 : 1;
  return new THREE.Vector3(0, s * Math.cos(b), Math.sin(b));
}

/** the mRNAs' shapes: each leaves its polymerase on its own side, coiled a little (the drawn part grows with the mRNA) */
const STRAND_MAX = 24;
const STRAND_PTS: Vec3[][] = Array.from({ length: N_POL }, (_, j) => {
  const r = rng(900 + j);
  const side = sideOf(j);
  const across = new THREE.Vector3(1, 0, 0).cross(side);
  const out: Vec3[] = [];
  for (let i = 0; i <= 48; i++) {
    const s = (i / 48) * STRAND_MAX;
    const p = side
      .clone()
      .multiplyScalar(s)
      .add(new THREE.Vector3(-0.12 * s, 0, 0))
      .addScaledVector(across, 0.55 * Math.sin(s * 0.7 + r() * 0.3 + j))
      .add(new THREE.Vector3(0.35 * Math.sin(s * 0.9 + j * 2), 0, 0));
    out.push([p.x, p.y, p.z]);
  }
  return out;
});
const SIDES = STRAND_PTS.map((_, j) => sideOf(j));
const DRIFT = STRAND_PTS.map((p) => new THREE.Vector3(...p[p.length - 1]).normalize());

const NUCLEOSOMES = [-22, -17.5, -13, 49, 53.5, 58, 62.5];

export function GeneScene() {
  const dna = useMemo(() => tubeGeometry("gene-dna", DNA_PTS, 0.16, 8, 4), []);
  const promoter = useMemo(() => tubeGeometry("gene-prom", part(-4, 0), 0.85, 16, 4), []);
  const terminator = useMemo(() => tubeGeometry("gene-term", part(GENE_LEN, GENE_LEN + 4), 0.85, 16, 4), []);
  const histone = useMemo(() => new THREE.SphereGeometry(0.62, 24, 16), []);
  return (
    <group>
      <Pick id="gene">
        <mesh geometry={dna}>
          <meshStandardMaterial color={C.chromatin} roughness={0.45} emissive="#4a0c3c" />
        </mesh>
      </Pick>
      <Pick id="promoter">
        <Glow geometry={promoter} color={GENE_COLORS.promoter} power={1.3} strength={1} base={0.2} />
      </Pick>
      <Pick id="terminator">
        <Glow geometry={terminator} color={GENE_COLORS.terminator} power={1.3} strength={1} base={0.2} />
      </Pick>
      <Pick id="chromatin">
        {NUCLEOSOMES.map((x) => (
          <mesh key={x} geometry={histone} position={dnaAt(x)} scale={[0.75, 1, 1]}>
            <meshStandardMaterial color="#c86bd6" roughness={0.6} emissive="#2a0c36" />
          </mesh>
        ))}
      </Pick>
      <Pick id="rnapol">
        <Polymerases />
      </Pick>
      <Pick id="mrna">
        <Strands />
      </Pick>
      <Nucleoplasm />

      <Label id="gene" at={dnaAt(6).add(new THREE.Vector3(0, -0.2, 0)).toArray() as Vec3} />
      <Label id="promoter" at={dnaAt(-2).add(new THREE.Vector3(0, 0.8, 0)).toArray() as Vec3} />
      <Label id="terminator" at={dnaAt(GENE_LEN + 3.5).add(new THREE.Vector3(0, 0.8, 0)).toArray() as Vec3} />
      <Label id="chromatin" at={dnaAt(-17.5).add(new THREE.Vector3(0, 0.6, 0)).toArray() as Vec3} />
      <MovingLabel id="rnapol" where={(t, out) => polLabel(t, out)} />
      <MovingLabel id="mrna" where={(t, out) => mrnaLabel(t, out)} />
    </group>
  );
}

/** the label of the enzymes follows the one nearest the middle of the gene */
function polLabel(t: number, out: THREE.Vector3) {
  let best = -1;
  let bd = Infinity;
  for (let j = 0; j < N_POL; j++) {
    const s = polAt(j, t);
    const d = Math.abs(s.x - GENE_LEN * 0.45);
    if (s.on > 0.5 && s.gone < 0.1 && d < bd) {
      bd = d;
      best = j;
    }
  }
  if (best < 0) return out.set(1e4, 0, 0);
  return polPos(best, t, out).add(UP);
}
const UP = new THREE.Vector3(0, 0.8, 0);

function mrnaLabel(t: number, out: THREE.Vector3) {
  for (let j = 0; j < N_POL; j++) {
    const s = polAt(j, t);
    if (s.x > 18 && s.gone < 0.2) return strandTip(j, t, out);
  }
  return out.set(1e4, 0, 0);
}

/** polymerase j: on the DNA at its place, coming from above while it binds, leaving after the end */
function polPos(j: number, t: number, out: THREE.Vector3) {
  const s = polAt(j, t);
  dnaAt(s.x, out);
  return out.add(SIDES[j].clone().multiplyScalar(0.35 + (1 - s.on) * 5 + s.gone * 6));
}

const grownOf = (x: number) => Math.min(x / GENE_LEN, 1);

function strandTip(j: number, t: number, out: THREE.Vector3) {
  const s = polAt(j, t);
  const pts = STRAND_PTS[j];
  const i = Math.max(0, Math.floor(grownOf(s.x) * (pts.length - 1)));
  polPos(j, t, out).add(new THREE.Vector3(...pts[i]));
  return out.addScaledVector(DRIFT[j], s.gone * 8);
}

function Polymerases() {
  const ball = useMemo(() => new THREE.SphereGeometry(0.75, 24, 16), []);
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => {
    const t = clock.get().t;
    for (let j = 0; j < N_POL; j++) {
      const m = refs.current[j];
      if (!m) continue;
      const s = polAt(j, t);
      m.visible = s.on > 0.01 && s.gone < 0.99;
      polPos(j, t, m.position);
      m.scale.setScalar(Math.max(0.001, s.on * (1 - s.gone)));
    }
  });
  return (
    <group>
      {Array.from({ length: N_POL }, (_, j) => (
        <mesh key={j} ref={(m) => void (refs.current[j] = m)} geometry={ball} scale={[1, 0.9, 1]} visible={false}>
          <meshStandardMaterial color={GENE_COLORS.pol} roughness={0.35} emissive="#0b3a55" />
        </mesh>
      ))}
    </group>
  );
}

/** each polymerase's mRNA: as long as the gene part it has read, coming off and drifting away at the end */
function Strands() {
  const tubes = useMemo(() => STRAND_PTS.map((p, j) => tubeGeometry(`gene-mrna${j}`, p, 0.16, 6, 3)), []);
  const refs = useRef<(THREE.Group | null)[]>([]);
  const mats = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  useFrame(() => {
    const t = clock.get().t;
    tubes.forEach((g, j) => {
      const grp = refs.current[j];
      if (!grp) return;
      const s = polAt(j, t);
      const grown = grownOf(s.x);
      grp.visible = grown > 0.004 && s.gone < 0.999;
      polPos(j, t, grp.position).addScaledVector(DRIFT[j], s.gone * 8);
      const per = g.index!.count / g.parameters.tubularSegments;
      g.setDrawRange(0, Math.floor(g.parameters.tubularSegments * grown) * per);
      const m = mats.current[j];
      if (m) m.opacity = 1 - s.gone;
    });
  });
  return (
    <group>
      {tubes.map((g, j) => (
        <group key={j} ref={(r) => void (refs.current[j] = r)} visible={false}>
          <mesh geometry={g}>
            <meshStandardMaterial ref={(m) => void (mats.current[j] = m)} color={C.mrna} roughness={0.4} emissive="#5a3000" transparent />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** the nucleoplasm around: faint ribonucleotides (A, U, G, C) floating */
function Nucleoplasm() {
  const tex = useMemo(() => dotTexture(), []);
  const geo = useMemo(() => {
    const r = rng(77);
    const n = 260;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const keys = ["#bf5af2", "#e5e5ea", "#ff453a", "#ffd60a"].map((c) => new THREE.Color(c));
    for (let i = 0; i < n; i++) {
      pos.set([X0 + r() * (X1 - X0), (r() - 0.5) * 50, (r() - 0.5) * 50], i * 3);
      const c = keys[i % 4];
      col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  }, []);
  const ref = useRef<THREE.Points>(null);
  useFrame(() => {
    if (ref.current) ref.current.rotation.x = clock.get().t * 0.01;
  });
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial map={tex} size={0.5} vertexColors transparent opacity={0.35} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </points>
  );
}
