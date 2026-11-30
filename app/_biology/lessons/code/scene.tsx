"use client";
// The genetic code, one level (a diagram, no real scale). First the count: four bases, one letter gives 4 words, two
// letters 16, three letters 64: enough for the 20 amino acids (a 4 × 4 × 4 cube, each small cube a codon coloured by
// its amino acid). The cube unfolds into the code table (first letter: the rows, second: the columns, third: the lines
// in a cell). Then the β-globin mRNA is read under it: a frame slides one nucleotide at a time to AUG, then three by
// three; each codon is linked to its cell and its amino acid comes down to join the chain. The stop codon gives none.
// Last, several codons of the strand that give the same amino acid are shown together.

import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { clock } from "../../core/clock";
import { ramp, smooth } from "../../core/math";
import { view } from "../../core/view";
import { currentLang } from "../../i18n";
import { Instances, MovingLabel, Pen, TextPool, Texts } from "../../view3d/inst";
import { C } from "../../view3d/materials";
import { Pick } from "../../view3d/Pick";
import { BASE_COLOR } from "../proteins/bubble";
import { AA_NAME, type AA, aaColor, translate } from "../proteins/code";
import { CODON_TONES, RIBO_COLORS } from "../proteins/ribosome";
import { CODONS, codonNumber, CUT_AFTER, SKIPPED_AA, STOP } from "../proteins/trl";
import { type Base, SKIPPED } from "../proteins/tx";
import * as R from "./read";

const B = "UCAG";
const AA20 = Object.keys(AA_NAME) as AA[];

// ── where things are ────────────────────────────────────────────────────────────────────────────────────────────────

/** the count: the cube's centre, its pitch, the ring of the 20 amino acids */
const C1 = new THREE.Vector3(-6, 6.5, 0);
const P = 2.6;
const RING = new THREE.Vector3(14, 6.5, 0);
const RING_R = 5;
/** the table: cells of 4 lines, 4 × 4 cells */
const CW = 6;
const LH = 1.15;
const GAP_C = 0.5;
const GAP_B = 0.5;
const TABLE_W = 4 * CW + 3 * GAP_C;
const TABLE_H = 16 * LH + 3 * GAP_B;
const CT = new THREE.Vector3(0, 8, 0);
const TOP = CT.y + TABLE_H / 2;
const LEFT = CT.x - TABLE_W / 2;
/** the strand: backbone, base tips, amino acids above */
const Y_S = -9;
const Y_TIP = -7.4;
const Y_B = -5.5;
const FRAME_Y: [number, number] = [-9.75, -6.85];

const rowY = (i: number, k: number) => TOP - (4 * i + k + 0.5) * LH - i * GAP_B;
const colX = (j: number) => LEFT + j * (CW + GAP_C) + CW / 2;
const cellOf = (codon: string, out: THREE.Vector3) => out.set(colX(B.indexOf(codon[1])), rowY(B.indexOf(codon[0]), B.indexOf(codon[2])), 0);

const GREEN = RIBO_COLORS.start;
const RED = RIBO_COLORS.stop;
const NEUTRAL = new THREE.Color("#636366");
const BLACK = new THREE.Color("#000000");

/** a codon's own colour: its amino acid's, green for AUG, red for a stop codon */
function codonColor(codon: string): string {
  const aa = translate(codon);
  if (aa === "Stop") return RED;
  if (codon === "AUG") return GREEN;
  return aaColor(aa);
}

const W = {
  a: new THREE.Vector3(),
  b: new THREE.Vector3(),
  c: new THREE.Vector3(),
  d: new THREE.Vector3(),
  e: new THREE.Vector3(),
  q: new THREE.Quaternion(),
  r: new THREE.Quaternion(),
  eu: new THREE.Euler(),
  col: new THREE.Color(),
  id: new THREE.Quaternion(),
};

// ── the 64 boxes: tiles, cube, table ────────────────────────────────────────────────────────────────────────────────

/** when box (i, j, k) appears: one letter (j = k = 0), two letters (k = 0), three letters */
function appearAt(i: number, j: number, k: number): number {
  if (j === 0 && k === 0) return 0.8 + i * 0.5;
  if (k === 0) return 5.6 + (i * 3 + j - 1) * 0.17;
  return 10.6 + ((k - 1) * 16 + i * 4 + j) * 0.045;
}

