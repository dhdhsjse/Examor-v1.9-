"use client";
// Electricity Lab (3D prototype): banana cables and breadboard jumpers, drawn as tubes along smooth curves, with
// the current shown as dots that move along them (conventional direction, speed grows with the current).
import { type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useInPhoto } from "./photo";
import { ACCENT } from "./theme";

type V3 = [number, number, number];

export const PLUG_H = 1.5; // banana plug housing height
const PIN_H = 0.85; // jumper housing top above the hole

/** Where the cable itself leaves the plug. `stack` = how many plugs already sit on that socket. */
export function plugTop(p: V3, hole: boolean, stack: number): V3 {
  return hole ? [p[0], p[1] + PIN_H, p[2]] : [p[0], p[1] + PLUG_H * (stack + 1), p[2]];
}

/** `arch`: a short jumper between two holes arches over the board; any other cable sags. */
export function cableCurve(a: V3, b: V3, arch: boolean): THREE.CatmullRomCurve3 {
  const A = new THREE.Vector3(...a);
  const B = new THREE.Vector3(...b);
  const d = Math.hypot(B.x - A.x, B.z - A.z);
  const up = arch ? 0.9 : 2.0;
  const A1 = A.clone().add(new THREE.Vector3(0, up, 0));
  const B1 = B.clone().add(new THREE.Vector3(0, up, 0));
  // banana cables sag (and lie on the table when long); jumpers arch over the board
  const bump = arch ? Math.min(3, 0.5 + 0.16 * d) : -0.2 * d;
  const pts = [A, A1];
  for (let k = 1; k < 8; k++) {
    const t = k / 8;
    const p = A1.clone().lerp(B1, t);
    p.y = Math.max(0.22, p.y + bump * 4 * t * (1 - t));
    pts.push(p);
  }
  pts.push(B1, B);
  return new THREE.CatmullRomCurve3(pts, false, "centripetal");
}

/** A banana plug: pressing it plugs into its back, like pressing the socket it sits on. */
function Plug({ at, hole, stack, color, selected, onPlugInto }: { at: V3; hole: boolean; stack: number; color: string; selected: boolean; onPlugInto: () => void }) {
  const emissive = selected ? ACCENT : "#000000";
  if (hole)
    return (
      <group position={at}>
        <mesh position={[0, -0.1, 0]}>
          <cylinderGeometry args={[0.05, 0.05, 0.5, 6]} />
          <meshStandardMaterial color="#c9ced6" metalness={0.85} roughness={0.25} />
        </mesh>
        <mesh castShadow position={[0, 0.5, 0]}>
          <boxGeometry args={[0.32, 0.7, 0.32]} />
          <meshStandardMaterial color="#2b2d31" roughness={0.5} emissive={emissive} emissiveIntensity={selected ? 0.6 : 0} />
        </mesh>
      </group>
    );
  const y0 = at[1] + PLUG_H * stack;
  return (
    <group
      position={[at[0], y0, at[2]]}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        onPlugInto();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = "crosshair";
      }}
      onPointerOut={() => {
        document.body.style.cursor = "";
      }}
    >
      <mesh castShadow position={[0, PLUG_H * 0.42, 0]}>
        <cylinderGeometry args={[0.34, 0.42, PLUG_H * 0.84, 20]} />
        <meshStandardMaterial color={color} roughness={0.4} emissive={emissive} emissiveIntensity={selected ? 0.6 : 0} />
      </mesh>
      <mesh castShadow position={[0, PLUG_H * 0.92, 0]}>
        <cylinderGeometry args={[0.24, 0.3, PLUG_H * 0.16, 16]} />
        <meshStandardMaterial color={color} roughness={0.4} />
      </mesh>
    </group>
  );
}

export interface CableProps {
  id: string;
  termA: string;
  termB: string;
  a: V3;
  b: V3;
  holeA: boolean;
  holeB: boolean;
  stackA: number;
  stackB: number;
  color: string;
  selected: boolean;
  /** Current from a to b, in A. */
  current: number;
  dots: boolean;
  onDown: (id: string, e: ThreeEvent<PointerEvent>) => void;
  onTerminal: (t: string) => void;
}

