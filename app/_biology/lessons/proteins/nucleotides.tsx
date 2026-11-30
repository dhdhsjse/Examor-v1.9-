"use client";
// Protein synthesis, level 5: the nucleotides (1 unit = 1 Å), at the enzyme's active site. On the left the template DNA
// strand (deoxyribose, bases A T G C), on the right the mRNA being made (ribose, bases A U G C). Each step: a free
// ribonucleotide (phosphate + ribose + base) comes in, its base pairs with the template base by hydrogen bonds (2 for A–U,
// 3 for G–C), and its phosphate is bonded to the 3′ carbon side of the last nucleotide of the chain; then the chain moves
// on by one. Before the start the template is still paired with the other DNA strand (the enzyme breaks these hydrogen
// bonds to open the DNA); at the end the mRNA leaves and the two DNA strands pair again. Same clock as the level above:
// the nucleotide joined here is the one joined there.

import { useFrame } from "@react-three/fiber";
import { useSyncExternalStore } from "react";
import * as THREE from "three";
import { clock } from "../../core/clock";
import type { Vec3 } from "../../core/lesson";
import { ramp, smooth } from "../../core/math";
import { Instances, MovingLabel, Pen, TextPool, Texts } from "../../view3d/inst";
import { Label } from "../../view3d/Label";
import { Pick } from "../../view3d/Pick";
import { BASE_COLOR, STRAND_COLOR } from "./bubble";
import { ATOM_COLOR, ATOM_RADIUS, BASE_PART, type Nucleotide, nucleotide, type Part, RISE } from "./chem";
import { type Base, codingAt, GAP_FROM, MRNA, N_MRNA, stepOf, stepStart, T_CLOSE, T_OPEN, T_RELEASE, templateAt, xOf } from "./tx";

export const PART_COLOR: Record<Part, string> = {
  phosphate: "#ff9f0a",
  ribose: "#ffb340",
  deoxyribose: STRAND_COLOR.template,
  adenine: BASE_COLOR.A,
  guanine: BASE_COLOR.G,
  cytosine: BASE_COLOR.C,
  thymine: BASE_COLOR.T,
  uracil: BASE_COLOR.U,
};
const PARTS = Object.keys(PART_COLOR) as Part[];

const pens = Object.fromEntries(PARTS.map((p) => [p, { atoms: new Pen(null), sticks: new Pen(null) }])) as Record<Part, { atoms: Pen; sticks: Pen }>;
const hbond = new Pen(null);
const chain = new Pen(null);
const texts = new Texts();

const CODING_AWAY = new THREE.Vector3(15, 2, -20);
const MRNA_AWAY = new THREE.Vector3(7, 9, 18);
const INCOMING = new THREE.Vector3(9, -6, 8);
const SPIN = new THREE.Vector3(0.3, 1, 0.2).normalize();

/** where the scene is in its steps at time t: the nucleotide being joined, its progress, the chain's scroll */
function where(t: number) {
  const { k, u } = stepOf(t);
  const started = t >= stepStart(0);
  const c = !started ? 0 : k >= N_MRNA ? N_MRNA : k + smooth((u - 0.8) / 0.2);
  return { n: k, u: started ? u : 0, c, started };
}

/** the nucleotide row's height (newest at the bottom), and how much it shows near the top and bottom */
const rowY = (c: number, k: number) => (c - k) * RISE;
const rowShow = (y: number) => ramp(y, -1.9 * RISE, -1.2 * RISE) * (1 - ramp(y, 3.1 * RISE, 3.9 * RISE));

const S = {
  o: new THREE.Vector3(),
  p: new THREE.Vector3(),
  q: new THREE.Quaternion(),
  a: new THREE.Vector3(),
  b: new THREE.Vector3(),
  cen: new THREE.Vector3(),
};

interface Placed {
  mol: Nucleotide;
  /** row origin, rotation about its centre, size of the atoms (fading) */
  at: THREE.Vector3;
  q: THREE.Quaternion | null;
  size: number;
}

const centres = new WeakMap<Nucleotide, THREE.Vector3>();
function centreOf(mol: Nucleotide) {
  let c = centres.get(mol);
  if (!c) {
    c = new THREE.Vector3();
    for (const a of mol.atoms) c.add(S.a.set(...a.p));
    c.multiplyScalar(1 / mol.atoms.length);
    centres.set(mol, c);
  }
  return c;
}

