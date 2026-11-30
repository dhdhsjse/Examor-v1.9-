"use client";
// Protein synthesis, level 4: transcription close up (1 unit = 0.34 nm, one base pair). The DNA double helix of the
// β-globin gene; RNA polymerase (see-through) comes to the start region, opens the two strands, reads the template strand
// 3′→5′ and joins free ribonucleotides to the mRNA 5′→3′, each complementary to the base it faces (A–U, T–A, G–C, C–G),
// using ATP; behind it the DNA closes again and the mRNA leaves. At the end region the mRNA comes off, the enzyme leaves
// and the two strands join again. Bases carry their letters where they are open.

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { clock } from "../../core/clock";
import type { Vec3 } from "../../core/lesson";
import { lerp, ramp, rng, smooth } from "../../core/math";
import { Instances, MovingLabel, Pen, TextPool, Texts, textMaterial } from "../../view3d/inst";
import { Label } from "../../view3d/Label";
import { C, dotTexture, glowMaterial } from "../../view3d/materials";
import { Pick } from "../../view3d/Pick";
import { GENE_COLORS } from "./gene";
import { codonNumber } from "./trl";
import {
  activeX,
  type Base,
  END_FROM,
  END_TO,
  GAP,
  GAP_FROM,
  GAP_TO,
  HYBRID,
  madeBy,
  MRNA,
  N_MRNA,
  openAt,
  rnaFor,
  SKIPPED,
  START_FROM,
  T_ARRIVE,
  T_LEAVE,
  T_RELEASE,
  tau,
  codingAt,
  templateAt,
  X_MAX,
  X_MIN,
  xOf,
} from "./tx";

export const BASE_COLOR: Record<Base, string> = { A: "#bf5af2", T: "#30d158", G: "#ff453a", C: "#ffd60a", U: "#e5e5ea" };
export const STRAND_COLOR = { template: "#7d9cff", coding: "#8e8e93", mrna: C.mrna } as const;
/** codons (and the matching triplets of the coding strand) are told apart by two tones, one out of two */
const MRNA_TONES = [C.mrna, "#ffd28a"] as const;
const CODING_TONES = ["#8e8e93", "#d8d8de"] as const;

/** the codon a slot of the DNA belongs to (counted from 0 at ATG), null outside the codons shown */
function tripletOf(x: number): number | null {
  if (x >= 0 && x < GAP_FROM) return Math.floor(x / 3);
  if (x > GAP_TO && x < END_FROM) return Math.floor((x - GAP) / 3);
  return null;
}

const R = 2.94;
const TWIST = (Math.PI * 2) / 10.5;
const PHI = 2.5;
const Y_TEMPLATE = -4.2;
const Y_TEMPLATE_TIP = -1.0;
const Y_HYBRID = 2.4;
const Y_HYBRID_TIP = -0.55;
const Y_CODING = 7.4;
const Y_CODING_TIP = 4.8;
const BEAD = 0.5;
const LINK = 0.3;
const STEM = 0.27;

const isGap = (x: number) => x >= GAP_FROM && x <= GAP_TO;

/** a strand's backbone point at slot x: on the helix when closed, pulled apart when open */
function strandAt(x: number, strand: "t" | "c", o: number, bb: THREE.Vector3, tip: THREE.Vector3) {
  const th = x * TWIST;
  const tc = th + PHI;
  // closed: both backbones on the helix, the bases meeting in the middle
  const cx = R * Math.cos(th);
  const cz = R * Math.sin(th);
  const tx = R * Math.cos(tc);
  const tz = R * Math.sin(tc);
  const mx = (cx + tx) / 2;
  const mz = (cz + tz) / 2;
  if (strand === "c") {
    bb.set(x, lerp(cx, Y_CODING, o), lerp(cz, 0.8, o));
    tip.set(x, lerp(cx + (mx - cx) * 0.94, Y_CODING_TIP, o), lerp(cz + (mz - cz) * 0.94, 0.8, o));
  } else {
    bb.set(x, lerp(tx, Y_TEMPLATE, o), lerp(tz, 0, o));
    tip.set(x, lerp(tx + (mx - tx) * 0.94, Y_TEMPLATE_TIP, o), lerp(tz + (mz - tz) * 0.94, 0, o));
  }
}

