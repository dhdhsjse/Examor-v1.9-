"use client";
// One activating enzyme at work (1 unit = 0.5 nm), shared by the Cytoplasm level (several enzymes, one per amino acid)
// and the Enzyme level (Met, close up). The enzyme has a site for its amino acid, one for ATP and one for its tRNA:
// the amino acid and ATP settle, the amino acid is joined to AMP and the pyrophosphate (P–P) goes, then splits into two
// phosphates; the tRNA settles, its end (…CCA) takes the amino acid, AMP goes; the amino acid–tRNA complex is let go.

import { useFrame } from "@react-three/fiber";
import { useMemo, useState } from "react";
import * as THREE from "three";
import { clock } from "../../core/clock";
import type { Vec3 } from "../../core/lesson";
import { ramp, smooth } from "../../core/math";
import { blobGeometry } from "../../view3d/geometry";
import { Instances, MovingLabel, Pen, TextPool, Texts } from "../../view3d/inst";
import { Pick } from "../../view3d/Pick";
import { BASE_COLOR } from "../proteins/bubble";
import { type AA, aaColor } from "../proteins/code";
import { L_AA_SITE, L_ANTICODON_TIP, trnaSequence } from "../proteins/trna";
import { drawTrna, type TrnaPens } from "../proteins/trnaDraw";
import { K } from "./timing";

export const ENZYME_COLOR = "#5e9cff";
export const ATP_COLORS = { adenine: BASE_COLOR.A, ribose: "#ffb340", phosphate: "#ff9f0a" } as const;

/** the sites on the enzyme (local units) */
export const SITE = {
  aa: new THREE.Vector3(3, 6.2, 4.9),
  atp: new THREE.Vector3(7.2, 2.2, 4.6),
  trna: new THREE.Vector3(-9.4, -2.6, 4.2),
};
/** where the tRNA's end (with the amino acid) and its anticodon go when it sits on the enzyme */
const T_END = new THREE.Vector3(1.4, 6.9, 4.9);
const T_ANTI = SITE.trna;

// ATP: adenine, ribose, then three phosphates, the first (α) next to the amino acid
const ATP_LAYOUT = (() => {
  const Pa = SITE.aa.clone().add(new THREE.Vector3(1.7, -0.9, 0.2));
  const R = Pa.clone().add(new THREE.Vector3(1.4, -1.0, 0.1));
  const A = R.clone().add(new THREE.Vector3(1.5, -1.1, 0.2));
  const Pb = Pa.clone().add(new THREE.Vector3(0.3, 1.5, 0.6));
  const Pg = Pb.clone().add(new THREE.Vector3(0.9, 1.2, 0.4));
  return { A, R, Pa, Pb, Pg };
})();

const FAR = {
  aa: new THREE.Vector3(12, 14, 8),
  atp: new THREE.Vector3(14, -10, 9),
  pp: new THREE.Vector3(9, 9, 7),
  amp: new THREE.Vector3(13, -9, 6),
  trna: new THREE.Vector3(-14, 16, 2),
  away: new THREE.Vector3(-18, 16, 8),
};

/** the tRNA sitting on the enzyme: its L placed so its end and its anticodon land on their sites, its face to the viewer */
const M_SEAT = (() => {
  const a = new THREE.Vector3(...L_AA_SITE);
  const b = new THREE.Vector3(...L_ANTICODON_TIP);
  const u = a.clone().sub(b);
  const v = T_END.clone().sub(T_ANTI);
  const s = v.length() / u.length();
  const e1 = u.clone().normalize();
  const e2 = new THREE.Vector3(0, 0, 1).addScaledVector(e1, -e1.z).normalize();
  const e3 = new THREE.Vector3().crossVectors(e1, e2);
  const f1 = v.clone().normalize();
  const f2 = new THREE.Vector3(0, 0, 1).addScaledVector(f1, -f1.z).normalize();
  const f3 = new THREE.Vector3().crossVectors(f1, f2);
  const E = new THREE.Matrix4().makeBasis(e1, e2, e3);
  const F = new THREE.Matrix4().makeBasis(f1, f2, f3);
  const R = F.multiply(E.transpose());
  return new THREE.Matrix4()
    .makeTranslation(T_ANTI.x, T_ANTI.y, T_ANTI.z)
    .multiply(R)
    .multiply(new THREE.Matrix4().makeScale(s, s, s))
    .multiply(new THREE.Matrix4().makeTranslation(-b.x, -b.y, -b.z));
})();
const SEAT = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() };
M_SEAT.decompose(SEAT.p, SEAT.q, SEAT.s);