/** an atom's place in the scene */
function atomAt(pl: Placed, i: number, out: THREE.Vector3) {
  out.set(...pl.mol.atoms[i].p);
  if (pl.q) {
    const c = centreOf(pl.mol);
    out.sub(c).applyQuaternion(pl.q).add(c);
  }
  return out.add(pl.at);
}

function drawMol(pl: Placed, hide: Set<number> | null) {
  if (pl.size <= 0.01) return;
  const { atoms, bonds } = pl.mol;
  for (let i = 0; i < atoms.length; i++) {
    if (hide?.has(i)) continue;
    const a = atoms[i];
    const col = a.el === "C" ? PART_COLOR[a.part] : ATOM_COLOR[a.el];
    pens[a.part].atoms.ball(atomAt(pl, i, S.p), ATOM_RADIUS[a.el] * pl.size, col);
  }
  for (const b of bonds) {
    if (hide?.has(b.a) || hide?.has(b.b)) continue;
    const part = atoms[b.a].part;
    pens[part].sticks.stick(atomAt(pl, b.a, S.a), atomAt(pl, b.b, S.b), 0.12 * pl.size, PART_COLOR[part]);
  }
}

/** hydrogen bonds between two placed nucleotides: dotted lines between the pairing atoms */
function drawHBonds(left: Placed, right: Placed, k: number) {
  if (k <= 0.02) return;
  const n = Math.min(left.mol.at.pair.length, right.mol.at.pair.length);
  for (let i = 0; i < n; i++) {
    atomAt(left, left.mol.at.pair[i], S.a);
    atomAt(right, right.mol.at.pair[i], S.b);
    for (let j = 1; j <= 4; j++) hbond.ball(S.p.lerpVectors(S.a, S.b, 0.12 + (j - 1) * 0.253), 0.1 * k, "#f2f2f7");
  }
}

/** the bond joining one nucleotide's phosphate to the next one's 3′ side (k: 0…1 as it forms) */
function drawLink(withP: Placed, withO3: Placed, k: number) {
  if (k <= 0.02 || withP.size <= 0.01 || withO3.size <= 0.01) return;
  atomAt(withP, withP.mol.at.P, S.a);
  atomAt(withO3, withO3.mol.at.O3, S.b);
  chain.stick(S.a, S.p.lerpVectors(S.a, S.b, k), 0.17, "#ffd60a");
}

const OP3_HIDDEN = new Map<Nucleotide, Set<number>>();
const noOP3 = (mol: Nucleotide) => {
  let s = OP3_HIDDEN.get(mol);
  if (!s) OP3_HIDDEN.set(mol, (s = new Set([mol.at.OP3])));
  return s;
};

/** the nucleotide being joined now (re-renders the labels when it changes) */
function useJoining() {
  return useSyncExternalStore(
    clock.subscribe,
    () => stepOf(clock.get().t).k,
    () => 0,
  );
}

