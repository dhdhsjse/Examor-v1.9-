"use client";
// The cell's parts as 3D pieces, shared by the levels and the small models of the corner window.

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { Vec3 } from "../../core/lesson";
import { rng } from "../../core/math";
import { blobGeometry, sheetGeometry } from "../../view3d/geometry";
import { C, cristaeTexture, glowMaterial, type GlowOptions } from "../../view3d/materials";

/** a glowing see-through shell of the given shape */
export function Glow({
  geometry,
  side = THREE.FrontSide,
  ...opts
}: GlowOptions & { geometry: THREE.BufferGeometry; side?: THREE.Side }) {
  const mat = useMemo(() => {
    const m = glowMaterial(opts);
    m.side = side;
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opts.color, opts.power, opts.strength, opts.base, side]);
  useEffect(() => () => mat.dispose(), [mat]);
  return <mesh geometry={geometry} material={mat} />;
}

/** a volume that can be clicked but shows nothing until lit (the cytoplasm, the nucleoplasm): the inside of a ball */
export function Fill({ r, color }: { r: number; color: string }) {
  const g = useMemo(() => new THREE.SphereGeometry(r, 48, 24), [r]);
  return <Glow geometry={g} color={color} base={0} strength={0} side={THREE.BackSide} />;
}

let ribo: { large: THREE.BufferGeometry; small: THREE.BufferGeometry } | null = null;

/** a ribosome's two subunits, about 2 across: the large one on top, the small one under it */
export function ribosomeGeometry() {
  if (!ribo) {
    const large = blobGeometry(1, 0.1, 3, 3).clone();
    const small = blobGeometry(0.68, 0.08, 4, 3).clone();
    small.scale(1.25, 0.55, 1);
    small.translate(0, -0.95, 0.05);
    ribo = { large, small };
  }
  return ribo;
}

export function riboMaterials() {
  return {
    large: new THREE.MeshStandardMaterial({ color: C.ribosome, roughness: 0.55, emissive: "#3a2c00" }),
    small: new THREE.MeshStandardMaterial({ color: "#ffb340", roughness: 0.55, emissive: "#3a2000" }),
  };
}

/** one ribosome */
export function Ribosome(props: { position?: Vec3; scale?: number; rotation?: [number, number, number] }) {
  const g = ribosomeGeometry();
  const m = useMemo(() => riboMaterials(), []);
  return (
    <group position={props.position} scale={props.scale ?? 1} rotation={props.rotation}>
      <mesh geometry={g.large} material={m.large} />
      <mesh geometry={g.small} material={m.small} />
    </group>
  );
}

/** a mitochondrion: a rounded rod, its folded inner membrane (cristae) showing through */
export function Mitochondrion({ position, rotation, scale = 1 }: { position?: Vec3; rotation?: [number, number, number]; scale?: number }) {
  const g = useMemo(() => new THREE.CapsuleGeometry(0.42, 1.3, 10, 24), []);
  const tex = useMemo(() => cristaeTexture(), []);
  return (
    <mesh geometry={g} position={position} rotation={rotation} scale={scale}>
      <meshStandardMaterial color={C.mito} roughness={0.6} emissive="#ffd2c4" emissiveMap={tex} emissiveIntensity={0.55} />
    </mesh>
  );
}

