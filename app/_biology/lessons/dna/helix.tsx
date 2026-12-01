"use client";
// The structural unity of DNA — the double helix (units: Å), Watson and Crick's model. Two chains of nucleotides
// (deoxyribose and phosphate along the outside, the bases inside), facing each other in opposite directions (5′→3′ and
// 3′→5′), held by their bases: A with T (2 hydrogen bonds), G with C (3). First laid flat as a ladder, then twisted:
// a turn every 10 pairs (3.4 nm), 2 nm across, 0.34 nm from one pair to the next.

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { clock, useAfter } from "../../core/clock";
import type { Vec3 } from "../../core/lesson";
import { ramp } from "../../core/math";
import { Instances, Pen, textMaterial } from "../../view3d/inst";
import { Label } from "../../view3d/Label";
import { Pick } from "../../view3d/Pick";
import { BASE_COLOR } from "../proteins/bubble";
import { PHOSPHATE_COLOR, SUGAR_COLOR } from "./analysis";
import { useView, view } from "../../core/view";
import { type Calc, calc, MAX_DRAWN, sequence, useCalc } from "./calc";
import { STRAND1, STRAND2, T_LADDER, T_TWIST } from "./timing";

type B = "A" | "T" | "G" | "C";

/** the strands drawn: the lesson's piece, or (while the calculations window is open) one with the make-up typed in */
let seqFor: Calc | null = null;
let seqMemo = { s1: STRAND1, s2: STRAND2 };
function strands(calcOn: boolean, c: Calc) {
  if (!calcOn) return { s1: STRAND1, s2: STRAND2 };
  if (seqFor !== c) {
    seqFor = c;
    seqMemo = sequence(c);
  }
  return seqMemo;
}
const calcOpen = (shut: string[]) => !shut.includes("calc");
/** Å: the backbone's distance from the axis, the rise per pair, the turn per pair */
const R = 10;
const RISE = 3.4;
const TURN = (36 * Math.PI) / 180;
/** how far round the axis the second chain's sugar is from the first's (the grooves) */
const OFF = 2.45;
const yOf = (i: number, n: number) => (i - (n - 1) / 2) * RISE;
const purine = (b: string) => b === "A" || b === "G";
const MAX = Math.max(MAX_DRAWN, STRAND1.length);
export const STRAND_COLORS = ["#ff9f0a", "#5ac8fa"] as const;

/** how twisted (0 a flat ladder … 1 the helix) and how much shown, at time t (before the phase: the finished helix) */
export const twistAt = (t: number) => (t < T_LADDER[0] ? 1 : ramp(t, T_TWIST[0], T_TWIST[1]));
const shownAt = (t: number) => (t < T_LADDER[0] ? 1 : ramp(t, T_LADDER[0], T_LADDER[1]));

/** pair i (of n) — its two sugars at twist k */
function sugars(i: number, n: number, k: number, a: THREE.Vector3, b: THREE.Vector3) {
  const th = k * i * TURN;
  const off = Math.PI + k * (OFF - Math.PI);
  const y = yOf(i, n);
  a.set(R * Math.cos(th + Math.PI), y, R * Math.sin(th + Math.PI));
  b.set(R * Math.cos(th + Math.PI + off), y, R * Math.sin(th + Math.PI + off));
}

const pSugar = new Pen(null);
const pPhos = new Pen(null);
const pBack = new Pen(null);
const pBase = new Pen(null);
const pBond = new Pen(null);
const V = { a: new THREE.Vector3(), b: new THREE.Vector3(), pa: new THREE.Vector3(), pb: new THREE.Vector3(), d: new THREE.Vector3(), c: new THREE.Vector3(), m: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) };
const Q = new THREE.Quaternion();
const X = new THREE.Vector3(1, 0, 0);

