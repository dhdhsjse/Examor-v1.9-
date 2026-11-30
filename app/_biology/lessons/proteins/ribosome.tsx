"use client";
// Protein synthesis, level: one ribosome translating (1 unit = 0.34 nm, one nucleotide; the ribosome is drawn smaller
// than life so its sites read). The scene follows the ribosome: the mRNA slides through it 5′ first. Its small subunit
// holds the mRNA, the large one has the two sites of the course, P (the chain) and A (the amino acid coming in), and
// the tunnel the chain leaves by. tRNAs (L shaped) bring the amino acids; their anticodon pairs with the codon.

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { clock } from "../../core/clock";
import { view } from "../../core/view";
import { ramp, rng, smooth } from "../../core/math";
import { Instances, MovingLabel, Pen, TextPool, Texts, textMaterial } from "../../view3d/inst";
import { C, glowMaterial } from "../../view3d/materials";
import { Pick } from "../../view3d/Pick";
import { BASE_COLOR, STRAND_COLOR } from "./bubble";
import { type AA, aaColor } from "./code";
import {
  AAS,
  chainAt,
  codonNumber,
  CODONS,
  CUT_AFTER,
  N_CODONS,
  pAt,
  readingAt,
  SKIPPED_AA,
  STOP,
  T_FOLD,
  T_LARGE,
  T_MET,
  T_MET_OFF,
  T_MRNA_IN,
  T_RELEASE,
  T_SMALL,
  T_SPLIT,
  trnaAt,
} from "./trl";
import { L_AA_SITE, L_ANTICODON_TIP, trnaSequence } from "./trna";
import { drawTrna, TRNA_COLOR, type TrnaPens } from "./trnaDraw";
import { type Base, GAP, MRNA, SKIPPED } from "./tx";

export const RIBO_COLORS = { large: C.ribosome, small: "#ffb340", start: "#30d158", stop: "#ff453a" } as const;
/** codons are told apart by two tones of the mRNA, one codon out of two */
export const CODON_TONES = [C.mrna, "#ffd28a"] as const;

// ── the mRNA in the ribosome's frame ─────────────────────────────────────────────────────────────────────────────────

const N_NT = MRNA.length;
const SPLIT_AT = (CUT_AFTER + 1) * 3;
/** a nucleotide's place along the mRNA: a little space between codons, the cut after codon 12 */
const mx = (k: number) => k + Math.floor(k / 3) * 0.5 + (k >= SPLIT_AT ? GAP : 0);
const cx = (c: number) => mx(c * 3 + 1);
const cxAt = (p: number) => {
  const a = Math.floor(p);
  const b = Math.min(a + 1, N_CODONS - 1);
  return cx(a) + (cx(b) - cx(a)) * (p - a);
};
const P_SITE = -1.75;
const Y_MRNA = -2.8;
const Y_TIP = -0.25;

/** where the mRNA is: the shift that puts the codon in P under the P site (it slides in before the start) */
function mrnaShift(t: number) {
  return P_SITE - cxAt(pAt(t)) + 48 * (1 - ramp(t, T_MRNA_IN[0], T_MRNA_IN[1]));
}

// ── poses ────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** a bound tRNA stands on its codon, its long arm going back into the large subunit (the amino acid at the back) */
const Q_BOUND = new THREE.Quaternion().setFromRotationMatrix(
  new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)),
);
const TIP = new THREE.Vector3(...L_ANTICODON_TIP);
const AA_SITE = new THREE.Vector3(...L_AA_SITE);
const PTC = new THREE.Vector3(0, 17.5, -14);
const EXIT = new THREE.Vector3(-1, 24.5, -6);
const OUT = new THREE.Vector3(-0.9, 0.08, 0.42).normalize();
const FOLD_AT = new THREE.Vector3(-15, 17, 12);
const LARGE_AT = new THREE.Vector3(0, 12, -7);
const MET_APART = new THREE.Vector3(-3, -8, 4);
const SMALL_AT = new THREE.Vector3(0, -1.5, -1);

/** the next tRNAs wait up and to the right, behind (out of the way of the view) */
const FREE = Array.from({ length: N_CODONS }, (_, c) => {
  const r = rng(4100 + c);
  return new THREE.Vector3(26 + r() * 8, 8 + r() * 10, -14 - r() * 8);
});

