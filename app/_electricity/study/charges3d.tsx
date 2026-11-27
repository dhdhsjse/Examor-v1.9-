"use client";
// Electricity Lab, study of parts: what the circuit does inside the capacitor, drawn in 3D while the circuit is on —
// electrons moving along the leads, + and − charges gathering on the plates, the field between them. Everything reads
// the circuit's state every frame (rcStore), so nothing re-renders while it runs.

import { useFrame, useThree } from "@react-three/fiber";
import { createContext, useContext, useMemo, useRef } from "react";
import * as THREE from "three";
import { rcStore } from "./rc";

const CircuitCtx = createContext(false);
export const CircuitProvider = CircuitCtx.Provider;
export const useCircuitOn = () => useContext(CircuitCtx);

type V3 = [number, number, number];

export const PLUS = "#ff3b30";
export const MINUS = "#0a84ff";

const textures = new Map<string, THREE.Texture>();
/** a round charge: red with a white + or blue with a white − */
function chargeTexture(sign: "+" | "-"): THREE.Texture {
  let t = textures.get(sign);
  if (t) return t;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = sign === "+" ? PLUS : MINUS;
  g.beginPath();
  g.arc(32, 32, 29, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#ffffff";
  g.fillRect(17, 28, 30, 8);
  if (sign === "+") g.fillRect(28, 17, 8, 30);
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  textures.set(sign, t);
  return t;
}

/** a round particle: a coloured disc with a short white text (an ion's name) */
export function particleTexture(text: string, color: string): THREE.Texture {
  const key = `p:${text}:${color}`;
  let t = textures.get(key);
  if (t) return t;
  const c = document.createElement("canvas");
  c.width = c.height = 96;
  const g = c.getContext("2d")!;
  g.fillStyle = color;
  g.beginPath();
  g.arc(48, 48, 44, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#ffffff";
  g.font = "700 34px -apple-system, 'Segoe UI', system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, 48, 51);
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  textures.set(key, t);
  return t;
}

/** electrons along a wire (points from the plate outwards), drawn as one cloud of points. `side` "+": the wire of the +
 * plate — while charging, electrons leave that plate; "-": they come into the − plate. Along a coil's winding (points
 * in the direction of the current) electrons go the other way: side "-". `drift` gives how far they have moved. */
export function Electrons({
  points,
  side,
  spacing = 0.42,
  size = 0.3,
  drift = rcStore.drift,
  tex,
}: {
  points: V3[];
  side: "+" | "-";
  spacing?: number;
  size?: number;
  drift?: () => number;
  /** another particle than an electron (an ion) */
  tex?: THREE.Texture;
}) {
  const on = useCircuitOn();
  // a point's size is counted against half the view's height: as wide as `size` in the scene, like a sprite
  const fov = useThree((s) => (s.camera as THREE.PerspectiveCamera).fov);
  const px = size / Math.tan(THREE.MathUtils.degToRad(fov / 2));
  const path = useMemo(() => {
    const v = points.map((p) => new THREE.Vector3(...p));
    // distance along the path at each point, to find a point by distance quickly
    const at = [0];
    for (let i = 1; i < v.length; i++) at.push(at[i - 1] + v[i].distanceTo(v[i - 1]));
    return { v, at, total: at[at.length - 1] };
  }, [points]);
  const n = Math.max(2, Math.floor(path.total / spacing));
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    return g;
  }, [n]);
  useFrame(() => {
    if (!on) return;
    const pos = geo.getAttribute("position") as THREE.BufferAttribute;
    const shift = (drift() * (side === "+" ? 1 : -1)) % spacing;
    const { v, at, total } = path;
    for (let k = 0; k < n; k++) {
      const d = Math.min(total, (k * spacing + shift + spacing * 10) % (n * spacing));
      let lo = 0;
      let hi = at.length - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (at[mid] <= d) lo = mid;
        else hi = mid;
      }
      const f = at[hi] > at[lo] ? (d - at[lo]) / (at[hi] - at[lo]) : 0;
      pos.setXYZ(k, v[lo].x + (v[hi].x - v[lo].x) * f, v[lo].y + (v[hi].y - v[lo].y) * f, v[lo].z + (v[hi].z - v[lo].z) * f);
    }
    pos.needsUpdate = true;
    geo.computeBoundingSphere();
  });
  if (!on) return null;
  return (
    <points geometry={geo}>
      <pointsMaterial map={tex ?? chargeTexture("-")} size={px} sizeAttenuation transparent alphaTest={0.4} />
    </points>
  );
}