// ── the mRNA ────────────────────────────────────────────────────────────────────────────────────────────────────────

const EXIT = new THREE.Vector3(-0.8, 0.32, 0.5).normalize();
const SIDE = new THREE.Vector3().crossVectors(EXIT, new THREE.Vector3(0, 1, 0)).normalize();
const DOWN0 = new THREE.Vector3(0, -1, 0).addScaledVector(EXIT, EXIT.y).normalize();
const DRIFT = new THREE.Vector3(-0.85, 0.25, 0.45).normalize();
const SC = { q: new THREE.Quaternion(), d: new THREE.Vector3() };

/** mRNA nucleotide k at time t: its backbone point and its base's tip */
function mrnaAt(k: number, t: number, bb: THREE.Vector3, tip: THREE.Vector3) {
  const a = activeX(t);
  const d = a - xOf(k) + HYBRID * ramp(t, T_RELEASE[0], T_RELEASE[1]);
  if (d < HYBRID) {
    // still paired with the template strand inside the enzyme
    bb.set(xOf(k), Y_HYBRID, 0);
    tip.set(xOf(k), Y_HYBRID_TIP, 0);
  } else {
    const s = d - HYBRID;
    bb.set(a - HYBRID, Y_HYBRID, 0)
      .addScaledVector(EXIT, s)
      .addScaledVector(SIDE, 1.3 * Math.sin(s * 0.42));
    SC.q.setFromAxisAngle(EXIT, s * 0.5);
    SC.d.copy(DOWN0).applyQuaternion(SC.q);
    tip.copy(bb).addScaledVector(SC.d, Y_HYBRID - Y_HYBRID_TIP);
  }
  const drift = Math.max(0, t - T_RELEASE[0] - 0.8) * 2;
  bb.addScaledVector(DRIFT, drift);
  tip.addScaledVector(DRIFT, drift);
}

// ── free ribonucleotides and ATP ────────────────────────────────────────────────────────────────────────────────────

/** the ribonucleotides that will be joined (one per mRNA nucleotide), floating near where they will be used */
const HOMES = Array.from({ length: N_MRNA }, (_, k) => {
  const r = rng(1000 + k);
  const s = k % 2 ? 1 : -1;
  return new THREE.Vector3(xOf(k) + 6 + (r() - 0.5) * 14, 3 + r() * 12, s * (7 + r() * 8));
});
/** others floating around, never used here */
const DECOYS = Array.from({ length: 34 }, (_, i) => {
  const r = rng(2000 + i);
  const b = "AUGC"[Math.floor(r() * 4)] as Base;
  const up = r() < 0.5;
  return { b, home: new THREE.Vector3(X_MIN + r() * (X_MAX - X_MIN), up ? 9 + r() * 9 : -8 - r() * 9, (r() - 0.5) * 30) };
});

const wob = (t: number, k: number, out: THREE.Vector3) =>
  out.set(0.9 * Math.sin(t * 0.7 + k), 0.9 * Math.cos(t * 0.6 + k * 2.1), 0.9 * Math.sin(t * 0.5 + k * 3.3));
const tumble = (t: number, k: number, out: THREE.Vector3) =>
  out.set(Math.sin(t * 0.9 + k), Math.cos(t * 1.3 + k * 1.7), Math.sin(t * 0.7 + k * 2.3)).normalize();

/** ATP: brought to the enzyme and used (its energy) at these times */
export const ATP_AT = [5.2, 8.6, 11.8, 15, 18.2, 22, 25.4, 28.6, 31.4];
const ATP_HOME = ATP_AT.map((c, j) => {
  const r = rng(3000 + j);
  return new THREE.Vector3(activeX(c) - 4 + (r() - 0.5) * 16, -9 - r() * 6, (r() - 0.5) * 18);
});