const W = { a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), q: new THREE.Quaternion(), e: new THREE.Euler(), s: new THREE.Vector3() };
const wob = (t: number, k: number, out: THREE.Vector3) => out.set(1.2 * Math.sin(t * 0.5 + k), 1.2 * Math.cos(t * 0.43 + k * 2), 1.2 * Math.sin(t * 0.37 + k * 3));
const tumbleQ = (t: number, k: number, out: THREE.Quaternion) => out.setFromEuler(W.e.set(Math.sin(t * 0.3 + k) * 1.2, t * 0.25 + k, Math.cos(t * 0.27 + k * 2) * 0.8));

/** tRNA c's placing at time t (null when it is not there), its size (shrinks as it leaves) */
function trnaPose(c: number, t: number, m: THREE.Matrix4): number {
  const st = trnaAt(c, t);
  if (st.leave >= 1) return 0;
  const bound = W.a.set(cx(c) + mrnaShift(t), Y_TIP + 0.5, 0);
  let size = 1;
  const pos = W.b;
  const q = W.q;
  if (!st.on && st.come <= 0) {
    // floating near, shown only a little before it is used
    size = ramp(t, st.from - 5, st.from - 3.5);
    if (size <= 0) return 0;
    pos.copy(FREE[c]).add(wob(t, c, W.c));
    tumbleQ(t, c, q);
  } else if (st.come < 1) {
    const v = smooth(st.come);
    const from = W.c.copy(FREE[c]).add(wob(t, c, W.s));
    const ctrl = W.s.set(bound.x + 10, bound.y + 18, bound.z - 4);
    const w = 1 - v;
    pos.set(
      w * w * from.x + 2 * w * v * ctrl.x + v * v * bound.x,
      w * w * from.y + 2 * w * v * ctrl.y + v * v * bound.y,
      w * w * from.z + 2 * w * v * ctrl.z + v * v * bound.z,
    );
    tumbleQ(t, c, q).slerp(Q_BOUND, v);
  } else {
    pos.copy(bound).add(W.c.set(-10, 14, -6).multiplyScalar(smooth(st.leave)));
    q.copy(Q_BOUND);
    size = 1 - st.leave;
  }
  // the anticodon's tip is the tRNA's handle
  m.compose(pos, q, W.c.setScalar(Math.max(size, 0.001)));
  m.multiply(M_TIP);
  return size;
}
const M_TIP = new THREE.Matrix4().makeTranslation(-TIP.x, -TIP.y, -TIP.z);

/** where the chain starts (the amino acid end of the tRNA holding it) */
function tipOf(c: number, t: number, out: THREE.Vector3) {
  trnaPose(c, t, MT);
  return out.copy(AA_SITE).applyMatrix4(MT);
}
const MT = new THREE.Matrix4();

// ── the chain ────────────────────────────────────────────────────────────────────────────────────────────────────────

const SP = 1.7;
const CUT_LEN = 4 * SP;
/** a point s along the chain's way from its start S: to the catalytic site, up the tunnel, then out */
function chainPoint(S: THREE.Vector3, s: number, out: THREE.Vector3) {
  const l1 = S.distanceTo(PTC);
  if (s <= l1) return out.lerpVectors(S, PTC, l1 > 0 ? s / l1 : 0);
  const l2 = PTC.distanceTo(EXIT);
  if (s <= l1 + l2) return out.lerpVectors(PTC, EXIT, (s - l1) / l2);
  const u = s - l1 - l2;
  return out
    .copy(EXIT)
    .addScaledVector(OUT, u)
    .add(W.s.set(1.4 * Math.sin(u * 0.45), 0.6 * Math.sin(u * 0.3), 1.4 * Math.cos(u * 0.4)));
}

const FOLD = Array.from({ length: STOP + 6 }, (_, i) => {
  const r = rng(4500 + i);
  const d = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
  return d.multiplyScalar(1.2 + r() * 2.6);
});

const pens = {
  t: { ball: new Pen(null), stick: new Pen(null), anti: new Pen(null) } as TrnaPens,
  mBall: new Pen(null),
  mStick: new Pen(null),
  sBall: new Pen(null),
  sStick: new Pen(null),
  xBall: new Pen(null),
  xStick: new Pen(null),
  aa: new Pen(null),
  chain: new Pen(null),
  bond: new Pen(null),
  halo: new Pen(null),
};
const texts = new Texts();