export interface StationProps {
  aa: AA;
  codon: string;
  /** seconds this enzyme runs behind the lesson's time */
  lag?: number;
  /** full detail (every base of the tRNA, the sites ringed) or light */
  detail?: boolean;
  labels?: boolean;
}

const tmp = { a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler() };
const wob = (t: number, k: number, out: THREE.Vector3) => out.set(0.8 * Math.sin(t * 0.6 + k), 0.8 * Math.cos(t * 0.5 + k * 2), 0.8 * Math.sin(t * 0.4 + k * 3));
const r = (t: number, k: readonly [number, number]) => smooth(ramp(t, k[0], k[1]));

/** where everything of the enzyme's work is at its own time tl (pure: used for drawing and for labels) */
export function stationAt(tl: number, seed: number) {
  const aaK = r(tl, K.aaIn);
  const atpK = r(tl, K.atpIn);
  const bondK = r(tl, K.bondAmp);
  const ppK = r(tl, K.ppOff);
  const splitK = r(tl, K.ppSplit);
  const trnaK = r(tl, K.trnaIn);
  const xferK = r(tl, K.transfer);
  const ampK = r(tl, K.ampOff);
  const relK = r(tl, K.release);
  const away = FAR.away.clone().multiplyScalar(relK);
  const aa = SITE.aa.clone().lerp(T_END.clone().add(new THREE.Vector3(0.9, 0.5, 0)), xferK);
  aa.lerp(FAR.aa.clone().add(wob(tl, seed, tmp.a)), 1 - aaK).add(away);
  const atpShift = FAR.atp.clone().add(wob(tl, seed + 1, tmp.a)).sub(ATP_LAYOUT.Pa).multiplyScalar(1 - atpK);
  const ampShift = FAR.amp.clone().sub(ATP_LAYOUT.Pa).multiplyScalar(ampK);
  const ppShift = FAR.pp.clone().sub(ATP_LAYOUT.Pb).multiplyScalar(ppK);
  const split = new THREE.Vector3(1.2, -0.9, 0.3).multiplyScalar(splitK);
  const amp = {
    A: ATP_LAYOUT.A.clone().add(atpShift).add(ampShift),
    R: ATP_LAYOUT.R.clone().add(atpShift).add(ampShift),
    Pa: ATP_LAYOUT.Pa.clone().add(atpShift).add(ampShift),
  };
  const pp = {
    Pb: ATP_LAYOUT.Pb.clone().add(atpShift).add(ppShift).sub(split),
    Pg: ATP_LAYOUT.Pg.clone().add(atpShift).add(ppShift).add(split),
  };
  return { aaK, atpK, bondK, ppK, splitK, trnaK, xferK, ampK, relK, aa, amp, pp, away };
}

/** the tRNA's placing: coming from far, tumbling, then seated; then leaving with its amino acid */
function trnaMatrix(tl: number, seed: number, trnaK: number, away: THREE.Vector3, out: THREE.Matrix4) {
  const p = tmp.b.copy(SEAT.p).lerp(tmp.c.copy(SEAT.p).add(FAR.trna).add(wob(tl, seed + 2, tmp.a)), 1 - trnaK).add(away);
  tmp.q.setFromEuler(tmp.e.set(Math.sin(tl * 0.3 + seed) * 0.8, tl * 0.2 + seed, Math.cos(tl * 0.25) * 0.5)).slerp(SEAT.q, trnaK);
  return out.compose(p, tmp.q, SEAT.s);
}