export function NucleotideScene() {
  const n = useJoining();
  // the labels point at rows above the active one: row n − 1 (y = RISE), n − 2 (2 RISE), n − 3 (3 RISE)
  const k1 = Math.min(n - 1, N_MRNA - 1);
  const k2 = k1 - 1;
  const tBase = templateAt(xOf(k1)) ?? "A";
  const tMol = nucleotide(tBase, "deoxyribose", "left");
  const uMol = nucleotide("U", "ribose", "right");
  const k3 = k1 - 2;
  const r3Base = (k3 >= 0 ? (MRNA[k3] as Base) : codingAt(xOf(k3))) ?? "A";
  const r3Mol = nucleotide(r3Base, "ribose", "right");
  const baseOf = (mol: Nucleotide, y: number): Vec3 => {
    const pts = mol.atoms.filter((a) => a.part !== "phosphate" && a.part !== "ribose" && a.part !== "deoxyribose");
    const s = pts.reduce((acc, a) => [acc[0] + a.p[0], acc[1] + a.p[1], acc[2] + a.p[2]], [0, 0, 0]);
    return [s[0] / pts.length, s[1] / pts.length + y + 0.8, s[2] / pts.length];
  };
  // the sugar ring's middle (its five atoms follow C1')
  const ringOf = (mol: Nucleotide, y: number): Vec3 => {
    const ring = mol.atoms.slice(mol.at.c1, mol.at.c1 + 5);
    const s = ring.reduce((acc, a) => [acc[0] + a.p[0], acc[1] + a.p[1], acc[2] + a.p[2]], [0, 0, 0]);
    return [s[0] / 5, s[1] / 5 + y, s[2] / 5];
  };
  const P = uMol.atoms[uMol.at.P].p;
  const O3 = uMol.atoms[uMol.at.O3].p;
  const far = (out: THREE.Vector3) => out.set(1e4, 0, 0);
  const paired = (t: number, k: number) => (k >= 0 ? t < T_RELEASE[0] : t < T_OPEN[0] + 0.6);
  return (
    <group>
      {PARTS.map((p) => (
        <Pick key={p} id={p}>
          <Instances kind="ball" max={280} pen={pens[p].atoms} roughness={0.3} />
          <Instances kind="stick" max={340} pen={pens[p].sticks} roughness={0.4} />
        </Pick>
      ))}
      <Pick id="hbond">
        <Instances kind="ball" max={120} pen={hbond} emissive={0.5} />
      </Pick>
      <Pick id="bond">
        <Instances kind="stick" max={40} pen={chain} emissive={0.25} />
      </Pick>
      <Draw />
      <TextPool max={24} pool={texts} />

      {/* the template strand (left): a base on row n − 1, a sugar on row n − 2 */}
      <Label id={BASE_PART[tBase]} at={baseOf(tMol, RISE)} />
      <Label id="deoxyribose" at={ringOf(tMol, RISE * 2)} />
      {/* between them, on row n − 2 */}
      <MovingLabel id="hbond" where={(t, out) => (paired(t, k2) ? out.set(0, RISE * 2 + 1.2, 0.6) : far(out))} />
      {/* the strand on the right: ribose on row n − 1, the bond above it, a base and a phosphate on row n − 3 */}
      <MovingLabel id="ribose" where={(t, out) => (k1 >= 0 && t < T_RELEASE[0] ? out.set(...ringOf(uMol, RISE)) : far(out))} />
      <MovingLabel
        id="bond"
        where={(t, out) => (k2 >= 0 && t < T_RELEASE[0] ? out.set((P[0] + O3[0]) / 2 + 0.6, (P[1] + RISE + O3[1] + RISE * 2) / 2, P[2]) : far(out))}
      />
      <MovingLabel id={BASE_PART[r3Base]} where={(t, out) => (paired(t, k3) && (k3 >= 0 || t < T_OPEN[0]) ? out.set(...baseOf(r3Mol, RISE * 3)) : far(out))} />
      <MovingLabel id="phosphate" where={(t, out) => (k3 >= 0 && t < T_RELEASE[0] ? out.set(P[0] + 0.3, P[1] + RISE * 3 + 0.5, P[2]) : far(out))} />
      <MovingLabel
        id="rnt"
        where={(t, out) => {
          const w = where(t);
          if (!w.started || w.n >= N_MRNA) return far(out);
          const v = smooth(w.u / 0.5);
          return out.copy(INCOMING).multiplyScalar(1 - v).add(S.o.set(8.5, rowY(w.c, w.n) - 2.4, 0));
        }}
      />
    </group>
  );
}

