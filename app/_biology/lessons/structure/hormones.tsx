"use client";
// Structure and function of proteins — insulin and glucagon (units: Å, stylised): two hormones of the pancreas with two
// different sequences, so two different shapes. Insulin (β cells): 51 amino acids in two chains held by disulfide
// bridges, a compact globule; glucagon (α cells): one chain of 29, mostly an α helix, a rod. On a liver cell each one
// fits only its own receptor (complementary shapes): insulin lowers the blood sugar, glucagon raises it.

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { clock, useAfter } from "../../core/clock";
import type { Tx, Vec3 } from "../../core/lesson";
import { lerp, ramp } from "../../core/math";
import { tx, useLang } from "../../i18n";
import { Instances, MovingLabel, Pen, textMaterial } from "../../view3d/inst";
import { Pick } from "../../view3d/Pick";
import { INS_A, INS_B, SS_COLOR } from "./proteins";
import { AA1, GLUCAGON, INSULIN_A, INSULIN_B, KIND_COLOR, kindOf } from "./seq";
import { T_DOCK, T_SIGNAL } from "./timing";

export const GLUCAGON_COLOR = "#5ee0c0";
export const INS_R_COLOR = "#64d2ff";
export const GLU_R_COLOR = "#ffb340";
export const MEMBRANE_COLOR = "#f5c26b";

const INS_X = -22;
const GLU_X = 26;
const START_Y = 12;
const MEM_Y = -16;
/** where each hormone sits once fitted in its receptor */
const INS_DOCK_Y = -4.2;
const GLU_DOCK_Y = -8.4;

/** a chain wound on a ball (insulin's two chains, one between the other's turns) */
function onBall(n: number, R: number, phase: number): Vec3[] {
  return Array.from({ length: n }, (_, i) => {
    const u = i / (n - 1);
    const th = 0.45 + 2.25 * u;
    const ph = phase + 5.2 * u * Math.PI;
    return [R * Math.sin(th) * Math.cos(ph), R * Math.cos(th), R * Math.sin(th) * Math.sin(ph)];
  });
}
const INS_A_PTS = onBall(INSULIN_A.length, 5.6, 0);
const INS_B_PTS = onBall(INSULIN_B.length, 6.4, Math.PI * 0.85);
/** glucagon: a short loose start, then an α helix along x */
const GLU_PTS: Vec3[] = [...GLUCAGON].map((_, i): Vec3 => {
  if (i < 5) return [-17.5 - (5 - i) * 2.6, 0.6 * Math.sin(i), 0];
  const a = ((i - 5) * 100 * Math.PI) / 180;
  return [-16 + (i - 5) * 1.5, 2.3 * Math.cos(a), 2.3 * Math.sin(a)];
});
// centred on its groove
const GLU_MID = (GLU_PTS[0][0] + GLU_PTS[GLU_PTS.length - 1][0]) / 2;
GLU_PTS.forEach((p) => (p[0] -= GLU_MID));
const BRIDGES: [Vec3, Vec3][] = [
  [INS_A_PTS[5], INS_A_PTS[10]],
  [INS_A_PTS[6], INS_B_PTS[6]],
  [INS_A_PTS[19], INS_B_PTS[18]],
];

/** where the hormones are at time t (they come down into their receptors) */
const dockAt = (t: number) => ramp(t, T_DOCK[0], T_DOCK[1]);
const insY = (t: number) => lerp(START_Y, INS_DOCK_Y, dockAt(t));
const gluY = (t: number) => lerp(START_Y, GLU_DOCK_Y, ramp(t, T_DOCK[0] + 0.6, T_DOCK[1]));

const insBeads = new Pen(null);
const insLinks = new Pen(null);
const ss = new Pen(null);
const gluBeads = new Pen(null);
const gluLinks = new Pen(null);
const V1 = new THREE.Vector3();
const V2 = new THREE.Vector3();

function chainOf(pts: Vec3[], seq: string, at: Vec3, beads: Pen, links: Pen, color: string) {
  pts.forEach((p, i) => {
    V1.set(at[0] + p[0], at[1] + p[1], at[2] + p[2]);
    beads.ball(V1, 1.05, KIND_COLOR[kindOf(AA1[seq[i]])]);
    if (i > 0) links.stick(V2.set(at[0] + pts[i - 1][0], at[1] + pts[i - 1][1], at[2] + pts[i - 1][2]), V1, 0.4, color);
  });
}

