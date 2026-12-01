"use client";
// The structural unity of DNA — the nucleotides, atom by atom (units: Å, the rise between pairs stretched so the ladder
// reads). Four pairs of the double helix opened flat: on each side a chain of nucleotides (phosphate, deoxyribose, base),
// the bases paired in the middle by hydrogen bonds, A–T by 2, G–C by 3. Drawn from the same chemistry as the protein
// synthesis lesson's nucleotides.

import { useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import * as THREE from "three";
import type { Vec3 } from "../../core/lesson";
import { Instances, Pen } from "../../view3d/inst";
import { Label } from "../../view3d/Label";
import { Pick } from "../../view3d/Pick";
import { ATOM_COLOR, ATOM_RADIUS, type Nucleotide, nucleotide, type Part, RISE } from "../proteins/chem";
import { PART_COLOR } from "../proteins/nucleotides";

/** the four pairs, bottom to top: the left chain's base, the right chain's */
export const ROWS: ["A" | "T" | "G" | "C", "A" | "T" | "G" | "C"][] = [
  ["A", "T"],
  ["G", "C"],
  ["C", "G"],
  ["T", "A"],
];
const yOf = (i: number) => (i - (ROWS.length - 1) / 2) * RISE;

const DNA_PARTS: Part[] = ["phosphate", "deoxyribose", "adenine", "guanine", "cytosine", "thymine"];
const pens = Object.fromEntries(DNA_PARTS.map((p) => [p, { atoms: new Pen(null), sticks: new Pen(null) }])) as Record<Part, { atoms: Pen; sticks: Pen }>;
const hbond = new Pen(null);
const links = new Pen(null);
const A = new THREE.Vector3();
const B = new THREE.Vector3();
const P = new THREE.Vector3();

const at = (mol: Nucleotide, i: number, y: number, out: THREE.Vector3) => out.set(mol.atoms[i].p[0], mol.atoms[i].p[1] + y, mol.atoms[i].p[2]);

/** every molecule of the ladder, with its row's height */
const MOLS = ROWS.flatMap(([l, r], i) => [
  { mol: nucleotide(l, "deoxyribose", "left"), y: yOf(i), side: "left" as const },
  { mol: nucleotide(r, "deoxyribose", "right"), y: yOf(i), side: "right" as const },
]);

/** the bonds along each chain, each from a phosphate to its neighbour's 3′ oxygen: for each side, the way (up or down)
 *  whose bonds are short, as the chemistry lays the rows */
const LINKS = (() => {
  const out: [(typeof MOLS)[number], (typeof MOLS)[number]][] = [];
  const len = (a: (typeof MOLS)[number], b: (typeof MOLS)[number]) => at(a.mol, a.mol.at.P, a.y, A).distanceTo(at(b.mol, b.mol.at.O3, b.y, B));
  for (const side of [0, 1]) {
    const rows = ROWS.map((_, i) => MOLS[i * 2 + side]);
    let up = 0;
    let down = 0;
    for (let i = 0; i < rows.length - 1; i++) {
      up += len(rows[i + 1], rows[i]);
      down += len(rows[i], rows[i + 1]);
    }
    for (let i = 0; i < rows.length - 1; i++) out.push(up < down ? [rows[i + 1], rows[i]] : [rows[i], rows[i + 1]]);
  }
  return out;
})();

export function AtomsScene() {
  useFrame(() => {
    for (const { mol, y } of MOLS) {
      mol.atoms.forEach((a, i) => {
        const col = a.el === "C" ? PART_COLOR[a.part] : ATOM_COLOR[a.el];
        pens[a.part].atoms.ball(at(mol, i, y, P), ATOM_RADIUS[a.el], col);
      });
      for (const b of mol.bonds) {
        const part = mol.atoms[b.a].part;
        pens[part].sticks.stick(at(mol, b.a, y, A), at(mol, b.b, y, B), 0.12, PART_COLOR[part]);
      }
    }
    // the hydrogen bonds across each pair
    for (let i = 0; i < ROWS.length; i++) {
      const l = MOLS[i * 2];
      const r = MOLS[i * 2 + 1];
      const n = Math.min(l.mol.at.pair.length, r.mol.at.pair.length);
      for (let h = 0; h < n; h++) {
        at(l.mol, l.mol.at.pair[h], l.y, A);
        at(r.mol, r.mol.at.pair[h], r.y, B);
        for (let j = 1; j <= 4; j++) hbond.ball(P.lerpVectors(A, B, 0.12 + (j - 1) * 0.253), 0.1, "#f2f2f7");
      }
    }
    // along each chain: one nucleotide's phosphate bonded to the 3′ side of its neighbour's sugar (the two chains run
    // in opposite directions)
    for (const [a, b] of LINKS) {
      links.stick(at(a.mol, a.mol.at.P, a.y, A), at(b.mol, b.mol.at.O3, b.y, B), 0.15, "#ffd60a");
    }
    for (const p of DNA_PARTS) {
      pens[p].atoms.done();
      pens[p].sticks.done();
    }
    hbond.done();
    links.done();
  });
  const anchor = useMemo(() => {
    // a few atoms to point the labels at
    const find = (k: number, part: Part) => {
      const m = MOLS[k];
      const i = m.mol.atoms.findIndex((a) => a.part === part);
      return at(m.mol, i, m.y, new THREE.Vector3()).toArray() as Vec3;
    };
    return {
      phosphate: find(6, "phosphate"),
      deoxyribose: find(6, "deoxyribose"),
      adenine: find(0, "adenine"),
      thymine: find(1, "thymine"),
      guanine: find(2, "guanine"),
      cytosine: find(3, "cytosine"),
    };
  }, []);
  const mid = (i: number): Vec3 => [0, yOf(i) + 1.2, 0];
  return (
    <group>
      {DNA_PARTS.map((p) => (
        <Pick key={p} id={p}>
          <Instances kind="ball" max={400} pen={pens[p].atoms} emissive={0.12} />
          <Instances kind="stick" max={400} pen={pens[p].sticks} emissive={0.12} />
        </Pick>
      ))}
      <Pick id="hbond">
        <Instances kind="ball" max={ROWS.length * 3 * 4} pen={hbond} emissive={0.4} />
      </Pick>
      <Pick id="strand">
        <Instances kind="stick" max={ROWS.length * 2} pen={links} emissive={0.25} />
      </Pick>
      {(Object.keys(anchor) as (keyof typeof anchor)[]).map((id) => (
        <Label key={id} id={id} at={anchor[id]} />
      ))}
      <Label id="hbond" at={mid(3)} />
    </group>
  );
}
