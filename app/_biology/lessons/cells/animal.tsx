"use client";
// The cell, structural unit — the animal cell (units: µm), cut away: a quarter taken off on the camera's side. Under the
// light microscope (stained, as a cheek cell in methylene blue): the cell membrane, the cytoplasm, the nucleus. Under the
// electron microscope: the nuclear envelope and its pores, chromatin, nucleolus, the rough and smooth reticulum,
// ribosomes, the Golgi apparatus, mitochondria, the centrosome.

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { clock } from "../../core/clock";
import type { Vec3 } from "../../core/lesson";
import { lerp, rng } from "../../core/math";
import { scopeMix } from "../../core/scope";
import { blobOutline, Cut, CutFace, eachRole, Fade, faceMaterial, FACES, type Face } from "../../view3d/cut";
import { blobBump, blobGeometry } from "../../view3d/geometry";
import { Label } from "../../view3d/Label";
import { C } from "../../view3d/materials";
import { Lit, Pick } from "../../view3d/Pick";
import { Fill, Glow, Golgi, RoughER } from "../proteins/parts";
import { Centrosome, CutNucleus, electronK, FreeRibosomes, litK, Mitochondria, type NucleusShape, pointInCell, SmoothER, STAIN, useNamed, VESICLE_COLOR } from "./cellParts";
import { stainAt, WORK } from "./timing";
import { Energy, MessagesOut, Vesicles } from "./work";

const R = 10;
const AMP = 0.45;
const SEED = 12;
/** the cell is a little flattened */
const S: Vec3 = [1.15, 0.8, 1.05];

const NUC: NucleusShape = { c: [0.9, 0.5, 0.9], radii: [3.4, 3.0, 3.4], nucleolus: { c: [0.35, 0.9, 0.5], r: 0.95 } };
const GOLGI: Vec3 = [5.4, -2.4, -3.6];
const SER: Vec3 = [-4.2, -3.4, 4.0];
const CENTRO: Vec3 = [-2.2, 5.0, -2.0];

const r0 = rng(17);
const AVOID = [
  { c: NUC.c, r: 5.6 },
  { c: GOLGI, r: 2.4 },
  { c: SER, r: 2.2 },
  { c: CENTRO, r: 1.1 },
];
const MITOS = Array.from({ length: 9 }, (_, i) => ({
  p: pointInCell(r0, 8.2, S, AVOID, i < 6),
  rot: [r0() * 3, r0() * 3, r0() * 3] as [number, number, number],
  s: 0.85 + r0() * 0.3,
}));
const RIBOS = Array.from({ length: 80 }, () => pointInCell(r0, 8.6, S, [{ c: NUC.c, r: 3.9 }]));

/** a point of the membrane in a direction */
function onMembrane(d: Vec3): Vec3 {
  const v = new THREE.Vector3(...d).normalize();
  const rad = R + AMP * blobBump(v.x, v.y, v.z, SEED);
  return [v.x * rad * S[0], v.y * rad * S[1], v.z * rad * S[2]];
}

const COL = new THREE.Color();
const BLUE = new THREE.Color(STAIN.cytoplasm);
const GLOW = new THREE.Color(C.membrane);

export function AnimalScene() {
  return (
    <group>
      <AnimalCell />
      <AnimalLabels />
    </group>
  );
}

/** the cell without its labels (also drawn in the comparison) */
export function AnimalCell() {
  const membrane = useMemo(() => blobGeometry(R, AMP, SEED, 5), []);
  // the cut faces of the cell: the cytoplasm, and the membrane round its edge
  const outlines = useMemo(() => FACES.map((f) => ({ f, o: blobOutline(f, R, AMP, SEED, S) })), []);
  const mats = useMemo(
    () => Object.fromEntries(FACES.map((f) => [f, { cyto: faceMaterial(f, C.membrane, 0.06), ring: faceMaterial(f, C.membrane, 0.95) }])) as Record<Face, { cyto: THREE.MeshBasicMaterial; ring: THREE.MeshBasicMaterial }>,
    [],
  );
  const faces = useRef<THREE.Group>(null);
  // stained light blue under the light microscope, a faint glow under the electron microscope
  useFrame(() => {
    const m = scopeMix();
    const s = stainAt(clock.get().t);
    COL.copy(BLUE).lerp(GLOW, m);
    eachRole(faces.current, "cyto", (mat) => {
      mat.color.copy(COL);
      mat.opacity = lerp(0.04 + 0.2 * s, 0.07, m);
    });
  });
  return (
    <group>
      <Cut>
        <group scale={S}>
          <Pick id="membrane" rim={0.45}>
            <Glow geometry={membrane} color={C.membrane} power={2.6} strength={1.05} base={0.025} />
          </Pick>
          <Pick id="cytoplasm">
            <Fill r={R * 0.94} color={C.membrane} />
          </Pick>
        </group>
        <Lit id="nucleus" k={litK("nucleus")}>
          <CutNucleus shape={NUC} seed={2} />
        </Lit>
        <Fade k={electronK("rer")}>
          <Pick id="rer">
            <Lit id="rer" k={litK("rer")}>
              <RoughER center={NUC.c} radii={[4.2, 4.7, 5.2]} theta={[0.6, 2.3]} phi={[2.4, 5.0]} ribos={60} riboScale={0.08} seed={5} />
            </Lit>
          </Pick>
        </Fade>
        <Fade k={electronK("ribosome")}>
          <Pick id="ribosome">
            <Lit id="ribosome" k={litK("ribosome")}>
              <FreeRibosomes points={RIBOS} size={0.085} />
            </Lit>
          </Pick>
        </Fade>
        <Fade k={electronK("ser")}>
          <Pick id="ser">
            <SmoothER at={SER} size={1.7} seed={1} />
          </Pick>
        </Fade>
        <Fade k={electronK("golgi")}>
          <Pick id="golgi">
            <Lit id="golgi" k={litK("golgi")}>
              <Golgi position={GOLGI} rotation={[0.25, 0.6, 1.15]} scale={0.95} />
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
        <Fade k={electronK("centrosome")}>
          <Pick id="centrosome">
            <Centrosome at={CENTRO} />
          </Pick>
        </Fade>
      </Cut>
      <MessagesOut nucleus={NUC} seed={2} />
      <Vesicles from={TO_GOLGI.from} to={TO_GOLGI.to} start={WORK.rer[0] + 1} n={8} period={3} size={0.2} color={VESICLE_COLOR} />
      <Vesicles from={TO_MEMBRANE.from} to={TO_MEMBRANE.to} start={WORK.golgi[0] + 0.5} n={8} period={3.5} size={0.24} color={VESICLE_COLOR} merge />
      <Energy mitos={MITOS} />
      <group ref={faces}>
      {outlines.map(({ f, o }) => (
        <group key={f}>
          <Pick id="cytoplasm">
            <CutFace face={f} outline={o} lift={0.01} material={mats[f].cyto} role="cyto" />
          </Pick>
          <Pick id="membrane">
            <CutFace face={f} outline={o} ring={0.16} lift={0.012} material={mats[f].ring} />
          </Pick>
        </group>
      ))}
      </group>
    </group>
  );
}

