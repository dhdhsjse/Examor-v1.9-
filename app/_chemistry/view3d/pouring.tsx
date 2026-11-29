"use client";
// Pouring in 3D (phase 4): the piece poured from lifts and tips over its target (its mouth stays over the target's mouth, as
// in the diagram), further once the liquid runs; the stream curves out of its mouth and runs (stripes sliding down it),
// rings spread and droplets jump where it lands; grains fall out of a solid's jar; what was spilt lies in puddles on the
// table. World units: positions are given in mm and drawn × MM.

import { useFrame, useThree } from "@react-three/fiber";
import { type ReactNode, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { MM, colourOf } from "./geometry";

/** how a piece is tipped to pour: its mouth (mm) stays here, its angle (radians, clockwise negative), its height (mm) */
export interface Tilt {
  mx: number;
  my: number;
  angle: number;
  h: number;
}

/** A piece at rest (its bottom at x, b, z mm), or tipped to pour: it lifts and turns smoothly into the tilt and back. */
export function Mover({ x, b, z, tilt, children }: { x: number; b: number; z: number; tilt: Tilt | null; children: ReactNode }) {
  const g = useRef<THREE.Group>(null);
  const t = useRef(tilt ? 1 : 0);
  const ang = useRef(tilt?.angle ?? 0);
  const last = useRef<Tilt | null>(tilt);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    if (tilt) last.current = tilt;
  }, [tilt]);
  useFrame((_, dt) => {
    const o = g.current;
    if (!o) return;
    const want = tilt ? 1 : 0;
    const k = 1 - Math.exp(-dt / 0.16);
    const tl = tilt ?? last.current;
    t.current += (want - t.current) * k;
    if (Math.abs(want - t.current) < 0.002) t.current = want;
    if (tl) ang.current += (tl.angle - ang.current) * k;
    const u = t.current;
    if (!tl || u === 0) {
      o.position.set(x * MM, b * MM, z * MM);
      o.rotation.z = 0;
      return;
    }
    // tipped by the angle round its mouth: its bottom is there; on the way, lifted a little so it clears what it passes
    const a = ang.current;
    const bx = tl.mx + tl.h * Math.sin(a);
    const by = tl.my - tl.h * Math.cos(a);
    const lift = Math.sin(Math.PI * u) * 40;
    o.position.set((x + (bx - x) * u) * MM, (b + (by - b) * u + lift) * MM, z * MM);
    o.rotation.z = a * u;
    if (u !== want || Math.abs(tl.angle - ang.current) > 1e-3) invalidate();
  });
  return (
    <group ref={g} position={[x * MM, b * MM, z * MM]}>
      {children}
    </group>
  );
}

