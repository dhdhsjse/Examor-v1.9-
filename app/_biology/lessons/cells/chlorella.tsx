"use client";
// The cell, structural unit — chlorella (units: 0.5 µm), cut away: a green alga of one round cell. Its wall, the cell
// membrane, cytoplasm, one large chloroplast shaped like a cup with its pyrenoid (where starch is made), the nucleus in the
// cup's hollow, a small vacuole; under the electron microscope mitochondria, a small Golgi apparatus, ribosomes.

import { useMemo, useRef } from "react";
import * as THREE from "three";
import type { Vec3 } from "../../core/lesson";
import { rng } from "../../core/math";
import { Cut, ellipsoidOutline, Fade, FACES } from "../../view3d/cut";
import { Label } from "../../view3d/Label";
import { C } from "../../view3d/materials";
import { Lit, Pick } from "../../view3d/Pick";
import { Golgi } from "../proteins/parts";
import {
  CutNucleus,
  electronK,
  FreeRibosomes,
  Layer,
  litK,
  Mitochondria,
  type NucleusShape,
  type Outlines,
  pointInCell,
  type Tint,
  useNamed,
  useTints,
} from "./cellParts";
import { CHLORO_COLOR, WALL_COLOR } from "./plant";
import { Energy, MessagesOut, Sunlight } from "./work";

const RWALL = 5;
const RM = 4.6;
/** the chloroplast's cup: outer and inner radii, how far up it reaches (from the bottom) */
const RO = 4.35;
const RI = 2.9;
const UP = (125 * Math.PI) / 180;
const PYR = { c: [0, -3.62, 0] as Vec3, r: 0.95 };
const NUC: NucleusShape = { c: [0.4, 1.3, 0.35], radii: [1.25, 1.15, 1.25], nucleolus: { c: [0.2, 1.4, 0.1], r: 0.38 } };
const VAC = { c: [-1.8, 2.4, -1.5] as Vec3, r: 0.75 };

export const PYRENOID_LIGHT = "#3a2450";
export const PYRENOID_COLOR = "#efe6c8";

const r0 = rng(73);
const inCup = (p: Vec3) => {
  const d = Math.hypot(...p);
  return d > RI - 0.3 && Math.acos(Math.max(-1, Math.min(1, -p[1] / Math.max(d, 1e-6)))) < UP + 0.15;
};
const MITOS = (() => {
  const out: { p: Vec3; rot: [number, number, number]; s: number }[] = [];
  while (out.length < 3) {
    const p = pointInCell(r0, 3.0, [1, 1, 1], [{ c: NUC.c, r: 1.9 }, { c: VAC.c, r: 1.3 }], true);
    if (!inCup(p) && p[1] > -0.5) out.push({ p, rot: [r0() * 3, r0() * 3, r0() * 3], s: 0.42 });
  }
  return out;
})();
const RIBOS = (() => {
  const out: Vec3[] = [];
  while (out.length < 70) {
    const p = pointInCell(r0, 4.2, [1, 1, 1], [{ c: NUC.c, r: 1.3 }]);
    if (!inCup(p)) out.push(p);
  }
  return out;
})();

const ball = (c: Vec3, r: number): Outlines => Object.fromEntries(FACES.map((f) => [f, ellipsoidOutline(f, c, [r, r, r])])) as Outlines;

/** the cup cut through: the band between two arcs (the same on both cut faces, the cup being round about its axis) */
function cupOutline(): THREE.Vector2[] {
  const out: THREE.Vector2[] = [];
  const n = 60;
  for (let i = 0; i <= n; i++) {
    const b = -UP + (2 * UP * i) / n;
    out.push(new THREE.Vector2(RO * Math.sin(b), -RO * Math.cos(b)));
  }
  for (let i = n; i >= 0; i--) {
    const b = -UP + (2 * UP * i) / n;
    out.push(new THREE.Vector2(RI * Math.sin(b), -RI * Math.cos(b)));
  }
  return out;
}

const TINTS: Record<string, Tint> = {
  cyto: { light: "#d8f5c8", electron: C.membrane, op: [0.05, 0.08, 0.07] },
  // the pyrenoid's starch turns dark with iodine (light microscope)
  pyr: { light: PYRENOID_LIGHT, electron: PYRENOID_COLOR, op: [0.5, 0.95, 0.9] },
};