const tmp = {
  a: new THREE.Vector3(),
  b: new THREE.Vector3(),
  c: new THREE.Vector3(),
  d: new THREE.Vector3(),
  e: new THREE.Vector3(),
  f: new THREE.Vector3(),
  prevA: new THREE.Vector3(),
  prevB: new THREE.Vector3(),
};

// what is drawn every frame (one scene at a time, so kept here)
const pens = {
  tBall: new Pen(null),
  tStick: new Pen(null),
  cBall: new Pen(null),
  cStick: new Pen(null),
  mBall: new Pen(null),
  mStick: new Pen(null),
  fBall: new Pen(null),
  fStick: new Pen(null),
  aBall: new Pen(null),
  aStick: new Pen(null),
};
const letters = new Texts();

export function BubbleScene() {
  return (
    <group>
      <Pick id="template">
        <Instances kind="ball" max={140} pen={pens.tBall} />
        <Instances kind="stick" max={280} pen={pens.tStick} />
      </Pick>
      <Pick id="coding">
        <Instances kind="ball" max={140} pen={pens.cBall} />
        <Instances kind="stick" max={280} pen={pens.cStick} />
      </Pick>
      <Pick id="mrna">
        <Instances kind="ball" max={80} pen={pens.mBall} />
        <Instances kind="stick" max={140} pen={pens.mStick} />
      </Pick>
      <Pick id="rnt">
        <Instances kind="ball" max={N_MRNA + DECOYS.length} pen={pens.fBall} />
        <Instances kind="stick" max={N_MRNA + DECOYS.length} pen={pens.fStick} />
      </Pick>
      <Pick id="atp">
        <Instances kind="ball" max={ATP_AT.length * 5} pen={pens.aBall} />
        <Instances kind="stick" max={ATP_AT.length * 4} pen={pens.aStick} />
      </Pick>
      <Pick id="promoter">
        <Band from={START_FROM - 0.5} to={-0.5} color={GENE_COLORS.promoter} />
      </Pick>
      <Pick id="terminator">
        <Band from={END_FROM - 0.5} to={END_TO + 0.5} color={GENE_COLORS.terminator} />
      </Pick>
      <Pick id="rnapol">
        <Polymerase />
      </Pick>
      <Draw />
      <TextPool max={240} pool={letters} />
      <Ends />

      <Label id="template" at={endPoint(-23, "t", 0.6)} />
      <Label id="coding" at={endPoint(84, "c", 0.6)} />
      <Label id="promoter" at={[-12, 4.8, 0]} />
      <Label id="terminator" at={[(END_FROM + END_TO) / 2, 4.8, 0]} />
      <MovingLabel id="rnapol" where={(t, out) => polCentre(t, out).add(tmp.f.set(4, 9.6, 0))} />
      <MovingLabel
        id="mrna"
        where={(t, out) => {
          const n = madeBy(t);
          if (n < 14) return out.set(1e4, 0, 0);
          mrnaAt(0, t, out, tmp.e);
          return out.add(tmp.f.set(0, 0.7, 0));
        }}
      />
      <MovingLabel id="rnt" where={(t, out) => out.copy(DECOYS[3].home).add(wob(t, 3, tmp.f)).add(tmp.e.set(0, 0.6, 0))} />
      <MovingLabel
        id="atp"
        where={(t, out) => {
          // a floating one, before it is brought in
          const j = ATP_AT.findIndex((c) => c - 2 > t);
          if (j < 0) return out.set(1e4, 0, 0);
          return atpAt(j, t, out).add(tmp.f.set(0, 0.8, 0));
        }}
      />
    </group>
  );
}