export function Station({ aa, codon, lag = 0, detail = false, labels = false }: StationProps) {
  const [P] = useState(() => ({
    trna: { ball: new Pen(null), stick: new Pen(null), anti: new Pen(null) } as TrnaPens,
    cplx: { ball: new Pen(null), stick: new Pen(null), anti: new Pen(null), end: new Pen(null) } as TrnaPens,
    aa: new Pen(null),
    atpB: new Pen(null),
    atpS: new Pen(null),
    ampB: new Pen(null),
    ampS: new Pen(null),
    ppB: new Pen(null),
    ppS: new Pen(null),
    phos: new Pen(null),
    bond: new Pen(null),
    texts: new Texts(),
  }));
  const seed = useMemo(() => lag * 3.7 + aa.length, [lag, aa]);
  const body = useMemo(() => blobGeometry(1, 0.12, 21, 4), []);
  const seq = useMemo(() => trnaSequence(codon), [codon]);
  const col = aaColor(aa);
  const atpCol = ATP_COLORS;

  useFrame(({ camera }) => {
    const tl = clock.get().t - lag;
    const s = stationAt(tl, seed);
    P.texts.toward.copy(camera.position).normalize();
    const joined = s.xferK > 0.5;
    // the complex fades out as it goes off to the ribosomes
    const gone = 1 - ramp(tl, K.release[1] - 1.5, K.release[1] + 1.5);
    // the amino acid: alone, then part of the complex
    if (gone > 0.08) (joined ? P.cplx.ball : P.aa).ball(s.aa, 0.95 * gone, col);
    const big = detail ? 1 : 2;
    if (gone > 0.4) P.texts.put(aa, tmp.a.copy(s.aa).add(tmp.b.set(0, 1.4 * big, 0)), 1.1 * big, "#ffffff", 1);
    // ATP (whole until the bond forms), then AMP and the pyrophosphate apart
    const whole = s.bondK < 0.5;
    const bA = whole ? P.atpB : P.ampB;
    const sA = whole ? P.atpS : P.ampS;
    const ampSize = 1 - ramp(tl, K.ampOff[1] - 0.6, K.ampOff[1] + 2);
    if (ampSize > 0.01) {
      bA.ball(s.amp.A, 0.75 * ampSize, atpCol.adenine);
      bA.ball(s.amp.R, 0.6 * ampSize, atpCol.ribose);
      bA.ball(s.amp.Pa, 0.5 * ampSize, atpCol.phosphate);
      sA.stick(s.amp.A, s.amp.R, 0.18 * ampSize, "#d1d1d6");
      sA.stick(s.amp.R, s.amp.Pa, 0.18 * ampSize, "#d1d1d6");
      P.texts.put(whole ? "ATP" : "AMP", tmp.a.copy(s.amp.A).add(tmp.b.set(0.4, -1.3 * big, 0)), 0.95 * big, "#ffffff", 0.8);
    }
    const ppSize = 1 - ramp(tl, K.ppSplit[1] + 1, K.ppSplit[1] + 4);
    if (ppSize > 0.01) {
      const pB = whole ? P.atpB : s.splitK > 0.5 ? P.phos : P.ppB;
      pB.ball(s.pp.Pb, 0.5 * ppSize, atpCol.phosphate);
      pB.ball(s.pp.Pg, 0.5 * ppSize, atpCol.phosphate);
      if (whole) P.atpS.stick(s.amp.Pa, s.pp.Pb, 0.18, "#d1d1d6");
      if (s.splitK < 0.5) (whole ? P.atpS : P.ppS).stick(s.pp.Pb, s.pp.Pg, 0.18 * ppSize, "#d1d1d6");
      if (!whole) {
        if (s.splitK < 0.5) P.texts.put("P–P", tmp.a.copy(s.pp.Pb).lerp(s.pp.Pg, 0.5).add(tmp.b.set(0, 1.1, 0)), 0.9, "#ffd60a", 0.8);
        else {
          P.texts.put("P", tmp.a.copy(s.pp.Pb).add(tmp.b.set(0, 1, 0)), 0.9, "#ffd60a", 0.8);
          P.texts.put("P", tmp.a.copy(s.pp.Pg).add(tmp.b.set(0, 1, 0)), 0.9, "#ffd60a", 0.8);
        }
      }
    }
    // the bond of the amino acid: to AMP (activation), then to the tRNA's end (the transfer)
    const toAmp = s.bondK * (1 - ramp(tl, K.transfer[0], K.transfer[0] + 1.6));
    if (toAmp > 0.02) P.bond.stick(s.aa, tmp.a.copy(s.aa).lerp(s.amp.Pa, toAmp), 0.22, "#ffd60a");
    // the tRNA
    const shown = ramp(tl, K.trnaIn[0] - 4, K.trnaIn[0] - 2.5) * gone;
    if (shown > 0.08) {
      trnaMatrix(tl, seed, s.trnaK, s.away, tmp.m);
      // thinner as it comes and goes (its shape stays: its end stays on the amino acid)
      drawTrna(joined ? P.cplx : P.trna, tmp.m, seq, 0, shown, shown > 0.5 ? P.texts : undefined, false, !detail);
      const end = tmp.c.set(...L_AA_SITE).applyMatrix4(tmp.m);
      const toTrna = ramp(tl, K.transfer[0] + 1, K.transfer[1]);
      if (toTrna > 0.02) P.bond.stick(s.aa, tmp.a.copy(s.aa).lerp(end, toTrna), 0.22 * shown, "#ffd60a");
    }
    for (const p of [P.trna.ball, P.trna.stick, P.trna.anti, P.cplx.ball, P.cplx.stick, P.cplx.anti, P.cplx.end!, P.aa, P.atpB, P.atpS, P.ampB, P.ampS, P.ppB, P.ppS, P.phos, P.bond]) p.done();
    P.texts.done();
  });

  const sites: Vec3[] = [SITE.aa.toArray() as Vec3, SITE.atp.toArray() as Vec3, SITE.trna.toArray() as Vec3];
  return (
    <group>
      <Pick id="enzyme">
        {/* a broad, kidney-like enzyme */}
        <mesh geometry={body} scale={[10.5, 7, 4.2]} position={[-0.5, 0, 0]}>
          <meshStandardMaterial color={ENZYME_COLOR} roughness={0.55} emissive="#0b2a5a" />
        </mesh>
      </Pick>
      {detail && (
        <Pick id="sites">
          {sites.map((p, i) => (
            <mesh key={i} position={p} rotation={[0, 0, 0]}>
              <torusGeometry args={[1.25, 0.14, 10, 32]} />
              <meshStandardMaterial color="#cfe3ff" emissive="#3a5a8a" roughness={0.3} />
            </mesh>
          ))}
        </Pick>
      )}
      <Pick id="aminoacid">
        <Instances kind="ball" max={2} pen={P.aa} emissive={0.15} />
      </Pick>
      <Pick id="atp">
        <Instances kind="ball" max={6} pen={P.atpB} emissive={0.15} />
        <Instances kind="stick" max={6} pen={P.atpS} />
      </Pick>
      <Pick id="amp">
        <Instances kind="ball" max={4} pen={P.ampB} emissive={0.15} />
        <Instances kind="stick" max={4} pen={P.ampS} />
      </Pick>
      <Pick id="pp">
        <Instances kind="ball" max={3} pen={P.ppB} emissive={0.2} />
        <Instances kind="stick" max={2} pen={P.ppS} />
      </Pick>
      <Pick id="phosphates">
        <Instances kind="ball" max={3} pen={P.phos} emissive={0.2} />
      </Pick>
      <Pick id="aabond">
        <Instances kind="stick" max={3} pen={P.bond} emissive={0.35} />
      </Pick>
      <Pick id="trna">
        <Instances kind="ball" max={80} pen={P.trna.ball} roughness={0.35} />
        <Instances kind="stick" max={160} pen={P.trna.stick} roughness={0.4} />
        <Instances kind="stick" max={4} pen={P.trna.anti} emissive={0.25} />
      </Pick>
      <Pick id="complex">
        <Instances kind="ball" max={84} pen={P.cplx.ball} roughness={0.35} />
        <Instances kind="stick" max={160} pen={P.cplx.stick} roughness={0.4} />
        <Instances kind="stick" max={4} pen={P.cplx.anti} emissive={0.25} />
        <Instances kind="ball" max={6} pen={P.cplx.end!} emissive={0.3} />
      </Pick>
      <TextPool max={detail ? 100 : 24} pool={P.texts} />
      {labels && <StationLabels lag={lag} seed={seed} detail={detail} />}
    </group>
  );
}

