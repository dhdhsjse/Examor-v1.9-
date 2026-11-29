"use client";
// What connects the pieces in 3D (phase 5): glass delivery tubes bent from a stopper's hole over to what they lead to (gas
// pockets sliding along them while gas goes through), electric wires between terminals with a plug at each end, sensor
// cables to the logger, and the line that follows the pointer while a connection is being made. Points are in mm, drawn × MM.
// Wires and cables hang toward the front of the row and down to the table, so they go round the pieces, not through them.

import { Line } from "@react-three/drei";
import { type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { MM } from "./geometry";
import { ACCENT, GLASS } from "./materials";

export type P3 = [number, number, number];

const curveOf = (pts: P3[]) =>
  new THREE.CatmullRomCurve3(
    pts.map(([x, y, z]) => new THREE.Vector3(x * MM, y * MM, z * MM)),
    false,
    "centripetal",
  );

/** a path through corner points with its corners rounded (a bent glass tube): each corner replaced by a short arc */
export function rounded(pts: P3[], r = 12): P3[] {
  const out: P3[] = [pts[0]];
  for (let k = 1; k < pts.length - 1; k++) {
    const [a, b, c] = [pts[k - 1], pts[k], pts[k + 1]];
    const lab = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const lbc = Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]);
    const t1 = Math.min(r, lab / 2) / (lab || 1);
    const t2 = Math.min(r, lbc / 2) / (lbc || 1);
    const p1: P3 = [b[0] + (a[0] - b[0]) * t1, b[1] + (a[1] - b[1]) * t1, b[2] + (a[2] - b[2]) * t1];
    const p2: P3 = [b[0] + (c[0] - b[0]) * t2, b[1] + (c[1] - b[1]) * t2, b[2] + (c[2] - b[2]) * t2];
    // (a quarter arc's middle: between the corner and the chord's middle)
    const m: P3 = [((p1[0] + p2[0]) / 2) * 0.6 + b[0] * 0.4, ((p1[1] + p2[1]) / 2) * 0.6 + b[1] * 0.4, ((p1[2] + p2[2]) / 2) * 0.6 + b[2] * 0.4];
    out.push(p1, m, p2);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

const TUBE_GLASS = GLASS;
const TUBE_PICKED = new THREE.MeshPhysicalMaterial({ color: ACCENT, transparent: true, opacity: 0.6, roughness: 0.1, depthWrite: false });

/** a glass delivery tube along its path; gas pockets slide along it while gas goes through (`flow`, mol/s) */
export function DeliveryTube({ pts, picked, flow, onPick }: { pts: P3[]; picked: boolean; flow: number; onPick: () => void }) {
  // (its points come anew at every drawing of the bench: compared by value, it is rebuilt only when it moves)
  const key = JSON.stringify(pts);
  const curve = useMemo(() => curveOf(JSON.parse(key) as P3[]), [key]);
  const geo = useMemo(() => new THREE.TubeGeometry(curve, 96, 3 * MM, 10, false), [curve]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <group>
      <mesh
        geometry={geo}
        material={picked ? TUBE_PICKED : TUBE_GLASS}
        renderOrder={3}
        onPointerDown={(e: ThreeEvent<PointerEvent>) => (e.stopPropagation(), onPick())}
      />
      {flow > 0 && <GasPockets curve={curve} flow={flow} />}
    </group>
  );
}

/** gas going through a tube: small pockets sliding along it, more the faster it goes */
function GasPockets({ curve, flow }: { curve: THREE.CatmullRomCurve3; flow: number }) {
  const n = Math.max(1, Math.min(6, Math.round(2 * (Math.log10(flow) + 6))));
  const ref = useRef<THREE.InstancedMesh>(null);
  const invalidate = useThree((s) => s.invalidate);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      const u = (clock.elapsedTime / 1.6 + i / n) % 1;
      o.position.copy(curve.getPointAt(u));
      o.lookAt(curve.getPointAt(Math.min(1, u + 0.01)));
      o.scale.set(2.2 * MM, 2.2 * MM, 4 * MM);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
    invalidate();
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, n]} raycast={() => null} renderOrder={4}>
      <sphereGeometry args={[1, 10, 8]} />
      <meshBasicMaterial color="#ffffff" transparent opacity={0.85} depthWrite={false} />
    </instancedMesh>
  );
}

