"use client";
// The cell, structural unit — a yeast cell (units: 0.67 µm), cut away: a fungus of one cell with a nucleus. Its wall, the
// cell membrane, cytoplasm, a vacuole, the nucleus; under the electron microscope the reticulum, ribosomes, a small Golgi
// apparatus, mitochondria. A bud grows out of it (yeast multiplies by budding).

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { clock } from "../../core/clock";
import type { Vec3 } from "../../core/lesson";
import { ramp, rng } from "../../core/math";
import { Cut, ellipsoidOutline, Fade, FACES } from "../../view3d/cut";
import { Label } from "../../view3d/Label";
import { C } from "../../view3d/materials";
import { Lit, Pick } from "../../view3d/Pick";
import { Glow, Golgi, RoughER } from "../proteins/parts";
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
import { DURATION } from "./timing";
import { Energy, MessagesOut } from "./work";

/** the wall's outside, and the membrane under it */
const E: Vec3 = [5.6, 4.5, 4.5];
const WALL = 0.45;
const M: Vec3 = [E[0] - WALL, E[1] - WALL, E[2] - WALL];

export const YEAST_WALL = "#ffd58a";
const VAC = { c: [-1.7, 1.2, -1.2] as Vec3, r: 2.0 };
const NUC: NucleusShape = { c: [0.7, -0.5, 0.6], radii: [1.5, 1.4, 1.5], nucleolus: { c: [0.35, -0.3, 0.25], r: 0.45 } };
const GOLGI: Vec3 = [1.6, 1.9, -2.4];

/** the bud: where it grows from, its way out */
const BUD_DIR = new THREE.Vector3(-0.75, 0.62, -0.25).normalize();
const BUD_AT: Vec3 = [BUD_DIR.x * E[0], BUD_DIR.y * E[1], BUD_DIR.z * E[2]];
const BUD_OUT = 0.75;

const r0 = rng(43);
const AVOID = [
  { c: NUC.c, r: 2.4 },
  { c: VAC.c, r: 2.6 },
  { c: GOLGI, r: 1.0 },
];
const MITOS = Array.from({ length: 5 }, (_, i) => ({ p: pointInCell(r0, 3.6, [1.1, 0.85, 0.85], AVOID, i < 4), rot: [r0() * 3, r0() * 3, r0() * 3] as [number, number, number], s: 0.5 }));
const RIBOS = Array.from({ length: 110 }, () => pointInCell(r0, 3.9, [1.1, 0.88, 0.88], [{ c: NUC.c, r: 1.6 }, { c: VAC.c, r: 2.1 }]));

const ell = (c: Vec3, r: Vec3): Outlines => Object.fromEntries(FACES.map((f) => [f, ellipsoidOutline(f, c, r)])) as Outlines;

const TINTS: Record<string, Tint> = {
  cyto: { light: "#8fbfff", electron: C.membrane, op: [0.05, 0.22, 0.07] },
  vac: { light: "#f5f5f7", electron: "#a8c8ff", op: [0.12, 0.16, 0.08] },
};

