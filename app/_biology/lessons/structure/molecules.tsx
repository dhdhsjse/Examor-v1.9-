"use client";
// Structure and function of proteins — amino acids, atom by atom (units: Å, drawn like the structural formulas of the
// course: flat, a little depth). The general formula: carbon α with an amine group (–NH₂), an acid group (–COOH), a
// hydrogen and a side chain R. Then five amino acids by their R: neutral (glycine, valine, serine), acidic (glutamic
// acid), basic (lysine). Amphoteric: one of them in a medium whose pH changes, taking or giving up H⁺ at its groups
// (–NH₃⁺, –COO⁻), a cation below its pHi, a dipolar ion at it, an anion above. Then the peptide bond: the –OH of one amino acid's acid group and an –H of the next one's
// amine group leave as a water molecule, and the C of the first joins the N of the second (–CO–NH–); a third joins.

import { useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import * as THREE from "three";
import { clock, useAfter } from "../../core/clock";
import type { Tx, Vec3 } from "../../core/lesson";
import { lerp, ramp } from "../../core/math";
import { tx, useLang } from "../../i18n";
import { Instances, MovingLabel, Pen, textMaterial, TextPool, Texts } from "../../view3d/inst";
import { Pick } from "../../view3d/Pick";
import { KIND_COLOR } from "./seq";
import { type AaKey, chargeAt, FORM_TX, formAt, phAt, phStore, protonated, SHOWN, usePhNow, usePhState } from "./ph";
import { PHASES, T_BOND, T_CHARGE, T_EXAMPLES, T_FORMULA, T_PAIR, T_THIRD, T_WATER } from "./timing";

type El = "C" | "N" | "O" | "H" | "R";
export type Part = "amine" | "carboxyl" | "calpha" | "sidechain";
interface Atom {
  el: El;
  p: Vec3;
  part: Part;
}
export type Side = "R" | "Gly" | "Ala" | "Val" | "Ser" | "Glu" | "Lys";

const EL_COLOR: Record<El, string> = { C: "#8e8e93", N: "#5e9cff", O: "#ff453a", H: "#f2f2f7", R: "#30d158" };
const EL_R: Record<El, number> = { C: 0.42, N: 0.42, O: 0.42, H: 0.26, R: 0.85 };
export const PART_COLOR: Record<Part, string> = { amine: "#5e9cff", carboxyl: "#ff453a", calpha: "#8e8e93", sidechain: "#30d158" };

/** the atoms of an amino acid (heavy atoms, and the hydrogens that matter), carbon α at the origin; index of N, its
 *  two H, the acid's C, its –OH oxygen and that H (for the peptide bond) */
const BACKBONE: Atom[] = [
  { el: "N", p: [-1.45, 0.3, 0], part: "amine" },
  { el: "H", p: [-2.05, 1.15, 0], part: "amine" },
  { el: "H", p: [-2.1, -0.45, 0], part: "amine" },
  { el: "C", p: [0, 0, 0], part: "calpha" },
  { el: "H", p: [0.1, 0.75, -0.9], part: "calpha" },
  { el: "C", p: [1.5, 0.35, 0], part: "carboxyl" },
  { el: "O", p: [2.1, 1.4, 0], part: "carboxyl" },
  { el: "O", p: [2.25, -0.7, 0], part: "carboxyl" },
  { el: "H", p: [3.15, -0.45, 0], part: "carboxyl" },
];
const BB_BONDS: [number, number][] = [
  [0, 1],
  [0, 2],
  [0, 3],
  [3, 4],
  [3, 5],
  [5, 6],
  [5, 7],
  [7, 8],
];
/** the H of the amine group that leaves with the water is the upper one: the N–H left points away from the C=O (trans) */
export const IDX = { N: 0, HN2: 1, C: 5, OH: 7, HO: 8 } as const;

const SIDES: Record<Side, { atoms: [El, Vec3][]; bonds: [number, number][] }> = {
  R: { atoms: [["R", [0, -1.7, 0]]], bonds: [[-1, 0]] },
  Gly: { atoms: [["H", [0, -1.1, 0]]], bonds: [[-1, 0]] },
  Ala: { atoms: [["C", [0, -1.5, 0]]], bonds: [[-1, 0]] },
  Val: {
    atoms: [
      ["C", [0, -1.5, 0]],
      ["C", [-1.25, -2.35, 0]],
      ["C", [1.25, -2.35, 0]],
    ],
    bonds: [
      [-1, 0],
      [0, 1],
      [0, 2],
    ],
  },
  Ser: {
    atoms: [
      ["C", [0, -1.5, 0]],
      ["O", [0.25, -2.9, 0]],
      ["H", [1.15, -3.2, 0]],
    ],
    bonds: [
      [-1, 0],
      [0, 1],
      [1, 2],
    ],
  },
  Glu: {
    atoms: [
      ["C", [0, -1.5, 0]],
      ["C", [0.4, -2.95, 0]],
      ["C", [0, -4.4, 0]],
      ["O", [-1.15, -4.9, 0]],
      ["O", [0.85, -5.3, 0]],
      ["H", [0.6, -6.2, 0]],
    ],
    bonds: [
      [-1, 0],
      [0, 1],
      [1, 2],
      [2, 3],
      [2, 4],
      [4, 5],
    ],
  },
  Lys: {
    atoms: [
      ["C", [0, -1.5, 0]],
      ["C", [0.4, -2.95, 0]],
      ["C", [0, -4.4, 0]],
      ["C", [0.4, -5.85, 0]],
      ["N", [0, -7.3, 0]],
      ["H", [-0.85, -7.8, 0]],
      ["H", [0.75, -7.95, 0]],
    ],
    bonds: [
      [-1, 0],
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [4, 6],
    ],
  },
};

/** an amino acid's atoms and bonds (the side chain's first bond is to carbon α, index 3) */
export function aminoAcid(side: Side): { atoms: Atom[]; bonds: [number, number][] } {
  const s = SIDES[side];
  const atoms = [...BACKBONE, ...s.atoms.map(([el, p]): Atom => ({ el, p, part: "sidechain" }))];
  const off = BACKBONE.length;
  const bonds: [number, number][] = [...BB_BONDS, ...s.bonds.map(([a, b]): [number, number] => [a < 0 ? 3 : a + off, b + off])];
  return { atoms, bonds };
}

const MOLS = { R: aminoAcid("R"), Gly: aminoAcid("Gly"), Ala: aminoAcid("Ala"), Val: aminoAcid("Val"), Ser: aminoAcid("Ser"), Glu: aminoAcid("Glu"), Lys: aminoAcid("Lys") };

/** the five examples, left to right, and their class */
export const EXAMPLES: { side: Side; x: number; kind: "neutral" | "acidic" | "basic" }[] = [
  { side: "Gly", x: -16, kind: "neutral" },
  { side: "Val", x: -8, kind: "neutral" },
  { side: "Ser", x: 0, kind: "neutral" },
  { side: "Glu", x: 8, kind: "acidic" },
  { side: "Lys", x: 16, kind: "basic" },
];

const parts: Record<Part, { balls: Pen; sticks: Pen }> = {
  amine: { balls: new Pen(null), sticks: new Pen(null) },
  carboxyl: { balls: new Pen(null), sticks: new Pen(null) },
  calpha: { balls: new Pen(null), sticks: new Pen(null) },
  sidechain: { balls: new Pen(null), sticks: new Pen(null) },
};
const water = new Pen(null);
const bond = new Pen(null);
const letters = new Texts();
const A = new THREE.Vector3();
const B = new THREE.Vector3();

/** draws a molecule placed at `at` (scaled by s); atoms in `skip` are not drawn */
function draw(m: { atoms: Atom[]; bonds: [number, number][] }, at: Vec3, s: number, skip?: Set<number>) {
  if (s <= 0.01) return;
  m.atoms.forEach((a, i) => {
    if (skip?.has(i)) return;
    A.set(at[0] + a.p[0] * s, at[1] + a.p[1] * s, at[2] + a.p[2] * s);
    parts[a.part].balls.ball(A, EL_R[a.el] * s, EL_COLOR[a.el]);
    letters.put(a.el, A, 0.55 * s, "#ffffff", 0.6 * s);
  });
  for (const [i, j] of m.bonds) {
    if (skip?.has(i) || skip?.has(j)) continue;
    const pa = m.atoms[i].p;
    const pb = m.atoms[j].p;
    A.set(at[0] + pa[0] * s, at[1] + pa[1] * s, at[2] + pa[2] * s);
    B.set(at[0] + pb[0] * s, at[1] + pb[1] * s, at[2] + pb[2] * s);
    parts[m.atoms[j].part].sticks.stick(A, B, 0.11 * s, "#d1d1d6");
  }
}

/** the size the molecules are drawn at */
const S = 1.25;
const worldOf = (at: Vec3, p: Vec3, s = 1): Vec3 => [at[0] + p[0] * s, at[1] + p[1] * s, at[2] + p[2] * s];

/** the general formula: big in the middle, then up and smaller while the examples come */
function formulaAt(t: number) {
  return { y: 1.5, s: 2.2 * (1 - 0.3 * ramp(t, T_EXAMPLES[0], T_EXAMPLES[0] + 1.5)) };
}
/** the general formula: shown alone, then it gives way to the examples */
const formulaShown = (t: number) => (t < PHASES[1].start ? 1 : ramp(t, T_FORMULA[0], T_FORMULA[1])) * (1 - ramp(t, T_EXAMPLES[0], T_EXAMPLES[0] + 1.5));
/** the examples' row */
const EX_Y = 2;
/** where each group's name points on the general formula (in its own Å, before scaling): in the empty space beside it */
const FORMULA_LABEL: Record<Part, [number, number, number]> = {
  amine: [-3.2, 0.1, 0],
  carboxyl: [4.4, -0.3, 0],
  calpha: [0, 0.45, 0.2],
  sidechain: [1.6, -2.4, 0],
};

/** the amino acid of the charge phase: its place and size, so the whole of it is on screen (lysine is long) */
const CHARGE_PLACE = Object.fromEntries(
  SHOWN.map((aa) => {
    const ys = MOLS[aa as Side].atoms.map((a) => a.p[1]);
    const top = Math.max(...ys);
    const bottom = Math.min(...ys);
    const sc = Math.min(2, 11.5 / (top - bottom + 1));
    return [aa, { y: 0.3 - (sc * (top + bottom)) / 2, s: sc }];
  }),
) as Record<AaKey, { y: number; s: number }>;
/** how much of the charge phase's amino acid is shown */
const chargeShown = (t: number) => ramp(t, T_CHARGE, T_CHARGE + 1.5) * (1 - ramp(t, T_PAIR[0] - 1.5, T_PAIR[0]));
/** the ionisable atoms: the side chain's –COOH hydrogen of glutamic acid, lysine's side –NH₂ nitrogen */
const GLU_SIDE_H = BACKBONE.length + 5;
const SIDE_N_OR_O = BACKBONE.length + 4;
const LRI = "⁦";
const PDI = "⁩";
const PLUS = "#bf5af2";
const MINUS = "#ff453a";

/** an H taken from the medium: drawn by the atom it binds to */
function extraH(at: Vec3, s: number, to: Vec3, p: Vec3, part: Part) {
  A.set(at[0] + p[0] * s, at[1] + p[1] * s, at[2] + p[2] * s);
  B.set(at[0] + to[0] * s, at[1] + to[1] * s, at[2] + to[2] * s);
  parts[part].balls.ball(A, EL_R.H * s, EL_COLOR.H);
  parts[part].sticks.stick(B, A, 0.11 * s, "#d1d1d6");
  letters.put("H", A, 0.55 * s, "#ffffff", 0.6 * s);
}
function badge(at: Vec3, s: number, near: Vec3, off: [number, number], sign: "+" | "−") {
  A.set(at[0] + (near[0] + off[0]) * s, at[1] + (near[1] + off[1]) * s, at[2] + near[2] * s + 0.8);
  letters.put(sign, A, 1.0 * s, sign === "+" ? PLUS : MINUS, 0.8);
}

/** the charge phase: the amino acid picked in the pH window, in its form at the medium's pH */
function drawCharged(t: number, k: number) {
  const aa = phStore.get().aa;
  const side = aa as Side;
  const m = MOLS[side];
  const ph = phAt(t);
  const p = protonated(aa, ph);
  const place = CHARGE_PLACE[aa];
  const at: Vec3 = [0, place.y, 0];
  const sc = place.s * k;
  const skip = new Set<number>();
  if (!p.acooh) skip.add(IDX.HO);
  if (aa === "Glu" && !p.side) skip.add(GLU_SIDE_H);
  draw(m, at, sc, skip);
  const N = m.atoms[IDX.N].p;
  if (p.anh2) {
    extraH(at, sc, N, [-2.6, 0.35, 0.35], "amine");
    badge(at, sc, N, [-0.35, -1.3], "+");
  }
  if (!p.acooh) badge(at, sc, m.atoms[IDX.OH].p, [0.75, -0.55], "−");
  if (aa === "Glu" && !p.side) badge(at, sc, m.atoms[SIDE_N_OR_O].p, [0.85, -0.5], "−");
  if (aa === "Lys" && p.side) {
    const n = m.atoms[SIDE_N_OR_O].p;
    extraH(at, sc, n, [n[0] + 0.1, n[1] - 0.35, 1.0], "sidechain");
    badge(at, sc, n, [1.1, 0.3], "+");
  }
}

/** the peptide: where the pair (then the third) sits at time t */
export function peptideAt(t: number) {
  const shown = ramp(t, T_PAIR[0], T_PAIR[1]);
  const w = ramp(t, T_WATER[0], T_WATER[1]);
  const b = ramp(t, T_BOND[0], T_BOND[1]);
  const third = ramp(t, T_THIRD[0], T_THIRD[0] + 1.2);
  const w3 = ramp(t, T_THIRD[0] + 1, T_THIRD[0] + 3);
  const b3 = ramp(t, T_THIRD[0] + 3, T_THIRD[1]);
  const first: Vec3 = [-7, 0, 0];
  // the second comes so its N is a bond's length from the first's C
  const cFirst = worldOf(first, BACKBONE[IDX.C].p, S);
  const secondX = lerp(3, cFirst[0] + 1.4 * S - BACKBONE[IDX.N].p[0] * S, b);
  const second: Vec3 = [secondX, 0, 0];
  const cSecond = worldOf(second, BACKBONE[IDX.C].p, S);
  const thirdX = lerp(secondX + 10, cSecond[0] + 1.4 * S - BACKBONE[IDX.N].p[0] * S, b3);
  return { shown, w, b, first, second, third: [thirdX, 0, 0] as Vec3, thirdShown: third, w3, b3 };
}

export function MoleculesScene() {
  useFrame(({ camera }) => {
    const t = clock.get().t;
    letters.toward.copy(camera.position).normalize();
    // the general formula: big in the middle, then up and smaller while the examples come, gone for the peptide
    const f = formulaShown(t);
    const ex = ramp(t, T_EXAMPLES[0], T_EXAMPLES[1]);
    const fp = formulaAt(t);
    if (f > 0.01) draw(MOLS.R, [0, fp.y, 0], fp.s * f);
    // the examples
    const exShown = ex * (1 - ramp(t, T_CHARGE - 1.5, T_CHARGE));
    if (exShown > 0.01) for (const e of EXAMPLES) draw(MOLS[e.side], [e.x, EX_Y, 0], S * exShown);
    // amphoteric: one amino acid at the medium's pH
    const ch = chargeShown(t);
    if (ch > 0.01) drawCharged(t, ch);
    // the peptide bond
    const pp = peptideAt(t);
    if (pp.shown > 0.01) {
      const gone = new Set<number>([IDX.OH, IDX.HO]);
      const goneN = new Set<number>([IDX.HN2]);
      draw(MOLS.Gly, pp.first, S * pp.shown, pp.w > 0.02 ? gone : undefined);
      // the second: lost an H of its amine (water), then once a third comes, its own –OH too
      const s2 = new Set<number>(pp.w > 0.02 ? goneN : []);
      if (pp.w3 > 0.02) for (const i of gone) s2.add(i);
      draw(MOLS.Ala, pp.second, S * pp.shown, s2);
      if (pp.thirdShown > 0.01) draw(MOLS.Ser, pp.third, S * pp.thirdShown, pp.w3 > 0.02 ? goneN : undefined);
      // the water leaving: O and H from the first, H from the second, together then away
      drawWater(pp.w, worldOf(pp.first, BACKBONE[IDX.OH].p, S), worldOf(pp.second, BACKBONE[IDX.HN2].p, S), 0);
      if (pp.thirdShown > 0.01) drawWater(pp.w3, worldOf(pp.second, BACKBONE[IDX.OH].p, S), worldOf(pp.third, BACKBONE[IDX.HN2].p, S), 1);
      // the peptide bonds
      if (pp.b > 0.01) bond.stick(A.set(...worldOf(pp.first, BACKBONE[IDX.C].p, S)), B.set(...worldOf(pp.second, BACKBONE[IDX.N].p, S)), 0.24 * pp.b, "#ffd60a");
      if (pp.b3 > 0.01) bond.stick(A.set(...worldOf(pp.second, BACKBONE[IDX.C].p, S)), B.set(...worldOf(pp.third, BACKBONE[IDX.N].p, S)), 0.24 * pp.b3, "#ffd60a");
    }
    for (const p of Object.values(parts)) {
      p.balls.done();
      p.sticks.done();
    }
    water.done();
    bond.done();
    letters.done();
  });
  return (
    <group>
      {(Object.keys(parts) as Part[]).map((k) => (
        <Pick key={k} id={k === "sidechain" ? "sidechain" : k}>
          <Instances kind="ball" max={200} pen={parts[k].balls} emissive={0.15} />
          <Instances kind="stick" max={200} pen={parts[k].sticks} emissive={0.15} />
        </Pick>
      ))}
      <Pick id="water">
        <Instances kind="ball" max={12} pen={water} emissive={0.2} />
      </Pick>
      <Pick id="peptidebond">
        <Instances kind="stick" max={4} pen={bond} emissive={0.15} />
      </Pick>
      <TextPool max={220} pool={letters} />
      <Captions />
      <ChargeWords />
      <MoleculeLabels />
    </group>
  );
}

const W = new THREE.Vector3();
/** where the water's oxygen is (k: 0 on the acid group … 1 gone down) */
function waterAt(k: number, oh: Vec3, h: Vec3, n: number): THREE.Vector3 {
  const meet: Vec3 = [(oh[0] + h[0]) / 2, -3.2 - n * 0.2, 0.6];
  W.set(...oh).lerp(B.set(...meet), ramp(k, 0, 0.45));
  W.y -= ramp(k, 0.5, 1) * 5;
  return W;
}

/** a water molecule made of the –OH and the –H that leave (k: 0 in place … 1 gone down) */
function drawWater(k: number, oh: Vec3, h: Vec3, n: number) {
  if (k <= 0.01 || k >= 0.999) return;
  const o = waterAt(k, oh, h, n);
  const toMeet = ramp(k, 0, 0.45);
  const away = ramp(k, 0.5, 1);
  water.ball(o, 0.55 * (1 - away * 0.6), EL_COLOR.O);
  water.ball(B.set(o.x + 0.75, o.y - 0.45, o.z), 0.32 * (1 - away * 0.6), EL_COLOR.H);
  const hh = new THREE.Vector3(...h).lerp(new THREE.Vector3(o.x - 0.75, o.y - 0.45, o.z), toMeet);
  water.ball(hh, 0.32 * (1 - away * 0.6), EL_COLOR.H);
  if (away < 0.5) letters.put("O", o, 0.6, "#ffffff", 0.7);
}

const KIND_TX: Record<"neutral" | "acidic" | "basic", Tx> = {
  neutral: { en: "neutral", fr: "neutre", ar: "متعادل" },
  acidic: { en: "acidic", fr: "acide", ar: "حمضي" },
  basic: { en: "basic", fr: "basique", ar: "قاعدي" },
};

/** under each example: its name and its class */
function Captions() {
  const lang = useLang();
  const after = useAfter(T_EXAMPLES[1]);
  const gone = useAfter(T_CHARGE - 1.5);
  if (!after || gone) return null;
  return (
    <group>
      {EXAMPLES.map((e) => (
        <group key={e.side}>
          <Word at={[e.x, EX_Y - 11.2, 0]} text={e.side} color="#f5f5f7" h={1.1} />
          <Word at={[e.x, EX_Y - 12.7, 0]} text={tx(KIND_TX[e.kind], lang)} color={KIND_COLOR[e.kind]} h={1} />
        </group>
      ))}
    </group>
  );
}

/** under the charged amino acid: the pH, its form and its charge */
function ChargeWords() {
  const lang = useLang();
  const on = useAfter(T_CHARGE + 0.5);
  const off = useAfter(T_PAIR[0] - 1.5);
  const ph = usePhNow();
  const { aa } = usePhState();
  if (!on || off) return null;
  const q = chargeAt(aa, ph);
  const form = formAt(aa, ph);
  const sign = q > 0 ? `+${q}` : q < 0 ? `−${-q}` : "0";
  return (
    <group>
      <Word at={[0, 7.6, 0]} text={`pH ${ph.toFixed(1)}`} color="#f5f5f7" h={1.5} />
      {/* the charge kept left to right inside Arabic (an isolate) */}
      <Word at={[0, -10.6, 0]} text={`${tx(FORM_TX[form], lang)} (${LRI}${sign}${PDI})`} color={q > 0 ? PLUS : q < 0 ? MINUS : "#30d158"} h={1.3} />
    </group>
  );
}

function Word({ at, text, color, h }: { at: Vec3; text: string; color: string; h: number }) {
  const m = useMemo(() => textMaterial(text, color, 56), [text, color]);
  return <sprite position={at} material={m} scale={[h * (m.userData.aspect as number), h, 1]} renderOrder={6} />;
}

function MoleculeLabels() {
  const formula = !useAfter(T_EXAMPLES[0]);
  const chargeOn = useAfter(T_CHARGE + 0.5);
  const chargeOff = useAfter(T_PAIR[0] - 1.5);
  const charged = chargeOn && !chargeOff;
  const waterIn = useAfter(T_WATER[0]);
  const waterOut = useAfter(T_WATER[1] - 0.5);
  const bonded = useAfter(T_BOND[1]);
  const peptide = useAfter(T_PAIR[1]);
  return (
    <group>
      {(Object.keys(FORMULA_LABEL) as Part[]).map((k) => (
        <MovingLabel
          key={k}
          id={k}
          visible={formula || charged}
          where={(t, out) => {
            const charging = t >= T_CHARGE;
            const fp = charging ? CHARGE_PLACE[phStore.get().aa] : formulaAt(t);
            // the side chain's name by its first atom (glycine's is a lone H)
            const first = MOLS[phStore.get().aa as Side].atoms[BACKBONE.length].p;
            const o = charging && k === "sidechain" ? [first[0] + 0.9, first[1] - 0.9, 0] : FORMULA_LABEL[k];
            if (charging && k === "amine") return out.set(-3.6 * fp.s, fp.y + 0.9 * fp.s, 0);
            return out.set(o[0] * fp.s, fp.y + o[1] * fp.s, o[2] * fp.s);
          }}
        />
      ))}
      <MovingLabel
        id="peptidebond"
        visible={bonded}
        where={(t, out) => {
          const pp = peptideAt(t);
          out.set(...worldOf(pp.first, BACKBONE[IDX.C].p, S)).lerp(B.set(...worldOf(pp.second, BACKBONE[IDX.N].p, S)), 0.5);
          return out.add(new THREE.Vector3(0, -1.8, 0));
        }}
      />
      <MovingLabel
        id="water"
        visible={peptide && waterIn && !waterOut}
        where={(t, out) => {
          const pp = peptideAt(t);
          return out.copy(waterAt(pp.w, worldOf(pp.first, BACKBONE[IDX.OH].p, S), worldOf(pp.second, BACKBONE[IDX.HN2].p, S), 0));
        }}
      />
    </group>
  );
}