/** a hanging lead from a to b (mm): out of each end toward the front, sagging down toward the table between them */
export function hanging(a: P3, b: P3, front: number): P3[] {
  const low = Math.max(4, Math.min(a[1], b[1]) - 40 - Math.abs(a[0] - b[0]) * 0.15);
  const z = Math.max(a[2], b[2], front);
  return [a, [a[0], a[1] + 10, a[2] + 12], [(a[0] * 2 + b[0]) / 3, low, z], [(a[0] + b[0] * 2) / 3, low, z], [b[0], b[1] + 10, b[2] + 12], b];
}

/** an electric wire with a banana plug at each end (red from a + terminal, black otherwise) */
export function Wire({ a, b, front, red, picked, onPick }: { a: P3; b: P3; front: number; red: boolean; picked: boolean; onPick: () => void }) {
  const key = JSON.stringify([a, b, front]);
  const curve = useMemo(() => {
    const [a0, b0, f0] = JSON.parse(key) as [P3, P3, number];
    return curveOf(hanging(a0, b0, f0));
  }, [key]);
  const geo = useMemo(() => new THREE.TubeGeometry(curve, 80, 1.6 * MM, 8, false), [curve]);
  useEffect(() => () => geo.dispose(), [geo]);
  const color = picked ? ACCENT : red ? "#d63b30" : "#26282c";
  return (
    <group onPointerDown={(e: ThreeEvent<PointerEvent>) => (e.stopPropagation(), onPick())}>
      <mesh geometry={geo} castShadow>
        <meshStandardMaterial color={color} roughness={0.5} />
      </mesh>
      {[a, b].map((p, k) => (
        <mesh key={k} position={[p[0] * MM, p[1] * MM, (p[2] + 4) * MM]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[2.6 * MM, 2.6 * MM, 9 * MM, 12]} />
          <meshStandardMaterial color={color} roughness={0.45} />
        </mesh>
      ))}
    </group>
  );
}

/** a sensor's cable to the logger: up out of the probe, hanging toward the front, into its port on the logger's side */
export function SensorCable({ a, b, front, picked, onPick }: { a: P3; b: P3; front: number; picked: boolean; onPick: () => void }) {
  const key = JSON.stringify([a, b, front]);
  const pts = useMemo<P3[]>(() => {
    const [a, b, front] = JSON.parse(key) as [P3, P3, number];
    const low = Math.max(6, Math.min(a[1], b[1]) * 0.35);
    const z = Math.max(a[2], b[2], front);
    // (out of the probe's top, up a little; out of a probe lying down, along the table)
    const out: P3 = a[1] < 30 ? [a[0] + 25, a[1], a[2]] : [a[0], a[1] + 35, a[2]];
    return [a, out, [a[0] + (b[0] - a[0]) * 0.3, low, z], [b[0] - 40, b[1] - 10, (z + b[2]) / 2], [b[0] - 12, b[1], b[2]], b];
  }, [key]);
  const curve = useMemo(() => curveOf(pts), [pts]);
  const geo = useMemo(() => new THREE.TubeGeometry(curve, 80, 2.2 * MM, 8, false), [curve]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo} castShadow onPointerDown={(e: ThreeEvent<PointerEvent>) => (e.stopPropagation(), onPick())}>
      <meshStandardMaterial color={picked ? ACCENT : "#2b2d31"} roughness={0.55} />
    </mesh>
  );
}

/** a connection being made: a dashed line from where it starts to the pointer */
export function PendingLine({ from, to, pipe }: { from: P3; to: P3; pipe: boolean }) {
  const pts = useMemo(() => {
    const mid: P3 = [(from[0] + to[0]) / 2, Math.max(from[1], to[1]) + 40, (from[2] + to[2]) / 2];
    return curveOf([from, mid, to]).getPoints(40);
  }, [from, to]);
  return <Line points={pts} color={pipe ? "#5ac8fa" : ACCENT} lineWidth={2.5} dashed dashSize={0.6} gapSize={0.4} />;
}
