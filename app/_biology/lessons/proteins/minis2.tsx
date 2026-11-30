"use client";
// The small models of the transcription levels' elements (gene, polymerase, strands, nucleotides, their parts), about
// 2 units across, for the corner window.

import { useMemo } from "react";
import * as THREE from "three";
import type { Vec3 } from "../../core/lesson";
import { tubeGeometry } from "../../view3d/geometry";
import { C } from "../../view3d/materials";
import { BASE_COLOR, STRAND_COLOR } from "./bubble";
import { ATOM_COLOR, ATOM_RADIUS, type Atom, type Bond, nucleotide, type Part, RISE } from "./chem";
import { GENE_COLORS } from "./gene";
import { PART_COLOR } from "./nucleotides";
import { Glow } from "./parts";
import type { Base } from "./tx";

const std = (color: string, emissive = "#000000") => <meshStandardMaterial color={color} roughness={0.45} emissive={emissive} />;

// ── molecules ───────────────────────────────────────────────────────────────────────────────────────────────────────

interface Mol {
  atoms: Atom[];
  bonds: Bond[];
  /** bonds drawn in the chain's yellow (the bond between nucleotides) */
  links?: [Vec3, Vec3][];
  /** dotted hydrogen bonds */
  dots?: [Vec3, Vec3][];
}

/** a molecule as balls and sticks, centred and scaled to about 2.2 units */
function Molecule({ mol, size = 2.2 }: { mol: Mol; size?: number }) {
  const { k, c } = useMemo(() => {
    const box = new THREE.Box3();
    for (const a of mol.atoms) box.expandByPoint(new THREE.Vector3(...a.p));
    const s = box.getSize(new THREE.Vector3());
    return { k: size / Math.max(s.x, s.y, s.z, 1), c: box.getCenter(new THREE.Vector3()) };
  }, [mol, size]);
  const ball = useMemo(() => new THREE.IcosahedronGeometry(1, 2), []);
  const stick = useMemo(() => new THREE.CylinderGeometry(1, 1, 1, 8), []);
  const bar = (a: Vec3, b: Vec3, r: number, color: string, key: string) => {
    const A = new THREE.Vector3(...a);
    const B = new THREE.Vector3(...b);
    const d = B.clone().sub(A);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    return (
      <mesh key={key} geometry={stick} position={A.add(B).multiplyScalar(0.5)} quaternion={q} scale={[r, d.length(), r]}>
        {std(color)}
      </mesh>
    );
  };
  const colorOf = (a: Atom) => (a.el === "C" ? PART_COLOR[a.part] : ATOM_COLOR[a.el]);
  return (
    <group scale={k}>
      <group position={[-c.x, -c.y, -c.z]}>
        {mol.atoms.map((a, i) => (
          <mesh key={i} geometry={ball} position={a.p} scale={ATOM_RADIUS[a.el]}>
            {std(colorOf(a))}
          </mesh>
        ))}
        {mol.bonds.map((b, i) => bar(mol.atoms[b.a].p, mol.atoms[b.b].p, 0.12, PART_COLOR[mol.atoms[b.a].part], `b${i}`))}
        {mol.links?.map(([a, b], i) => bar(a, b, 0.17, "#ffd60a", `l${i}`))}
        {mol.dots?.flatMap(([a, b], i) =>
          [0, 1, 2, 3].map((j) => {
            const p = new THREE.Vector3(...a).lerp(new THREE.Vector3(...b), 0.12 + j * 0.253);
            return (
              <mesh key={`d${i}-${j}`} geometry={ball} position={p} scale={0.1}>
                <meshStandardMaterial color="#f2f2f7" emissive="#808080" />
              </mesh>
            );
          }),
        )}
      </group>
    </group>
  );
}

