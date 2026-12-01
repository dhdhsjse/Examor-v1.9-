"use client";
// The organelles at work (the lesson's last phase), all functions of the lesson time: messages (mRNA) leaving the nucleus
// by its pores; vesicles carrying proteins from the reticulum to the Golgi apparatus, then from the Golgi to the cell
// membrane, where they empty outside (secretion); mitochondria giving off energy; light reaching the chloroplasts.
// Seen under the electron microscope only.

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { clock } from "../../core/clock";
import type { Vec3 } from "../../core/lesson";
import { ramp, rng } from "../../core/math";
import { scopeMix } from "../../core/scope";
import { Fade } from "../../view3d/cut";
import { tubeGeometry } from "../../view3d/geometry";
import { C, dotTexture } from "../../view3d/materials";
import { Pick } from "../../view3d/Pick";
import { porePoints, type NucleusShape } from "./cellParts";
import { T_WORK, WORK } from "./timing";

/** seen only in the last phase, under the electron microscope */
const atWork = () => scopeMix() * ramp(clock.get().t, T_WORK - 0.5, T_WORK + 0.5);

const visible = (p: Vec3) => p[0] < -0.2 || p[2] < -0.2;

// ── messages leaving the nucleus ──────────────────────────────────────────────────────────────────────────────────

const STRANDS = 6;

export function MessagesOut({
  nucleus,
  seed,
  prefer,
  reach = 2.4,
  size = 1,
}: {
  nucleus: NucleusShape;
  seed: number;
  /** the way they should go (default: sideways and toward the middle of the cell) */
  prefer?: Vec3;
  /** how far from the pore they go */
  reach?: number;
  /** the strands' size (smaller in a small cell) */
  size?: number;
}) {
  // the pores they leave by: ones that are not cut away, facing sideways and toward the middle of the cell (so the
  // messages stay in the cytoplasm)
  const routes = useMemo(() => {
    const c = new THREE.Vector3(...nucleus.c);
    const middle = c.clone().negate().normalize();
    const way = prefer ? new THREE.Vector3(...prefer).normalize() : null;
    return porePoints(nucleus.radii, seed)
      .map((p) => new THREE.Vector3(...p).add(c))
      .filter((p) => visible([p.x, p.y, p.z]))
      .map((p) => ({ p, n: p.clone().sub(c).normalize() }))
      .map((r) => ({ ...r, score: way ? r.n.dot(way) : -Math.abs(r.n.y) + 0.8 * r.n.dot(middle) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, STRANDS);
  }, [nucleus, seed, prefer]);
  const tube = useMemo(
    () => tubeGeometry("cellsMsg", Array.from({ length: 9 }, (_, k): Vec3 => [k * 0.2, 0.12 * Math.sin(k * 1.1), 0.1 * Math.cos(k * 0.8)]), 0.06, 6, 5),
    [],
  );
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => {
    const t = clock.get().t;
    routes.forEach((r, i) => {
      const m = refs.current[i];
      if (!m) return;
      const a = WORK.nucleus[0] + 0.4 + i * 0.9;
      const k = ramp(t, a, a + 4.5);
      m.visible = t > a;
      // out through the pore, then on into the cytoplasm, slowly
      m.position.copy(r.p).addScaledVector(r.n, -0.6 + reach * k + Math.min(0.6, 0.05 * Math.max(0, t - a - 4.5)));
      m.quaternion.setFromUnitVectors(X, r.n);
    });
  });
  return (
    <Fade k={atWork}>
      <Pick id="mrna">
        {routes.map((_, i) => (
          <mesh key={i} ref={(m) => void (refs.current[i] = m)} geometry={tube} visible={false} scale={size}>
            <meshStandardMaterial color={C.mrna} roughness={0.4} emissive="#5a3000" />
          </mesh>
        ))}
      </Pick>
    </Fade>
  );
}

const X = new THREE.Vector3(1, 0, 0);

// ── vesicles ──────────────────────────────────────────────────────────────────────────────────────────────────────

const M4 = new THREE.Matrix4();
const P = new THREE.Vector3();
const A = new THREE.Vector3();
const B = new THREE.Vector3();
const Q = new THREE.Quaternion();
const S = new THREE.Vector3();

/** vesicles going again and again from places to others along an arc; at the end they empty (`merge`) or slip in */
export function Vesicles({
  from,
  to,
  start,
  n,
  period,
  size,
  color,
  merge = false,
}: {
  from: Vec3[];
  to: Vec3[];
  start: number;
  n: number;
  period: number;
  size: number;
  color: string;
  merge?: boolean;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const ball = useMemo(() => new THREE.SphereGeometry(1, 16, 12), []);
  useFrame(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const t = clock.get().t;
    let c = 0;
    for (let i = 0; i < n; i++) {
      const t0 = start + (i / n) * period;
      if (t < t0) continue;
      const u = ((t - t0) / period) % 1;
      const round = Math.floor((t - t0) / period);
      A.set(...from[(i + round) % from.length]);
      B.set(...to[(i * 3 + round) % to.length]);
      // an arc: lifted in the middle
      P.lerpVectors(A, B, u);
      P.y += Math.sin(u * Math.PI) * 1.1;
      const grow = ramp(u, 0, 0.12);
      const end = merge ? 1 - ramp(u, 0.86, 1) : 1 - ramp(u, 0.92, 1);
      const s = size * grow * end;
      if (s < 0.005) continue;
      mesh.setMatrixAt(c++, M4.compose(P, Q, S.setScalar(s)));
    }
    mesh.count = c;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.boundingSphere = null;
  });
  return (
    <Fade k={atWork}>
      <Pick id="vesicle">
        <instancedMesh ref={ref} args={[ball, undefined, n]} frustumCulled={false}>
          <meshStandardMaterial color={color} roughness={0.35} emissive={color} emissiveIntensity={0.25} />
        </instancedMesh>
      </Pick>
    </Fade>
  );
}

// ── energy from the mitochondria ──────────────────────────────────────────────────────────────────────────────────

const SPARKS = 10;

export function Energy({ mitos }: { mitos: { p: Vec3 }[] }) {
  const ref = useRef<THREE.Points>(null);
  const dirs = useMemo(() => {
    const r = rng(71);
    return Array.from({ length: SPARKS }, () => new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize());
  }, []);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(mitos.length * SPARKS * 3), 3));
    return g;
  }, [mitos]);
  const tex = useMemo(() => dotTexture(), []);
  useFrame(() => {
    const pts = ref.current;
    if (!pts) return;
    const t = clock.get().t;
    const [a] = WORK.mito;
    pts.visible = t > a;
    const pos = pts.geometry.attributes.position as THREE.BufferAttribute;
    mitos.forEach((m, j) => {
      for (let k = 0; k < SPARKS; k++) {
        // each spark goes out from the mitochondrion and comes again
        const u = ((t - a) * 0.6 + k / SPARKS + j * 0.37) % 1;
        const d = dirs[k];
        const r = 0.8 + u * 2.2;
        pos.setXYZ(j * SPARKS + k, m.p[0] + d.x * r, m.p[1] + d.y * r, m.p[2] + d.z * r);
      }
    });
    pos.needsUpdate = true;
  });
  return (
    <Fade k={atWork}>
      <points ref={ref} geometry={geo} frustumCulled={false} visible={false}>
        <pointsMaterial map={tex} color="#ff8a5c" size={0.6} sizeAttenuation transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </points>
    </Fade>
  );
}

