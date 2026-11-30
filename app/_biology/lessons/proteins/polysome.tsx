"use client";
// Protein synthesis, level: the polysome (1 unit = 3.4 nm). The whole β-globin mRNA (≈ 626 nucleotides, ≈ 0.2 µm)
// stretched out, and several ribosomes reading it one after the other, each with its own chain: short on the ribosomes
// near the start codon, long on those near the stop codon. A free polysome: β-globin stays in the cell (hemoglobin).
// The first ribosome is the one seen up close one level down.

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { clock } from "../../core/clock";
import type { Vec3 } from "../../core/lesson";
import { ramp, rng, smooth } from "../../core/math";
import { tubeGeometry } from "../../view3d/geometry";
import { Label } from "../../view3d/Label";
import { MovingLabel, textMaterial } from "../../view3d/inst";
import { C, glowMaterial } from "../../view3d/materials";
import { Pick } from "../../view3d/Pick";
import { ribosomeGeometry, riboMaterials } from "./parts";
import { CODON_TONES, RIBO_COLORS } from "./ribosome";
import { N_RIBO, riboProgress, riboTime, T_FOLD, T_LARGE, T_RELEASE, T_SMALL, T_SPLIT } from "./trl";

const L_MRNA = 63;
const X_START = 5;
const X_STOP = 49.4;
const S = 3.2;
export const polyAt = (x: number, out = new THREE.Vector3()) => out.set(x, 0.8 * Math.sin(x * 0.15), 1.0 * Math.sin(x * 0.09 + 1));
const PTS: Vec3[] = Array.from({ length: 64 }, (_, i) => polyAt(i).toArray() as Vec3);
const part = (a: number, b: number): Vec3[] => Array.from({ length: 7 }, (_, i) => polyAt(a + ((b - a) * i) / 6).toArray() as Vec3);

/** each ribosome's chain: leaving its large subunit upward, coiling (drawn as long as it is made) */
const CHAIN_PTS: Vec3[][] = Array.from({ length: N_RIBO }, (_, r) => {
  const g = rng(5100 + r);
  const side = (r % 2 ? 1 : -1) * 0.5;
  return Array.from({ length: 40 }, (_, i): Vec3 => {
    const s = i * 0.33;
    return [side * s * 0.3 + 0.5 * Math.sin(s * 1.3 + g() * 0.2 + r), 1.6 + s, 0.6 * Math.cos(s * 1.1 + r) - 0.15 * s];
  });
});
const DRIFT = CHAIN_PTS.map((_, r) => new THREE.Vector3(r % 2 ? 0.4 : -0.4, 1, 0.3).normalize());

const T = { a: new THREE.Vector3(), b: new THREE.Vector3() };

/** β-globin's 148 codons (146 amino acids + Met + stop) from the start codon to the stop codon, one in two toned */
const N_GENE_CODONS = 148;
const D_CODON = (X_STOP - X_START) / (N_GENE_CODONS - 1);
const codonX = (n: number) => X_START + (n - 1) * D_CODON;
const NUMBERED = [1, 25, 50, 75, 100, 125, 148];