/** box (i, j, k) at time t: where, its size and turn; returns how shown it is (0 … 1) and how far it has gone into the
 *  table (0 … 1) */
function boxAt(i: number, j: number, k: number, t: number, pos: THREE.Vector3, size: THREE.Vector3, q: THREE.Quaternion) {
  const s = ramp(t, appearAt(i, j, k), appearAt(i, j, k) + 0.7);
  if (s <= 0) return { s: 0, u: 0 };
  const g2 = ramp(t, 5.4, 6.6);
  const g3 = ramp(t, 10.4, 11.6);
  const turn = ramp(t, 10.8, 13) * (1 - ramp(t, 15, 16.4));
  q.setFromEuler(W.eu.set(0.32 * turn, -0.6 * turn, 0));
  pos.set((j - 1.5 * g2) * P, (1.5 - i) * P, (1.5 * g3 - k) * P).applyQuaternion(q).add(C1);
  const order = i * 16 + k * 4 + j;
  const u = ramp(t, 15.6 + order * 0.075, 15.6 + order * 0.075 + 1.4);
  if (u > 0) {
    const cell = cellOf(B[i] + B[j] + B[k], W.e);
    pos.lerp(cell, u).add(W.d.set(0, 0, 4 * Math.sin(Math.PI * u)));
    q.slerp(W.id, u);
  }
  size.set(2 + (CW - 0.12 - 2) * u, 2 + (LH - 0.1 - 2) * u, 2 + (0.45 - 2) * u).multiplyScalar(s);
  return { s, u };
}

// ── what is drawn every frame ───────────────────────────────────────────────────────────────────────────────────────

const pens = {
  cube: new Pen(null),
  cell: new Pen(null),
  hi: new Pen(null),
  ring: new Pen(null),
  ntBall: new Pen(null),
  ntStick: new Pen(null),
  stBall: new Pen(null),
  stStick: new Pen(null),
  spBall: new Pen(null),
  spStick: new Pen(null),
  frame: new Pen(null),
  beam: new Pen(null),
  beamEnd: new Pen(null),
  bead: new Pen(null),
  bond: new Pen(null),
  halo: new Pen(null),
};
const texts = new Texts();

const WORDS = {
  first: { en: "1st", fr: "1re", ar: "1" },
  second: { en: "2nd letter", fr: "2e lettre", ar: "الحرف الثاني" },
  third: { en: "3rd", fr: "3e", ar: "3" },
  stop: { en: "Stop", fr: "Stop", ar: "توقف" },
} as const;
const word = (k: keyof typeof WORDS) => WORDS[k][currentLang()] ?? WORDS[k].en;

export function CodeScene() {
  return (
    <group>
      <Pick id="codon">
        <Instances kind="box" max={64} pen={pens.cube} roughness={0.5} emissive={0.08} />
      </Pick>
      <Pick id="codetable">
        <Instances kind="box" max={64} pen={pens.cell} roughness={0.6} emissive={0.05} />
        <Instances kind="box" max={72} pen={pens.hi} opacity={0.3} emissive={0.6} />
        <Instances kind="stick" max={8} pen={pens.beam} emissive={0.7} />
        <Instances kind="ball" max={8} pen={pens.beamEnd} emissive={0.7} />
      </Pick>
      <Pick id="aminoacid">
        <Instances kind="ball" max={20} pen={pens.ring} roughness={0.3} emissive={0.15} />
        <Instances kind="ball" max={40} pen={pens.bead} roughness={0.3} emissive={0.15} />
        <Instances kind="ball" max={20} pen={pens.halo} opacity={0.28} emissive={0.6} />
      </Pick>
      <Pick id="peptidebond">
        <Instances kind="stick" max={20} pen={pens.bond} emissive={0.3} />
      </Pick>
      <Pick id="mrna">
        <Instances kind="ball" max={100} pen={pens.ntBall} />
        <Instances kind="stick" max={200} pen={pens.ntStick} />
      </Pick>
      <Pick id="startcodon">
        <Instances kind="ball" max={3} pen={pens.stBall} emissive={0.25} />
        <Instances kind="stick" max={8} pen={pens.stStick} emissive={0.25} />
      </Pick>
      <Pick id="stopcodon">
        <Instances kind="ball" max={3} pen={pens.spBall} emissive={0.25} />
        <Instances kind="stick" max={8} pen={pens.spStick} emissive={0.25} />
      </Pick>
      <Pick id="frame">
        <Instances kind="stick" max={16} pen={pens.frame} emissive={0.6} />
      </Pick>
      <Draw />
      <TextPool max={300} pool={texts} />
      <Labels />
    </group>
  );
}