// ── light for the chloroplasts ────────────────────────────────────────────────────────────────────────────────────

/** rays of light falling on the cell from above */
export function Sunlight({ over, spread, size = 1 }: { over: Vec3; spread: number; size?: number }) {
  const rays = useMemo(() => {
    const r = rng(83);
    return Array.from({ length: 7 }, () => ({ x: (r() - 0.5) * spread * 2, z: (r() - 0.5) * spread * 1.4, w: 0.25 + r() * 0.35 }));
  }, [spread]);
  const g = useMemo(() => new THREE.CylinderGeometry(1, 1, 1, 12, 1, true), []);
  const fade = useMemo(() => fadeUp(), []);
  const k = () => {
    const [a, b] = WORK.chloroplast;
    return atWork() * ramp(clock.get().t, a, a + 1.5) * (1 - ramp(clock.get().t, b - 0.3, b + 1));
  };
  return (
    <Fade k={k}>
      <group position={over} rotation={[0, 0, 0.35]} scale={size}>
        {rays.map((r, i) => (
          <mesh key={i} geometry={g} position={[r.x, 3.6, r.z]} scale={[r.w, 7.2, r.w]}>
            <meshBasicMaterial color="#fff3b0" alphaMap={fade} transparent opacity={0.3} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </Fade>
  );
}

let fadeTex: THREE.CanvasTexture | null = null;

/** strong at the bottom, gone at the top (a ray coming down out of nowhere) */
function fadeUp(): THREE.CanvasTexture {
  if (fadeTex) return fadeTex;
  const cv = document.createElement("canvas");
  cv.width = 4;
  cv.height = 128;
  const g = cv.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, "#000000");
  grad.addColorStop(0.7, "#ffffff");
  grad.addColorStop(1, "#ffffff");
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 128);
  fadeTex = new THREE.CanvasTexture(cv);
  return fadeTex;
}