/** the labels of an enzyme's work; `frame` places them when the enzyme is drawn moved and scaled (labels keep their size,
 *  so they are drawn outside its group) */
export function StationLabels({ lag, seed, detail, frame }: { lag: number; seed: number; detail: boolean; frame?: THREE.Matrix4 }) {
  const far = (out: THREE.Vector3) => out.set(1e4, 0, 0);
  const st = (t: number) => stationAt(t - lag, seed);
  return (
    <group>
      <FramedLabel frame={frame} id="enzyme" where={(_, out) => out.set(-4, -6.4, 4.2)} />
      <FramedLabel frame={frame} id="aminoacid" where={(t, out) => (st(t).xferK > 0.5 ? far(out) : out.copy(st(t).aa).add(tmp.b.set(-1.8, 3.2, 0)))} />
      <FramedLabel frame={frame} id="atp" where={(t, out) => (st(t).bondK > 0.5 ? far(out) : out.copy(st(t).amp.R).add(tmp.b.set(1.2, -2.6, 0)))} />
      <FramedLabel frame={frame} id="amp" where={(t, out) => (st(t).bondK < 0.5 || st(t).ampK > 0.7 ? far(out) : out.copy(st(t).amp.R).add(tmp.b.set(1.2, -2.6, 0)))} />
      <FramedLabel frame={frame} id="pp" where={(t, out) => (st(t).bondK < 0.5 || st(t).splitK > 0.5 || t - lag > K.ppSplit[1] ? far(out) : out.copy(st(t).pp.Pg).add(tmp.b.set(0.6, 1.8, 0)))} />
      <FramedLabel frame={frame} id="phosphates" where={(t, out) => (st(t).splitK < 0.5 || t - lag > K.ppSplit[1] + 3 ? far(out) : out.copy(st(t).pp.Pg).add(tmp.b.set(0.6, 1.8, 0)))} />
      <FramedLabel
        frame={frame}
        id="trna"
        where={(t, out) => {
          const tl = t - lag;
          if (tl < K.trnaIn[0] - 2 || st(t).xferK > 0.5) return far(out);
          trnaMatrix(tl, seed, st(t).trnaK, st(t).away, tmp.m);
          return out.set(-2, -3, 0).applyMatrix4(tmp.m);
        }}
      />
      <FramedLabel
        frame={frame}
        id="complex"
        where={(t, out) => {
          const tl = t - lag;
          if (st(t).xferK < 0.5 || tl > K.release[1]) return far(out);
          trnaMatrix(tl, seed, st(t).trnaK, st(t).away, tmp.m);
          return out.set(6, 2, 0).applyMatrix4(tmp.m);
        }}
      />
      {detail && (
        <>
          <FramedLabel frame={frame} id="sites" where={(t, out) => (t - lag > K.aaIn[0] - 0.5 ? far(out) : out.copy(SITE.atp).add(tmp.b.set(0, 1.4, 0)))} />
          <FramedLabel
            frame={frame}
            id="aabond"
            where={(t, out) => {
              const s = st(t);
              if (s.bondK < 0.6 || s.relK > 0.1) return far(out);
              return out.copy(s.aa).add(tmp.b.set(2.8, -0.6, 0.4));
            }}
          />
        </>
      )}
    </group>
  );
}

/** a moving label placed through a frame (an enzyme drawn moved and scaled) */
function FramedLabel({ id, where, frame }: { id: string; where: (t: number, out: THREE.Vector3) => THREE.Vector3; frame?: THREE.Matrix4 }) {
  return <MovingLabel id={id} where={(t, out) => (frame ? where(t, out).applyMatrix4(frame) : where(t, out))} />;
}
