"use client";
// Structure and function of proteins — sickle cell, the molecules (units: nm; each hemoglobin drawn as its four chains,
// two α, two β). In a healthy person's red cell, hemoglobin A gives up its oxygen and the molecules stay apart. In a sick
// person's, hemoglobin S has a valine at 6 of each β chain: a small non-polar patch at its surface; once the oxygen is
// gone, that patch sticks into a pocket of the next molecule, and the molecules line up into long stiff fibres.

import { useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import * as THREE from "three";
import { clock, useAfter } from "../../core/clock";
import type { Tx, Vec3 } from "../../core/lesson";
import { lerp, ramp } from "../../core/math";
import { tx, useLang } from "../../i18n";
import { Instances, MovingLabel, Pen, textMaterial } from "../../view3d/inst";
import { Pick } from "../../view3d/Pick";
import { CHAIN_COLORS } from "./proteins";
import { T_DEOXY, T_POLYMER } from "./timing";

export const PATCH_COLOR = "#ffd60a";
export const FIBRE_COLOR = "#ff9f0a";

/** the four chains of a molecule around its middle (α1, α2, β1, β2) */
const SUB: { p: Vec3; c: string; beta: boolean }[] = [
  { p: [-1.3, 1.2, 0.6], c: CHAIN_COLORS.a1, beta: false },
  { p: [1.3, -1.2, 0.6], c: CHAIN_COLORS.a2, beta: false },
  { p: [1.3, 1.2, -0.6], c: CHAIN_COLORS.b1, beta: true },
  { p: [-1.3, -1.2, -0.6], c: CHAIN_COLORS.b2, beta: true },
];
const N_A = 10;
const N_S = 12;
/** a scatter the same every time */
const rnd = (i: number, k: number) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** HbA: apart from one another (a loose grid, shaken a little) */
const FREE_A: Vec3[] = Array.from({ length: N_A }, (_, i) => [-35 + (i % 4) * 9.5 + (rnd(i, 1) - 0.5) * 3, 9 - Math.floor(i / 4) * 10 + (rnd(i, 2) - 0.5) * 3, -4 + rnd(i, 3) * 8]);
const FREE_S: Vec3[] = Array.from({ length: N_S }, (_, i) => [6 + rnd(i, 4) * 30, -11 + rnd(i, 5) * 22, -6 + rnd(i, 6) * 12]);
/** the fibre: molecules two by two along a twisted double row */
const FIBRE: Vec3[] = Array.from({ length: N_S }, (_, j) => {
  const a = (j >> 1) * 0.55 + (j & 1) * Math.PI;
  return [8 + (j >> 1) * 5.2, 3.1 * Math.cos(a), 3.1 * Math.sin(a)];
});

const chainsA = new Pen(null);
const chainsS = new Pen(null);
const patches = new Pen(null);
const o2 = new Pen(null);
const links = new Pen(null);
const M = new THREE.Vector3();
const P = new THREE.Vector3();
const E = new THREE.Euler();
const Q = new THREE.Quaternion();

/** one molecule at m, turned by its index; S: with its valine patches */
function molecule(m: THREE.Vector3, i: number, sickle: boolean, oxy: number, t: number) {
  Q.setFromEuler(E.set(i * 0.7, i * 1.3, i * 0.4));
  for (const s of SUB) {
    P.set(...s.p).applyQuaternion(Q).add(m);
    (sickle ? chainsS : chainsA).ball(P, 1.75, s.c);
    if (s.beta && sickle) {
      P.set(s.p[0] * 1.75, s.p[1] * 1.75, s.p[2] * 1.75).applyQuaternion(Q).add(m);
      patches.ball(P, 0.6, PATCH_COLOR);
    }
  }
  // oxygen: a molecule held, then let go (up and away)
  if (oxy > 0.02) {
    const gone = 1 - oxy;
    P.set(0, 3.4 + gone * 14, 1.5).applyQuaternion(Q.identity()).add(m);
    P.x += Math.sin(t + i) * gone * 3;
    o2.ball(P, 0.55 * Math.min(1, oxy * 3), "#ff453a");
    P.x += 0.9;
    o2.ball(P, 0.55 * Math.min(1, oxy * 3), "#ff453a");
  }
}

/** where HbS molecule i is at time t (out), and how far it has joined the fibre (each one in turn) */
function sAt(i: number, t: number, out: THREE.Vector3): number {
  const k = ramp(t, T_POLYMER[0], T_POLYMER[1]);
  const ki = ramp(k, i / N_S / 1.6, i / N_S / 1.6 + 0.4);
  const f = FREE_S[i];
  const g = FIBRE[i];
  const drift = 1 - ki;
  out.set(lerp(f[0], g[0], ki) + Math.sin(t * 0.4 + i) * 1.2 * drift, lerp(f[1], g[1], ki) + Math.cos(t * 0.33 + i) * 1.2 * drift, lerp(f[2], g[2], ki));
  return ki;
}

export function FibresScene() {
  useFrame(() => {
    const t = clock.get().t;
    const oxy = 1 - ramp(t, T_DEOXY[0], T_DEOXY[1]);
    for (let i = 0; i < N_A; i++) {
      const f = FREE_A[i];
      M.set(f[0] + Math.sin(t * 0.4 + i) * 1.2, f[1] + Math.cos(t * 0.33 + i * 2) * 1.2, f[2]);
      molecule(M, i, false, oxy, t);
    }
    for (let i = 0; i < N_S; i++) {
      const ki = sAt(i, t, M);
      molecule(M, i + 20, true, oxy, t);
      // stuck to the one before: a valine patch in the next one's pocket
      if (i >= 2 && ki > 0.95) {
        const prev = FIBRE[i - 2];
        links.stick(P.set(...prev), M, 0.35, PATCH_COLOR);
      }
    }
    chainsA.done();
    chainsS.done();
    patches.done();
    o2.done();
    links.done();
  });
  return (
    <group>
      <Pick id="hba">
        <Instances kind="ball" max={N_A * 4} pen={chainsA} emissive={0.15} />
      </Pick>
      <Pick id="hbs">
        <Instances kind="ball" max={N_S * 4} pen={chainsS} emissive={0.15} />
      </Pick>
      <Pick id="patch">
        <Instances kind="ball" max={N_S * 2} pen={patches} emissive={0.5} />
      </Pick>
      <Pick id="oxygen">
        <Instances kind="ball" max={(N_A + N_S) * 2} pen={o2} emissive={0.3} />
      </Pick>
      <Pick id="fibre">
        <Instances kind="stick" max={N_S} pen={links} emissive={0.5} />
      </Pick>
      <Titles />
      <FibreLabels />
    </group>
  );
}

const W: Record<string, Tx> = {
  a: { en: "Healthy person: hemoglobin A", fr: "Personne saine : hémoglobine A", ar: "شخص سليم: الهيموغلوبين A" },
  s: { en: "Sick person: hemoglobin S", fr: "Personne malade : hémoglobine S", ar: "شخص مريض: الهيموغلوبين S" },
};

function Word({ at, text, color, h }: { at: Vec3; text: string; color: string; h: number }) {
  const m = useMemo(() => textMaterial(text, color, 56), [text, color]);
  return <sprite position={at} material={m} scale={[h * (m.userData.aspect as number), h, 1]} renderOrder={6} />;
}

function Titles() {
  const lang = useLang();
  return (
    <group>
      <Word at={[-22, 17, 0]} text={tx(W.a, lang)} color="#30d158" h={2.2} />
      <Word at={[22, 17, 0]} text={tx(W.s, lang)} color="#ff9f0a" h={2.2} />
      <mesh position={[0, 0, -2]}>
        <planeGeometry args={[0.15, 34]} />
        <meshBasicMaterial color="#3a3a3c" />
      </mesh>
    </group>
  );
}

const LIFT = new THREE.Vector3(0, 3, 0);
function FibreLabels() {
  const lined = useAfter(T_POLYMER[1]);
  const started = useAfter(T_DEOXY[0]);
  const gone = useAfter(T_DEOXY[1]);
  return (
    <group>
      <MovingLabel id="hba" where={(t, out) => out.set(FREE_A[0][0] + Math.sin(t * 0.4) * 1.2, FREE_A[0][1] + 2.6, FREE_A[0][2])} />
      <MovingLabel id="oxygen" visible={!started || !gone} where={(t, out) => out.set(FREE_A[1][0], FREE_A[1][1] + 4.5 + ramp(t, T_DEOXY[0], T_DEOXY[1]) * 14, FREE_A[1][2])} />
      <MovingLabel id="fibre" visible={lined} where={(_t, out) => out.set(FIBRE[6][0], FIBRE[6][1] + 4.5, FIBRE[6][2])} />
      <MovingLabel id="hbs" where={(t, out) => {
          sAt(0, t, out);
          return out.add(LIFT);
        }} />
      <MovingLabel id="patch" visible={!lined} where={(t, out) => {
          sAt(3, t, out);
          return out.add(LIFT);
        }} />
    </group>
  );
}