function Draw() {
  useFrame(({ camera }) => {
    const t = clock.get().t;
    const { n, u, c, started } = where(t);
    texts.toward.copy(camera.position).normalize();
    const away = ramp(t, T_OPEN[0], T_OPEN[1] - 0.2) * (1 - ramp(t, T_CLOSE[0] + 0.5, T_CLOSE[1]));
    const gone = ramp(t, T_RELEASE[0], T_RELEASE[1] + 0.2);
    const kLow = Math.floor(c) - 4;
    const kHigh = Math.floor(c) + 2;
    const past = n >= GAP_FROM;
    const rows: { k: number; tpl: Placed | null; cod: Placed | null; rna: Placed | null }[] = [];

    for (let k = kLow; k <= kHigh; k++) {
      const x = xOf(k);
      const tb = templateAt(x);
      const cb = codingAt(x);
      if (!tb || !cb) continue;
      // rows across the cut from the one being joined fade out (or in) while the enzyme crosses it
      let cut = 1;
      if (k < GAP_FROM !== !past) cut = 0;
      if (n === GAP_FROM) cut = k < GAP_FROM ? 1 - smooth(u * 2) : smooth(u * 2);
      const y = rowY(c, k);
      const show = rowShow(y) * cut;
      if (show <= 0.01) {
        rows.push({ k, tpl: null, cod: null, rna: null });
        continue;
      }
      const tpl: Placed = { mol: nucleotide(tb, "deoxyribose", "left"), at: new THREE.Vector3(0, y, 0), q: null, size: show };
      const cod: Placed = {
        mol: nucleotide(cb, "deoxyribose", "right"),
        at: new THREE.Vector3(0, y, 0).addScaledVector(CODING_AWAY, away),
        q: null,
        size: show * (1 - 0.3 * away),
      };
      let rna: Placed | null = null;
      const made = k < n;
      const joining = k === n && started && n < N_MRNA;
      if (k >= 0 && k < N_MRNA && (made || joining)) {
        const b = MRNA[k] as Base;
        const at = new THREE.Vector3(0, y, 0).addScaledVector(MRNA_AWAY, gone);
        let q: THREE.Quaternion | null = null;
        if (joining) {
          const v = smooth(u / 0.5);
          at.addScaledVector(INCOMING, 1 - v);
          q = new THREE.Quaternion().setFromAxisAngle(SPIN, (1 - v) * 2.4);
        }
        rna = { mol: nucleotide(b, "ribose", "right"), at, q, size: show * (1 - 0.3 * gone) };
      }
      rows.push({ k, tpl, cod, rna });
    }

    for (let i = 0; i < rows.length; i++) {
      const { k, tpl, cod, rna } = rows[i];
      if (!tpl || !cod) continue;
      drawMol(tpl, noOP3(tpl.mol));
      // the other DNA strand: paired before the enzyme opens the DNA and after it leaves
      if (cod.size > 0.01) drawMol(cod, noOP3(cod.mol));
      drawHBonds(tpl, cod, (1 - ramp(away, 0, 0.25)) * tpl.size);
      // the chain of each DNA strand: template 5′ end down (its phosphate joins the row below), the other 5′ end up
      const below = rows[i + 1];
      if (below?.tpl) drawLink(tpl, below.tpl, 1);
      const above = rows[i - 1];
      if (above?.cod) drawLink(cod, above.cod, 1);
      if (rna) {
        const joining = k === n;
        // its third phosphate oxygen goes when the bond forms (the first nucleotide keeps its own)
        const bondK = joining ? ramp(u, 0.6, 0.78) : 1;
        const keepOP3 = k === 0 || (joining && bondK < 0.5);
        drawMol(rna, keepOP3 ? null : noOP3(rna.mol));
        const pairK = (joining ? ramp(u, 0.45, 0.6) : 1) * (1 - ramp(gone, 0, 0.15));
        if (pairK > 0) drawHBonds(tpl, rna, pairK * Math.min(tpl.size, rna.size));
        if (k > 0 && above?.rna) drawLink(rna, above.rna, bondK);
        const b = MRNA[k] as Base;
        if (rna.size > 0.3) {
          texts.put(b, S.cen.copy(baseCentre(rna)), 1.5, "#ffffff", 1.2);
          if (k === 0) texts.put("5′", atomAt(rna, rna.mol.at.P, S.p).add(S.a.set(1, 1.2, 0)), 1.2, STRAND_COLOR.mrna);
        }
      }
      if (tpl.size > 0.3) texts.put(templateAt(xOf(k))!, S.cen.copy(baseCentre(tpl)), 1.5, "#ffffff", 1.2);
      if (cod.size > 0.3 && away < 0.5) texts.put(codingAt(xOf(k))!, S.cen.copy(baseCentre(cod)), 1.5, "#ffffff", 1.2);
    }

    for (const p of PARTS) {
      pens[p].atoms.done();
      pens[p].sticks.done();
    }
    hbond.done();
    chain.done();
    texts.done();
  });
  return null;
}

const baseCentres = new WeakMap<Nucleotide, THREE.Vector3>();
/** the middle of a placed nucleotide's base */
function baseCentre(pl: Placed) {
  let c = baseCentres.get(pl.mol);
  if (!c) {
    c = new THREE.Vector3();
    let n = 0;
    for (const a of pl.mol.atoms) {
      if (a.part === "phosphate" || a.part === "ribose" || a.part === "deoxyribose") continue;
      c.add(S.a.set(...a.p));
      n++;
    }
    c.multiplyScalar(1 / n);
    baseCentres.set(pl.mol, c);
  }
  const out = S.o.copy(c);
  if (pl.q) {
    const m = centreOf(pl.mol);
    out.sub(m).applyQuaternion(pl.q).add(m);
  }
  return out.add(pl.at);
}