/** a sleeve over the coding part of the mRNA, striped codon by codon */
function codonSleeve(): THREE.TubeGeometry {
  const a = X_START - D_CODON / 2;
  const b = X_STOP + D_CODON / 2;
  const pts = Array.from({ length: 40 }, (_, i) => polyAt(a + ((b - a) * i) / 39));
  const per = 4;
  const segs = N_GENE_CODONS * per;
  const radial = 8;
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), segs, 0.34, radial, false);
  const col = new Float32Array(g.attributes.position.count * 3);
  const tones = CODON_TONES.map((c) => new THREE.Color(c));
  for (let v = 0; v < g.attributes.position.count; v++) {
    const seg = Math.floor(v / (radial + 1));
    const codon = Math.min(Math.floor(seg / per), N_GENE_CODONS - 1);
    // a thin dark line between codons
    const edge = seg % per === 0 && seg > 0;
    const c = tones[codon % 2];
    const k = edge ? 0.45 : 1;
    col.set([c.r * k, c.g * k, c.b * k], v * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

/** ribosome r: where it is on the mRNA, how far its subunits are (coming, together, gone) */
function riboState(r: number, t: number) {
  const tr = riboTime(r, t);
  const x = X_START + (X_STOP - X_START) * riboProgress(tr);
  return {
    tr,
    x,
    small: ramp(tr, T_SMALL[0], T_SMALL[1]),
    large: ramp(tr, T_LARGE[0], T_LARGE[1]),
    split: ramp(tr, T_SPLIT[0], T_SPLIT[1]),
    seen: ramp(tr, T_SMALL[0] - 4, T_SMALL[0] - 2),
    made: riboProgress(tr),
  };
}

export function PolysomeScene() {
  const mrna = useMemo(() => tubeGeometry("poly-mrna", PTS, 0.32, 8, 3), []);
  const start = useMemo(() => tubeGeometry("poly-start", part(X_START - 0.6, X_START + 0.6), 0.75, 12, 3), []);
  const stop = useMemo(() => tubeGeometry("poly-stop", part(X_STOP - 0.6, X_STOP + 0.6), 0.75, 12, 3), []);
  const startMat = useMemo(() => glowMaterial({ color: RIBO_COLORS.start, power: 1.2, strength: 1, base: 0.25 }), []);
  const stopMat = useMemo(() => glowMaterial({ color: RIBO_COLORS.stop, power: 1.2, strength: 1, base: 0.25 }), []);
  const sleeve = useMemo(() => codonSleeve(), []);
  const numbers = useMemo(() => NUMBERED.map((n) => ({ n, m: textMaterial(String(n), "#a1a1a6", 48), at: polyAt(codonX(n)).add(new THREE.Vector3(0, -1.15, 0.2)).toArray() as Vec3 })), []);
  const five = useMemo(() => textMaterial("5′", C.mrna), []);
  const three = useMemo(() => textMaterial("3′", C.mrna), []);
  return (
    <group>
      <Pick id="mrna">
        <mesh geometry={mrna}>
          <meshStandardMaterial color={C.mrna} roughness={0.4} emissive="#5a3000" />
        </mesh>
        <mesh geometry={sleeve}>
          <meshStandardMaterial vertexColors roughness={0.4} emissive="#3a2000" />
        </mesh>
      </Pick>
      <Pick id="startcodon">
        <mesh geometry={start} material={startMat} />
      </Pick>
      <Pick id="stopcodon">
        <mesh geometry={stop} material={stopMat} />
      </Pick>
      {numbers.map((x) => (
        <sprite key={x.n} position={x.at} material={x.m} scale={[0.7 * (x.m.userData.aspect as number), 0.7, 1]} />
      ))}
      <sprite position={polyAt(-1.6).toArray() as Vec3} material={five} scale={[1.6 * (five.userData.aspect as number), 1.6, 1]} />
      <sprite position={polyAt(L_MRNA + 1.6).toArray() as Vec3} material={three} scale={[1.6 * (three.userData.aspect as number), 1.6, 1]} />
      <Pick id="ribosome">
        <Ribosomes />
      </Pick>
      <Pick id="chain">
        <Chains />
      </Pick>
      <Pick id="protein">
        <Proteins />
      </Pick>

      <Label id="mrna" at={polyAt(58).add(T.a.set(0, 0.4, 0)).toArray() as Vec3} />
      <Label id="startcodon" at={polyAt(X_START).add(T.a.set(0, -0.2, 0.9)).toArray() as Vec3} />
      <Label id="stopcodon" at={polyAt(X_STOP).add(T.a.set(0, -0.2, 0.9)).toArray() as Vec3} />
      <MovingLabel id="ribosome" where={(t, out) => riboPos(1, t, out).add(T.a.set(0, 3.4, 0))} />
      <MovingLabel
        id="chain"
        where={(t, out) => {
          const s = riboState(0, t);
          if (s.made < 0.25 || s.tr > T_RELEASE[0]) return out.set(1e4, 0, 0);
          return chainTip(0, t, out);
        }}
      />
      <MovingLabel id="protein" where={(t, out) => (riboTime(0, t) < T_FOLD[0] ? out.set(1e4, 0, 0) : chainTip(0, t, out).add(T.a.set(0, 2.2, 0)))} />
    </group>
  );
}

function riboPos(r: number, t: number, out: THREE.Vector3) {
  return polyAt(riboState(r, t).x, out).add(T.b.set(0, 0.62 * S, 0));
}

function chainTip(r: number, t: number, out: THREE.Vector3) {
  const s = riboState(r, t);
  const pts = CHAIN_PTS[r];
  const i = Math.max(0, Math.floor(s.made * (pts.length - 1)));
  riboAnchor(r, t, out);
  return out.add(T.b.set(...pts[i]));
}

/** where ribosome r's chain hangs from: its ribosome, then (set free) drifting up */
function riboAnchor(r: number, t: number, out: THREE.Vector3) {
  const s = riboState(r, t);
  const freed = Math.max(0, s.tr - T_RELEASE[0]);
  if (freed > 0) {
    // stays where it was let go, drifting away
    const xEnd = X_STOP;
    polyAt(xEnd, out).add(T.b.set(0, 0.62 * S, 0));
    return out.addScaledVector(DRIFT[r], freed * 0.45);
  }
  return riboPos(r, t, out);
}

function Ribosomes() {
  const g = ribosomeGeometry();
  const m = useMemo(() => riboMaterials(), []);
  const large = useRef<(THREE.Mesh | null)[]>([]);
  const small = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => {
    const t = clock.get().t;
    for (let r = 0; r < N_RIBO; r++) {
      const s = riboState(r, t);
      const L = large.current[r];
      const Sm = small.current[r];
      const at = riboPos(r, t, T.a);
      if (Sm) {
        Sm.visible = s.seen > 0.01 && s.split < 1;
        Sm.position.copy(at).add(T.b.set(-3, -9, 4).multiplyScalar(1 - smooth(s.small))).add(T.b.set(0, -6, 3).multiplyScalar(smooth(s.split)));
        Sm.scale.setScalar(S * Math.max(0.001, s.seen * (1 - s.split)));
      }
      if (L) {
        L.visible = s.seen > 0.01 && s.split < 1;
        L.position.copy(at).add(T.b.set(3, 9, -4).multiplyScalar(1 - smooth(s.large))).add(T.b.set(0, 8, -3).multiplyScalar(smooth(s.split)));
        L.scale.setScalar(S * Math.max(0.001, s.seen * (1 - s.split)));
      }
    }
  });
  return (
    <group>
      {Array.from({ length: N_RIBO }, (_, r) => (
        <group key={r}>
          <mesh ref={(x) => void (large.current[r] = x)} geometry={g.large} material={m.large} visible={false} />
          <mesh ref={(x) => void (small.current[r] = x)} geometry={g.small} material={m.small} visible={false} />
        </group>
      ))}
    </group>
  );
}

function Chains() {
  const tubes = useMemo(() => CHAIN_PTS.map((p, r) => tubeGeometry(`poly-chain${r}`, p, 0.22, 6, 3)), []);
  const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame(() => {
    const t = clock.get().t;
    tubes.forEach((g, r) => {
      const grp = refs.current[r];
      if (!grp) return;
      const s = riboState(r, t);
      const fold = ramp(s.tr, T_FOLD[0], T_FOLD[0] + 6);
      grp.visible = s.made > 0.01 && fold < 1;
      riboAnchor(r, t, grp.position);
      grp.scale.setScalar(1 - 0.85 * smooth(fold));
      const per = g.index!.count / g.parameters.tubularSegments;
      g.setDrawRange(0, Math.floor(g.parameters.tubularSegments * s.made) * per);
    });
  });
  return (
    <group>
      {tubes.map((g, r) => (
        <group key={r} ref={(x) => void (refs.current[r] = x)} visible={false}>
          <mesh geometry={g}>
            <meshStandardMaterial color={C.aa} roughness={0.4} emissive="#0b4a1c" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** each chain, once set free, folds into its protein */
function Proteins() {
  const g = useMemo(() => new THREE.IcosahedronGeometry(1.9, 2), []);
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => {
    const t = clock.get().t;
    for (let r = 0; r < N_RIBO; r++) {
      const m = refs.current[r];
      if (!m) continue;
      const s = riboState(r, t);
      const k = smooth(ramp(s.tr, T_FOLD[0] + 2, T_FOLD[0] + 7));
      m.visible = k > 0.01;
      chainTip(r, t, m.position);
      m.position.lerp(riboAnchor(r, t, T.a).add(T.b.set(0, 3.5, 0)), 0.6);
      m.scale.setScalar(Math.max(0.001, k));
    }
  });
  return (
    <group>
      {Array.from({ length: N_RIBO }, (_, r) => (
        <mesh key={r} ref={(x) => void (refs.current[r] = x)} geometry={g} visible={false}>
          <meshStandardMaterial color={C.protein} roughness={0.5} emissive="#3a0614" />
        </mesh>
      ))}
    </group>
  );
}

export const POLY_ANCHOR: Vec3 = [X_START + 4, 2, 0];