export function RibosomeScene() {
  return (
    <group>
      <Subunits />
      <Pick id="mrna">
        <Instances kind="ball" max={80} pen={pens.mBall} />
        <Instances kind="stick" max={180} pen={pens.mStick} />
      </Pick>
      <Pick id="startcodon">
        <Instances kind="ball" max={4} pen={pens.sBall} emissive={0.3} />
        <Instances kind="stick" max={8} pen={pens.sStick} emissive={0.3} />
      </Pick>
      <Pick id="stopcodon">
        <Instances kind="ball" max={4} pen={pens.xBall} emissive={0.3} />
        <Instances kind="stick" max={8} pen={pens.xStick} emissive={0.3} />
      </Pick>
      <Pick id="trna">
        <Instances kind="ball" max={76 * 16} pen={pens.t.ball} roughness={0.35} />
        <Instances kind="stick" max={152 * 16} pen={pens.t.stick} roughness={0.4} />
      </Pick>
      <Pick id="anticodon">
        <Instances kind="stick" max={3 * 16} pen={pens.t.anti} emissive={0.25} />
      </Pick>
      <Pick id="aminoacid">
        <Instances kind="ball" max={20} pen={pens.aa} roughness={0.3} emissive={0.15} />
      </Pick>
      <Pick id="chain">
        <Instances kind="ball" max={40} pen={pens.chain} roughness={0.3} emissive={0.15} />
      </Pick>
      <Pick id="aminoacid">
        <Instances kind="ball" max={30} pen={pens.halo} opacity={0.28} emissive={0.6} />
      </Pick>
      <Pick id="peptidebond">
        <Instances kind="stick" max={40} pen={pens.bond} emissive={0.3} />
      </Pick>
      <Protein />
      <Draw />
      <TextPool max={220} pool={texts} />
      <Labels />
    </group>
  );
}

function Labels() {
  return (
    <group>
      <MovingLabel id="small" where={(t, out) => subunitPos("small", t, out).add(W.a.set(-12, -4, 5))} />
      <MovingLabel id="large" where={(t, out) => subunitPos("large", t, out).add(W.a.set(-13, 8, 6))} />
      <MovingLabel id="mrna" where={(t, out) => out.set(18, Y_MRNA, 0)} />
      <MovingLabel
        id="startcodon"
        where={(t, out) => (t > T_RELEASE[0] ? out.set(1e4, 0, 0) : out.set(cx(0) + mrnaShift(t), -4.6, 0))}
      />
      <MovingLabel id="stopcodon" where={(t, out) => out.set(cx(STOP) + mrnaShift(t), -4.6, 0)} />
      <MovingLabel
        id="trna"
        where={(t, out) => {
          const ch = chainAt(t);
          if (t > T_RELEASE[1] || !trnaAt(ch.holder, t).on) return out.set(1e4, 0, 0);
          trnaPose(ch.holder, t, MT);
          return out.set(-2, -2, -0.6).applyMatrix4(MT);
        }}
      />
      <MovingLabel
        id="anticodon"
        where={(t, out) => {
          const ch = chainAt(t);
          if (t > T_RELEASE[1] || !trnaAt(ch.holder, t).on) return out.set(1e4, 0, 0);
          trnaPose(ch.holder, t, MT);
          return out.set(-2, -12.8, 0).applyMatrix4(MT);
        }}
      />
      <MovingLabel
        id="aminoacid"
        where={(t, out) => {
          // the amino acid of the next tRNA to come
          for (let c = 1; c < STOP; c++) {
            const s = trnaAt(c, t);
            if (s.come < 1 && c >= chainAt(t).n) {
              trnaPose(c, t, MT);
              return out.copy(AA_SITE).applyMatrix4(MT).add(W.a.set(0, 0.9, 0));
            }
          }
          return out.set(1e4, 0, 0);
        }}
      />
      <MovingLabel id="protein" where={(t, out) => (t < T_FOLD[0] + 5 ? out.set(1e4, 0, 0) : out.copy(FOLD_AT).add(W.a.set(0, 5, 0)))} />
      <MovingLabel id="chain" where={(t, out) => (chainAt(t).n < 8 || t > T_FOLD[0] ? out.set(1e4, 0, 0) : chainBead(7, t, out).add(W.a.set(0, 0.9, 0)))} />
      <MovingLabel
        id="peptidebond"
        where={(t, out) => {
          if (chainAt(t).n < 3 || t > T_RELEASE[0]) return out.set(1e4, 0, 0);
          chainBead(1, t, W.b);
          return chainBead(2, t, out).add(W.b).multiplyScalar(0.5);
        }}
      />
    </group>
  );
}