const endPoint = (x: number, s: "t" | "c", lift: number): Vec3 => {
  strandAt(x, s, 0, tmp.a, tmp.b);
  return [tmp.a.x, tmp.a.y + lift, tmp.a.z];
};

/** the start or end region: a soft glowing sleeve around the DNA */
function Band({ from, to, color }: { from: number; to: number; color: string }) {
  const g = useMemo(() => {
    const c = new THREE.CylinderGeometry(4.4, 4.4, to - from, 40, 1, true);
    c.rotateZ(Math.PI / 2);
    c.translate((from + to) / 2, 0, 0);
    return c;
  }, [from, to]);
  const mat = useMemo(() => glowMaterial({ color, power: 1.4, strength: 0.75, base: 0.07 }), [color]);
  return <mesh geometry={g} material={mat} />;
}

/** the enzyme's centre: on the DNA around its active site, coming in at the start, going away at the end */
function polCentre(t: number, out: THREE.Vector3) {
  const a = activeX(t);
  const come = 1 - ramp(t, T_ARRIVE[0], T_ARRIVE[1]);
  const go = ramp(t, T_LEAVE[0], T_LEAVE[1]);
  return out.set(a - 3.5 - 40 * come + 6 * go, 1.6 + 14 * come + 22 * go, 0);
}

function Polymerase() {
  const geo = useMemo(() => new THREE.SphereGeometry(1, 48, 32), []);
  const outer = useMemo(() => glowMaterial({ color: GENE_COLORS.pol, power: 1.7, strength: 1.05, base: 0.05 }), []);
  const inner = useMemo(() => glowMaterial({ color: "#9be3ff", power: 3.2, strength: 0.5, base: 0.0 }), []);
  const grp = useRef<THREE.Group>(null);
  const shells = useRef<(THREE.Mesh | null)[]>([]);
  const spot = useRef<THREE.Sprite>(null);
  const tex = useMemo(() => dotTexture(), []);
  useFrame(() => {
    const t = clock.get().t;
    const g = grp.current;
    if (!g) return;
    polCentre(t, g.position);
    const fade = ramp(t, T_ARRIVE[0], T_ARRIVE[0] + 1.4) * (1 - ramp(t, T_LEAVE[0] + 0.5, T_LEAVE[1]));
    for (const m of shells.current) if (m) (m.material as THREE.ShaderMaterial).uniforms.uFade.value = fade;
    g.visible = fade > 0.01;
    // the active site lights up as each ribonucleotide is joined
    const s = spot.current;
    if (s) {
      const n = madeBy(t);
      const since = n > 0 ? t - tau(n - 1) : 99;
      const k = Math.exp(-since * 5) * (t < 31.6 ? 1 : 0);
      s.visible = k > 0.02;
      s.position.set(activeX(t) - g.position.x, Y_HYBRID_TIP + 0.3 - g.position.y, 0);
      s.scale.setScalar(3 + 3 * k);
      (s.material as THREE.SpriteMaterial).opacity = k;
    }
  });
  return (
    <group ref={grp}>
      <mesh ref={(m) => void (shells.current[0] = m)} geometry={geo} material={outer} scale={[15, 10.8, 9.6]} />
      <mesh ref={(m) => void (shells.current[1] = m)} geometry={geo} material={inner} scale={[11, 7.5, 6.8]} />
      <sprite ref={spot} visible={false}>
        <spriteMaterial map={tex} color="#fff3c4" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
    </group>
  );
}

/** ATP j: floating, then brought to the enzyme's active site where it is used */
function atpAt(j: number, t: number, out: THREE.Vector3) {
  const c = ATP_AT[j];
  const v = smooth((t - (c - 2)) / 2);
  out.copy(ATP_HOME[j]).add(wob(t, 50 + j, tmp.d));
  const target = tmp.c.set(activeX(t) + 1.2, 0.2, 1.4);
  return out.lerp(target, v);
}