export function ChlorellaScene() {
  const root = useRef<THREE.Group>(null);
  useTints(root, TINTS);
  const geo = useMemo(() => {
    // the cup, turned from its section's half (the axis is y)
    const prof: THREE.Vector2[] = [];
    for (let i = 0; i <= 40; i++) {
      const b = (UP * i) / 40;
      prof.push(new THREE.Vector2(RO * Math.sin(b), -RO * Math.cos(b)));
    }
    for (let i = 40; i >= 0; i--) {
      const b = (UP * i) / 40;
      prof.push(new THREE.Vector2(Math.max(RI * Math.sin(b), 1e-3), -RI * Math.cos(b)));
    }
    return {
      wall: new THREE.SphereGeometry(RWALL, 64, 40),
      membrane: new THREE.SphereGeometry(RM, 64, 40),
      cup: new THREE.LatheGeometry(prof, 72),
      pyr: new THREE.SphereGeometry(PYR.r, 32, 20),
      vac: new THREE.SphereGeometry(VAC.r, 32, 20),
    };
  }, []);
  const lines = useMemo(() => {
    const cup = cupOutline();
    return {
      w: ball([0, 0, 0], RWALL),
      m: ball([0, 0, 0], RM),
      cup: { x: cup, z: cup } as Outlines,
      pyr: ball(PYR.c, PYR.r),
      vac: ball(VAC.c, VAC.r),
    };
  }, []);
  return (
    <group ref={root}>
      <Cut>
        <Layer id="wall" geometry={geo.wall} outline={lines.w} inner={lines.m} color={WALL_COLOR} fill={0.8} rim={0.5} />
        <Layer id="membrane" geometry={geo.membrane} outline={lines.m} color={C.membrane} ring={0.06} lift={0.014} glow={{ strength: 0.5, power: 3 }} rim={0.4} />
        <Layer id="cytoplasm" outline={lines.m} color={C.membrane} fill={0.07} lift={0.011} role="cyto" />
        <Pick id="cytoplasm">
          <mesh geometry={geo.membrane} scale={0.98}>
            <meshBasicMaterial transparent opacity={0} depthWrite={false} side={THREE.BackSide} />
          </mesh>
        </Pick>
        <Lit id="chloroplast" k={litK("chloroplast")}>
          <Pick id="chloroplast">
            <mesh geometry={geo.cup}>
              <meshStandardMaterial color={CHLORO_COLOR} roughness={0.5} side={THREE.DoubleSide} transparent opacity={0.8} emissive="#0b4a1a" />
            </mesh>
          </Pick>
          <Layer id="chloroplast" outline={lines.cup} color="#1f9a44" fill={0.85} lift={0.016} />
        </Lit>
        <Pick id="pyrenoid">
          <mesh geometry={geo.pyr} position={PYR.c} userData={{ role: "pyr" }}>
            <meshBasicMaterial color={PYRENOID_COLOR} transparent opacity={0.9} />
          </mesh>
        </Pick>
        <Layer id="pyrenoid" outline={lines.pyr} color={PYRENOID_COLOR} fill={0.95} lift={0.02} role="pyr" />
        <Lit id="nucleus" k={litK("nucleus")}>
          <CutNucleus shape={NUC} seed={10} />
        </Lit>
        <Lit id="vacuole" k={litK("vacuole")}>
          <Layer id="vacuole" geometry={geo.vac} position={VAC.c} outline={lines.vac} color="#cfe0ff" fill={0.12} lift={0.018} rim={0.6} />
        </Lit>
        <Fade k={electronK("ribosome")}>
          <Pick id="ribosome">
            <Lit id="ribosome" k={litK("ribosome")}>
              <FreeRibosomes points={RIBOS} size={0.055} />
            </Lit>
          </Pick>
        </Fade>
        <Fade k={electronK("golgi")}>
          <Pick id="golgi">
            <Lit id="golgi" k={litK("golgi")}>
              <Golgi position={[1.9, 2.4, -1.4]} rotation={[0.3, 0.5, 1.0]} scale={0.32} />
            </Lit>
          </Pick>
        </Fade>
        <Fade k={electronK("mito")}>
          <Pick id="mito">
            <Lit id="mito" k={litK("mito")}>
              <Mitochondria list={MITOS} />
            </Lit>
          </Pick>
        </Fade>
      </Cut>
      <MessagesOut nucleus={NUC} seed={10} reach={0.7} prefer={[0, 1, -0.3]} size={0.4} />
      <Energy mitos={MITOS} />
      <Sunlight over={[0, RWALL + 0.3, 0]} spread={10} size={0.3} />
      <Labels />
    </group>
  );
}

const AT = {
  wall: [-2.2, RWALL - 0.4, -2.3] as Vec3,
  membrane: [-RM + 0.2, 0.6, -1.4] as Vec3,
  cytoplasm: [3.2, 2.6, 0.05] as Vec3,
  chloroplast: [3.0, -2.4, 0.05] as Vec3,
  pyrenoid: [0.05, PYR.c[1] - 0.2, 1.0] as Vec3,
  nucleus: [NUC.c[0] - 0.9, NUC.c[1] + 1.0, NUC.c[2] - 0.9] as Vec3,
  vacuole: [VAC.c[0], VAC.c[1] + VAC.r + 0.05, VAC.c[2]] as Vec3,
  mito: MITOS[0].p,
  golgi: [1.9, 2.9, -1.4] as Vec3,
  ribosome: RIBOS.find((p) => p[0] < -2 && p[1] > 1) ?? RIBOS[0],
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