export function HelixScene() {
  useFrame(() => {
    const t = clock.get().t;
    const k = twistAt(t);
    const s = shownAt(t);
    const { a, b, pa, pb, d, c, m, up } = V;
    const { s1: STR1, s2: STR2 } = strands(calcOpen(view.get().panelsShut), calc.get());
    const PAIRS = STR1.length;
    for (let i = 0; i < PAIRS; i++) {
      sugars(i, PAIRS, k, a, b);
      pSugar.ball(a, 1.1 * s, SUGAR_COLOR);
      pSugar.ball(b, 1.1 * s, SUGAR_COLOR);
      // the bases along the line between the two sugars, a gap in the middle for the hydrogen bonds
      d.subVectors(b, a);
      const L = d.length() - 2.4;
      d.normalize();
      Q.setFromUnitVectors(X, d);
      const b1 = STR1[i] as B;
      const b2 = STR2[i] as B;
      const gap = 1.6;
      const l1 = (L - gap) * (purine(b1) ? 0.56 : 0.44);
      const l2 = L - gap - l1;
      c.copy(a).addScaledVector(d, 1.2 + l1 / 2);
      pBase.box(c, l1 * s, 1.0 * s, 2.2 * s, BASE_COLOR[b1], Q);
      c.copy(b).addScaledVector(d, -1.2 - l2 / 2);
      pBase.box(c, l2 * s, 1.0 * s, 2.2 * s, BASE_COLOR[b2], Q);
      // the hydrogen bonds: 2 between A and T, 3 between G and C
      const n = b1 === "G" || b1 === "C" ? 3 : 2;
      m.copy(a).addScaledVector(d, 1.2 + l1);
      for (let h = 0; h < n; h++) {
        const off = (h - (n - 1) / 2) * 0.7;
        pa.copy(m).addScaledVector(up, off * 0.6);
        pa.z += off * 0.4;
        pb.copy(pa).addScaledVector(d, gap);
        pBond.stick(pa, pb, 0.12 * s, "#f2f2f7");
      }
      // along each chain: sugar – phosphate – next sugar
      if (i < PAIRS - 1) {
        sugars(i + 1, PAIRS, k, pa, pb);
        for (const [s0, s1, col] of [
          [a, pa, STRAND_COLORS[0]],
          [b, pb, STRAND_COLORS[1]],
        ] as const) {
          c.addVectors(s0, s1).multiplyScalar(0.5);
          // the phosphate a little outside the line between the sugars
          c.x *= 1.08;
          c.z *= 1.08;
          pPhos.ball(c, 0.85 * s, PHOSPHATE_COLOR);
          pBack.stick(s0, c, 0.45 * s, col);
          pBack.stick(c, s1, 0.45 * s, col);
        }
      }
    }
    pSugar.done();
    pPhos.done();
    pBack.done();
    pBase.done();
    pBond.done();
  });
  return (
    <group>
      <Pick id="deoxyribose">
        <Instances kind="ball" max={MAX * 2} pen={pSugar} emissive={0.15} />
      </Pick>
      <Pick id="phosphate">
        <Instances kind="ball" max={MAX * 2} pen={pPhos} emissive={0.15} />
      </Pick>
      <Pick id="strand">
        <Instances kind="stick" max={MAX * 4} pen={pBack} emissive={0.2} />
      </Pick>
      <Pick id="pair">
        <Instances kind="box" max={MAX * 2} pen={pBase} emissive={0.18} />
      </Pick>
      <Pick id="hbond">
        <Instances kind="stick" max={MAX * 3} pen={pBond} emissive={0.4} />
      </Pick>
      <Marks />
    </group>
  );
}

/** the ends (5′, 3′), the sizes, and the labels once the helix is twisted */
function Marks() {
  const twisted = useAfter(T_TWIST[1]);
  const ladder = useAfter(T_LADDER[1]);
  const before = !useAfter(T_LADDER[0]);
  const done = twisted || before;
  const shut = useView((v) => v.panelsShut);
  const c = useCalc();
  const PAIRS = strands(calcOpen(shut), c).s1.length;
  // drawn longer than 12 pairs: the camera backs off to keep it all in view (and comes back for 12)
  useEffect(() => {
    view.frame(Math.max(1, PAIRS / STRAND1.length));
  }, [PAIRS]);
  const ends = useMemo(() => {
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const out: { at: Vec3; text: string; color: string }[] = [];
    for (const [i, top] of [
      [0, false],
      [PAIRS - 1, true],
    ] as const) {
      sugars(i, PAIRS, 1, a, b);
      const dy = top ? 2.6 : -2.6;
      out.push({ at: [a.x, a.y + dy, a.z], text: top ? "3′" : "5′", color: STRAND_COLORS[0] });
      out.push({ at: [b.x, b.y + dy, b.z], text: top ? "5′" : "3′", color: STRAND_COLORS[1] });
    }
    return out;
  }, [PAIRS]);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  sugars(Math.min(4, PAIRS - 1), PAIRS, 1, a, b);
  const y = (i: number) => yOf(Math.min(i, PAIRS - 1), PAIRS);
  return (
    <group>
      {done && ends.map((e, i) => <Word key={i} at={e.at} text={e.text} color={e.color} h={2.2} />)}
      {done && (
        <>
          <Word at={[0, y(0) - 4.6, 0]} text="2 nm" color="#f5f5f7" h={2} />
          <Word at={[R + 5.5, y(0) + 20.4, 0]} text="3.4 nm" color="#f5f5f7" h={2} />
          <Word at={[R + 5.5, y(0) + 16.9, 0]} text="10 ×" color="#a1a1a6" h={1.6} />
        </>
      )}
      <Label id="strand" at={[a.x, a.y + 2.4, a.z]} visible={done || ladder} />
      <Label id="pair" at={[0, y(7) + 1.2, 0]} visible={done} />
      <Label id="hbond" at={[0, y(2) + 0.8, 0]} visible={done} />
    </group>
  );
}

function Word({ at, text, color, h }: { at: Vec3; text: string; color: string; h: number }) {
  const m = useMemo(() => textMaterial(text, color, 56), [text, color]);
  return <sprite position={at} material={m} scale={[h * (m.userData.aspect as number), h, 1]} renderOrder={6} />;
}
