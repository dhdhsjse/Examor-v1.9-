"use client";
// The enzymes lesson's sugars, drawn as in the course's diagrams: a ring for each sugar unit (a hexagon for glucose,
// galactose and gluconic acid, a pentagon for fructose), its face toward the viewer; and a pool of such rings drawn
// every frame, like the lab's balls and sticks.

import { useMemo } from "react";
import * as THREE from "three";
import type { Pen } from "../../view3d/inst";

export const GLUCOSE_COLOR = "#64d2ff";
export const GALACTOSE_COLOR = "#ffd60a";
export const FRUCTOSE_COLOR = "#ff9f0a";
export const PRODUCT_COLOR = "#30d158";
export const PHOSPHATE_COLOR = "#ff6482";
export const ENZYME_COLOR = "#bf5af2";
export const STARCH_COLOR = "#e5e5ea";

/** a ring of n sides, radius 1, a little thick, facing +z (its outline darker) */
function ringGeometry(n: number) {
  const g = new THREE.CylinderGeometry(1, 1, 0.42, n, 1);
  g.rotateX(Math.PI / 2);
  if (n === 6) g.rotateZ(Math.PI / 6);
  if (n === 5) g.rotateZ(Math.PI / 10);
  return g;
}
export const HEX = ringGeometry(6);
export const PENT = ringGeometry(5);

const WHITE = new THREE.Color("#ffffff");

/** an instanced pool of rings (or any shape), a colour each; `pen` writes them every frame */
export function Rings({ geometry, max, pen, emissive = 0.18, opacity = 1 }: { geometry: THREE.BufferGeometry; max: number; pen: Pen; emissive?: number; opacity?: number }) {
  const mat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      color: "#ffffff",
      roughness: 0.4,
      emissive: new THREE.Color(emissive, emissive, emissive),
      transparent: opacity < 1,
      opacity,
      depthWrite: opacity >= 1,
    });
    m.userData.instanced = true;
    return m;
  }, [emissive, opacity]);
  return (
    <instancedMesh
      ref={(m) => {
        pen.attach(m);
        if (m && !m.instanceColor) {
          m.setColorAt(0, WHITE);
          m.count = 0;
        }
      }}
      args={[geometry, mat, max]}
      frustumCulled={false}
    />
  );
}

// ── sugars in atoms (the active site) ──

export type El = "C" | "O" | "H";
export interface Atom {
  el: El;
  p: [number, number, number];
  /** what it is in the course's words (the OH that the site holds, the C1 that is changed…) */
  role?: "bind" | "c1" | "h1" | "ho1";
}

const ring = (n: number, r: number, a0: number) => Array.from({ length: n }, (_, i) => a0 - (i * 2 * Math.PI) / n);
const at = (r: number, a: number, z = 0): [number, number, number] => [r * Math.cos(a), r * Math.sin(a), z];
/** a step of length d from p, at angle a (flat) */
const from = (p: [number, number, number], d: number, a: number): [number, number, number] => [p[0] + d * Math.cos(a), p[1] + d * Math.sin(a), p[2]];
/** a CH₂OH on the ring atom at angle a: C (1.52 Å out), O (1.43 Å on, turned), H (0.96 Å on) */
function ch2oh(R: number, a: number, turn: number) {
  const c = at(R + 1.52, a);
  const o = from(c, 1.43, a + turn);
  const h = from(o, 0.96, a + turn * 1.8);
  return [c, o, h] as const;
}

/** β-D-glucose (its ring flat in the picture): ring O5, C1 … C5; an OH on C1, C2, C3, C4; CH₂OH on C5 */
export function glucoseAtoms(): { atoms: Atom[]; bonds: [number, number][] } {
  const R = 1.45;
  const [aO5, aC1, aC2, aC3, aC4, aC5] = ring(6, R, Math.PI / 2);
  const atoms: Atom[] = [
    { el: "O", p: at(R, aO5) },
    { el: "C", p: at(R, aC1), role: "c1" },
    { el: "C", p: at(R, aC2) },
    { el: "C", p: at(R, aC3) },
    { el: "C", p: at(R, aC4) },
    { el: "C", p: at(R, aC5) },
  ];
  const bonds: [number, number][] = [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 4],
    [4, 5],
    [5, 0],
  ];
  // the OH groups on C1 … C4, pointing out
  [aC1, aC2, aC3, aC4].forEach((a, k) => {
    const o = atoms.length;
    atoms.push({ el: "O", p: at(R + 1.43, a), role: k === 0 ? undefined : "bind" });
    atoms.push({ el: "H", p: at(R + 2.3, a + 0.12), role: k === 0 ? "ho1" : undefined });
    bonds.push([1 + k, o], [o, o + 1]);
  });
  // the H on C1 (toward the viewer) that the site takes
  const h1 = atoms.length;
  atoms.push({ el: "H", p: [...at(R + 0.5, aC1, 0)].map((v, i) => (i === 2 ? 1.0 : v)) as [number, number, number], role: "h1" });
  bonds.push([1, h1]);
  // CH₂OH on C5
  const c6 = atoms.length;
  const [pc6, po6, ph6] = ch2oh(R, aC5, 0.6);
  atoms.push({ el: "C", p: pc6 });
  atoms.push({ el: "O", p: po6, role: "bind" });
  atoms.push({ el: "H", p: ph6 });
  bonds.push([5, c6], [c6, c6 + 1], [c6 + 1, c6 + 2]);
  return { atoms, bonds };
}

/** β-D-fructose (a ring of five, flat in the picture): its OH groups are not where glucose's are */
export function fructoseAtoms(): { atoms: Atom[]; bonds: [number, number][] } {
  const R = 1.25;
  const [aO, aC2, aC3, aC4, aC5] = ring(5, R, Math.PI / 2);
  const atoms: Atom[] = [{ el: "O", p: at(R, aO) }, { el: "C", p: at(R, aC2) }, { el: "C", p: at(R, aC3) }, { el: "C", p: at(R, aC4) }, { el: "C", p: at(R, aC5) }];
  const bonds: [number, number][] = [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 4],
    [4, 0],
  ];
  /** an OH, or a CH₂OH, on ring atom k, going out at angle a from it (real bond lengths) */
  const sub = (k: number, a: number, chain: boolean) => {
    const base = atoms[k].p;
    const o = atoms.length;
    if (chain) {
      const c = from(base, 1.52, a);
      const ox = from(c, 1.43, a - 0.6);
      atoms.push({ el: "C", p: c }, { el: "O", p: ox }, { el: "H", p: from(ox, 0.96, a - 1.1) });
      bonds.push([k, o], [o, o + 1], [o + 1, o + 2]);
    } else {
      const ox = from(base, 1.43, a);
      atoms.push({ el: "O", p: ox }, { el: "H", p: from(ox, 0.96, a + 0.3) });
      bonds.push([k, o], [o, o + 1]);
    }
  };
  sub(1, aC2 + 0.45, true);
  sub(1, aC2 - 0.45, false);
  sub(2, aC3, false);
  sub(3, aC4, false);
  sub(4, aC5, true);
  return { atoms, bonds };
}

export const ATOM_COLOR: Record<El, string> = { C: "#8e8e93", O: "#ff453a", H: "#f2f2f7" };
export const ATOM_R: Record<El, number> = { C: 0.42, O: 0.42, H: 0.26 };