const FAR = (out: THREE.Vector3) => out.set(1e4, 0, 0);
/** the reading frame goes when the groups are shown */
const T_FRAME_OFF = R.GROUPS[0].at[0];

function Labels() {
  return (
    <group>
      <MovingLabel id="bases" where={(t, out) => (t > 0.8 && t < 5.4 ? out.copy(C1).add(W.a.set(-0.6 * P, 1.5 * P, 0)) : FAR(out))} />
      <MovingLabel id="codon" where={(t, out) => (t > 11.5 && t < 15.4 ? out.copy(C1).add(W.a.set(-2.1 * P, 1.2 * P, 0)) : FAR(out))} />
      <MovingLabel id="aminoacid" where={(t, out) => (t > 1 && t < 15 ? out.copy(RING).add(W.a.set(0, RING_R + 0.9, 0)) : FAR(out))} />
      <MovingLabel id="codetable" where={(t, out) => (t > 22 ? out.set(LEFT + TABLE_W + 5, TOP - 3, 0) : FAR(out))} />
      <MovingLabel
        id="mrna"
        where={(t, out) => {
          if (t < 26.5) return FAR(out);
          const v = R.strandView(t);
          return out.set((R.slot(R.N_STRAND - 5) - v.focus) * v.sp + v.x0, Y_TIP + 0.4, 0);
        }}
      />
      <MovingLabel
        id="frame"
        where={(t, out) => {
          if (t < 26.5 || t > T_FRAME_OFF) return FAR(out);
          const v = R.strandView(t);
          const f = R.frameAt(t);
          return out.set((f.slot - v.focus) * v.sp + v.x0 + 1.5 * v.sp + 0.5, Y_S + 0.5, 0);
        }}
      />
      <MovingLabel
        id="chain"
        where={(t, out) => {
          if (t < R.T_FREE[1]) return FAR(out);
          const v = R.strandView(t);
          // left of the chain's first amino acid (above the chain is the table)
          return out.set((R.codonSlot(0) - v.focus) * v.sp + v.x0 - 4.4, Y_B + 1.4 * ramp(t, R.T_FREE[0], R.T_FREE[1]) - 0.2, 0);
        }}
      />
    </group>
  );
}

function Draw() {
  useFrame(({ camera }) => {
    const t = clock.get().t;
    texts.toward.copy(camera.position).normalize();
    const picked = view.get().codeAa;
    drawCount(t);
    drawBoxes(t, picked);
    if (t >= R.T_STRAND_IN[0]) drawStrand(t, picked);
    for (const p of Object.values(pens)) p.done();
    texts.done();
  });
  return null;
}

/** the count: the words "4¹ = 4", "4² = 16", "4³ = 64" against 20, and the 20 amino acids in a ring */
function drawCount(t: number) {
  const n = t < 5.4 ? 1 : t < 10.4 ? 2 : 3;
  if (t > 1.4 && t < 15.2) {
    const [left, right, ok] = n === 1 ? ["4¹ = 4", "< 20", false] : n === 2 ? ["4² = 16", "< 20", false] : ["4³ = 64", "> 20", true];
    texts.put(left, W.a.set(C1.x - 2, C1.y + 8.2, 0), 1.6, "#ffffff", 0);
    texts.put(right, W.a.set(C1.x + 3.6, C1.y + 8.2, 0), 1.6, ok ? GREEN : RED, 0);
  }
  const gone = ramp(t, 15, 16.2);
  if (gone >= 1) return;
  for (let a = 0; a < 20; a++) {
    const s = ramp(t, 0.5 + a * 0.05, 1.1 + a * 0.05) * (1 - gone);
    if (s <= 0) continue;
    const th = (Math.PI * 2 * a) / 20 + Math.PI / 2 + t * 0.04;
    const p = W.a.set(Math.cos(th) * RING_R, Math.sin(th) * RING_R, 0).add(RING);
    pens.ring.ball(p, 0.6 * s, aaColor(AA20[a]));
    if (s > 0.6) texts.put(AA20[a], W.b.copy(p).add(W.c.set(0, 0.95, 0)), 0.55, "#ffffff", 0.4);
  }
  if (t > 1.4) texts.put("20", RING, 2.2, "#ffffff", 0);
}