/** a stream's moving stripes (one texture per stream: each slides by itself) */
function useFlowTexture(): THREE.CanvasTexture {
  const tex = useMemo(() => {
    const cv = document.createElement("canvas");
    cv.width = 64;
    cv.height = 8;
    const g = cv.getContext("2d")!;
    const grad = g.createLinearGradient(0, 0, 64, 0);
    grad.addColorStop(0, "rgba(255,255,255,0.55)");
    grad.addColorStop(0.5, "rgba(255,255,255,1)");
    grad.addColorStop(1, "rgba(255,255,255,0.55)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 8);
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(6, 1);
    return t;
  }, []);
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

/** A stream of liquid from (x0, y0) curving down to the surface at (x1, y1), mm: launched sideways, falling faster and
 *  faster (a parabola); stripes run down it; where it lands, rings spread on the surface and droplets jump. */
export function Stream({
  x0,
  y0,
  x1,
  y1,
  z,
  color,
  r,
  rmax,
}: {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  z: number;
  color: string;
  r: number;
  rmax: number;
}) {
  const geo = useMemo(() => {
    const pts = Array.from({ length: 16 }, (_, k) => {
      const s = k / 15;
      return new THREE.Vector3((x0 + (x1 - x0) * s) * MM, (y0 - (y0 - y1) * s * s) * MM, z * MM);
    });
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, r * MM, 10, false);
  }, [x0, y0, x1, y1, z, r]);
  useEffect(() => () => geo.dispose(), [geo]);
  const tex = useFlowTexture();
  const c = useMemo(() => colourOf(color), [color]);
  const invalidate = useThree((s) => s.invalidate);
  const mat = useRef<THREE.MeshStandardMaterial>(null);
  // (the stripes slide down it: its liquid runs)
  useFrame((_, dt) => {
    const map = mat.current?.alphaMap;
    if (map) map.offset.x -= dt * 2.2;
    invalidate();
  });
  return (
    <group>
      <mesh geometry={geo} raycast={() => null} renderOrder={4}>
        <meshStandardMaterial
          ref={mat}
          color={c.color}
          alphaMap={tex}
          transparent
          opacity={Math.min(0.92, c.opacity + 0.3)}
          roughness={0.08}
          depthWrite={false}
        />
      </mesh>
      <Landing x={x1} y={y1} z={z} color={color} rmax={rmax} big={r > 1} />
    </group>
  );
}

/** where liquid lands on a surface: rings spreading and fading (kept inside the glass), a few droplets jumping */
export function Landing({ x, y, z, color, rmax, big = true }: { x: number; y: number; z: number; color: string; rmax: number; big?: boolean }) {
  const rings = useRef<(THREE.Mesh | null)[]>([]);
  const drops = useRef<(THREE.Mesh | null)[]>([]);
  const c = useMemo(() => colourOf(color).color, [color]);
  const invalidate = useThree((s) => s.invalidate);
  const R = Math.max(2, Math.min(rmax - 1, big ? 9 : 5));
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    rings.current.forEach((m, k) => {
      if (!m) return;
      const u = (t / 0.9 + k / 3) % 1;
      m.scale.setScalar(0.3 + u * R);
      (m.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - u);
    });
    drops.current.forEach((m, k) => {
      if (!m) return;
      const u = (t / 0.55 + k / 4) % 1;
      const a = k * 1.7;
      const d = u * R * 0.45;
      m.position.set((x + Math.cos(a) * d) * MM, (y + 4 * u * (1 - u) * (big ? 7 : 3)) * MM, (z + Math.sin(a) * d) * MM);
      m.visible = u < 0.95;
    });
    invalidate();
  });
  return (
    <group>
      {[0, 1, 2].map((k) => (
        <mesh
          key={k}
          ref={(m) => {
            rings.current[k] = m;
          }}
          position={[x * MM, (y + 0.25) * MM, z * MM]}
          rotation-x={-Math.PI / 2}
          raycast={() => null}
          renderOrder={5}
        >
          <ringGeometry args={[0.85 * MM, 1 * MM, 32]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.5} depthWrite={false} />
        </mesh>
      ))}
      {[0, 1, 2, 3].map((k) => (
        <mesh
          key={k}
          ref={(m) => {
            drops.current[k] = m;
          }}
          raycast={() => null}
          renderOrder={5}
        >
          <sphereGeometry args={[(big ? 0.9 : 0.6) * MM, 8, 6]} />
          <meshStandardMaterial color={c} transparent opacity={0.85} roughness={0.1} />
        </mesh>
      ))}
    </group>
  );
}

/** grains falling out of a solid's jar (spatula-ful after spatula-ful) onto where they land */
export function Grains({ x0, y0, x1, y1, z, color }: { x0: number; y0: number; x1: number; y1: number; z: number; color: string }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const n = 14;
  const c = useMemo(() => colourOf(color).color, [color]);
  const invalidate = useThree((s) => s.invalidate);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      const s = ((clock.elapsedTime / 0.8 + i / n) % 1) ** 1;
      const jitter = ((i * 37) % 7) - 3;
      o.position.set((x0 + (x1 - x0) * s + jitter * 0.4) * MM, (y0 - (y0 - y1) * s * s) * MM, (z + (((i * 53) % 9) - 4) * 0.5) * MM);
      o.rotation.set(i, i * 2, s * 6);
      o.scale.setScalar(MM * (0.9 + (i % 3) * 0.3));
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
    invalidate();
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, n]} raycast={() => null}>
      <dodecahedronGeometry args={[1.3, 0]} />
      <meshStandardMaterial color={c} roughness={0.85} />
    </instancedMesh>
  );
}

/** what was spilt: puddles on the table, as wide as there was liquid */
export function Puddles({ spills }: { spills: { x: number; mL: number; color: string }[] }) {
  return (
    <group>
      {spills.map((sp, k) => {
        const r = 10 + 7 * Math.sqrt(sp.mL);
        const c = colourOf(sp.color);
        return (
          <mesh
            key={k}
            position={[sp.x * MM, 0.04, 30 * MM]}
            rotation-x={-Math.PI / 2}
            scale={[r * MM, r * 0.7 * MM, 1]}
            raycast={() => null}
            renderOrder={1}
          >
            <circleGeometry args={[1, 40]} />
            <meshStandardMaterial
              color={c.color}
              transparent
              opacity={Math.min(0.75, c.opacity + 0.15)}
              roughness={0.05}
              metalness={0.1}
              depthWrite={false}
            />
          </mesh>
        );
      })}
    </group>
  );
}
