"use client";
// Structure and function of proteins — two proteins (units: Å). Hemoglobin: four chains, two α and two β, each folded
// round a heme where an oxygen molecule binds (its work: carrying oxygen); they come together (quaternary structure).
// Insulin: two chains, A (21 amino acids) and B (30), held by three disulfide bridges (S–S), drawn as in the course.

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { clock, useAfter } from "../../core/clock";
import type { Vec3 } from "../../core/lesson";
import { lerp, ramp } from "../../core/math";
import { Instances, Pen, textMaterial, TextPool, Texts } from "../../view3d/inst";
import { Label } from "../../view3d/Label";
import { Pick } from "../../view3d/Pick";
import { HEME_COLOR } from "./chain";
import { hemePocket, tertiary } from "./fold";
import { AA1, ALPHA, ALPHA_HELICES, BETA, BETA_HELICES, INSULIN_A, INSULIN_B, KIND_COLOR, kindOf } from "./seq";
import { assembledAt, o2At, T_ASSEMBLE, T_BRIDGES, T_QUATERNARY } from "./timing";

export const CHAIN_COLORS = { a1: "#ff6482", a2: "#ff9f0a", b1: "#5ac8fa", b2: "#7d7aff" } as const;
export const INS_A = "#ffd60a";
export const INS_B = "#64d2ff";
export const SS_COLOR = "#ffe08a";

const HB_AT: Vec3 = [-42, 0, 0];
const INS_AT: Vec3 = [12, 0, 0];
/** insulin drawn smaller than its Å (a flat diagram of its sequence, as in the course) so both fit */
const INS_SCALE = 0.72;

/** a folded chain as a tube along its α carbons */
function chainTube(seq: string, helices: [number, number][]) {
  const pts = tertiary(seq.length, helices).map((p) => new THREE.Vector3(...p));
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seq.length * 4, 1.1, 8, false);
}

/** the four chains: their colour, their place in the molecule (put together), their turn */
const SUBUNITS = [
  { id: "alphachain", key: "a1", alpha: true, at: [-15, 14, 7] as Vec3, rot: [0, 0, 0] as Vec3 },
  { id: "alphachain", key: "a2", alpha: true, at: [15, -14, 7] as Vec3, rot: [0, 0, Math.PI] as Vec3 },
  { id: "betachain", key: "b1", alpha: false, at: [15, 14, -7] as Vec3, rot: [0, Math.PI, 0] as Vec3 },
  { id: "betachain", key: "b2", alpha: false, at: [-15, -14, -7] as Vec3, rot: [Math.PI, 0, 0] as Vec3 },
] as const;

export function ProteinsScene() {
  return (
    <group>
      <group position={HB_AT}>
        <Hemoglobin />
      </group>
      <group position={INS_AT} scale={INS_SCALE}>
        <Insulin />
      </group>
    </group>
  );
}

function Hemoglobin() {
  const tubes = useMemo(() => ({ a: chainTube(ALPHA, ALPHA_HELICES), b: chainTube(BETA, BETA_HELICES) }), []);
  const pockets = useMemo(() => ({ a: hemePocket(ALPHA_HELICES), b: hemePocket(BETA_HELICES) }), []);
  const parts = useRef<(THREE.Group | null)[]>([]);
  const o2s = useRef<(THREE.Group | null)[]>([]);
  useFrame(() => {
    const t = clock.get().t;
    const k = assembledAt(t);
    const o = o2At(t);
    SUBUNITS.forEach((s, i) => {
      const g = parts.current[i];
      if (g) g.position.set(s.at[0] * lerp(1.5, 1, k), s.at[1] * lerp(1.5, 1, k), s.at[2] * lerp(1.5, 1, k));
      // oxygen: from outside onto the heme
      const m = o2s.current[i];
      if (m) {
        m.visible = o > 0.01;
        m.position.set(0, 0, 14 * (1 - o) + 1.2);
      }
    });
  });
  return (
    <group>
      {SUBUNITS.map((s, i) => (
        <group key={s.key} ref={(g) => void (parts.current[i] = g)} position={s.at} rotation={s.rot}>
          <Pick id={s.id}>
            <mesh geometry={s.alpha ? tubes.a : tubes.b}>
              <meshStandardMaterial color={CHAIN_COLORS[s.key]} roughness={0.4} emissive={CHAIN_COLORS[s.key]} emissiveIntensity={0.12} />
            </mesh>
          </Pick>
          <group position={s.alpha ? pockets.a : pockets.b}>
            <Pick id="heme">
              <mesh rotation={[Math.PI / 2, 0, 0.4]}>
                <cylinderGeometry args={[3.2, 3.2, 0.7, 6]} />
                <meshStandardMaterial color={HEME_COLOR} roughness={0.4} emissive="#4a0a08" />
              </mesh>
            </Pick>
            <group ref={(g) => void (o2s.current[i] = g)}>
              <Pick id="oxygen">
                {[-0.65, 0.65].map((x) => (
                  <mesh key={x} position={[x, 0, 0]}>
                    <sphereGeometry args={[0.9, 16, 12]} />
                    <meshStandardMaterial color="#ff453a" roughness={0.3} emissive="#5a0a08" />
                  </mesh>
                ))}
              </Pick>
            </group>
          </group>
        </group>
      ))}
      <HbLabels />
    </group>
  );
}

