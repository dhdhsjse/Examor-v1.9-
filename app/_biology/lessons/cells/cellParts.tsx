"use client";
// Parts of a eukaryotic cell cut away, shared by the animal and the plant cell (units: µm): the nucleus cut open (its
// stained body under the light microscope; its envelope, pores, chromatin and nucleolus under the electron microscope),
// the smooth reticulum, the centrosome, mitochondria, free ribosomes. What only the electron microscope shows fades in
// with it, and in turn during its phase.

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { clock, useAfter } from "../../core/clock";
import type { Vec3 } from "../../core/lesson";
import { lerp, rng } from "../../core/math";
import { scopeMix } from "../../core/scope";
import { useView } from "../../core/view";
import { CutFace, eachRole, ellipsoidOutline, Fade, faceMaterial, FACES, shrink, type Face } from "../../view3d/cut";
import { blobGeometry, spreadOnSphere, tubeGeometry, walk } from "../../view3d/geometry";
import { C } from "../../view3d/materials";
import { Pick } from "../../view3d/Pick";
import { Glow, Mitochondrion, Pores, ribosomeGeometry, riboMaterials } from "../proteins/parts";
import { litAt, NAMED, SHOWN, shownAt, stainAt, T_ELECTRON } from "./timing";

/** colours under the light microscope (a stained slide) */
export const STAIN = {
  cytoplasm: "#8fbfff",
  nucleus: "#3f4fd8",
  nucleolus: "#1d2370",
} as const;

export const SER_COLOR = "#5ad1c0";
export const CENTRO_COLOR = "#ffcc80";
export const VESICLE_COLOR = "#b8b6ff";

/** what only the electron microscope shows: as much as the microscope and the lesson time say */
export const electronK = (id: string) => () => scopeMix() * shownAt(id, clock.get().t);
/** how much the lesson lights an organelle now (the compartments, its work), under the electron microscope */
export const litK = (id: string) => () => scopeMix() * litAt(id, clock.get().t);

/** what only the light microscope's stain shows */
export const lightK = (k = 1) => () => (1 - scopeMix()) * k;

/** whether a part's label shows: a part both microscopes show is named from its time in the light microscope's phase
 *  (always under the electron microscope); a part only the electron microscope shows is named once it is in view */
export function useNamed(id: string): boolean {
  const scope = useView((s) => s.scope);
  const named = useAfter(NAMED[id] ?? 0);
  const beforeElectron = !useAfter(T_ELECTRON);
  const inView = useAfter((SHOWN[id] ?? 0) + 0.75);
  if (id in SHOWN) return scope === "electron" && (beforeElectron || inView);
  return scope === "electron" || named;
}

/** a point inside a flattened cell (a ball of radius `rMax` scaled by `scale`), away from the given places */
export function pointInCell(r: () => number, rMax: number, scale: Vec3, avoid: { c: Vec3; r: number }[], cut = false): Vec3 {
  for (let tries = 0; tries < 400; tries++) {
    const u = r() * 2 - 1;
    const a = r() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    const rad = rMax * Math.cbrt(r());
    const p: Vec3 = [s * Math.cos(a) * rad * scale[0], u * rad * scale[1], s * Math.sin(a) * rad * scale[2]];
    if (avoid.some((v) => Math.hypot(p[0] - v.c[0], p[1] - v.c[1], p[2] - v.c[2]) < v.r)) continue;
    // not in the quarter cut away (when asked)
    if (cut && p[0] > -0.3 && p[2] > -0.3) continue;
    return p;
  }
  return [0, 0, 0];
}

// ── the nucleus, cut open ─────────────────────────────────────────────────────────────────────────────────────────

let chromTex: THREE.CanvasTexture | null = null;