/** a few dozen charges on a plate's inside face (x = face, facing `towards`), as many as the capacitor is full */
export function PlateCharges({ x, towards, yc, a, sign }: { x: number; towards: 1 | -1; yc: number; a: number; sign: "+" | "-" }) {
  const on = useCircuitOn();
  const slots = useMemo(() => {
    const out: V3[] = [];
    const n = 5;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++)
        out.push([x + towards * 0.2, yc + (i - (n - 1) / 2) * ((a * 0.78) / (n - 1)), (j - (n - 1) / 2) * ((a * 0.78) / (n - 1))]);
    // filled in a scattered order, so a half-full plate looks evenly sprinkled
    return out.map((p, k) => ({ p, order: (k * 13) % out.length })).sort((m, o) => m.order - o.order);
  }, [x, towards, yc, a]);
  const group = useRef<THREE.Group>(null);
  useFrame(() => {
    const g = group.current;
    if (!g) return;
    const shown = Math.round(rcStore.get().fill * slots.length);
    g.children.forEach((s, k) => (s.visible = k < shown));
  });
  if (!on) return null;
  return (
    <group ref={group}>
      {slots.map(({ p }, k) => (
        <sprite key={k} position={p} scale={[0.34, 0.34, 0.34]}>
          <spriteMaterial map={chargeTexture(sign)} transparent />
        </sprite>
      ))}
    </group>
  );
}

/** the field between the plates: lines from the + plate (x0) to the − plate (x1), as strong as the capacitor is full */
export function FieldLines({ x0, x1, yc, a }: { x0: number; x1: number; yc: number; a: number }) {
  const on = useCircuitOn();
  const mats = useRef<THREE.MeshBasicMaterial[]>([]);
  useFrame(() => {
    const f = rcStore.get().fill;
    for (const m of mats.current) if (m) m.opacity = 0.85 * f;
  });
  if (!on) return null;
  const len = Math.max(0.1, x1 - x0 - 0.7);
  const mid = (x0 + x1) / 2;
  const spots: [number, number][] = [];
  for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) spots.push([yc + i * a * 0.28, j * a * 0.28]);
  let m = 0;
  const mat = () => {
    const k = m++;
    return <meshBasicMaterial ref={(el) => void (mats.current[k] = el!)} color="#ff9f0a" transparent opacity={0} depthWrite={false} />;
  };
  return (
    <group>
      {spots.map(([y, z]) => (
        <group key={`${y}:${z}`} position={[mid, y, z]}>
          <mesh rotation={[0, 0, -Math.PI / 2]}>
            <cylinderGeometry args={[0.035, 0.035, len, 6]} />
            {mat()}
          </mesh>
          <mesh rotation={[0, 0, -Math.PI / 2]} position={[0.05, 0, 0]}>
            <coneGeometry args={[0.13, 0.3, 10]} />
            {mat()}
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** the glow of a charged plate: red on the + side, blue on the − side, as strong as the capacitor is full */
export function useChargeGlow(sign: "+" | "-" | undefined, emit?: () => [string, number]) {
  const on = useCircuitOn();
  const ref = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    if (emit) {
      // any other glow: a hot resistor, a filament, an LED's chip
      const [color, k] = on ? emit() : ["#000000", 0];
      m.emissive.set(color);
      m.emissiveIntensity = k;
      return;
    }
    if (!sign) return;
    m.emissive.set(sign === "+" ? PLUS : MINUS);
    m.emissiveIntensity = on ? rcStore.get().fill * 0.55 : 0;
  });
  return ref;
}