/** everything that moves, written every frame */
function Draw() {
  useFrame(({ camera }) => {
    const t = clock.get().t;
    const P = pens;
    letters.toward.copy(camera.position).sub(tmp.a.set(20, 0, 0)).normalize();
    const { a: bb, b: tip, prevA, prevB } = tmp;

    // the two DNA strands
    for (const s of ["t", "c"] as const) {
      const ball = s === "t" ? P.tBall : P.cBall;
      const stick = s === "t" ? P.tStick : P.cStick;
      const col = s === "t" ? STRAND_COLOR.template : STRAND_COLOR.coding;
      let has = false;
      for (let x = X_MIN; x <= X_MAX; x++) {
        const o = openAt(x, t);
        strandAt(x, s, o, bb, tip);
        if (isGap(x)) {
          // the cut: a dotted line, no bases
          ball.ball(bb, 0.17, col);
          has = false;
          continue;
        }
        const base = s === "t" ? templateAt(x)! : codingAt(x)!;
        // the coding strand's triplets, matching the mRNA's codons
        const tri = s === "c" ? tripletOf(x) : null;
        const c = tri === null ? col : CODING_TONES[tri % 2];
        ball.ball(bb, BEAD, c);
        if (has) stick.stick(prevA, bb, LINK, tri !== null && tripletOf(x - 1) === tri ? c : col);
        stick.stick(bb, tip, STEM, BASE_COLOR[base]);
        if (o > 0.45) letters.put(base, tmp.c.lerpVectors(bb, tip, 0.62), 1.25);
        if (tri !== null && o > 0.45 && (x - (x > GAP_TO ? GAP : 0)) % 3 === 1) {
          letters.put(String(codonNumber(tri)), tmp.c.copy(bb).sub(tip).normalize().multiplyScalar(1.15).add(bb), 0.8, "#a1a1a6", 0.3);
        }
        prevA.copy(bb);
        has = true;
      }
    }

    // the mRNA made so far
    const n = madeBy(t);
    for (let k = 0; k < n; k++) {
      mrnaAt(k, t, bb, tip);
      const b = MRNA[k] as Base;
      const tone = MRNA_TONES[Math.floor(k / 3) % 2];
      P.mBall.ball(bb, BEAD, tone);
      if (k > 0) {
        if (k === GAP_FROM) {
          // the cut in the mRNA too
          for (let i = 1; i < 7; i++) P.mBall.ball(tmp.c.lerpVectors(prevA, bb, i / 7), 0.17, STRAND_COLOR.mrna);
        } else P.mStick.stick(prevA, bb, LINK, k % 3 === 0 ? STRAND_COLOR.mrna : tone);
      }
      P.mStick.stick(bb, tip, STEM, BASE_COLOR[b]);
      letters.put(b, tmp.c.lerpVectors(bb, tip, 0.62), 1.25);
      // the codon's number, on the side away from the bases
      if (k % 3 === 1 && k < n - 1) letters.put(String(codonNumber(Math.floor(k / 3))), tmp.c.copy(bb).sub(tip).normalize().multiplyScalar(1.15).add(bb), 0.8, "#c7a46a", 0.3);
      if (k === 0) letters.put("5′", tmp.c.copy(bb).add(tmp.d.set(-0.9, 1.1, 0)), 1.1, STRAND_COLOR.mrna);
      if (k === n - 1 && n > 1) prevB.copy(bb);
      prevA.copy(bb);
    }
    if (n > 1) letters.put("3′", tmp.c.copy(prevB).add(tmp.d.set(1.0, 1.1, 0)), 1.1, STRAND_COLOR.mrna);

    // free ribonucleotides: those to be joined come in, the others float
    const down = tmp.e.set(0, -1, 0);
    for (let k = n; k < N_MRNA; k++) {
      const v = smooth((t - (tau(k) - 2.2)) / 2.08);
      const b = rnaFor(templateAt(xOf(k))!);
      const home = tmp.c.copy(HOMES[k]).add(wob(t, k, tmp.d));
      const target = tmp.d.set(xOf(k), Y_HYBRID, 0);
      const ctrl = tmp.f.set(xOf(k) + 4, 9, HOMES[k].z * 0.25);
      // a curve from where it floats to its place facing the template base
      const w = 1 - v;
      bb.set(
        w * w * home.x + 2 * w * v * ctrl.x + v * v * target.x,
        w * w * home.y + 2 * w * v * ctrl.y + v * v * target.y,
        w * w * home.z + 2 * w * v * ctrl.z + v * v * target.z,
      );
      tumble(t, k, tip).lerp(down, v * v).normalize();
      tip.multiplyScalar(Y_HYBRID - Y_HYBRID_TIP).add(bb);
      P.fBall.ball(bb, BEAD, STRAND_COLOR.mrna);
      P.fStick.stick(bb, tip, STEM, BASE_COLOR[b]);
      if (v > 0.02) letters.put(b, tmp.c.lerpVectors(bb, tip, 0.62), 1.25);
    }
    for (let i = 0; i < DECOYS.length; i++) {
      const d = DECOYS[i];
      bb.copy(d.home).add(wob(t, 100 + i, tmp.d));
      tumble(t, 100 + i, tip).multiplyScalar(Y_HYBRID - Y_HYBRID_TIP).add(bb);
      P.fBall.ball(bb, BEAD, STRAND_COLOR.mrna);
      P.fStick.stick(bb, tip, STEM, BASE_COLOR[d.b]);
    }

    // ATP: adenine, ribose and three phosphates in a row
    for (let j = 0; j < ATP_AT.length; j++) {
      if (t >= ATP_AT[j]) continue;
      atpAt(j, t, bb);
      tumble(t, 60 + j, tip);
      const parts: [number, string, number][] = [
        [-1.6, BASE_COLOR.A, 0.55],
        [-0.5, "#ffb340", 0.45],
        [0.5, "#ffd60a", 0.38],
        [1.3, "#ffd60a", 0.38],
        [2.1, "#ffd60a", 0.38],
      ];
      let first = true;
      for (const [off, col, r] of parts) {
        tmp.c.copy(bb).addScaledVector(tip, off);
        P.aBall.ball(tmp.c, r, col);
        if (!first) P.aStick.stick(prevA, tmp.c, 0.14, "#d1d1d6");
        prevA.copy(tmp.c);
        first = false;
      }
    }

    for (const p of Object.values(P)) p.done();
    letters.done();
  });
  return null;
}

