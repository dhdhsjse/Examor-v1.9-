"use client";
// The cell, structural unit — the plant cell (units: µm), an elodea leaf cell cut away: a box with rounded edges in its
// pecto-cellulosic wall, the cell membrane against the wall, a large vacuole filling the middle (red with neutral red
// under the light microscope), the nucleus pushed to one side, chloroplasts in the thin cytoplasm along the walls; under
// the electron microscope the reticulum, ribosomes, the Golgi apparatus and mitochondria. No centrosome.

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three-stdlib";
import { clock } from "../../core/clock";
import type { Vec3 } from "../../core/lesson";
import { lerp, rng } from "../../core/math";
import { scopeMix } from "../../core/scope";
import { Cut, CutFace, eachRole, ellipsoidOutline, Fade, faceMaterial, FACES, roundedRectOutline, type Face } from "../../view3d/cut";
import { Label } from "../../view3d/Label";
import { C } from "../../view3d/materials";
import { Lit, Pick } from "../../view3d/Pick";
import { Glow, Golgi, RoughER } from "../proteins/parts";
import { CutNucleus, electronK, FreeRibosomes, litK, Mitochondria, type NucleusShape, SmoothER, useNamed, VESICLE_COLOR } from "./cellParts";
import { stainAt, WORK } from "./timing";
import { Energy, MessagesOut, Sunlight, Vesicles } from "./work";

/** the wall's outer half sizes, its thickness, the rounding of its edges */
const H: Vec3 = [11, 6.5, 7.5];
const WALL = 0.5;
const ROUND = 1.3;
/** the membrane against the wall */
const MEM: Vec3 = [H[0] - WALL - 0.08, H[1] - WALL - 0.08, H[2] - WALL - 0.08];

export const WALL_COLOR = "#a8f0a0";
export const VACUOLE_COLOR = "#ff6b8b";
export const CHLORO_COLOR = "#30d158";
const NEUTRAL_RED = "#ff3b5c";

const VAC = { c: [-1.6, -0.3, -0.5] as Vec3, radii: [7.1, 4.6, 5.3] as Vec3 };
const NUC: NucleusShape = { c: [7.3, 2.0, 0.9], radii: [2.3, 2.1, 2.3], nucleolus: { c: [7.1, 2.3, 0.3], r: 0.72 } };
/** near the nucleus and its reticulum, under them */
const GOLGI: Vec3 = [6.9, -3.5, -3.2];
const SER: Vec3 = [-7.8, 4.4, 4.6];

const inVacuole = (p: Vec3, margin = 1.12) =>
  ((p[0] - VAC.c[0]) / VAC.radii[0]) ** 2 + ((p[1] - VAC.c[1]) / VAC.radii[1]) ** 2 + ((p[2] - VAC.c[2]) / VAC.radii[2]) ** 2 < margin;
const near = (p: Vec3, c: Vec3, r: number) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) < r;
const cutAway = (p: Vec3) => p[0] > 0.4 && p[2] > 0.4;

/** a point in the cytoplasm: inside the membrane, outside the vacuole, away from the given places */
function inCytoplasm(r: () => number, inset: number, avoid: { c: Vec3; r: number }[]): Vec3 {
  for (let k = 0; k < 600; k++) {
    const p: Vec3 = [(r() * 2 - 1) * (MEM[0] - inset), (r() * 2 - 1) * (MEM[1] - inset), (r() * 2 - 1) * (MEM[2] - inset)];
    if (inVacuole(p) || cutAway(p) || avoid.some((a) => near(p, a.c, a.r))) continue;
    return p;
  }
  return [MEM[0] - inset, 0, -MEM[2] + inset];
}

const r0 = rng(29);
const AVOID = [
  { c: NUC.c, r: 3.3 },
  { c: GOLGI, r: 2.0 },
  { c: SER, r: 1.8 },
];