function HbLabels() {
  const started = useAfter(T_ASSEMBLE[0]);
  const ended = useAfter(T_ASSEMBLE[1]);
  const apart = started && !ended;
  return (
    <group>
      <Label id="hemoglobin" at={[0, 36, 0]} visible={!apart} />
      <Label id="alphachain" at={[-22, 22, 10]} />
      <Label id="betachain" at={[22, 22, -10]} />
      <Label id="heme" at={[-6, -4, 22]} />
      <Label id="oxygen" at={[-18, -10, 18]} />
    </group>
  );
}

// ── insulin, laid out as in the course: A on top with its loop (A6–A11), B under it, bridges A7–B7 and A20–B19 ──

const SP = 3.2;
/** chain A: from A1 at the left; A7 over B7, a loop up from A7 to A11 coming back by A6, then over to A20 above B19 */
const A_PTS: Vec3[] = (() => {
  const out: Vec3[] = [];
  for (let i = 1; i <= 7; i++) out.push([-6 + (i - 7) * SP, 6, 0]);
  out.push([-4.4, 9.5, 0.5], [-5.6, 13, 0.8], [-9.6, 13, 0.6], [-11.2, 9.3, 0.3]);
  const a12: Vec3 = [-8.5, 15.5, 0];
  const a20: Vec3 = [-24 + 18 * SP, 6, 0];
  for (let i = 12; i <= 19; i++) {
    const u = (i - 12) / 7;
    out.push([a12[0] + (a20[0] - 4 - a12[0]) * u, 16 + Math.sin(u * Math.PI) * 2, 0]);
  }
  out.push(a20, [a20[0] + SP, 5, 0]);
  return out;
})();
const B_PTS: Vec3[] = Array.from({ length: 30 }, (_, i): Vec3 => [-24 + i * SP, -6 + 0.6 * Math.sin(i * 0.9), 0.5 * Math.cos(i * 0.7)]);
const nameOf = (c: string) => AA1[c];
const insTexts = new Texts();
const insBeads = new Pen(null);
const insLinks = new Pen(null);
const ss = new Pen(null);
const V1 = new THREE.Vector3();
const V2 = new THREE.Vector3();
const BRIDGES: [Vec3, Vec3][] = [
  [A_PTS[5], A_PTS[10]],
  [A_PTS[6], B_PTS[6]],
  [A_PTS[19], B_PTS[18]],
];

function Insulin() {
  useFrame(({ camera }) => {
    const t = clock.get().t;
    insTexts.toward.copy(camera.position).normalize();
    for (const [pts, seq, col] of [
      [A_PTS, INSULIN_A, INS_A],
      [B_PTS, INSULIN_B, INS_B],
    ] as const) {
      pts.forEach((p, i) => {
        V1.set(...p);
        insBeads.ball(V1, 1.25, KIND_COLOR[kindOf(nameOf(seq[i]))]);
        insTexts.put(nameOf(seq[i]), V1, 1.1, "#ffffff", 1.4);
        if (i > 0) insLinks.stick(V2.set(...pts[i - 1]), V1, 0.45, col);
      });
    }
    // the disulfide bridges (shown again during the quaternary structure)
    const k = t < T_QUATERNARY ? 1 : ramp(t, T_BRIDGES[0], T_BRIDGES[1]);
    if (k > 0.01) for (const [a, b] of BRIDGES) ss.stick(V1.set(...a), V2.set(...b), 0.5 * k, SS_COLOR);
    insBeads.done();
    insLinks.done();
    ss.done();
    insTexts.done();
  });
  const sMat = useMemo(() => textMaterial("S–S", SS_COLOR, 56), []);
  // the bridges' marks: shown with the bridges (which are drawn again during the quaternary structure)
  const quaternary = useAfter(T_QUATERNARY);
  const bridged = useAfter(T_BRIDGES[0] + 1);
  const marks = !quaternary || bridged;
  return (
    <group>
      <Pick id="insulin">
        <Instances kind="ball" max={51} pen={insBeads} emissive={0.2} />
        <Instances kind="stick" max={51} pen={insLinks} emissive={0.25} />
      </Pick>
      <Pick id="disulfide">
        <Instances kind="stick" max={3} pen={ss} emissive={0.5} />
      </Pick>
      <TextPool max={51} pool={insTexts} />
      {marks &&
        BRIDGES.map(([a, b], i) => (
          <sprite key={i} material={sMat} position={[(a[0] + b[0]) / 2 + 2.2, (a[1] + b[1]) / 2, 1]} scale={[1.6 * (sMat.userData.aspect as number), 1.6, 1]} />
        ))}
      <Label id="insulinA" at={[A_PTS[0][0], A_PTS[0][1] + 2, 0]} />
      <Label id="insulinB" at={[B_PTS[0][0], B_PTS[0][1] - 4.5, 0]} />
      <Label id="insulin" at={[8, 22, 0]} />
      <Label id="disulfide" at={[A_PTS[6][0], 0, 1]} />
    </group>
  );
}