export function HormonesScene() {
  const insShell = useRef<THREE.Group>(null);
  const gluShell = useRef<THREE.Group>(null);
  useFrame(() => {
    const t = clock.get().t;
    const iy = insY(t);
    const gy = gluY(t);
    chainOf(INS_A_PTS, INSULIN_A, [INS_X, iy, 0], insBeads, insLinks, INS_A);
    chainOf(INS_B_PTS, INSULIN_B, [INS_X, iy, 0], insBeads, insLinks, INS_B);
    for (const [a, b] of BRIDGES) ss.stick(V1.set(INS_X + a[0], iy + a[1], a[2]), V2.set(INS_X + b[0], iy + b[1], b[2]), 0.35, SS_COLOR);
    chainOf(GLU_PTS, GLUCAGON, [GLU_X, gy, 0], gluBeads, gluLinks, GLUCAGON_COLOR);
    insBeads.done();
    insLinks.done();
    ss.done();
    gluBeads.done();
    gluLinks.done();
    if (insShell.current) insShell.current.position.y = iy;
    if (gluShell.current) gluShell.current.position.y = gy;
  });
  return (
    <group>
      <Pick id="insulin">
        <Instances kind="ball" max={51} pen={insBeads} emissive={0.2} />
        <Instances kind="stick" max={51} pen={insLinks} emissive={0.25} />
        <group ref={insShell} position={[INS_X, START_Y, 0]}>
          <mesh>
            <sphereGeometry args={[8.2, 32, 20]} />
            <meshStandardMaterial color={INS_A} transparent opacity={0.08} depthWrite={false} />
          </mesh>
        </group>
      </Pick>
      <Pick id="disulfide">
        <Instances kind="stick" max={3} pen={ss} emissive={0.5} />
      </Pick>
      <Pick id="glucagon">
        <Instances kind="ball" max={29} pen={gluBeads} emissive={0.2} />
        <Instances kind="stick" max={29} pen={gluLinks} emissive={0.25} />
        <group ref={gluShell} position={[GLU_X, START_Y, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[3.9, 42, 8, 24]} />
            <meshStandardMaterial color={GLUCAGON_COLOR} transparent opacity={0.08} depthWrite={false} />
          </mesh>
        </group>
      </Pick>
      <Membrane />
      <Receptors />
      <Words />
      <HormoneLabels />
    </group>
  );
}

const heads = new Pen(null);
const HV = new THREE.Vector3();
/** the liver cell's membrane: two rows of phospholipid heads */
function Membrane() {
  useFrame(() => {
    for (const side of [1, -1])
      for (let i = 0; i < 52; i++)
        for (const z of [-6, 0, 6]) {
          HV.set(-52 + i * 2.05, MEM_Y + side * 2.6, z + ((i % 2) - 0.5));
          heads.ball(HV, 1, MEMBRANE_COLOR);
        }
    heads.done();
  });
  return (
    <Pick id="livercell">
      <Instances kind="ball" max={52 * 6} pen={heads} emissive={0.12} />
      <mesh position={[0, MEM_Y, 0]}>
        <boxGeometry args={[106, 4, 16]} />
        <meshStandardMaterial color="#8a6a2a" transparent opacity={0.35} depthWrite={false} />
      </mesh>
    </Pick>
  );
}

/** the two receptors: a cup that fits insulin's globule, a groove that fits glucagon's rod; they light up once bound */
function Receptors() {
  const cup = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 20; i++) {
      const a = (i / 20) * (Math.PI * 0.55);
      pts.push(new THREE.Vector2(9.6 * Math.sin(a) + 0.01, -9.6 * Math.cos(a)));
    }
    for (let i = 20; i >= 0; i--) {
      const a = (i / 20) * (Math.PI * 0.55);
      pts.push(new THREE.Vector2(12 * Math.sin(a) + 0.01, -12 * Math.cos(a) - 0.6));
    }
    return new THREE.LatheGeometry(pts, 48);
  }, []);
  const insMat = useRef<THREE.MeshStandardMaterial>(null);
  const gluMat = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(() => {
    const k = ramp(clock.get().t, T_SIGNAL[0], T_SIGNAL[1]);
    if (insMat.current) insMat.current.emissiveIntensity = 0.1 + 0.9 * k;
    if (gluMat.current) gluMat.current.emissiveIntensity = 0.1 + 0.9 * k;
  });
  return (
    <group>
      <Pick id="insulinreceptor">
        <group position={[INS_X, INS_DOCK_Y, 0]}>
          <mesh geometry={cup}>
            <meshStandardMaterial ref={insMat} color={INS_R_COLOR} emissive={INS_R_COLOR} emissiveIntensity={0.1} roughness={0.4} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, MEM_Y - INS_DOCK_Y - 1, 0]}>
            <cylinderGeometry args={[1.6, 1.6, 12, 16]} />
            <meshStandardMaterial color={INS_R_COLOR} roughness={0.4} />
          </mesh>
        </group>
      </Pick>
      <Pick id="glucagonreceptor">
        <group position={[GLU_X, GLU_DOCK_Y, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            {/* the lower half of a pipe along x: a groove open upward */}
            <cylinderGeometry args={[4.6, 4.6, 46, 32, 1, true, Math.PI, Math.PI]} />
            <meshStandardMaterial ref={gluMat} color={GLU_R_COLOR} emissive={GLU_R_COLOR} emissiveIntensity={0.1} roughness={0.4} side={THREE.DoubleSide} />
          </mesh>
          {[-14, 14].map((x) => (
            <mesh key={x} position={[x, MEM_Y - GLU_DOCK_Y + 1.5, 0]}>
              <cylinderGeometry args={[1.4, 1.4, 12, 16]} />
              <meshStandardMaterial color={GLU_R_COLOR} roughness={0.4} />
            </mesh>
          ))}
        </group>
      </Pick>
    </group>
  );
}