/** a socket right behind the cable under the pointer (sockets win: cables often pass in front of free sockets) */
const socketBehind = (e: ThreeEvent<PointerEvent | MouseEvent>): string | null => {
  const hit = e.intersections.find((i) => typeof i.object.userData?.terminal === "string");
  return hit ? (hit.object.userData.terminal as string) : null;
};

export function Cable(p: CableProps) {
  const thin = p.holeA || p.holeB;
  const ta = plugTop(p.a, p.holeA, p.stackA);
  const tb = plugTop(p.b, p.holeB, p.stackB);
  const key = [...ta, ...tb].map((n) => n.toFixed(3)).join(",");
  const arch = p.holeA && p.holeB;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const curve = useMemo(() => cableCurve(ta, tb, arch), [key, arch]);
  const radius = thin ? 0.1 : 0.2;
  const inPhoto = useInPhoto();
  return (
    <group
      onClick={(e) => {
        e.stopPropagation();
        const t = socketBehind(e);
        if (t) p.onTerminal(t);
      }}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (!socketBehind(e)) p.onDown(p.id, e);
      }}
    >
      <Plug at={p.a} hole={p.holeA} stack={p.stackA} color={p.color} selected={p.selected} onPlugInto={() => p.onTerminal(p.termA)} />
      <Plug at={p.b} hole={p.holeB} stack={p.stackB} color={p.color} selected={p.selected} onPlugInto={() => p.onTerminal(p.termB)} />
      <mesh
        castShadow
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "";
        }}
      >
        <tubeGeometry args={[curve, 96, radius, 10, false]} />
        <meshStandardMaterial
          color={p.color}
          roughness={0.45}
          emissive={p.selected ? ACCENT : "#000000"}
          emissiveIntensity={p.selected ? 0.55 : 0}
        />
      </mesh>
      {p.dots && !inPhoto && Math.abs(p.current) > 1e-4 && <Dots curve={curve} current={p.current} radius={radius} />}
    </group>
  );
}

function Dots({ curve, current, radius }: { curve: THREE.CatmullRomCurve3; current: number; radius: number }) {
  const len = useMemo(() => curve.getLength(), [curve]);
  const n = Math.max(3, Math.round(len / 1.6));
  const mesh = useRef<THREE.InstancedMesh>(null);
  const phase = useRef(0);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const pos = useMemo(() => new THREE.Vector3(), []);
  // speed in cm/s on a log scale: 0.1 mA crawls, amps race
  const speed = 1.2 + 9 * Math.min(1, Math.max(0, Math.log10(Math.abs(current) / 1e-4) / 4.5));
  const dir = current >= 0 ? 1 : -1;
  useFrame((_, dt) => {
    const im = mesh.current;
    if (!im) return;
    phase.current = (phase.current + (dt * speed) / len) % 1;
    for (let k = 0; k < n; k++) {
      let t = (k / n + phase.current) % 1;
      if (dir < 0) t = 1 - t;
      curve.getPointAt(t, pos);
      m.makeTranslation(pos.x, pos.y, pos.z);
      im.setMatrixAt(k, m);
    }
    im.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, n]} frustumCulled={false} raycast={() => null}>
      <sphereGeometry args={[radius * 1.25, 10, 8]} />
      <meshBasicMaterial color="#ffe066" toneMapped={false} />
    </instancedMesh>
  );
}

/** The cable being drawn: from the first terminal to the pointer on the table. */
export function PreviewCable({ from, hole }: { from: V3; hole: boolean }) {
  const mesh = useRef<THREE.Mesh>(null);
  const { raycaster, pointer, camera } = useThree();
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.2), []);
  const hit = useMemo(() => new THREE.Vector3(), []);
  const start = plugTop(from, hole, 0);
  useFrame(() => {
    const me = mesh.current;
    if (!me) return;
    raycaster.setFromCamera(pointer, camera);
    if (!raycaster.ray.intersectPlane(plane, hit)) return;
    const curve = cableCurve(start, [hit.x, hit.y, hit.z], false);
    me.geometry.dispose();
    me.geometry = new THREE.TubeGeometry(curve, 64, hole ? 0.1 : 0.2, 8, false);
  });
  return (
    <mesh ref={mesh} raycast={() => null}>
      <bufferGeometry />
      <meshStandardMaterial color={ACCENT} transparent opacity={0.75} />
    </mesh>
  );
}