/** part of a nucleotide (its atoms of the given parts), with the bonds among them */
function partOf(b: Base, sugar: "ribose" | "deoxyribose", side: "left" | "right", parts: Part[], keepOP3 = true): Mol {
  const n = nucleotide(b, sugar, side);
  const keep = n.atoms.map((a, i) => parts.includes(a.part) && (keepOP3 || i !== n.at.OP3));
  const map = new Map<number, number>();
  const atoms: Atom[] = [];
  n.atoms.forEach((a, i) => {
    if (!keep[i]) return;
    map.set(i, atoms.length);
    atoms.push(a);
  });
  const bonds = n.bonds.filter((x) => map.has(x.a) && map.has(x.b)).map((x) => ({ a: map.get(x.a)!, b: map.get(x.b)! }));
  return { atoms, bonds };
}

const ALL: Part[] = ["phosphate", "ribose", "deoxyribose", "adenine", "guanine", "cytosine", "thymine", "uracil"];
const shift = (m: Mol, d: Vec3): Mol => ({ ...m, atoms: m.atoms.map((a) => ({ ...a, p: [a.p[0] + d[0], a.p[1] + d[1], a.p[2] + d[2]] as Vec3 })) });
const join = (...ms: Mol[]): Mol => {
  const atoms: Atom[] = [];
  const bonds: Bond[] = [];
  for (const m of ms) {
    const o = atoms.length;
    atoms.push(...m.atoms);
    bonds.push(...m.bonds.map((b) => ({ a: b.a + o, b: b.b + o })));
  }
  return { atoms, bonds, links: ms.flatMap((m) => m.links ?? []), dots: ms.flatMap((m) => m.dots ?? []) };
};

export function RntMini() {
  const mol = useMemo(() => partOf("U", "ribose", "right", ALL), []);
  return <Molecule mol={mol} />;
}

export function PhosphateMini() {
  const mol = useMemo<Mol>(() => {
    const t = [
      [1, 1, 1],
      [1, -1, -1],
      [-1, 1, -1],
      [-1, -1, 1],
    ].map((d) => new THREE.Vector3(...d).normalize().multiplyScalar(1.52).toArray() as Vec3);
    const atoms: Atom[] = [{ el: "P", p: [0, 0, 0], part: "phosphate" }, ...t.map((p): Atom => ({ el: "O", p, part: "phosphate" }))];
    return { atoms, bonds: [1, 2, 3, 4].map((i) => ({ a: 0, b: i })) };
  }, []);
  return <Molecule mol={mol} size={1.6} />;
}

export function RiboseMini() {
  const mol = useMemo(() => partOf("U", "ribose", "right", ["ribose"]), []);
  return <Molecule mol={mol} size={1.9} />;
}

export function DeoxyriboseMini() {
  const mol = useMemo(() => partOf("A", "deoxyribose", "right", ["deoxyribose"]), []);
  return <Molecule mol={mol} size={1.9} />;
}

const baseMini = (b: Base, part: Part) =>
  function BaseMini() {
    const mol = useMemo(() => partOf(b, "ribose", "right", [part]), []);
    return <Molecule mol={mol} size={2} />;
  };
export const AdenineMini = baseMini("A", "adenine");
export const GuanineMini = baseMini("G", "guanine");
export const CytosineMini = baseMini("C", "cytosine");
export const ThymineMini = baseMini("T", "thymine");
export const UracilMini = baseMini("U", "uracil");

/** a G–C pair held by its three hydrogen bonds */
export function HBondMini() {
  const mol = useMemo<Mol>(() => {
    const l = nucleotide("G", "deoxyribose", "left");
    const r = nucleotide("C", "ribose", "right");
    const m = join(partOf("G", "deoxyribose", "left", ["guanine"]), partOf("C", "ribose", "right", ["cytosine"]));
    m.dots = l.at.pair.map((i, j) => [l.atoms[i].p, r.atoms[r.at.pair[j]].p] as [Vec3, Vec3]);
    return m;
  }, []);
  return <Molecule mol={mol} />;
}

/** two ribonucleotides of a chain, the bond between them in yellow */
export function BondMini() {
  const mol = useMemo<Mol>(() => {
    const top = nucleotide("A", "ribose", "right");
    const low = nucleotide("U", "ribose", "right");
    const m = join(shift(partOf("A", "ribose", "right", ALL, false), [0, RISE, 0]), partOf("U", "ribose", "right", ALL, false));
    const P = low.atoms[low.at.P].p;
    const O3 = top.atoms[top.at.O3].p;
    m.links = [[P, [O3[0], O3[1] + RISE, O3[2]]]];
    return m;
  }, []);
  return <Molecule mol={mol} />;
}

