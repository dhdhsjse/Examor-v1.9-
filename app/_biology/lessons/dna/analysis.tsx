"use client";
// The structural unity of DNA — the analysis of DNA (a diagram). A piece of DNA, two chains of nucleotides; partial
// hydrolysis cuts the links between them: separate nucleotides, of four kinds; total hydrolysis cuts each nucleotide in
// three: phosphoric acid, deoxyribose, and a base (A, T, G or C). The piles: as much phosphoric acid as deoxyribose, and as
// many A as T, as many G as C (Chargaff).

import { useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import * as THREE from "three";
import { clock, useAfter } from "../../core/clock";
import type { Tx, Vec3 } from "../../core/lesson";
import { ramp } from "../../core/math";
import { tx, useLang } from "../../i18n";
import { Instances, Pen } from "../../view3d/inst";
import { textMaterial } from "../../view3d/inst";
import { Label } from "../../view3d/Label";
import { Pick } from "../../view3d/Pick";
import { BASE_COLOR } from "../proteins/bubble";
import { PART_COLOR } from "../proteins/nucleotides";
import { STRAND1, STRAND2, T_PARTIAL, T_PIECE, T_TOTAL } from "./timing";

export const PHOSPHATE_COLOR = PART_COLOR.phosphate;
export const SUGAR_COLOR = PART_COLOR.deoxyribose;
type B = "A" | "T" | "G" | "C";

/** every nucleotide of the piece: its base, its place in the chains */
const NUCS = [...STRAND1, ...STRAND2].map((b, i) => ({ b: b as B, strand: i < 12 ? 0 : 1, j: i % 12 }));

const SP = 2.2;
const xOf = (j: number) => (j - 5.5) * SP;
/** in the piece: the two chains face each other, their bases toward the middle */
function inPiece(n: (typeof NUCS)[number], out: { p: THREE.Vector3; dir: number }) {
  const y = n.strand === 0 ? 2.2 : -2.2;
  out.p.set(xOf(n.strand === 0 ? n.j : 11 - n.j), y, 0);
  out.dir = n.strand === 0 ? -1 : 1;
  return out;
}

const KINDS: B[] = ["A", "T", "G", "C"];
/** after partial hydrolysis: the nucleotides in four groups (by base) */
const GROUP_X: Record<B, number> = { A: -10.5, T: -3.5, G: 3.5, C: 10.5 };
const rank = (() => {
  const seen: Record<string, number> = {};
  return NUCS.map((n) => (seen[n.b] = (seen[n.b] ?? -1) + 1));
})();
function inGroup(i: number, out: THREE.Vector3) {
  const n = NUCS[i];
  const r = rank[i];
  return out.set(GROUP_X[n.b] + ((r % 2) - 0.5) * 2.6, -4 + Math.floor(r / 2) * 2.4, 0);
}

/** after total hydrolysis: six piles (phosphoric acid, deoxyribose, A, T, G, C), stacked four wide */
const PILE_X = { P: -15, S: -8.5, A: -1.5, T: 4, G: 9.5, C: 15 } as const;
function inPile(kind: keyof typeof PILE_X, k: number, out: THREE.Vector3) {
  return out.set(PILE_X[kind] + ((k % 4) - 1.5) * 1.0, -5.6 + Math.floor(k / 4) * 1.0, 0);
}

const pBall = new Pen(null);
const pBox = new Pen(null);
const pLink = new Pen(null);
const S = { p: new THREE.Vector3(), q: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), d: new THREE.Vector3() };
const PIECE = { p: new THREE.Vector3(), dir: 1 };

/** a nucleotide's three parts at its place p (the base toward dir): phosphate, sugar, base */
function parts(p: THREE.Vector3, dir: number, ph: THREE.Vector3, su: THREE.Vector3, ba: THREE.Vector3) {
  ph.set(p.x - 0.75, p.y + 0.15 * -dir, p.z);
  su.set(p.x + 0.15, p.y, p.z);
  ba.set(p.x + 0.15, p.y + dir * 1.15, p.z);
}