/** the codon being read (for the table's light), the group shown, and how lit a cell is */
function cellLight(codon: string, t: number, picked: string | null): { level: number; hi: string | null } {
  const aa = translate(codon);
  if (t < R.T_STRAND_IN[0]) return { level: 0.5, hi: null };
  const r = R.readingAt(t);
  const g = R.groupAt(t);
  if (g) {
    const G = R.GROUPS[g.g];
    if (G.codons.some((c) => CODONS[c] === codon)) return { level: 0.5 + 0.5 * g.k, hi: g.k > 0.1 ? "#ffffff" : null };
    if (aa === G.aa) return { level: 0.5 + 0.35 * g.k, hi: g.k > 0.1 ? aaColor(G.aa) : null };
  } else if (r !== null) {
    if (CODONS[r] === codon) return { level: 1, hi: "#ffffff" };
    if (translate(CODONS[r]) === aa) return { level: 0.8, hi: null };
  }
  if (picked !== null && aa === picked) return { level: 0.9, hi: aa === "Stop" ? RED : aaColor(aa as AA) };
  return { level: 0.45, hi: null };
}

function drawBoxes(t: number, picked: string | null) {
  const pos = W.a;
  const size = W.b;
  const q = W.q;
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++)
      for (let k = 0; k < 4; k++) {
        const { s, u } = boxAt(i, j, k, t, pos, size, q);
        if (s <= 0) continue;
        const codon = B[i] + B[j] + B[k];
        // grey while counting, then the colour of the codon's amino acid
        const tone = ramp(t, 11.8, 13.4);
        const light = cellLight(codon, t, picked);
        const col = W.col.set(codonColor(codon)).lerp(BLACK, 1 - (u > 0 ? light.level : 0.85));
        col.lerp(NEUTRAL, 1 - tone);
        if (u < 0.98) pens.cube.box(pos, size.x, size.y, size.z, col, q);
        else {
          pens.cell.box(pos, size.x, size.y, size.z, col);
          if (light.hi) pens.hi.box(pos, size.x + 0.35, size.y + 0.25, 0.9, light.hi);
          const aa = translate(codon);
          texts.put(`${codon}  ${aa === "Stop" ? "Stop" : aa}`, W.c.copy(pos).add(W.d.set(0, 0, 0.35)), 0.8, light.level > 0.7 ? "#ffffff" : "#d1d1d6", 0.25);
        }
        // the letters while counting: one letter, then two
        if (k === 0 && s > 0.5 && t < 10.4) {
          if (t < 5.6 && j === 0) texts.put(B[i], W.c.copy(pos).add(W.d.set(0, 0, 1.1)), 1.3, BASE_COLOR[B[i] as Base], 0.3);
          else if (t >= 5.6) texts.put(B[i] + B[j], W.c.copy(pos).add(W.d.set(0, 0, 1.1)), 1.05, "#ffffff", 0.3);
        }
      }
  // the table's headings: the first letter (rows), the second (columns), the third (lines)
  if (t > 21.6) {
    for (let i = 0; i < 4; i++) {
      texts.put(B[i], W.c.set(LEFT - 1.3, (rowY(i, 1) + rowY(i, 2)) / 2, 0), 1.6, BASE_COLOR[B[i] as Base], 0);
      texts.put(B[i], W.c.set(colX(i), TOP + 1.1, 0), 1.5, BASE_COLOR[B[i] as Base], 0);
      for (let k = 0; k < 4; k++) texts.put(B[k], W.c.set(LEFT + TABLE_W + 0.75, rowY(i, k), 0), 0.75, BASE_COLOR[B[k] as Base], 0);
    }
    texts.put(word("first"), W.c.set(LEFT - 1.3, TOP + 1.1, 0), 0.75, "#8e8e93", 0);
    texts.put(word("second"), W.c.set(CT.x, TOP + 2.6, 0), 0.8, "#8e8e93", 0);
    texts.put(word("third"), W.c.set(LEFT + TABLE_W + 0.75, TOP + 1.1, 0), 0.75, "#8e8e93", 0);
  }
}