const W: Record<string, Tx> = {
  insulin: { en: "Insulin: 51 amino acids, 2 chains", fr: "Insuline : 51 acides aminés, 2 chaînes", ar: "الأنسولين: 51 حمضا أمينيا، سلسلتان" },
  glucagon: { en: "Glucagon: 29 amino acids, 1 chain", fr: "Glucagon : 29 acides aminés, 1 chaîne", ar: "الغلوكاغون: 29 حمضا أمينيا، سلسلة واحدة" },
  down: { en: "Blood sugar ↓", fr: "Glycémie ↓", ar: "نسبة السكر في الدم ↓" },
  up: { en: "Blood sugar ↑", fr: "Glycémie ↑", ar: "نسبة السكر في الدم ↑" },
  cell: { en: "Liver cell", fr: "Cellule du foie", ar: "خلية كبدية" },
};

function Word({ at, text, color, h }: { at: Vec3; text: string; color: string; h: number }) {
  const m = useMemo(() => textMaterial(text, color, 56), [text, color]);
  return <sprite position={at} material={m} scale={[h * (m.userData.aspect as number), h, 1]} renderOrder={6} />;
}

function Words() {
  const lang = useLang();
  const signal = useAfter(T_SIGNAL[0] + 0.5);
  const docking = useAfter(T_DOCK[0]);
  return (
    <group>
      {!docking && <Word at={[INS_X, START_Y + 12, 0]} text={tx(W.insulin, lang)} color={INS_A} h={2.2} />}
      {!docking && <Word at={[GLU_X, START_Y + 12, 0]} text={tx(W.glucagon, lang)} color={GLUCAGON_COLOR} h={2.2} />}
      <Word at={[0, MEM_Y - 9, 0]} text={tx(W.cell, lang)} color="#a1a1a6" h={1.8} />
      {signal && <Word at={[INS_X, MEM_Y - 15, 0]} text={tx(W.down, lang)} color="#30d158" h={2.6} />}
      {signal && <Word at={[GLU_X, MEM_Y - 15, 0]} text={tx(W.up, lang)} color="#ff9f0a" h={2.6} />}
    </group>
  );
}

function HormoneLabels() {
  const docking = useAfter(T_DOCK[0]);
  return (
    <group>
      <MovingLabel id="insulin" visible={docking} where={(t, out) => out.set(INS_X - 6, insY(t) + 9, 0)} />
      <MovingLabel id="glucagon" visible={docking} where={(t, out) => out.set(GLU_X + 8, gluY(t) + 5, 0)} />
      <MovingLabel id="insulinreceptor" where={(_t, out) => out.set(INS_X + 13, INS_DOCK_Y - 3, 0)} />
      <MovingLabel id="glucagonreceptor" where={(_t, out) => out.set(GLU_X - 14, GLU_DOCK_Y - 3, 0)} />
    </group>
  );
}