/** vesicles: from the rough reticulum (its side toward the Golgi apparatus) to the Golgi, then from the Golgi to the
 *  membrane */
const TO_GOLGI = {
  from: [1.3, 1.6, 1.9].flatMap((th) =>
    [4.6, 4.9].map((ph): Vec3 => [NUC.c[0] + 5.3 * Math.sin(th) * Math.cos(ph), NUC.c[1] + 5.3 * Math.cos(th), NUC.c[2] + 5.3 * Math.sin(th) * Math.sin(ph)]),
  ),
  to: [GOLGI, [GOLGI[0] - 0.5, GOLGI[1] + 0.4, GOLGI[2] + 0.3], [GOLGI[0] - 0.2, GOLGI[1] - 0.5, GOLGI[2] + 0.5]] as Vec3[],
};
const TO_MEMBRANE = {
  from: [
    [GOLGI[0] + 0.6, GOLGI[1] - 0.6, GOLGI[2] - 0.4],
    [GOLGI[0] + 0.9, GOLGI[1], GOLGI[2] - 0.2],
  ] as Vec3[],
  to: (
    [
      [1, -0.5, -0.6],
      [0.6, -0.8, -0.5],
      [0.9, 0.1, -0.9],
      [0.4, -0.6, -1],
      [1, -0.2, -0.3],
    ] as Vec3[]
  ).map((d) => onMembrane(d).map((x) => x * 0.97) as Vec3),
};

/** where each label sits */
const AT = {
  membrane: onMembrane([-0.8, 0.5, 0.1]),
  cytoplasm: [6.4, -3.2, 0.05] as Vec3,
  nucleus: [NUC.c[0] - 0.4, NUC.c[1] + 2.9, NUC.c[2] - 1.4] as Vec3,
  chromatin: [0.05, NUC.c[1] - 1.3, NUC.c[2] + 1.7] as Vec3,
  nucleolus: [0.05, NUC.nucleolus.c[1] + 0.2, NUC.nucleolus.c[2] + 0.1] as Vec3,
  envelope: [NUC.c[0] + NUC.radii[0] * 0.96, NUC.c[1] - 0.8, 0.05] as Vec3,
  pore: [NUC.c[0] + 1.6, NUC.c[1] + 1.4, NUC.c[2] - 2.6] as Vec3,
  rer: [NUC.c[0] - 4.1, NUC.c[1] + 1.2, NUC.c[2] + 1.6] as Vec3,
  ribosome: RIBOS.find((p) => p[0] < -1 && p[1] < -2) ?? RIBOS[0],
  ser: [SER[0] - 0.6, SER[1] - 1.2, SER[2] + 0.6] as Vec3,
  golgi: [GOLGI[0], GOLGI[1] + 1.3, GOLGI[2]] as Vec3,
  // the one furthest left (clear of the other names)
  mito: MITOS.reduce((a, m) => (m.p[0] < a.p[0] ? m : a)).p,
  centrosome: [CENTRO[0], CENTRO[1] + 0.6, CENTRO[2]] as Vec3,
} satisfies Record<string, Vec3>;

function Named({ id }: { id: keyof typeof AT }) {
  const on = useNamed(id);
  return <Label id={id} at={AT[id]} visible={on} />;
}

function AnimalLabels() {
  return (
    <group>
      {(Object.keys(AT) as (keyof typeof AT)[]).map((id) => (
        <Named key={id} id={id} />
      ))}
    </group>
  );
}