export function AnalysisScene() {
  useFrame(() => {
    const t = clock.get().t;
    const shown = ramp(t, T_PIECE[0], T_PIECE[1]);
    if (shown <= 0.01) {
      pBall.done();
      pBox.done();
      pLink.done();
      return;
    }
    const cut = ramp(t, T_PARTIAL[0], T_PARTIAL[0] + 1);
    const group = ramp(t, T_PARTIAL[0] + 1, T_PARTIAL[1]);
    const split = ramp(t, T_TOTAL[0], T_TOTAL[0] + 1.2);
    const pile = ramp(t, T_TOTAL[0] + 1, T_TOTAL[1]);
    const count = { P: 0, S: 0, A: 0, T: 0, G: 0, C: 0 };
    const { p, a, b, c, d, q } = S;
    for (let i = 0; i < NUCS.length; i++) {
      const n = NUCS[i];
      inPiece(n, PIECE);
      inGroup(i, q);
      p.lerpVectors(PIECE.p, q, group);
      const dir = PIECE.dir * (1 - group) + 1 * group;
      parts(p, dir, a, b, c);
      // each part on its way to its pile (and pulled apart a little first)
      const kP = count.P++;
      const kS = count.S++;
      const kB = count[n.b]++;
      a.x -= 0.5 * split;
      c.y += 0.4 * split * dir;
      if (pile > 0) {
        a.lerp(inPile("P", kP, d), pile);
        b.lerp(inPile("S", kS, d), pile);
        c.lerp(inPile(n.b, kB, d), pile);
      }
      pBall.ball(a, 0.36 * shown, PHOSPHATE_COLOR);
      pBall.ball(b, 0.42 * shown, SUGAR_COLOR);
      pBox.box(c, 0.5 * shown, (0.95 - 0.45 * pile) * shown, 0.35 * shown, BASE_COLOR[n.b]);
      // the bonds inside a nucleotide, until total hydrolysis cuts them
      const inside = (1 - split) * shown;
      if (inside > 0.02) {
        pLink.stick(a, b, 0.09 * inside, "#d1d1d6");
        pLink.stick(b, c, 0.09 * inside, "#d1d1d6");
      }
    }
    // the links along each chain (sugar → next phosphate), until partial hydrolysis cuts them
    const along = (1 - cut) * shown;
    if (along > 0.02) {
      for (let i = 0; i < NUCS.length; i++) {
        const n = NUCS[i];
        if (n.j === 11) continue;
        const next = NUCS.findIndex((m) => m.strand === n.strand && m.j === n.j + 1);
        inPiece(n, PIECE);
        parts(PIECE.p, PIECE.dir, a, b, c);
        inPiece(NUCS[next], PIECE);
        parts(PIECE.p, PIECE.dir, d, q, p);
        pLink.stick(b, d, 0.1 * along, "#ffd60a");
      }
    }
    pBall.done();
    pBox.done();
    pLink.done();
  });
  return (
    <group>
      <Pick id="nucleotide">
        <Instances kind="ball" max={NUCS.length * 2} pen={pBall} emissive={0.15} />
        <Instances kind="box" max={NUCS.length} pen={pBox} emissive={0.18} />
        <Instances kind="stick" max={NUCS.length * 3} pen={pLink} emissive={0.2} />
      </Pick>
      <Names />
    </group>
  );
}

const PILE_NAMES: { at: Vec3; text: Tx; color: string }[] = [
  { at: [PILE_X.P, -7.4, 0], text: { en: "Phosphoric acid", fr: "Acide phosphorique", ar: "حمض الفوسفور" }, color: PHOSPHATE_COLOR },
  { at: [PILE_X.S, -7.4, 0], text: { en: "Deoxyribose", fr: "Désoxyribose", ar: "ريبوز منقوص الأكسجين" }, color: SUGAR_COLOR },
  ...KINDS.map((k) => ({ at: [PILE_X[k], -7.4, 0] as Vec3, text: { en: k, fr: k, ar: k }, color: BASE_COLOR[k] })),
];

/** the names under the piles, the counts, and the labels of the whole */
function Names() {
  const lang = useLang();
  const piece = useAfter(T_PIECE[1]);
  const partial = useAfter(T_PARTIAL[1]);
  const total = useAfter(T_TOTAL[1]);
  const groups = useMemo(() => KINDS.map((k) => ({ k, at: [GROUP_X[k], -6.4, 0] as Vec3 })), []);
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const n of NUCS) c[n.b] = (c[n.b] ?? 0) + 1;
    return c;
  }, []);
  return (
    <group>
      {partial &&
        !total &&
        groups.map((g) => <Word key={g.k} at={g.at} text={`${g.k}`} color={BASE_COLOR[g.k]} />)}
      {total &&
        PILE_NAMES.map((n, i) => (
          <group key={i}>
            <Word at={n.at} text={tx(n.text, lang)} color={n.color} h={0.75} />
            <Word at={[n.at[0], n.at[1] - 1.05, 0]} text={`${i < 2 ? NUCS.length : counts[KINDS[i - 2]]}`} color="#f5f5f7" h={0.75} />
          </group>
        ))}
      <Label id="dna" at={[xOf(2), 3.4, 0]} visible={piece && !partial} />
      <Label id="nucleotide" at={[GROUP_X.A, 2.0, 0]} visible={partial && !total} />
      <Label id="phosphate" at={[PILE_X.P, 0.2, 0]} visible={total} />
      <Label id="deoxyribose" at={[PILE_X.S, 0.2, 0]} visible={total} />
      <Label id="bases" at={[PILE_X.G, -1.2, 0]} visible={total} />
    </group>
  );
}

function Word({ at, text, color, h = 0.9 }: { at: Vec3; text: string; color: string; h?: number }) {
  const m = useMemo(() => textMaterial(text, color, 56), [text, color]);
  return <sprite position={at} material={m} scale={[h * (m.userData.aspect as number), h, 1]} renderOrder={6} />;
}