/** ATP: adenine, ribose and a chain of three phosphates */
export function AtpMini() {
  const mol = useMemo<Mol>(() => {
    const base = partOf("A", "ribose", "right", ["adenine", "ribose", "phosphate"], false);
    const n = nucleotide("A", "ribose", "right");
    const p0 = new THREE.Vector3(...n.atoms[n.at.P].p);
    const atoms = [...base.atoms];
    const bonds = [...base.bonds];
    const iP0 = atoms.findIndex((a) => a.el === "P");
    let last = iP0;
    let at = p0.clone();
    for (let k = 0; k < 2; k++) {
      const o = at.clone().add(new THREE.Vector3(0.5, 1.4, 0));
      const p = o.clone().add(new THREE.Vector3(-0.5, 1.4, 0));
      atoms.push({ el: "O", p: o.toArray() as Vec3, part: "phosphate" });
      bonds.push({ a: last, b: atoms.length - 1 });
      atoms.push({ el: "P", p: p.toArray() as Vec3, part: "phosphate" });
      bonds.push({ a: atoms.length - 2, b: atoms.length - 1 });
      const pi = atoms.length - 1;
      for (const d of [
        [1.2, 0.2, 0.9],
        [-1.2, 0.2, 0.9],
      ]) {
        atoms.push({ el: "O", p: p.clone().add(new THREE.Vector3(...d)).toArray() as Vec3, part: "phosphate" });
        bonds.push({ a: pi, b: atoms.length - 1 });
      }
      last = pi;
      at = p;
    }
    atoms.push({ el: "O", p: at.clone().add(new THREE.Vector3(0, 1.5, -0.4)).toArray() as Vec3, part: "phosphate" });
    bonds.push({ a: last, b: atoms.length - 1 });
    return { atoms, bonds };
  }, []);
  return <Molecule mol={mol} />;
}

// ── DNA pieces ──────────────────────────────────────────────────────────────────────────────────────────────────────

const SEQ: Base[] = ["A", "T", "G", "C", "C", "A", "G", "T", "A", "C", "G", "G", "T", "A"];
const PAIR: Record<Base, Base> = { A: "T", T: "A", G: "C", C: "G", U: "A" };

/** a short double helix; `hi` brings one strand forward (the other one dim), `band` puts a sleeve around it */
function Helix({ hi, band }: { hi?: "t" | "c"; band?: string }) {
  const pts = (ph: number): Vec3[] => Array.from({ length: 60 }, (_, i): Vec3 => {
    const x = -1.3 + i * (2.6 / 59);
    const a = x * 4.6 + ph;
    return [x, 0.42 * Math.cos(a), 0.42 * Math.sin(a)];
  });
  const t = useMemo(() => tubeGeometry("mini-hx-t", pts(2.5), 0.05, 8, 3), []);
  const c = useMemo(() => tubeGeometry("mini-hx-c", pts(0), 0.05, 8, 3), []);
  const sleeve = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.62, 0.62, 1.4, 32, 1, true);
    g.rotateZ(Math.PI / 2);
    return g;
  }, []);
  const rungs = SEQ.map((b, i) => {
    const x = -1.2 + i * (2.4 / (SEQ.length - 1));
    const a = x * 4.6;
    const P = new THREE.Vector3(x, 0.42 * Math.cos(a), 0.42 * Math.sin(a));
    const Q = new THREE.Vector3(x, 0.42 * Math.cos(a + 2.5), 0.42 * Math.sin(a + 2.5));
    return { b, P, Q, M: P.clone().add(Q).multiplyScalar(0.5) };
  });
  const dim = (s: "t" | "c") => hi && hi !== s;
  const rung = (from: THREE.Vector3, to: THREE.Vector3, col: string, faded: boolean, key: string) => {
    const d = to.clone().sub(from);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    return (
      <mesh key={key} position={from.clone().add(to).multiplyScalar(0.5)} quaternion={q}>
        <cylinderGeometry args={[0.035, 0.035, d.length() * 0.94, 6]} />
        <meshStandardMaterial color={col} transparent={faded} opacity={faded ? 0.25 : 1} />
      </mesh>
    );
  };
  return (
    <group rotation={[0.2, 0.4, 0]}>
      <mesh geometry={t}>
        <meshStandardMaterial color={STRAND_COLOR.template} transparent={dim("t")} opacity={dim("t") ? 0.25 : 1} emissive={hi === "t" ? "#1a2a66" : "#000000"} />
      </mesh>
      <mesh geometry={c}>
        <meshStandardMaterial color={STRAND_COLOR.coding} transparent={dim("c")} opacity={dim("c") ? 0.25 : 1} emissive={hi === "c" ? "#333333" : "#000000"} />
      </mesh>
      {rungs.map((r, i) => (
        <group key={i}>
          {rung(r.P, r.M, BASE_COLOR[PAIR[r.b]], !!dim("c"), `c${i}`)}
          {rung(r.Q, r.M, BASE_COLOR[r.b], !!dim("t"), `t${i}`)}
        </group>
      ))}
      {band && <Glow geometry={sleeve} color={band} power={1.4} strength={0.9} base={0.08} />}
    </group>
  );
}