/** the strands' ends (5′, 3′) and the cut's length */
function Ends() {
  const marks = useMemo(() => {
    const at = (x: number, s: "t" | "c", dx: number): Vec3 => {
      strandAt(x, s, 0, tmp.a, tmp.b);
      return [tmp.a.x + dx, tmp.a.y, tmp.a.z];
    };
    return [
      { text: "3′", p: at(X_MIN, "t", -1.6), color: STRAND_COLOR.template },
      { text: "5′", p: at(X_MAX, "t", 1.6), color: STRAND_COLOR.template },
      { text: "5′", p: at(X_MIN, "c", -1.6), color: STRAND_COLOR.coding },
      { text: "3′", p: at(X_MAX, "c", 1.6), color: STRAND_COLOR.coding },
    ];
  }, []);
  const cut = useMemo(() => textMaterial(`··· ${SKIPPED} nt ···`, "#a1a1a6", 48), []);
  return (
    <group>
      {marks.map((m, i) => {
        const mat = textMaterial(m.text, m.color);
        return <sprite key={i} position={m.p} material={mat} scale={[1.4 * (mat.userData.aspect as number), 1.4, 1]} />;
      })}
      <sprite position={[(GAP_FROM + GAP_TO) / 2, -6.2, 0]} material={cut} scale={[1.6 * (cut.userData.aspect as number), 1.6, 1]} />
    </group>
  );
}