/** the subunits: coming in at initiation, coming apart at the end */
function subunitPos(which: "small" | "large", t: number, out: THREE.Vector3) {
  if (which === "small") {
    const k = smooth(ramp(t, T_SMALL[0], T_SMALL[1]));
    out.set(-24, -18, 6).lerp(SMALL_AT, k).add(wob(t, 7, W.s).multiplyScalar(1 - k));
    return out.add(W.c.set(-4, -16, 6).multiplyScalar(ramp(t, T_SPLIT[0], T_SPLIT[1])));
  }
  const k = smooth(ramp(t, T_LARGE[0], T_LARGE[1]));
  out.set(22, 38, -16).lerp(LARGE_AT, k).add(wob(t, 9, W.s).multiplyScalar(1 - k));
  return out.add(W.c.set(6, 22, -6).multiplyScalar(ramp(t, T_SPLIT[0], T_SPLIT[1])));
}

function Subunits() {
  const geo = useMemo(() => new THREE.SphereGeometry(1, 48, 32), []);
  const mats = useMemo(
    () => ({
      large: glowMaterial({ color: RIBO_COLORS.large, power: 1.6, strength: 1.0, base: 0.06 }),
      largeIn: glowMaterial({ color: RIBO_COLORS.large, power: 3, strength: 0.45, base: 0.02 }),
      small: glowMaterial({ color: RIBO_COLORS.small, power: 1.6, strength: 1.0, base: 0.06 }),
      smallIn: glowMaterial({ color: RIBO_COLORS.small, power: 3, strength: 0.45, base: 0.02 }),
      tunnel: glowMaterial({ color: "#fff3c4", power: 1.2, strength: 0.6, base: 0.08 }),
    }),
    [],
  );
  const tunnel = useMemo(() => {
    const path = new THREE.CatmullRomCurve3([PTC.clone(), PTC.clone().lerp(EXIT, 0.5).add(new THREE.Vector3(0.6, 0, 0)), EXIT.clone()]);
    return new THREE.TubeGeometry(path, 24, 1.1, 12, false);
  }, []);
  const L = useRef<THREE.Group>(null);
  const S = useRef<THREE.Group>(null);
  const sites = useRef<THREE.Group>(null);
  const meshes = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => {
    const t = clock.get().t;
    if (L.current) subunitPos("large", t, L.current.position);
    if (S.current) subunitPos("small", t, S.current.position);
    const fade = 1 - ramp(t, T_SPLIT[0] + 1, T_SPLIT[1]);
    for (const m of meshes.current) if (m) (m.material as THREE.ShaderMaterial).uniforms.uFade.value = fade;
    if (L.current) L.current.visible = fade > 0.01;
    if (S.current) S.current.visible = fade > 0.01;
    if (sites.current) sites.current.visible = t >= T_LARGE[1] - 1 && t < T_SPLIT[0];
  });
  const pMat = useMemo(() => textMaterial("P", "#fff3c4", 96), []);
  const aMat = useMemo(() => textMaterial("A", "#fff3c4", 96), []);
  return (
    <group>
      <Pick id="large" rim={0.55}>
        <group ref={L}>
          <mesh ref={(x) => void (meshes.current[0] = x)} geometry={geo} material={mats.large} scale={[17, 11.5, 15.5]} />
          <mesh ref={(x) => void (meshes.current[1] = x)} geometry={geo} material={mats.largeIn} scale={[13.5, 8.5, 12]} />
          <mesh ref={(x) => void (meshes.current[2] = x)} geometry={tunnel} material={mats.tunnel} position={[-LARGE_AT.x, -LARGE_AT.y, -LARGE_AT.z]} />
        </group>
      </Pick>
      <Pick id="small" rim={0.55}>
        <group ref={S}>
          <mesh ref={(x) => void (meshes.current[3] = x)} geometry={geo} material={mats.small} scale={[16, 5.2, 12.5]} />
          <mesh ref={(x) => void (meshes.current[4] = x)} geometry={geo} material={mats.smallIn} scale={[12.5, 3.6, 10]} />
        </group>
      </Pick>
      {/* the two sites, in the large subunit over the mRNA */}
      <group ref={sites}>
        <Pick id="psite">
          <sprite position={[P_SITE, 5.6, -4]} material={pMat} scale={[2.4 * (pMat.userData.aspect as number), 2.4, 1]} />
        </Pick>
        <Pick id="asite">
          <sprite position={[-P_SITE, 5.6, -4]} material={aMat} scale={[2.4 * (aMat.userData.aspect as number), 2.4, 1]} />
        </Pick>
      </group>
    </group>
  );
}