/** a line from the strand (at x) to a codon's cell, drawn as far as k (0 … 1) */
function beam(x: number, codon: string, k: number, color: string) {
  if (k <= 0.01) return;
  const from = W.c.set(x, FRAME_Y[1], 0.3);
  const to = cellOf(codon, W.d).add(W.e.set(-CW / 2 + 0.4, 0, 0.45));
  to.lerpVectors(from, to, k);
  pens.beam.stick(from, to, 0.07, color);
  if (k > 0.95) pens.beamEnd.ball(to, 0.2, color);
}

/** a frame around three nucleotides whose middle is at x */
function frame(x: number, sp: number, color: string) {
  const w = 1.5 * sp + 0.25;
  const [y0, y1] = FRAME_Y;
  const r = 0.09;
  pens.frame.stick(W.c.set(x - w, y0, 0.2), W.d.set(x + w, y0, 0.2), r, color);
  pens.frame.stick(W.c.set(x - w, y1, 0.2), W.d.set(x + w, y1, 0.2), r, color);
  pens.frame.stick(W.c.set(x - w, y0, 0.2), W.d.set(x - w, y1, 0.2), r, color);
  pens.frame.stick(W.c.set(x + w, y0, 0.2), W.d.set(x + w, y1, 0.2), r, color);
}

const BEAD_AT = Array.from({ length: STOP }, () => new THREE.Vector3());