/** chloroplasts lie flat along the walls, in the thin cytoplasm */
const CHLOROS = (() => {
  const out: { p: Vec3; q: THREE.Quaternion }[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  for (let k = 0; k < 900 && out.length < 34; k++) {
    // a face of the box, then a point on it, just inside the membrane
    const axis = Math.floor(r0() * 3);
    const sign = r0() < 0.5 ? -1 : 1;
    const p: Vec3 = [(r0() * 2 - 1) * (MEM[0] - 1.6), (r0() * 2 - 1) * (MEM[1] - 1.6), (r0() * 2 - 1) * (MEM[2] - 1.6)];
    p[axis] = sign * (MEM[axis] - 0.75);
    if (inVacuole(p, 1.02) || cutAway(p) || AVOID.some((a) => near(p, a.c, a.r)) || out.some((o) => near(p, o.p, 1.9))) continue;
    const n = new THREE.Vector3();
    n.setComponent(axis, sign);
    const q = new THREE.Quaternion().setFromUnitVectors(up, n).multiply(new THREE.Quaternion().setFromAxisAngle(up, r0() * Math.PI));
    out.push({ p, q });
  }
  return out;
})();
const MITOS = Array.from({ length: 6 }, () => ({
  p: inCytoplasm(r0, 1.2, [...AVOID, ...CHLOROS.map((c) => ({ c: c.p, r: 1.4 }))]),
  rot: [r0() * 3, r0() * 3, r0() * 3] as [number, number, number],
  s: 0.8,
}));
const RIBOS = Array.from({ length: 70 }, () => inCytoplasm(r0, 0.5, [{ c: NUC.c, r: 2.6 }]));

export function PlantScene() {
  return (
    <group>
      <PlantCell />
      <PlantLabels />
    </group>
  );
}

const COL = new THREE.Color();
const PALE = new THREE.Color("#d8f5c8");
const GLOW = new THREE.Color(C.membrane);
const RED = new THREE.Color(NEUTRAL_RED);
const CLEAR = new THREE.Color("#a8c8ff");

/** the cell without its labels (also drawn in the comparison) */
export function PlantCell() {
  const wall = useMemo(() => new RoundedBoxGeometry(H[0] * 2, H[1] * 2, H[2] * 2, 4, ROUND), []);
  const membrane = useMemo(() => new RoundedBoxGeometry(MEM[0] * 2, MEM[1] * 2, MEM[2] * 2, 4, ROUND - WALL), []);
  const inside = useMemo(() => new RoundedBoxGeometry(MEM[0] * 2 - 0.2, MEM[1] * 2 - 0.2, MEM[2] * 2 - 0.2, 2, ROUND - WALL), []);
  const vac = useMemo(() => {
    const g = new THREE.SphereGeometry(1, 64, 40);
    g.scale(...VAC.radii);
    return g;
  }, []);
  const faces = useMemo(
    () =>
      FACES.map((f) => ({
        f,
        wall: roundedRectOutline(f, H, ROUND),
        wallIn: roundedRectOutline(f, MEM, ROUND - WALL),
        vac: ellipsoidOutline(f, VAC.c, VAC.radii)!,
      })),
    [],
  );
  const mats = useMemo(
    () =>
      Object.fromEntries(
        FACES.map((f) => [
          f,
          {
            wall: faceMaterial(f, WALL_COLOR, 0.8),
            cyto: faceMaterial(f, "#d8f5c8", 0.08),
            mem: faceMaterial(f, C.membrane, 0.9),
            vac: faceMaterial(f, VACUOLE_COLOR, 0.2),
            ton: faceMaterial(f, VACUOLE_COLOR, 0.85),
          },
        ]),
      ) as Record<Face, Record<"wall" | "cyto" | "mem" | "vac" | "ton", THREE.MeshBasicMaterial>>,
    [],
  );
  const facesRef = useRef<THREE.Group>(null);
  const vacBody = useRef<THREE.Group>(null);
  // the stain: the vacuole red with neutral red (light microscope), clear under the electron microscope
  useFrame(() => {
    const m = scopeMix();
    const s = stainAt(clock.get().t);
    COL.copy(PALE).lerp(GLOW, m);
    eachRole(facesRef.current, "cyto", (mat) => {
      mat.color.copy(COL);
      mat.opacity = lerp(0.06 + 0.06 * s, 0.07, m);
    });
    COL.copy(RED).lerp(CLEAR, m);
    eachRole(facesRef.current, "vac", (mat) => {
      mat.color.copy(COL);
      mat.opacity = lerp(0.05 + 0.5 * s, 0.07, m);
    });
    eachRole(vacBody.current, "vac", (mat) => {
      mat.color.copy(COL);
      mat.opacity = lerp(0.03 + 0.3 * s, 0.03, m);
    });
  });
  return (
    <group>
      <Cut>
        <Pick id="wall" rim={0.5}>
          <Glow geometry={wall} color={WALL_COLOR} power={2.2} strength={0.9} base={0.03} />
        </Pick>
        <Pick id="membrane" rim={0.4}>
          <Glow geometry={membrane} color={C.membrane} power={3} strength={0.6} base={0.01} />
        </Pick>
        <Pick id="cytoplasm">
          <Glow geometry={inside} color={C.membrane} base={0} strength={0} side={THREE.BackSide} />
        </Pick>
        <group ref={vacBody} position={VAC.c}>
          <Pick id="vacuole" rim={0.6}>
            <Lit id="vacuole" k={litK("vacuole")}>
              <Glow geometry={vac} color={VACUOLE_COLOR} power={2.4} strength={0.8} base={0.02} />
              <mesh geometry={vac} userData={{ role: "vac" }} scale={0.985}>
                <meshBasicMaterial color={NEUTRAL_RED} transparent opacity={0.05} depthWrite={false} />
              </mesh>
            </Lit>
          </Pick>
        </group>
        <Lit id="nucleus" k={litK("nucleus")}>
          <CutNucleus shape={NUC} seed={4} />
        </Lit>
        <Pick id="chloroplast">
          <Lit id="chloroplast" k={litK("chloroplast")}>
            <Chloroplasts />
          </Lit>
        </Pick>
        <Fade k={electronK("rer")}>
          <Pick id="rer">
            <Lit id="rer" k={litK("rer")}>
              <RoughER center={NUC.c} radii={[2.9, 3.35]} theta={[0.25, 1.2]} phi={[2.2, 4.6]} ribos={30} riboScale={0.07} seed={8} />
            </Lit>
          </Pick>
        </Fade>
        <Fade k={electronK("ribosome")}>
          <Pick id="ribosome">
            <Lit id="ribosome" k={litK("ribosome")}>
              <FreeRibosomes points={RIBOS} size={0.08} />
            </Lit>
          </Pick>
        </Fade>
        <Fade k={electronK("ser")}>
          <Pick id="ser">
            <SmoothER at={SER} size={1.3} seed={4} />
          </Pick>
        </Fade>
        <Fade k={electronK("golgi")}>
          <Pick id="golgi">
            <Lit id="golgi" k={litK("golgi")}>
              <Golgi position={GOLGI} rotation={[0.2, 0.4, 1.2]} scale={0.8} />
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
      <group ref={facesRef}>
        {faces.map(({ f, wall: w, wallIn, vac: v }) => (
          <group key={f}>
            <Pick id="wall">
              <CutFace face={f} outline={w} hole={wallIn} lift={0.01} material={mats[f].wall} />
            </Pick>
            <Pick id="cytoplasm">
              <CutFace face={f} outline={wallIn} lift={0.012} material={mats[f].cyto} role="cyto" />
            </Pick>
            <Pick id="membrane">
              <CutFace face={f} outline={wallIn} ring={0.1} lift={0.014} material={mats[f].mem} />
            </Pick>
            <Pick id="vacuole">
              <CutFace face={f} outline={v} lift={0.016} material={mats[f].vac} role="vac" />
              <CutFace face={f} outline={v} ring={0.1} lift={0.018} material={mats[f].ton} />
            </Pick>
          </group>
        ))}
      </group>
      {/* along the thin cytoplasm, not into the vacuole */}
      <MessagesOut nucleus={NUC} seed={4} prefer={PREFER} reach={1.3} />
      <Vesicles from={TO_GOLGI.from} to={TO_GOLGI.to} start={WORK.rer[0] + 1} n={7} period={3.4} size={0.18} color={VESICLE_COLOR} />
      <Vesicles from={TO_WALL.from} to={TO_WALL.to} start={WORK.golgi[0] + 0.5} n={7} period={3.5} size={0.22} color={VESICLE_COLOR} merge />
      <Energy mitos={MITOS} />
      <Sunlight over={[0, H[1] + 1, 0]} spread={8} />
    </group>
  );
}

let granaTex: THREE.CanvasTexture | null = null;

/** stacks of thylakoids (grana) joined by long ones, seen through a chloroplast */
function granaTexture(): THREE.CanvasTexture {
  if (granaTex) return granaTex;
  const cv = document.createElement("canvas");
  cv.width = 256;
  cv.height = 128;
  const g = cv.getContext("2d")!;
  g.fillStyle = "#000000";
  g.fillRect(0, 0, 256, 128);
  g.strokeStyle = "#ffffff";
  g.lineWidth = 2;
  for (let y = 30; y <= 98; y += 17) {
    g.beginPath();
    g.moveTo(6, y);
    g.lineTo(250, y);
    g.stroke();
  }
  g.fillStyle = "#ffffff";
  for (let x = 20; x < 240; x += 44)
    for (let k = 0; k < 6; k++) {
      g.fillRect(x, 24 + k * 13, 22, 7);
    }
  granaTex = new THREE.CanvasTexture(cv);
  granaTex.colorSpace = THREE.SRGBColorSpace;
  return granaTex;
}

function Chloroplasts() {
  const geo = useMemo(() => new THREE.SphereGeometry(1, 32, 20), []);
  const tex = useMemo(() => granaTexture(), []);
  return (
    <group>
      {CHLOROS.map((c, i) => (
        <mesh key={i} geometry={geo} position={c.p} quaternion={c.q} scale={[1.05, 0.42, 0.68]}>
          <meshStandardMaterial color={CHLORO_COLOR} roughness={0.5} emissive="#b8ffc0" emissiveMap={tex} emissiveIntensity={0.45} />
        </mesh>
      ))}
    </group>
  );
}

const PREFER: Vec3 = [-0.2, 1, -0.6];

const TO_GOLGI = {
  from: [
    [NUC.c[0] - 2.6, NUC.c[1] + 1.6, NUC.c[2] - 0.6],
    [NUC.c[0] - 2.2, NUC.c[1] + 2.0, NUC.c[2] + 0.9],
    [NUC.c[0] - 1.6, NUC.c[1] + 2.5, NUC.c[2] - 1.2],
  ] as Vec3[],
  to: [GOLGI, [GOLGI[0] + 0.4, GOLGI[1] + 0.4, GOLGI[2] - 0.3]] as Vec3[],
};
const TO_WALL = {
  from: [
    [GOLGI[0] + 0.5, GOLGI[1] - 0.4, GOLGI[2] - 0.2],
    [GOLGI[0] + 0.2, GOLGI[1] - 0.7, GOLGI[2] - 0.5],
  ] as Vec3[],
  to: [
    [MEM[0] - 0.15, -4.4, -3.6],
    [7.6, -MEM[1] + 0.15, -2.2],
    [5.4, -MEM[1] + 0.15, -4.6],
    [8.6, -2.6, -MEM[2] + 0.15],
  ] as Vec3[],
};

const AT = {
  wall: [-H[0] + 0.3, H[1] - 0.6, -2.5] as Vec3,
  membrane: [-MEM[0] + 0.1, -1.0, -4.5] as Vec3,
  cytoplasm: [9.2, -4.6, 0.05] as Vec3,
  vacuole: [VAC.c[0] - 2.5, VAC.c[1] + 2.0, 0.05] as Vec3,
  nucleus: [NUC.c[0] - 1.9, NUC.c[1] + 1.0, NUC.c[2] - 1.2] as Vec3,
  chromatin: [NUC.c[0] + 0.9, NUC.c[1] - 0.9, 0.05] as Vec3,
  nucleolus: [NUC.nucleolus.c[0], NUC.nucleolus.c[1] + 0.3, 0.05] as Vec3,
  envelope: [NUC.c[0] + 2.1, NUC.c[1] + 0.6, 0.05] as Vec3,
  chloroplast: (CHLOROS.find((c) => c.p[0] < -8 && c.p[1] < 1) ?? CHLOROS[0]).p,
  rer: [NUC.c[0] - 0.6, NUC.c[1] + 3.1, NUC.c[2] - 2.2] as Vec3,
  ribosome: RIBOS.find((p) => p[0] > 3 && p[1] < -3.5) ?? RIBOS[0],
  ser: [SER[0], SER[1] + 1.0, SER[2]] as Vec3,
  golgi: [GOLGI[0], GOLGI[1] - 0.6, GOLGI[2]] as Vec3,
  mito: MITOS.reduce((a, m) => (m.p[0] < a.p[0] ? m : a)).p,
} satisfies Record<string, Vec3>;

function Named({ id }: { id: keyof typeof AT }) {
  const on = useNamed(id);
  return <Label id={id} at={AT[id]} visible={on} />;
}

function PlantLabels() {
  return (
    <group>
      {(Object.keys(AT) as (keyof typeof AT)[]).map((id) => (
        <Named key={id} id={id} />
      ))}
    </group>
  );
}