export function YeastScene() {
  const root = useRef<THREE.Group>(null);
  useTints(root, TINTS);
  const geo = useMemo(() => {
    const s = (r: Vec3) => new THREE.SphereGeometry(1, 64, 40).scale(...r);
    return { wall: s(E), membrane: s(M), vac: new THREE.SphereGeometry(VAC.r, 48, 32) };
  }, []);
  const lines = useMemo(() => ({ w: ell([0, 0, 0], E), m: ell([0, 0, 0], M), v: ell(VAC.c, [VAC.r, VAC.r, VAC.r]) }), []);
  return (
    <group ref={root}>
      <Cut>
        <Layer id="cellwall" geometry={geo.wall} outline={lines.w} inner={lines.m} color={YEAST_WALL} fill={0.8} rim={0.5} />
        <Layer id="membrane" geometry={geo.membrane} outline={lines.m} color={C.membrane} ring={0.07} lift={0.014} glow={{ strength: 0.5, power: 3 }} rim={0.4} />
        <Layer id="cytoplasm" outline={lines.m} color={C.membrane} fill={0.07} lift={0.011} role="cyto" />
        <Pick id="cytoplasm">
          <mesh geometry={geo.membrane} scale={0.98}>
            <meshBasicMaterial transparent opacity={0} depthWrite={false} side={THREE.BackSide} />
          </mesh>
        </Pick>
        <Lit id="vacuole" k={litK("vacuole")}>
          <Layer id="vacuole" geometry={geo.vac} position={VAC.c} outline={lines.v} color="#cfe0ff" fill={0.12} lift={0.016} role="vac" rim={0.6} />
        </Lit>
        <Lit id="nucleus" k={litK("nucleus")}>
          <CutNucleus shape={NUC} seed={6} />
        </Lit>
        <Fade k={electronK("rer")}>
          <Pick id="rer">
            <Lit id="rer" k={litK("rer")}>
              <RoughER center={NUC.c} radii={[2.0, 2.35]} theta={[0.5, 2.0]} phi={[3.3, 5.6]} ribos={22} riboScale={0.06} seed={11} />
            </Lit>
          </Pick>
        </Fade>
        <Fade k={electronK("ribosome")}>
          <Pick id="ribosome">
            <Lit id="ribosome" k={litK("ribosome")}>
              <FreeRibosomes points={RIBOS} size={0.065} />
            </Lit>
          </Pick>
        </Fade>
        <Fade k={electronK("golgi")}>
          <Pick id="golgi">
            <Lit id="golgi" k={litK("golgi")}>
              <Golgi position={GOLGI} rotation={[0.3, 0.5, 1.0]} scale={0.42} />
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
      <Bud />
      <MessagesOut nucleus={NUC} seed={6} reach={1.0} size={0.55} />
      <Energy mitos={MITOS} />
      <Labels />
    </group>
  );
}

/** the bud: a small cell growing out of the mother cell, a piece of the nucleus on its way into it */
function Bud() {
  const g = useMemo(() => new THREE.SphereGeometry(1, 40, 28), []);
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    // it swells a little through the lesson
    const k = 0.85 + 0.15 * ramp(clock.get().t, 0, DURATION);
    ref.current?.scale.setScalar(k);
  });
  // set into the mother cell a little: the neck where they are still joined
  const c: Vec3 = [BUD_AT[0] + BUD_DIR.x * BUD_OUT, BUD_AT[1] + BUD_DIR.y * BUD_OUT, BUD_AT[2] + BUD_DIR.z * BUD_OUT];
  return (
    <group position={c}>
      <group ref={ref}>
        <Pick id="bud" rim={0.55}>
          <Glow geometry={g} color={YEAST_WALL} power={2.4} strength={0.9} base={0.04} />
          <mesh geometry={g} scale={0.88}>
            <meshBasicMaterial color={C.membrane} transparent opacity={0.06} depthWrite={false} />
          </mesh>
          <mesh geometry={g} position={[0.25, -0.25, 0.2]} scale={0.3}>
            <meshStandardMaterial color={C.nucleus} roughness={0.5} transparent opacity={0.6} emissive="#2a0e40" />
          </mesh>
        </Pick>
      </group>
    </group>
  );
}

const AT = {
  cellwall: [-2.8, E[1] - 0.3, -2.2] as Vec3,
  membrane: [-E[0] + 0.3, -1.8, -1.6] as Vec3,
  cytoplasm: [3.6, -2.6, 0.05] as Vec3,
  vacuole: [VAC.c[0], VAC.c[1] + VAC.r + 0.1, VAC.c[2]] as Vec3,
  nucleus: [NUC.c[0] - 1.0, NUC.c[1] + 1.2, NUC.c[2] - 1.1] as Vec3,
  nucleolus: [0.05, NUC.nucleolus.c[1] + 0.2, NUC.nucleolus.c[2] + 0.1] as Vec3,
  bud: [BUD_AT[0] + BUD_DIR.x * BUD_OUT - 1.0, BUD_AT[1] + BUD_DIR.y * BUD_OUT, BUD_AT[2] + BUD_DIR.z * BUD_OUT] as Vec3,
  rer: [NUC.c[0] - 1.6, NUC.c[1] - 1.2, NUC.c[2] - 1.4] as Vec3,
  golgi: [GOLGI[0], GOLGI[1] + 0.6, GOLGI[2]] as Vec3,
  mito: MITOS.reduce((a, m) => (m.p[0] < a.p[0] ? m : a)).p,
  ribosome: RIBOS.find((p) => p[0] > 1.5 && p[2] < -1.5) ?? RIBOS[0],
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