/** the Golgi apparatus: a stack of curved sacs with vesicles budding at the rims */
export function Golgi({ position, rotation, scale = 1 }: { position?: Vec3; rotation?: [number, number, number]; scale?: number }) {
  const bowls = useMemo(
    () => [0, 1, 2, 3, 4].map((i) => new THREE.SphereGeometry(1.5 - i * 0.12, 40, 6, 0, Math.PI * 2, 0, 0.62)),
    [],
  );
  const ves = useMemo(() => {
    const r = rng(77);
    return Array.from({ length: 9 }, (_, i): Vec3 => {
      const a = (i / 9) * Math.PI * 2 + r() * 0.4;
      const rad = 1.05 + r() * 0.35;
      return [Math.cos(a) * rad, 0.3 + r() * 0.8 - 1.2, Math.sin(a) * rad];
    });
  }, []);
  const ball = useMemo(() => new THREE.SphereGeometry(0.13, 16, 12), []);
  return (
    <group position={position} rotation={rotation} scale={scale}>
      {bowls.map((g, i) => (
        <mesh key={i} geometry={g} position={[0, -1.25 + i * 0.24, 0]} scale={[1, 0.42, 1]}>
          <meshStandardMaterial color={C.golgi} roughness={0.5} side={THREE.DoubleSide} emissive="#14125a" />
        </mesh>
      ))}
      {ves.map((p, i) => (
        <mesh key={i} geometry={ball} position={p}>
          <meshStandardMaterial color="#a5a3ff" roughness={0.4} emissive="#1b1a66" />
        </mesh>
      ))}
    </group>
  );
}

/** rough reticulum: curved sheets around a centre, with ribosomes on their outer face */
export function RoughER({
  center,
  radii,
  theta,
  phi,
  ribos,
  riboScale,
  seed,
}: {
  center: Vec3;
  radii: number[];
  theta: [number, number];
  phi: [number, number];
  ribos: number;
  riboScale: number;
  seed: number;
}) {
  const sheets = useMemo(() => radii.map((r, i) => sheetGeometry(`er${seed}|${r}`, r, theta, phi, r * 0.035, seed + i)), [radii, theta, phi, seed]);
  // the ribosomes: points of the sheets' outer face
  const dots = useMemo(() => {
    const r = rng(seed * 13);
    const out: { p: THREE.Vector3; q: THREE.Quaternion }[] = [];
    radii.forEach((rad) => {
      for (let i = 0; i < ribos; i++) {
        const ph = phi[0] + (phi[1] - phi[0]) * r();
        const th = theta[0] + (theta[1] - theta[0]) * r();
        const n = new THREE.Vector3(Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph));
        const rr = rad + rad * 0.035 * Math.sin(ph * 5 + seed) * Math.sin(th * 4 + seed * 2);
        out.push({ p: n.clone().multiplyScalar(rr + riboScale * 0.8), q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), n.negate()) });
      }
    });
    return out;
  }, [radii, theta, phi, ribos, riboScale, seed]);
  const g = ribosomeGeometry();
  const m = useMemo(() => riboMaterials(), []);
  const set = (mesh: THREE.InstancedMesh | null) => {
    if (!mesh) return;
    const M = new THREE.Matrix4();
    const s = new THREE.Vector3(riboScale, riboScale, riboScale);
    dots.forEach((d, i) => mesh.setMatrixAt(i, M.compose(d.p, d.q, s)));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  };
  return (
    <group position={center}>
      {sheets.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshStandardMaterial color={C.rer} roughness={0.45} transparent opacity={0.55} side={THREE.DoubleSide} depthWrite={false} emissive="#06343c" />
        </mesh>
      ))}
      <instancedMesh ref={set} args={[g.large, m.large, dots.length]} />
      <instancedMesh ref={set} args={[g.small, m.small, dots.length]} />
    </group>
  );
}

/** nuclear pores: rings set in the envelope, facing out from the centre */
export function Pores({ points, ring, tube }: { points: Vec3[]; ring: number; tube: number }) {
  const g = useMemo(() => new THREE.TorusGeometry(ring, tube, 10, 24), [ring, tube]);
  const set = (mesh: THREE.InstancedMesh | null) => {
    if (!mesh) return;
    const M = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const z = new THREE.Vector3(0, 0, 1);
    points.forEach((p, i) => {
      const v = new THREE.Vector3(...p);
      q.setFromUnitVectors(z, v.clone().normalize());
      mesh.setMatrixAt(i, M.compose(v, q, new THREE.Vector3(1, 1, 1)));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  };
  return (
    <instancedMesh ref={set} args={[g, undefined, points.length]}>
      <meshStandardMaterial color={C.pore} roughness={0.4} emissive="#3d1d55" />
    </instancedMesh>
  );
}