export const TemplateMini = () => <Helix hi="t" />;
export const CodingMini = () => <Helix hi="c" />;
export const PromoterMini = () => <Helix band={GENE_COLORS.promoter} />;
export const TerminatorMini = () => <Helix band={GENE_COLORS.terminator} />;

/** RNA polymerase on the DNA: the helix open inside it, the mRNA coming out */
export function RnaPolMini() {
  const shell = useMemo(() => new THREE.SphereGeometry(1, 40, 24), []);
  const rna = useMemo(
    () => tubeGeometry("mini-pol-rna", Array.from({ length: 12 }, (_, k): Vec3 => [0.1 - k * 0.08, 0.05 + k * 0.1, 0.1 * k]), 0.045),
    [],
  );
  return (
    <group>
      <Helix />
      <mesh geometry={shell} scale={[0.75, 0.6, 0.6]}>
        <meshStandardMaterial color={GENE_COLORS.pol} transparent opacity={0.35} roughness={0.3} emissive="#0b3a55" depthWrite={false} />
      </mesh>
      <mesh geometry={rna}>{std(C.mrna, "#5a3000")}</mesh>
    </group>
  );
}

/** a gene with several polymerases, each with its mRNA, longer and longer along the gene */
export function GeneMini() {
  const dna = useMemo(() => tubeGeometry("mini-gene", Array.from({ length: 12 }, (_, i): Vec3 => [-1.2 + i * 0.22, 0.05 * Math.sin(i), 0]), 0.03), []);
  const strands = useMemo(
    () =>
      [0, 1, 2, 3, 4, 5].map((j) => {
        const len = 0.15 + j * 0.16;
        const a = j * 2.4;
        const pts = Array.from({ length: 8 }, (_, i): Vec3 => {
          const s = (i / 7) * len;
          return [-0.9 + j * 0.36 - s * 0.15, Math.cos(a) * s, Math.sin(a) * s];
        });
        return tubeGeometry(`mini-gene-s${j}`, pts, 0.025, 6, 3);
      }),
    [],
  );
  return (
    <group rotation={[0.3, 0.3, 0]}>
      <mesh geometry={dna}>{std(C.chromatin, "#4a0c3c")}</mesh>
      {strands.map((g, j) => (
        <group key={j}>
          <mesh geometry={g}>{std(C.mrna, "#5a3000")}</mesh>
          <mesh position={[-0.9 + j * 0.36, 0, 0]}>
            <sphereGeometry args={[0.07, 16, 12]} />
            {std(GENE_COLORS.pol, "#0b3a55")}
          </mesh>
        </group>
      ))}
    </group>
  );
}
