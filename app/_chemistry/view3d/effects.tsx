"use client";
// Heat, gas and fire in 3D (phase 6), in world mm (drawn × MM): bubbles rising through a liquid (gas given off, boiling),
// wisps rising from a mouth (steam, a gas escaping, in its colour), clouds swelling in limewater, drops running down a
// condenser and out of a distillation set-up, a flash (a splint's pop, a stopper's), a stopper flying off. Everything moves
// only while it is shown: the bench is drawn on demand, and these ask for frames while they are there.

import { useFrame, useThree } from "@react-three/fiber";
import { type ReactNode, useMemo, useRef } from "react";
import * as THREE from "three";
import { MM, colourOf } from "./geometry";

/** a soft round blot, white in the middle, nothing at its edge (steam, clouds, glows) */
let softTex: THREE.CanvasTexture | null = null;
export function softTexture(): THREE.CanvasTexture {
  if (softTex) return softTex;
  const cv = document.createElement("canvas");
  cv.width = cv.height = 64;
  const g = cv.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.45, "rgba(255,255,255,0.55)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  softTex = new THREE.CanvasTexture(cv);
  return softTex;
}

/** the same small pseudo-random numbers every time (no Math.random while drawing) */
const hash = (k: number) => {
  const s = Math.sin(k * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** keeps the bench drawing while something moves */
function useTick(fn: (t: number) => void) {
  const invalidate = useThree((s) => s.invalidate);
  useFrame(({ clock }) => {
    fn(clock.elapsedTime);
    invalidate();
  });
}

/** Bubbles rising through a liquid from y0 (its floor) to y1 (its surface), within radius r round (x, z): gas given off
 *  (`n` from how fast), or boiling (many, quick). They shrink away as they reach the surface. */
export function Bubbles({ x, z, y0, y1, r, n, quick }: { x: number; z: number; y0: number; y1: number; r: number; n: number; quick?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const o = useMemo(() => new THREE.Object3D(), []);
  useTick((t) => {
    const m = ref.current;
    if (!m) return;
    for (let i = 0; i < n; i++) {
      const dur = (quick ? 0.6 : 1.1) + hash(i) * 0.7;
      const u = (t / dur + hash(i + 50)) % 1;
      const a = hash(i + 7) * Math.PI * 2;
      const d = Math.sqrt(hash(i + 13)) * r;
      const sway = Math.sin(t * 6 + i) * 0.8;
      o.position.set((x + Math.cos(a) * d + sway) * MM, (y0 + (y1 - y0) * u) * MM, (z + Math.sin(a) * d) * MM);
      const size = (0.7 + hash(i + 3) * (quick ? 1.6 : 1)) * (u > 0.9 ? (1 - u) * 10 : 0.6 + u * 0.4);
      o.scale.setScalar(size * MM);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, n]} raycast={() => null} renderOrder={4}>
      <sphereGeometry args={[1, 10, 8]} />
      <meshStandardMaterial color="#ffffff" transparent opacity={0.7} roughness={0.05} depthWrite={false} />
    </instancedMesh>
  );
}

/** Wisps rising from a mouth at (x, y, z) mm: steam, or a gas escaping in its colour; more and higher the stronger (0–1.4).
 *  `down`: a cold mist sinking instead (over ice). */
export function Wisps({
  x,
  y,
  z,
  r,
  strength,
  color = "#ffffff",
  down,
}: {
  x: number;
  y: number;
  z: number;
  r: number;
  strength: number;
  color?: string;
  down?: boolean;
}) {
  const n = Math.max(2, Math.min(8, Math.round(2 + strength * 4)));
  const refs = useRef<(THREE.Sprite | null)[]>([]);
  const rise = 30 + strength * 30;
  useTick((t) => {
    refs.current.forEach((sp, i) => {
      if (!sp) return;
      const dur = 2.2 + hash(i) * 1.4;
      const u = (t / dur + hash(i + 9)) % 1;
      const sway = Math.sin(t * 1.3 + i * 2) * (4 + u * 6);
      const px = x + (hash(i + 21) - 0.5) * 1.4 * r + sway;
      sp.position.set(px * MM, (y + (down ? -1 : 1) * rise * u) * MM, (z + (hash(i + 4) - 0.5) * r) * MM);
      sp.scale.setScalar((6 + u * 18) * MM * (0.7 + strength * 0.4));
      (sp.material as THREE.SpriteMaterial).opacity = Math.sin(Math.PI * u) * (0.28 + 0.4 * Math.min(1, strength));
    });
  });
  const c = useMemo(() => colourOf(color).color, [color]);
  return (
    <group>
      {Array.from({ length: n }, (_, i) => (
        <sprite
          key={i}
          ref={(s) => {
            refs.current[i] = s;
          }}
          raycast={() => null}
          renderOrder={6}
        >
          <spriteMaterial map={softTexture()} color={c} transparent opacity={0} depthWrite={false} />
        </sprite>
      ))}
    </group>
  );
}

/** Clouds of a precipitate swelling up from the floor where a gas bubbles in (limewater turning milky) */
export function Billows({ x, z, y0, y1, r, color }: { x: number; z: number; y0: number; y1: number; r: number; color: string }) {
  const n = 6;
  const refs = useRef<(THREE.Sprite | null)[]>([]);
  const c = useMemo(() => colourOf(color).color, [color]);
  useTick((t) => {
    refs.current.forEach((sp, i) => {
      if (!sp) return;
      const u = (t / (2.6 + hash(i) * 1.5) + hash(i + 2)) % 1;
      const a = hash(i + 5) * Math.PI * 2;
      const d = hash(i + 8) * r * 0.6;
      sp.position.set((x + Math.cos(a) * d) * MM, (y0 + (y1 - y0) * u * 0.8) * MM, (z + Math.sin(a) * d) * MM);
      sp.scale.setScalar((5 + u * r * 0.9) * MM);
      (sp.material as THREE.SpriteMaterial).opacity = Math.sin(Math.PI * u) * 0.55;
    });
  });
  return (
    <group>
      {Array.from({ length: n }, (_, i) => (
        <sprite
          key={i}
          ref={(s) => {
            refs.current[i] = s;
          }}
          raycast={() => null}
          renderOrder={5}
        >
          <spriteMaterial map={softTexture()} color={c} transparent opacity={0} depthWrite={false} />
        </sprite>
      ))}
    </group>
  );
}

/** Drops running along a path (mm) one after another: condensed liquid down a reflux condenser, out of a distillation set-up
 *  and down into what collects it */
export function DropsAlong({ pts, color, n = 3, dur = 1.4 }: { pts: [number, number, number][]; color: string; n?: number; dur?: number }) {
  // (its points come anew at every drawing of the bench: compared by value)
  const key = JSON.stringify(pts);
  const curve = useMemo(
    () => new THREE.CatmullRomCurve3((JSON.parse(key) as [number, number, number][]).map(([x, y, z]) => new THREE.Vector3(x * MM, y * MM, z * MM))),
    [key],
  );
  const ref = useRef<THREE.InstancedMesh>(null);
  const o = useMemo(() => new THREE.Object3D(), []);
  // (a clear drop would not be seen: it catches a little blue light)
  const c = useMemo(() => {
    const col = colourOf(color);
    return { color: col.color.clone().lerp(new THREE.Color("#7fb3ec"), col.opacity < 0.5 ? 0.55 : 0.15), opacity: Math.max(0.8, col.opacity) };
  }, [color]);
  useTick((t) => {
    const m = ref.current;
    if (!m) return;
    for (let i = 0; i < n; i++) {
      const u = (t / dur + i / n) % 1;
      // (a drop slows along the glass and speeds up falling free: eased along its path)
      o.position.copy(curve.getPointAt(u * u * 0.6 + u * 0.4));
      o.scale.setScalar(2 * MM);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, n]} raycast={() => null} renderOrder={4}>
      <sphereGeometry args={[1, 10, 8]} />
      <meshStandardMaterial color={c.color} transparent opacity={c.opacity} roughness={0.05} emissive={c.color} emissiveIntensity={0.25} />
    </instancedMesh>
  );
}

/** A flash where something pops (a splint in hydrogen, a stopper blown off): a bright ball swelling and fading, once; `at`:
 *  when it happened (ms, the wall clock) */
export function Flash({ x, y, z, at, color = "#ffd27a", size = 14 }: { x: number; y: number; z: number; at: number; color?: string; size?: number }) {
  const ref = useRef<THREE.Sprite>(null);
  const invalidate = useThree((s) => s.invalidate);
  useFrame(() => {
    const sp = ref.current;
    if (!sp) return;
    const u = (Date.now() - at) / 450;
    sp.visible = u < 1;
    if (u >= 1) return;
    sp.scale.setScalar(size * (0.4 + u) * MM);
    (sp.material as THREE.SpriteMaterial).opacity = 1 - u;
    invalidate();
  });
  return (
    <sprite ref={ref} position={[x * MM, y * MM, z * MM]} raycast={() => null} renderOrder={7}>
      <spriteMaterial map={softTexture()} color={color} transparent depthWrite={false} toneMapped={false} />
    </sprite>
  );
}

/** A stopper blown off its neck: it flies from where it was (mm) up, over and down to where it lies, turning, once */
export function Flying({
  from,
  to,
  at,
  children,
}: {
  from: { x: number; b: number; z: number };
  to: { x: number; b: number; z: number };
  at: number;
  children: ReactNode;
}) {
  const g = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  useFrame(() => {
    const o = g.current;
    if (!o) return;
    const u = Math.min(1, (Date.now() - at) / 1100);
    const x = from.x + (to.x - from.x) * u;
    const y = from.b + (to.b - from.b) * u + Math.sin(Math.PI * u) * 140;
    const z = from.z + (to.z - from.z) * u;
    o.position.set(x * MM, y * MM, z * MM);
    // (it tumbles, and ends lying as it then lies: a quarter turn round z)
    o.rotation.set(u * Math.PI * 2, 0, (-Math.PI / 2) * u + u * Math.PI * 2);
    if (u < 1) invalidate();
  });
  return (
    <group ref={g} position={[from.x * MM, from.b * MM, from.z * MM]}>
      {children}
    </group>
  );
}