const CB = { h: new THREE.Vector3(), f: new THREE.Vector3(), s: new THREE.Vector3(), o: new THREE.Vector3() };

/** chain bead i (0 = the newest amino acid) at time t */
function chainBead(i: number, t: number, out: THREE.Vector3) {
  const ch = chainAt(t);
  const tt = Math.min(t, T_RELEASE[0]);
  const holderTip = tipOf(ch.holder, tt, CB.h);
  const from = tipOf(ch.from, tt, CB.f);
  const S = CB.s.lerpVectors(from, holderTip, ch.k);
  const out0 = smooth(ramp(t, T_RELEASE[0], T_RELEASE[1])) * 10;
  // amino acid index (in codon order) of bead i
  const aaIdx = ch.n - 1 - i;
  let s: number;
  if (i === 0 && ch.k > 0) s = 0;
  else s = (i - (ch.k > 0 ? 1 : 0) + ch.k) * SP;
  if (i === 0 && ch.k > 0) {
    out.copy(holderTip);
    if (out0 > 0) chainPoint(holderTip, out0, out);
  } else {
    if (ch.n > CUT_AFTER + 1 && aaIdx <= CUT_AFTER) s += CUT_LEN;
    chainPoint(S, s + out0, out);
  }
  // the methionine is taken off; the rest folds
  // the methionine taken off: it comes away from the chain and lies apart, in view
  if (aaIdx === 0) out.lerp(CB.o.copy(FOLD_AT).add(MET_APART), smooth(ramp(t, T_MET_OFF[0], T_MET_OFF[1] + 2)));
  const f = smooth(ramp(t, T_FOLD[0], T_FOLD[1]));
  if (f > 0 && aaIdx > 0) out.lerp(CB.o.copy(FOLD_AT).add(FOLD[aaIdx]), f);
  return out;
}