function drawStrand(t: number, picked: string | null) {
  const v = R.strandView(t);
  const X = (s: number) => (s - v.focus) * v.sp + v.x0;
  const ks = Math.max(v.sp / 1.3, 0.62);
  const prev = W.b;
  // the nucleotides
  for (let k = 0; k < R.N_STRAND; k++) {
    const x = X(R.slot(k));
    const inCode = k >= R.N_LEAD && k < R.N_LEAD + STOP * 3 + 3;
    const c = inCode ? Math.floor((k - R.N_LEAD) / 3) : -1;
    const read = c >= 0 && t >= R.LOCK[c];
    const col = c < 0 ? "#b8792a" : !read ? C.mrna : c === 0 ? GREEN : c === STOP ? RED : CODON_TONES[c % 2];
    const ball = c === 0 ? pens.stBall : c === STOP ? pens.spBall : pens.ntBall;
    const stick = c === 0 ? pens.stStick : c === STOP ? pens.spStick : pens.ntStick;
    const bb = W.a.set(x, Y_S, 0);
    ball.ball(bb, 0.36 * ks, col);
    const b = R.STRAND[k] as Base;
    stick.stick(bb, W.c.set(x, Y_TIP, 0), 0.17 * ks, BASE_COLOR[b]);
    texts.put(b, W.c.set(x, Y_S + (Y_TIP - Y_S) * 0.62, 0), 1.05 * ks, "#ffffff", 0.5);
    if (k > 0) {
      if (k === R.CUT_AT) {
        for (let i = 1; i < 7; i++) pens.ntBall.ball(W.c.lerpVectors(prev, bb, i / 7), 0.13 * ks, C.mrna);
        texts.put(`··· ${SKIPPED} nt ···`, W.c.lerpVectors(prev, bb, 0.5).add(W.d.set(0, -1.5, 0)), 0.75 * ks + 0.1, "#a1a1a6", 0);
      } else pens.ntStick.stick(prev, bb, 0.17 * ks, col);
    }
    prev.copy(bb);
    if (read && (k - R.N_LEAD) % 3 === 1) texts.put(String(codonNumber(c)), W.c.set(x, Y_S - 1.25, 0), 0.7, "#8e8e93", 0);
  }
  texts.put("5′", W.c.set(X(0) - 1.6 * ks, Y_S, 0), 1.1, C.mrna, 0);
  texts.put("3′", W.c.set(X(R.slot(R.N_STRAND - 1)) + 1.6 * ks, Y_S, 0), 1.1, C.mrna, 0);

  // the frame: sliding to AUG, then codon by codon, then on the stop codon
  const f = R.frameAt(t);
  if (t > 25.9 && t < T_FRAME_OFF) {
    const col = t < R.LOCK[0] ? "#a1a1a6" : f.codon === 0 ? GREEN : f.codon === STOP ? RED : "#ffffff";
    frame(X(f.slot), v.sp, col);
  }
  // the line from the codon read to its cell
  const last = R.lastLocked(t);
  if (last >= 0 && last < STOP && t - R.LOCK[last] < R.BEAM_SHOWN) {
    beam(X(R.codonSlot(last)), CODONS[last], ramp(t, R.LOCK[last] + R.BEAM[0], R.LOCK[last] + R.BEAM[1]), "#ffffff");
  }
  if (t >= R.LOCK[STOP] + 0.15 && t < R.T_FREE[1]) {
    const k = ramp(t, R.LOCK[STOP] + 0.15, R.LOCK[STOP] + 0.5);
    for (const s of ["UAA", "UAG", "UGA"]) beam(X(R.codonSlot(STOP)), s, k, RED);
  }

  // the amino acids: each comes down from its cell to above its codon, joined to the one before
  const lift = 1.4 * ramp(t, R.T_FREE[0], R.T_FREE[1]);
  const g = R.groupAt(t);
  const G = g ? R.GROUPS[g.g] : null;
  const r = 0.6 * Math.max(ks, 0.8);
  for (let c = 0; c < STOP; c++) {
    const b = R.beadAt(c, t);
    if (b <= 0) continue;
    const aa = translate(CODONS[c]) as AA;
    const home = W.a.set(X(R.codonSlot(c)), Y_B + lift, 0);
    const p = BEAD_AT[c];
    if (b < 1) {
      cellOf(CODONS[c], p).add(W.c.set(0, 0, 0.6));
      p.lerp(home, smooth(b)).add(W.c.set(0, 0, 3 * Math.sin(Math.PI * b)));
    } else p.copy(home);
    pens.bead.ball(p, r, aaColor(aa));
    texts.put(aa, W.c.copy(p).add(W.d.set(0, r + 0.5, 0)), 0.62, "#ffffff", 0.6);
    if ((G && G.codons.includes(c) && g!.k > 0.05) || aa === picked) pens.halo.ball(p, r * 1.8, aaColor(aa));
    const bk = R.bondAt(c, t);
    if (bk > 0) {
      const a = BEAD_AT[c - 1];
      if (c === CUT_AFTER + 1) {
        for (let i = 1; i < 6; i++) if (i / 6 <= bk) pens.bead.ball(W.c.lerpVectors(a, p, i / 6), 0.14, "#d1d1d6");
        if (bk > 0.9) texts.put(`··· ${SKIPPED_AA} aa ···`, W.c.lerpVectors(a, p, 0.5).add(W.d.set(0, 1.1, 0)), 0.6, "#a1a1a6", 0.3);
      } else pens.bond.stick(a, W.c.lerpVectors(a, p, bk), 0.15, "#ffd60a");
    }
  }
  if (t >= R.LOCK[STOP] + 0.2) texts.put(word("stop"), W.c.set(X(R.codonSlot(STOP)), Y_B, 0), 1.0, RED, 0.4);

  // several codons, one amino acid: their frames and their lines to the table
  if (G && g!.k > 0.05) {
    for (const c of G.codons) {
      frame(X(R.codonSlot(c)), v.sp, aaColor(G.aa));
      beam(X(R.codonSlot(c)), CODONS[c], g!.k, aaColor(G.aa));
      // the codon written out under its number, so the codons can be compared
      texts.put(CODONS[c], W.c.set(X(R.codonSlot(c)), Y_S - 2.5, 0), 1.0, aaColor(G.aa), 0.3);
    }
  }
}