/** the nucleoplasm cut through: dark violet with threads of chromatin */
function chromatinTexture(): THREE.CanvasTexture {
  if (chromTex) return chromTex;
  const n = 512;
  const cv = document.createElement("canvas");
  cv.width = cv.height = n;
  const g = cv.getContext("2d")!;
  g.fillStyle = "#3b1757";
  g.fillRect(0, 0, n, n);
  const r = rng(91);
  g.lineCap = "round";
  for (let i = 0; i < 46; i++) {
    let x = r() * n;
    let y = r() * n;
    let a = r() * Math.PI * 2;
    g.strokeStyle = `rgba(255, ${100 + Math.floor(r() * 60)}, 216, ${0.55 + r() * 0.4})`;
    g.lineWidth = 2 + r() * 4;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 9; k++) {
      a += (r() - 0.5) * 1.6;
      x += Math.cos(a) * 16;
      y += Math.sin(a) * 16;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  chromTex = new THREE.CanvasTexture(cv);
  chromTex.colorSpace = THREE.SRGBColorSpace;
  return chromTex;
}

export interface NucleusShape {
  c: Vec3;
  radii: Vec3;
  /** the nucleolus: its centre (in the cell) and radius */
  nucleolus: { c: Vec3; r: number };
}

/** the nuclear pores, around the nucleus's centre */
export const porePoints = (radii: Vec3, seed: number): Vec3[] =>
  spreadOnSphere(26, 1, 30 + seed).map((p): Vec3 => [p[0] * radii[0], p[1] * radii[1], p[2] * radii[2]]);

/** every piece of the nucleus (each its own element) */
export function CutNucleus({ shape, seed = 1, id = "nucleus" }: { shape: NucleusShape; seed?: number; id?: string }) {
  const { c, radii, nucleolus } = shape;
  const shell = useMemo(() => {
    const g = new THREE.SphereGeometry(1, 64, 40);
    g.scale(...radii);
    return g;
  }, [radii]);
  const inner = useMemo(() => {
    const g = new THREE.SphereGeometry(1, 48, 32);
    g.scale(radii[0] * 0.985, radii[1] * 0.985, radii[2] * 0.985);
    return g;
  }, [radii]);
  const pores = useMemo(() => porePoints(radii, seed), [radii, seed]);
  const fibres = useMemo(() => {
    const b = Math.min(...radii) * 0.8;
    return Array.from({ length: 7 }, (_, i) => tubeGeometry(`cellsChrom${seed}|${i}`, walk(300 + seed * 10 + i, [0, 0, 0], 30, 0.34, b), 0.05, 6, 4));
  }, [radii, seed]);
  const ball = useMemo(() => blobGeometry(nucleolus.r, nucleolus.r * 0.12, 6 + seed, 3), [nucleolus.r, seed]);
  const local: Vec3 = [nucleolus.c[0] - c[0], nucleolus.c[1] - c[1], nucleolus.c[2] - c[2]];

  // the cut faces: nucleus (light: stained; electron: chromatin), envelope (one line, a second one in electron), nucleolus
  const faces = useMemo(
    () =>
      FACES.map((face) => {
        const o = ellipsoidOutline(face, c, radii);
        const n = ellipsoidOutline(face, nucleolus.c, [nucleolus.r, nucleolus.r, nucleolus.r]);
        return { face, o, n };
      }),
    [c, radii, nucleolus],
  );
  const mats = useMemo(
    () =>
      Object.fromEntries(
        FACES.map((f) => [
          f,
          {
            stain: faceMaterial(f, STAIN.nucleus, 0.8),
            chrom: faceMaterial(f, "#ffffff", 0.92, chromatinTexture()),
            ring: faceMaterial(f, C.nucleus, 0.95),
            ring2: faceMaterial(f, C.nucleus, 0.95),
            nucleolus: faceMaterial(f, C.nucleolus, 0.95),
          },
        ]),
      ) as Record<Face, Record<"stain" | "chrom" | "ring" | "ring2" | "nucleolus", THREE.MeshBasicMaterial>>,
    [],
  );
  const ballMat = useMemo(() => new THREE.MeshStandardMaterial({ color: C.nucleolus, roughness: 0.85, emissive: "#2a0e40" }), []);
  const scope = useView((v) => v.scope);
  const root = useRef<THREE.Group>(null);

  // the nucleolus: dark blue once stained (light), violet (electron)
  useFrame(() => {
    const m = scopeMix();
    const s = stainAt(clock.get().t);
    NCOL.set(STAIN.nucleolus).lerp(NUCLEOLUS, m);
    eachRole(root.current, "nucleolus", (mat) => {
      mat.color.copy(NCOL);
      if (mat instanceof THREE.MeshBasicMaterial) mat.opacity = lerp(0.2 + 0.75 * s, 0.95, m);
    });
  });
  const stained = () => (1 - scopeMix()) * (0.15 + 0.85 * stainAt(clock.get().t));

  return (
    <group ref={root}>
      <group position={c}>
        <Pick id={id}>
          <Glow geometry={shell} color={C.nucleus} power={2} strength={1.1} base={0.05} />
          <Fade k={stained}>
            <mesh geometry={inner}>
              <meshBasicMaterial color={STAIN.nucleus} transparent opacity={0.5} depthWrite={false} />
            </mesh>
          </Fade>
        </Pick>
        <Fade k={electronK("pore")}>
          <Pick id="pore">
            <Pores points={pores} ring={0.15} tube={0.05} />
          </Pick>
        </Fade>
        <Fade k={electronK("chromatin")}>
          <Pick id="chromatin">
            {fibres.map((g, i) => (
              <mesh key={i} geometry={g}>
                <meshStandardMaterial color={C.chromatin} roughness={0.5} emissive="#5a1048" />
              </mesh>
            ))}
          </Pick>
        </Fade>
        <Pick id="nucleolus">
          <mesh geometry={ball} position={local} material={ballMat} userData={{ role: "nucleolus" }} />
        </Pick>
      </group>
      {faces.map(({ face, o, n }) =>
        o ? (
          <group key={face}>
            <Fade k={stained}>
              <Pick id={id}>
                <CutFace face={face} outline={o} lift={0.02} material={mats[face].stain} />
              </Pick>
            </Fade>
            <Fade k={electronK("chromatin")}>
              <Pick id="chromatin">
                <CutFace face={face} outline={o} lift={0.022} material={mats[face].chrom} />
              </Pick>
            </Fade>
            {/* the envelope: the nucleus's edge (light), its two membranes (electron) */}
            <Pick id={scope === "electron" ? "envelope" : id}>
              <CutFace face={face} outline={o} ring={0.08} lift={0.03} material={mats[face].ring} />
              <Fade k={electronK("envelope")}>
                <CutFace face={face} outline={shrink(o, 0.17)} ring={0.06} lift={0.03} material={mats[face].ring2} />
              </Fade>
            </Pick>
            {n && (
              <Pick id="nucleolus">
                <CutFace face={face} outline={n} lift={0.026} material={mats[face].nucleolus} role="nucleolus" />
              </Pick>
            )}
          </group>
        ) : null,
      )}
    </group>
  );
}

// lighter than the chromatin it lies in
const NUCLEOLUS = new THREE.Color("#b583f5");
const NCOL = new THREE.Color();

// ── the other organelles ──────────────────────────────────────────────────────────────────────────────────────────

/** the smooth reticulum: a tangle of tubes with no ribosomes */
export function SmoothER({ at, size = 2, seed = 1 }: { at: Vec3; size?: number; seed?: number }) {
  const tubes = useMemo(
    () => Array.from({ length: 5 }, (_, i) => tubeGeometry(`ser${seed}|${i}|${size}`, walk(500 + seed * 7 + i, [0, 0, 0], 16, size * 0.3, size), 0.075, 8, 5)),
    [size, seed],
  );
  return (
    <group position={at}>
      {tubes.map((g, i) => (
        <mesh key={i} geometry={g} scale={1}>
          <meshStandardMaterial color={SER_COLOR} roughness={0.4} transparent opacity={0.85} emissive="#0b3a33" />
        </mesh>
      ))}
    </group>
  );
}

/** the centrosome: two short cylinders at right angles (the centrioles) */
export function Centrosome({ at }: { at: Vec3 }) {
  const g = useMemo(() => new THREE.CylinderGeometry(0.17, 0.17, 0.62, 18, 1, true), []);
  return (
    <group position={at} rotation={[0.4, 0.3, 0.2]}>
      <mesh geometry={g}>
        <meshStandardMaterial color={CENTRO_COLOR} roughness={0.5} side={THREE.DoubleSide} emissive="#4a2a00" />
      </mesh>
      <mesh geometry={g} position={[0.3, 0.32, 0]} rotation={[0, 0, Math.PI / 2]}>
        <meshStandardMaterial color={CENTRO_COLOR} roughness={0.5} side={THREE.DoubleSide} emissive="#4a2a00" />
      </mesh>
    </group>
  );
}

export function Mitochondria({ list }: { list: { p: Vec3; rot: [number, number, number]; s: number }[] }) {
  return (
    <group>
      {list.map((m, i) => (
        <Mitochondrion key={i} position={m.p} rotation={m.rot} scale={m.s} />
      ))}
    </group>
  );
}

/** ribosomes free in the cytoplasm */
export function FreeRibosomes({ points, size = 0.13 }: { points: Vec3[]; size?: number }) {
  const g = ribosomeGeometry();
  const m = useMemo(() => riboMaterials(), []);
  const set = (mesh: THREE.InstancedMesh | null) => {
    if (!mesh) return;
    const r = rng(8);
    const M = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3(size, size, size);
    points.forEach((p, i) => {
      q.setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6));
      mesh.setMatrixAt(i, M.compose(new THREE.Vector3(...p), q, s));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  };
  return (
    <group>
      <instancedMesh ref={set} args={[g.large, m.large, points.length]} />
      <instancedMesh ref={set} args={[g.small, m.small, points.length]} />
    </group>
  );
}

// ── a layer of a cell cut away ────────────────────────────────────────────────────────────────────────────────────

export type Outlines = Record<Face, THREE.Vector2[] | null>;

/** one layer of a cell (a membrane, a wall, a capsule, a vacuole…): its glowing surface, and its section on the cut
 *  faces, filled (`fill` its opacity), a ring (`ring` its width) or the band between two outlines (`inner`). A `role`
 *  names the section for colours changed each frame. Put it under a `Cut`. */
export function Layer({
  id,
  geometry,
  position,
  outline,
  color,
  glow,
  fill,
  ring,
  inner,
  lift = 0.01,
  rim,
  role,
}: {
  id: string;
  geometry?: THREE.BufferGeometry;
  position?: Vec3;
  outline: Outlines;
  color: string;
  glow?: { power?: number; strength?: number; base?: number };
  fill?: number;
  ring?: number;
  inner?: Outlines;
  lift?: number;
  rim?: number;
  role?: string;
}) {
  const mats = useMemo(
    () => Object.fromEntries(FACES.map((f) => [f, faceMaterial(f, color, fill ?? 0.9)])) as Record<Face, THREE.MeshBasicMaterial>,
    [color, fill],
  );
  return (
    <group>
      {geometry && (
        <group position={position}>
          <Pick id={id} rim={rim}>
            <Glow geometry={geometry} color={color} power={glow?.power ?? 2.4} strength={glow?.strength ?? 0.9} base={glow?.base ?? 0.025} />
          </Pick>
        </group>
      )}
      <Pick id={id}>
        {FACES.map((f) => {
          const o = outline[f];
          if (!o) return null;
          return <CutFace key={f} face={f} outline={o} ring={ring} hole={inner?.[f] ?? undefined} lift={lift} material={mats[f]} role={role} />;
        })}
      </Pick>
    </group>
  );
}

/** the colour of a cut section under each microscope, and how see-through: under the light microscope unstained, then
 *  stained; under the electron microscope */
export interface Tint {
  light: string;
  electron: string;
  op: [number, number, number];
}

const TA = new THREE.Color();
const TB = new THREE.Color();

/** sets every frame the colour of the sections named by each role under `root` (the stain, the microscope) */
export function useTints(root: React.RefObject<THREE.Group | null>, tints: Record<string, Tint>) {
  useFrame(() => {
    const m = scopeMix();
    const s = stainAt(clock.get().t);
    for (const role in tints) {
      const k = tints[role];
      TA.set(k.light).lerp(TB.set(k.electron), m);
      const op = lerp(k.op[0] + (k.op[1] - k.op[0]) * s, k.op[2], m);
      eachRole(root.current, role, (mat) => {
        mat.color.copy(TA);
        mat.opacity = op;
      });
    }
  });
}
