"use client";
// Protein synthesis, level: one tRNA (1 unit ≈ 0.55 nm). It folds from the flat cloverleaf of the textbooks (four arms,
// three loops, stems of paired bases) into its real L shape, and back: at one end the anticodon (three bases that pair
// with a codon), at the other the 3′ end …CCA where the amino acid is held. The tRNA shown is the one at work now: the one
// coming into the A site, or the one holding the chain.

import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { clock } from "../../core/clock";
import { smooth } from "../../core/math";
import { Instances, MovingLabel, Pen, TextPool, Texts } from "../../view3d/inst";
import { Pick } from "../../view3d/Pick";
import { aaColor } from "./code";
import { AAS, chainAt, CODONS, cycleAt, STOP } from "./trl";
import { ANTICODON, trnaSequence } from "./trna";
import { centreOf, drawTrna, type TrnaPens, trnaPoint } from "./trnaDraw";

/** the codon of the tRNA shown at time t */
export function trnaShown(t: number) {
  const c = cycleAt(t);
  if (c) return c.j;
  return Math.min(chainAt(t).holder, STOP - 1);
}

/** 0 = the L … 1 = the cloverleaf: held, folded, held, unfolded, every 16 s */
export function foldAt(t: number) {
  const u = (((t % 16) + 16) % 16) / 16;
  if (u < 0.25) return 1;
  if (u < 0.5) return 1 - smooth((u - 0.25) / 0.25);
  if (u < 0.75) return 0;
  return smooth((u - 0.75) / 0.25);
}

const pens: TrnaPens = { ball: new Pen(null), stick: new Pen(null), anti: new Pen(null), end: new Pen(null) };
const aaPen = new Pen(null);
const texts = new Texts();
const S = { m: new THREE.Matrix4(), c: new THREE.Vector3(), p: new THREE.Vector3(), q: new THREE.Vector3() };

function place(fold: number, out: THREE.Matrix4) {
  centreOf(fold, S.c);
  return out.makeTranslation(-S.c.x, -S.c.y, -S.c.z);
}

export function TrnaScene() {
  return (
    <group>
      <Pick id="trna">
        <Instances kind="ball" max={80} pen={pens.ball} roughness={0.35} />
        <Instances kind="stick" max={160} pen={pens.stick} roughness={0.4} />
      </Pick>
      <Pick id="anticodon">
        <Instances kind="stick" max={4} pen={pens.anti} emissive={0.25} />
      </Pick>
      <Pick id="aasite">
        <Instances kind="ball" max={6} pen={pens.end!} emissive={0.25} />
      </Pick>
      <Pick id="aminoacid">
        <Instances kind="ball" max={2} pen={aaPen} emissive={0.15} />
      </Pick>
      <Draw />
      <TextPool max={110} pool={texts} />
      <Labels />
    </group>
  );
}

function Labels() {
  return (
    <group>
      <MovingLabel id="trna" where={(t, out) => at(t, 50, out).add(S.q.set(0, 1.2, 0))} />
      <MovingLabel id="anticodon" where={(t, out) => at(t, ANTICODON[1], out).add(S.q.set(0, -4.2, 0))} />
      <MovingLabel id="aasite" where={(t, out) => at(t, 73, out).add(S.q.set(2.2, -2.6, 0))} />
      <MovingLabel id="aminoacid" where={(t, out) => aaAt(t, out).add(S.q.set(0, 2.2, 0))} />
    </group>
  );
}

function at(t: number, i: number, out: THREE.Vector3) {
  const f = foldAt(t);
  return trnaPoint(i, f, out).applyMatrix4(place(f, S.m));
}

const AA = { a: new THREE.Vector3(), b: new THREE.Vector3() };

function aaAt(t: number, out: THREE.Vector3) {
  const f = foldAt(t);
  // beyond the 3′ end, in the direction the end goes
  trnaPoint(76, f, AA.a);
  trnaPoint(74, f, AA.b);
  const d = AA.a.clone().sub(AA.b).normalize();
  return out.copy(AA.a).addScaledVector(d, 1.4).applyMatrix4(place(f, S.m));
}

function Draw() {
  useFrame(({ camera }) => {
    const t = clock.get().t;
    texts.toward.copy(camera.position).normalize();
    const c = trnaShown(t);
    const f = foldAt(t);
    drawTrna(pens, place(f, S.m), trnaSequence(CODONS[c]), f, 1, texts, true);
    const aa = AAS[c];
    const p = aaAt(t, S.p);
    aaPen.ball(p, 1.1, aaColor(aa));
    texts.put(aa, S.q.copy(p), 1.2, "#ffffff", 1.4);
    texts.put("5′", at(t, 1, S.q).add(S.c.set(-1.2, 0.4, 0)), 1.2, "#ac8eff");
    texts.put("3′", at(t, 76, S.q).add(S.c.set(0.4, 1.2, 0)), 1.2, "#ac8eff");
    for (const p2 of [pens.ball, pens.stick, pens.anti, pens.end!, aaPen]) p2.done();
    texts.done();
  });
  return null;
}