/** everything that moves */
function Draw() {
  useFrame(({ camera }) => {
    const t = clock.get().t;
    texts.toward.copy(camera.position).normalize();
    const shift = mrnaShift(t);
    const show = ramp(t, T_MRNA_IN[0] - 2, T_MRNA_IN[0]);

    // the mRNA (start and stop codons apart: their own elements), codon by codon in two tones, a bar under each codon
    // (the one being read lit, those of the amino acid picked in the code table in its colour)
    const reading = readingAt(t);
    const picked = view.get().codeAa;
    if (show > 0) {
      let prev: THREE.Vector3 | null = null;
      for (let k = 0; k < N_NT; k++) {
        const x = mx(k) + shift;
        const codon = Math.floor(k / 3);
        const bb = W.a.set(x, Y_MRNA, 0);
        const tip = W.b.set(x, Y_TIP, 0);
        const ball = codon === 0 ? pens.sBall : codon === STOP ? pens.xBall : pens.mBall;
        const stick = codon === 0 ? pens.sStick : codon === STOP ? pens.xStick : pens.mStick;
        const tone = CODON_TONES[codon % 2];
        const col = codon === 0 ? RIBO_COLORS.start : codon === STOP ? RIBO_COLORS.stop : tone;
        ball.ball(bb, 0.45, col);
        const b = MRNA[k] as Base;
        stick.stick(bb, tip, 0.24, BASE_COLOR[b]);
        texts.put(b, W.c.lerpVectors(bb, tip, 0.6), 1.15);
        if (prev) {
          if (k === SPLIT_AT) {
            for (let i = 1; i < 8; i++) pens.mBall.ball(W.c.lerpVectors(prev, bb, i / 8), 0.16, STRAND_COLOR.mrna);
            texts.put(`··· ${SKIPPED} nt ···`, W.c.lerpVectors(prev, bb, 0.5).add(W.s.set(0, -2.2, 0)), 0.9, "#a1a1a6", 0);
          } else pens.mStick.stick(prev, bb, k % 3 === 0 ? 0.14 : 0.24, k % 3 === 0 ? "#6e4a1a" : tone);
        }
        prev = (prev ?? new THREE.Vector3()).copy(bb);
        if (k % 3 === 1) {
          texts.put(String(codonNumber(codon)), W.c.set(x, -4.6, 0), 0.75, codon === reading ? "#ffffff" : "#8e8e93", 0);
          const aa = codon === STOP ? "Stop" : AAS[codon];
          const lit = codon === reading;
          const barCol = lit ? "#ffffff" : aa === picked ? (aa === "Stop" ? RIBO_COLORS.stop : aaColor(aa as AA)) : col;
          stick.stick(W.c.set(mx(k - 1) + shift - 0.35, Y_MRNA - 0.85, 0), W.s.set(mx(k + 1) + shift + 0.35, Y_MRNA - 0.85, 0), lit ? 0.2 : 0.13, barCol);
        }
      }
      texts.put("5′", W.c.set(mx(0) + shift - 1.6, Y_MRNA, 0), 1.1, STRAND_COLOR.mrna);
      texts.put("3′", W.c.set(mx(N_NT - 1) + shift + 1.6, Y_MRNA, 0), 1.1, STRAND_COLOR.mrna);
    }

    // the tRNAs: for each codon read, and a few others floating
    const ch = chainAt(t);
    for (let c = 0; c < STOP; c++) {
      const size = trnaPose(c, t, MT);
      if (size <= 0.01) continue;
      const seq = trnaSequence(CODONS[c]);
      drawTrna(pens.t, MT, seq, 0, 1, texts, false, true);
      // its amino acid, until it joins the chain (the methionine's from the moment its tRNA comes in)
      if (c >= ch.n || (c === 0 && t < T_MET[0])) {
        const p = W.a.copy(AA_SITE).applyMatrix4(MT);
        pens.aa.ball(p, 0.85 * size, aaColor(AAS[c]));
        if (AAS[c] === picked) pens.halo.ball(p, 1.5 * size, aaColor(AAS[c]));
        texts.put(AAS[c], W.b.copy(p).add(W.c.set(0, 1.3, 0)), 1.0, "#ffffff", 0.9);
      }
    }

    // the chain
    if (t >= T_MET[0]) {
      let prev: THREE.Vector3 | null = null;
      for (let i = 0; i < ch.n; i++) {
        const aaIdx = ch.n - 1 - i;
        const p = chainBead(i, t, W.a);
        const a = AAS[aaIdx];
        pens.chain.ball(p, 0.85, aaColor(a));
        if (a === picked) pens.halo.ball(p, 1.5, aaColor(a));
        const folded = t > T_FOLD[0] + 2 && aaIdx > 0;
        if (!folded) texts.put(a, W.b.copy(p).add(W.c.set(0, 1.2, 0)), 0.85, "#ffffff", 0.9);
        const offMet = aaIdx === 0 && t > T_MET_OFF[0];
        if (prev && !offMet) {
          if (aaIdx === CUT_AFTER && ch.n > CUT_AFTER + 1) {
            for (let j = 1; j < 5; j++) pens.chain.ball(W.c.lerpVectors(prev, p, j / 5), 0.22, "#d1d1d6");
            if (!folded) texts.put(`··· ${SKIPPED_AA} aa ···`, W.c.lerpVectors(prev, p, 0.5).add(W.s.set(1.6, 0, 0)), 0.8, "#a1a1a6", 0.5);
          } else pens.bond.stick(prev, p, 0.24, "#ffd60a");
        }
        prev = (prev ?? new THREE.Vector3()).copy(p);
      }
    }

    pens.t.ball.done();
    pens.t.stick.done();
    pens.t.anti.done();
    for (const k of ["mBall", "mStick", "sBall", "sStick", "xBall", "xStick", "aa", "chain", "bond", "halo"] as const) pens[k].done();
    texts.done();
  });
  return null;
}

/** the folded protein: a soft surface around the chain once it has folded */
function Protein() {
  const g = useMemo(() => new THREE.IcosahedronGeometry(4.6, 3), []);
  const mat = useMemo(() => glowMaterial({ color: C.protein, power: 1.5, strength: 1, base: 0.08 }), []);
  const ref = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    const f = ramp(clock.get().t, T_FOLD[0] + 4, T_FOLD[1]);
    m.visible = f > 0.01;
    (m.material as THREE.ShaderMaterial).uniforms.uFade.value = f;
  });
  return (
    <Pick id="protein">
      <mesh ref={ref} geometry={g} material={mat} position={FOLD_AT} visible={false} />
    </Pick>
  );
}

export const RIBO_ANCHOR = PTC;
export { TRNA_COLOR };
