"use client";
// The cell, structural unit — a yoghurt bacterium (a lactobacillus; units: 0.156 µm), cut away. As in the course sheet's
// electron picture: capsule, cell wall, cell membrane, cytoplasm, circular chromosome, ribosomes. No nucleus, nothing
// inside bounded by a membrane: a cell that is not compartmented (a prokaryote).

import { useMemo, useRef } from "react";
import * as THREE from "three";
import type { Vec3 } from "../../core/lesson";
import { rng } from "../../core/math";
import { Cut, Fade, FACES, roundedRectOutline } from "../../view3d/cut";
import { Label } from "../../view3d/Label";
import { C } from "../../view3d/materials";
import { Lit, Pick } from "../../view3d/Pick";
import { electronK, FreeRibosomes, Layer, litK, type Outlines, type Tint, useNamed, useTints } from "./cellParts";

/** half the length of the rod's straight part; the radii of the membrane, the wall's outside, the capsule's outside */
const L = 6;
const RM = 2.4;
const RW = 2.85;
const RC = 3.6;

export const CAPSULE_COLOR = "#d0c4ff";
export const CELLWALL_COLOR = "#8e8cff";
export const RINGDNA_COLOR = C.chromatin;

const rod = (r: number) => {
  const g = new THREE.CapsuleGeometry(r, 2 * L, 16, 48);
  g.rotateZ(Math.PI / 2);
  return g;
};
const outline = (r: number): Outlines => Object.fromEntries(FACES.map((f) => [f, roundedRectOutline(f, [L + r, r, r], r, 12)])) as Outlines;

/** a point inside the membrane */
function inside(r: () => number): Vec3 {
  for (;;) {
    const p: Vec3 = [(r() * 2 - 1) * (L + RM - 0.3), (r() * 2 - 1) * (RM - 0.3), (r() * 2 - 1) * (RM - 0.3)];
    const ax = Math.max(0, Math.abs(p[0]) - L);
    if (Math.hypot(ax, p[1], p[2]) < RM - 0.3) return p;
  }
}
const r0 = rng(37);
const RIBOS = Array.from({ length: 260 }, () => inside(r0));

/** the chromosome: one long DNA molecule closed in a ring, folded up in the middle of the cytoplasm */
function ringCurve(): THREE.CatmullRomCurve3 {
  const pts: THREE.Vector3[] = [];
  const n = 260;
  for (let i = 0; i < n; i++) {
    const u = (i / n) * Math.PI * 2;
    pts.push(
      new THREE.Vector3(
        4.2 * Math.cos(u) + 0.9 * Math.sin(5 * u + 1),
        1.1 * Math.sin(3 * u) + 0.45 * Math.cos(11 * u),
        1.2 * Math.sin(u) + 0.6 * Math.sin(7 * u + 2) + 0.25 * Math.cos(13 * u),
      ),
    );
  }
  return new THREE.CatmullRomCurve3(pts, true);
}

const TINTS: Record<string, Tint> = {
  // stained violet as a whole (light microscope), clear with the electron microscope
  cyto: { light: "#9a7dff", electron: C.membrane, op: [0.06, 0.5, 0.07] },
};

export function BacteriumScene() {
  return (
    <group>
      <BacteriumCell />
      <Labels />
    </group>
  );
}

/** the bacterium without its labels (also drawn in the comparison) */
export function BacteriumCell() {
  const root = useRef<THREE.Group>(null);
  useTints(root, TINTS);
  const geo = useMemo(() => ({ capsule: rod(RC), wall: rod(RW), membrane: rod(RM), inner: rod(RM - 0.05) }), []);
  const lines = useMemo(() => ({ c: outline(RC), w: outline(RW), m: outline(RM) }), []);
  const ring = useMemo(() => new THREE.TubeGeometry(ringCurve(), 1100, 0.055, 6, true), []);
  return (
    <group ref={root}>
      <Cut>
        <Fade k={electronK("capsule")}>
          <Layer id="capsule" geometry={geo.capsule} outline={lines.c} inner={lines.w} color={CAPSULE_COLOR} fill={0.18} glow={{ strength: 0.55 }} rim={0.5} />
        </Fade>
        <Layer id="cellwall" geometry={geo.wall} outline={lines.w} inner={lines.m} color={CELLWALL_COLOR} fill={0.85} lift={0.012} rim={0.5} />
        <Layer id="membrane" geometry={geo.membrane} outline={lines.m} color={C.membrane} ring={0.08} lift={0.014} glow={{ strength: 0.5, power: 3 }} rim={0.4} />
        <Layer id="cytoplasm" outline={lines.m} color={C.membrane} fill={0.07} lift={0.011} role="cyto" />
        {/* the cytoplasm's volume, to click (the inside of the membrane) */}
        <Pick id="cytoplasm">
          <mesh geometry={geo.inner}>
            <meshBasicMaterial transparent opacity={0} depthWrite={false} side={THREE.BackSide} />
          </mesh>
        </Pick>
        <Fade k={electronK("ringdna")}>
          <Pick id="ringdna">
            <mesh geometry={ring}>
              <meshStandardMaterial color={RINGDNA_COLOR} roughness={0.5} emissive="#5a1048" />
            </mesh>
          </Pick>
        </Fade>
        <Fade k={electronK("ribosome")}>
          <Pick id="ribosome">
            <Lit id="ribosome" k={litK("ribosome")}>
              <FreeRibosomes points={RIBOS} size={0.085} />
            </Lit>
          </Pick>
        </Fade>
      </Cut>
    </group>
  );
}

const AT = {
  capsule: [-L - 0.6, RC - 0.15, -0.8] as Vec3,
  cellwall: [-3.5, RW - 0.2, -1.2] as Vec3,
  membrane: [-L - 1.8, -1.0, -1.2] as Vec3,
  cytoplasm: [L + 0.8, -1.4, 0.05] as Vec3,
  ringdna: [-1.6, 1.0, 0.05] as Vec3,
  ribosome: RIBOS.find((p) => p[0] < -5 && p[1] < -0.8) ?? RIBOS[0],
} satisfies Record<string, Vec3>;

function Named({ id }: { id: keyof typeof AT }) {
  const on = useNamed(id);
  return <Label id={id} at={AT[id]} visible={on} />;
}

function Labels() {
  return (
    <group>
      {(Object.keys(AT) as (keyof typeof AT)[]).map((id) => (
        <Named key={id} id={id} />
      ))}
    </group>
  );
}
