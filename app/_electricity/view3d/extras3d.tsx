"use client";
// Electricity Lab: the 3D drawings of the parts added to close the plan's gaps (catalog/extras.ts).

import { RoundedBox } from "@react-three/drei";
import { type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { PITH } from "../catalog/extras";
import { defOf, propOf } from "../catalog/parts";
import { chargeOf, pithSwing } from "../core/charges";
import { type Part, bbColX, rowZ } from "../core/doc";
import { legHoles } from "../core/geometry";
import { benchStore, edit } from "../core/store";
import { BoardFrame, FlatLabel, type Handlers, LEAD, METAL, Shell, type Visual, boardDownProps } from "./parts3d";
import { labelTexture } from "./textures";
import { ACCENT, setCursor } from "./theme";

const DARK = "#2f343d";

/** a button held down: closed while the pointer is pressed, open again when it is let go (not an undo step) */
function holdProps(part: Part) {
  const set = (closed: boolean) => benchStore.quiet((d) => edit.setState(d, part.id, { closed }));
  return {
    onPointerDown: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      set(true);
      window.addEventListener("pointerup", () => set(false), { once: true });
    },
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      setCursor("pointer");
    },
    onPointerOut: () => setCursor(""),
    onClick: (e: ThreeEvent<MouseEvent>) => e.stopPropagation(),
  };
}

// ---- 1.5 V cell in its holder ------------------------------------------------------------------------------------------
export function Cell3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("cell")!.plate!.h;
  const tex = useMemo(() => labelTexture("1,5 V", "#2b2d31", 800), []);
  return (
    <Shell part={part} v={v} h={h}>
      <group position={[0, y0, -1]}>
        <RoundedBox args={[7.4, 0.8, 2.4]} radius={0.2} smoothness={2} position={[0, 0.4, 0]} castShadow receiveShadow>
          <meshStandardMaterial color={DARK} roughness={0.6} />
        </RoundedBox>
        <mesh castShadow position={[-0.3, 1.75, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.95, 0.95, 5.4, 28]} />
          <meshStandardMaterial color={v.shorted ? "#ff6a3d" : "#f2c230"} roughness={0.4} metalness={0.2} />
        </mesh>
        <mesh castShadow position={[-2.2, 1.75, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.96, 0.96, 1.6, 28]} />
          <meshStandardMaterial color="#2b2d31" roughness={0.4} />
        </mesh>
        <mesh castShadow position={[2.65, 1.75, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.35, 0.35, 0.3, 16]} />
          <meshStandardMaterial {...METAL} />
        </mesh>
        <mesh position={[0.4, 1.75, 0.96]}>
          <planeGeometry args={[2.6, 1.3]} />
          <meshBasicMaterial map={tex} transparent toneMapped={false} />
        </mesh>
        {[-3.2, 3.2].map((x) => (
          <mesh key={x} castShadow position={[x, 1.6, 0]}>
            <boxGeometry args={[0.25, 2.2, 1.6]} />
            <meshStandardMaterial {...METAL} />
          </mesh>
        ))}
      </group>
      <FlatLabel text="+" x={2.8} z={0.9} y={y0} w={2} color="#e5484d" />
      <FlatLabel text="−" x={-2.8} z={0.9} y={y0} w={2} />
      <FlatLabel text={part.label} x={0} z={2.6} y={y0} w={2.4} color="#55607a" />
    </Shell>
  );
}

// ---- Push button ----------------------------------------------------------------------------------------------------------
export function Button3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("button")!.plate!.h;
  const down = part.state.closed ? -0.35 : 0;
  return (
    <Shell part={part} v={v} h={h}>
      <group position={[0, y0, -0.9]}>
        <RoundedBox args={[3.6, 1.2, 3.6]} radius={0.3} smoothness={3} position={[0, 0.6, 0]} castShadow receiveShadow>
          <meshStandardMaterial color={DARK} roughness={0.6} />
        </RoundedBox>
        <group {...holdProps(part)}>
          <mesh castShadow position={[0, 1.6 + down, 0]}>
            <cylinderGeometry args={[1.1, 1.15, 0.9, 28]} />
            <meshStandardMaterial color="#e5484d" roughness={0.4} />
          </mesh>
          {/* easier to press */}
          <mesh position={[0, 1.6, 0]}>
            <cylinderGeometry args={[1.8, 1.8, 1.6, 12]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>
      </group>
      <FlatLabel text={part.label} x={0} z={3.0} y={y0} w={2.6} color="#3f6b52" />
    </Shell>
  );
}

// ---- Buzzer: rings spread while it sounds --------------------------------------------------------------------------------
export function Buzzer3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("buzzer")!.plate!.h;
  const rings = useRef<THREE.Group>(null);
  const { invalidate } = useThree();
  const loud = part.state.blown ? 0 : v.glow;
  useFrame(({ clock }) => {
    const g = rings.current;
    if (!g) return;
    g.visible = loud > 0.01;
    if (!g.visible) return;
    g.children.forEach((c, k) => {
      const t = (clock.elapsedTime * 1.6 + k / 3) % 1;
      c.scale.setScalar(1 + t * 2.2);
      ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.7 * loud;
    });
    invalidate();
  });
  return (
    <Shell part={part} v={v} h={h}>
      <group position={[0, y0, -0.9]}>
        <mesh castShadow position={[0, 0.9, 0]}>
          <cylinderGeometry args={[1.6, 1.7, 1.8, 32]} />
          <meshStandardMaterial color={part.state.blown ? "#3a2a22" : "#1f2329"} roughness={0.45} />
        </mesh>
        <mesh position={[0, 1.81, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.35, 20]} />
          <meshBasicMaterial color="#000000" />
        </mesh>
        <group ref={rings} position={[0, 2.0, 0]}>
          {[0, 1, 2].map((k) => (
            <mesh key={k} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
              <ringGeometry args={[1.0, 1.12, 40]} />
              <meshBasicMaterial color={ACCENT} transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
            </mesh>
          ))}
        </group>
      </group>
      <FlatLabel text="+" x={-2.6} z={1.0} y={y0} w={2} color="#e5484d" />
      <FlatLabel text="−" x={2.6} z={1.0} y={y0} w={2} />
      <FlatLabel text={part.label} x={0} z={3.0} y={y0} w={2.6} color="#55607a" />
    </Shell>
  );
}

// ---- Diode module: a glass-bodied diode between two posts, its ring on the cathode side --------------------------------
export function Diode3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("diode")!.plate!.h;
  const burnt = !!part.state.blown;
  return (
    <Shell part={part} v={v} h={h}>
      <group position={[0, y0, -0.9]}>
        {[-2.4, 2.4].map((x) => (
          <mesh key={x} castShadow position={[x, 0.7, 0]}>
            <cylinderGeometry args={[0.3, 0.35, 1.4, 12]} />
            <meshStandardMaterial {...METAL} />
          </mesh>
        ))}
        <mesh position={[0, 1.4, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.05, 0.05, 4.8, 6]} />
          <meshStandardMaterial color={LEAD} metalness={0.8} roughness={0.3} />
        </mesh>
        <mesh castShadow position={[0, 1.4, 0]} rotation={[0, 0, Math.PI / 2]}>
          <capsuleGeometry args={[0.38, 1.6, 6, 16]} />
          <meshStandardMaterial color={burnt ? "#3b2a1e" : "#1f2329"} roughness={0.35} />
        </mesh>
        <mesh position={[0.75, 1.4, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.395, 0.395, 0.25, 16]} />
          <meshStandardMaterial color="#d8dce2" roughness={0.4} />
        </mesh>
      </group>
      <FlatLabel text="+" x={-2.6} z={1.0} y={y0} w={2} color="#e5484d" />
      <FlatLabel text="−" x={2.6} z={1.0} y={y0} w={2} />
      <FlatLabel text={part.label} x={0} z={3.0} y={y0} w={2.6} color="#55607a" />
    </Shell>
  );
}

// ---- Microphone: its membrane trembles with the sound -------------------------------------------------------------------
export function Microphone3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("microphone")!.plate!.h;
  const head = useRef<THREE.Mesh>(null);
  const { invalidate } = useThree();
  const amp = v.speed ?? 0;
  useFrame(({ clock }) => {
    const m = head.current;
    if (!m) return;
    m.position.y = 3.9 + (amp ? Math.sin(clock.elapsedTime * 60) * 0.06 * amp : 0);
    if (amp) invalidate();
  });
  return (
    <Shell part={part} v={v} h={h}>
      <group position={[0, y0, -0.8]}>
        <mesh castShadow position={[0, 0.3, 0]}>
          <cylinderGeometry args={[1.6, 1.8, 0.6, 28]} />
          <meshStandardMaterial color={DARK} roughness={0.5} />
        </mesh>
        <mesh castShadow position={[0, 1.8, 0]}>
          <cylinderGeometry args={[0.45, 0.6, 2.6, 18]} />
          <meshStandardMaterial color="#3a3f4b" roughness={0.45} metalness={0.4} />
        </mesh>
        <mesh ref={head} castShadow position={[0, 3.9, 0]}>
          <sphereGeometry args={[1.25, 28, 20]} />
          <meshStandardMaterial color="#9aa1ab" metalness={0.75} roughness={0.45} wireframe={false} />
        </mesh>
        <mesh position={[0, 3.9, 0]}>
          <sphereGeometry args={[1.27, 14, 10]} />
          <meshStandardMaterial color="#4a4f5b" wireframe />
        </mesh>
      </group>
      <FlatLabel text={part.label} x={0} z={3.0} y={y0} w={2.6} color="#55607a" />
    </Shell>
  );
}

// ---- Coil in a magnet: turns a quarter turn with a current, spins when turned by hand -----------------------------------
export function Frame3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("frame")!.plate!.h;
  const coil = useRef<THREE.Group>(null);
  const aim = useRef(0);
  const { invalidate } = useThree();
  const spin = v.speed ?? 0;
  const i = v.current ?? 0;
  useFrame((_, dt) => {
    const g = coil.current;
    if (!g) return;
    if (spin) {
      g.rotation.y = (g.rotation.y + spin * 5 * 2 * Math.PI * dt) % (2 * Math.PI);
      invalidate();
      return;
    }
    // a current turns its plane across the field (which way: the current's direction); without one it stays put
    if (Math.abs(i) > 0.01) aim.current = Math.sign(i) * (Math.PI / 2);
    let a = g.rotation.y % (2 * Math.PI);
    if (a > Math.PI) a -= 2 * Math.PI;
    if (a < -Math.PI) a += 2 * Math.PI;
    const d = aim.current - a;
    if (Math.abs(d) > 0.002) {
      g.rotation.y = a + d * Math.min(1, dt * 3);
      invalidate();
    } else g.rotation.y = aim.current;
  });
  const pole = (x: number, color: string, letter: string) => (
    <group position={[x, 0, 0]}>
      <RoundedBox args={[2.2, 5.2, 4.4]} radius={0.25} smoothness={3} position={[0, 2.6, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={color} roughness={0.45} />
      </RoundedBox>
      <FlatLabel text={letter} x={0} z={0} y={5.25} w={2.2} color="#ffffff" />
    </group>
  );
  return (
    <Shell part={part} v={v} h={h}>
      <group position={[0, y0, -1.4]}>
        <RoundedBox args={[13.6, 0.8, 4.4]} radius={0.2} smoothness={2} position={[0, 0.4, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#8d939b" metalness={0.6} roughness={0.4} />
        </RoundedBox>
        {pole(-5.6, "#e5484d", "N")}
        {pole(5.6, "#3b82f6", "S")}
        {/* axis and the rectangular coil on it */}
        <mesh castShadow position={[0, 3.2, 0]}>
          <cylinderGeometry args={[0.12, 0.12, 5.2, 8]} />
          <meshStandardMaterial {...METAL} />
        </mesh>
        <group ref={coil} position={[0, 3.3, 0]}>
          {/* at rest its plane lies along the field (from N to S): a current turns it a quarter turn, across the field */}
          {[
            { p: [0, 1.6, 0], s: [3.8, 0.35, 0.35] },
            { p: [0, -1.6, 0], s: [3.8, 0.35, 0.35] },
            { p: [1.9, 0, 0], s: [0.35, 3.55, 0.35] },
            { p: [-1.9, 0, 0], s: [0.35, 3.55, 0.35] },
          ].map((b, k) => (
            <mesh key={k} castShadow position={b.p as [number, number, number]}>
              <boxGeometry args={b.s as [number, number, number]} />
              <meshStandardMaterial color="#c8743c" metalness={0.6} roughness={0.35} />
            </mesh>
          ))}
        </group>
        {/* brushes to the sockets */}
        <mesh position={[0, 0.85, 2.6]}>
          <boxGeometry args={[4.2, 0.2, 0.5]} />
          <meshStandardMaterial color="#3a3f4b" roughness={0.6} />
        </mesh>
      </group>
      <FlatLabel text={part.label} x={0} z={4.6} y={y0} w={2.4} color="#55607a" />
    </Shell>
  );
}

// ---- Pith ball on a stand --------------------------------------------------------------------------------------------------
export function PithBall3D({ part, parts, v, h }: { part: Part; parts: Part[]; v: Visual; h: Handlers }) {
  const [sx, sz] = pithSwing(part, parts);
  // into the part's own frame
  const r = (-part.rot * Math.PI) / 2;
  const lx = sx * Math.cos(r) + sz * Math.sin(r);
  const lz = -sx * Math.sin(r) + sz * Math.cos(r);
  const top: [number, number, number] = [0, PITH.y + PITH.thread, 0];
  const ball = useRef<THREE.Group>(null);
  const thread = useRef<THREE.Mesh>(null);
  const { invalidate } = useThree();
  useFrame((_, dt) => {
    const b = ball.current;
    const t = thread.current;
    if (!b || !t) return;
    const target = new THREE.Vector3(lx, PITH.y + PITH.thread - Math.sqrt(Math.max(0, PITH.thread ** 2 - lx * lx - lz * lz)), lz);
    const d = target.clone().sub(b.position);
    if (d.length() > 0.005) {
      b.position.add(d.multiplyScalar(Math.min(1, dt * 6)));
      invalidate();
    }
    // the thread from the hook to the ball
    const from = new THREE.Vector3(...top);
    const mid = from.clone().add(b.position).multiplyScalar(0.5);
    const dir = b.position.clone().sub(from);
    t.position.copy(mid);
    t.scale.set(1, dir.length(), 1);
    t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  });
  const q = chargeOf(part);
  return (
    <Shell part={part} v={v} h={h}>
      <mesh castShadow position={[0, 0.4, 0]}>
        <cylinderGeometry args={[2.4, 2.6, 0.8, 28]} />
        <meshStandardMaterial color="#3a3f4b" roughness={0.5} />
      </mesh>
      <mesh castShadow position={[-3, (PITH.y + PITH.thread) / 2, 0]}>
        <cylinderGeometry args={[0.18, 0.18, PITH.y + PITH.thread, 10]} />
        <meshStandardMaterial {...METAL} />
      </mesh>
      <mesh castShadow position={[-1.5, PITH.y + PITH.thread, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.14, 0.14, 3, 8]} />
        <meshStandardMaterial {...METAL} />
      </mesh>
      <mesh ref={thread} raycast={() => null}>
        <cylinderGeometry args={[0.025, 0.025, 1, 4]} />
        <meshBasicMaterial color="#d8d2c4" />
      </mesh>
      <group ref={ball} position={[0, PITH.y, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[0.75, 24, 16]} />
          <meshStandardMaterial color="#f4efe2" roughness={0.85} emissive={q > 0.005 ? "#e5484d" : q < -0.005 ? "#3b82f6" : "#000000"} emissiveIntensity={Math.min(0.35, Math.abs(q))} />
        </mesh>
      </group>
      <FlatLabel text={part.label} x={0} z={3.2} y={0.8} w={2.2} color="#55607a" />
    </Shell>
  );
}

// ---- Breadboard parts ----------------------------------------------------------------------------------------------------
function useLegs(part: Part) {
  const legs = legHoles(part);
  const y0 = defOf("breadboard")!.plate!.h;
  return { legs, y0, z: part.row ? rowZ(part.row) : 0, xs: legs.map((l) => bbColX(l.col)) };
}

function Legs({ xs, y0 }: { xs: number[]; y0: number }) {
  return (
    <>
      {xs.map((x, k) => (
        <mesh key={k} position={[x, y0 + 0.28, 0]}>
          <cylinderGeometry args={[0.035, 0.035, 0.56, 6]} />
          <meshStandardMaterial color={LEAD} metalness={0.8} roughness={0.3} />
        </mesh>
      ))}
    </>
  );
}

export function BbDiode3D({ part, host, v, h }: { part: Part; host: Part; v: Visual; h: Handlers }) {
  const { legs, y0, z, xs } = useLegs(part);
  if (legs.length < 2) return null;
  const [xa, xk] = xs;
  const mid = (xa + xk) / 2;
  const sel = v.selected ? ACCENT : "#000000";
  return (
    <BoardFrame host={host}>
      <group position={[0, 0, z]} {...boardDownProps(part, h)}>
        <Legs xs={xs} y0={y0} />
        <mesh position={[mid, y0 + 0.55, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.035, 0.035, Math.abs(xk - xa), 6]} />
          <meshStandardMaterial color={LEAD} metalness={0.8} roughness={0.3} />
        </mesh>
        <mesh castShadow position={[mid, y0 + 0.55, 0]} rotation={[0, 0, Math.PI / 2]}>
          <capsuleGeometry args={[0.2, 0.7, 6, 16]} />
          <meshStandardMaterial color={part.state.blown ? "#3b2a1e" : "#1f2329"} roughness={0.35} emissive={sel} emissiveIntensity={v.selected ? 0.5 : 0} />
        </mesh>
        <mesh position={[mid + Math.sign(xk - xa) * 0.3, y0 + 0.55, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.21, 0.21, 0.12, 16]} />
          <meshStandardMaterial color="#d8dce2" roughness={0.4} />
        </mesh>
        <mesh position={[mid, y0 + 0.55, 0]} rotation={[0, 0, Math.PI / 2]}>
          <capsuleGeometry args={[0.3, 0.9, 4, 10]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
    </BoardFrame>
  );
}

export function BbCapacitor3D({ part, host, v, h }: { part: Part; host: Part; v: Visual; h: Handlers }) {
  const { legs, y0, z, xs } = useLegs(part);
  if (legs.length < 2) return null;
  const mid = (xs[0] + xs[1]) / 2;
  const big = Number(propOf(part, "farads")) >= 470e-6;
  const r = big ? 0.42 : 0.3;
  const hgt = big ? 1.5 : 1.0;
  return (
    <BoardFrame host={host}>
      <group position={[mid, 0, z]} {...boardDownProps(part, h)}>
        <Legs xs={xs.map((x) => x - mid)} y0={y0} />
        <mesh castShadow position={[0, y0 + 0.55 + hgt / 2, 0]}>
          <cylinderGeometry args={[r, r, hgt, 24]} />
          <meshStandardMaterial color="#2f5fbf" roughness={0.4} emissive={v.selected ? ACCENT : "#000000"} emissiveIntensity={v.selected ? 0.5 : 0} />
        </mesh>
        {/* the − stripe, on the − leg's side */}
        <mesh position={[(xs[1] - mid) * 0.55, y0 + 0.55 + hgt / 2, 0]}>
          <boxGeometry args={[0.08, hgt * 0.98, r * 1.2]} />
          <meshStandardMaterial color="#e8ecf2" roughness={0.5} />
        </mesh>
        <mesh position={[0, y0 + 0.56 + hgt, 0]}>
          <cylinderGeometry args={[r * 0.98, r * 0.98, 0.04, 24]} />
          <meshStandardMaterial {...METAL} />
        </mesh>
        <mesh position={[0, y0 + 0.55 + hgt / 2, 0]}>
          <cylinderGeometry args={[r + 0.15, r + 0.15, hgt + 0.3, 10]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
    </BoardFrame>
  );
}

export function BbButton3D({ part, host, v, h }: { part: Part; host: Part; v: Visual; h: Handlers }) {
  const { legs, y0, z, xs } = useLegs(part);
  if (legs.length < 2) return null;
  const mid = (xs[0] + xs[1]) / 2;
  const w = Math.abs(xs[1] - xs[0]) + 0.3;
  const down = part.state.closed ? -0.12 : 0;
  return (
    <BoardFrame host={host}>
      <group position={[mid, 0, z]}>
        <group {...boardDownProps(part, h)}>
          <Legs xs={xs.map((x) => x - mid)} y0={y0} />
          <mesh castShadow position={[0, y0 + 0.75, 0]}>
            <boxGeometry args={[w, 0.4, w]} />
            <meshStandardMaterial color="#1f2329" roughness={0.5} emissive={v.selected ? ACCENT : "#000000"} emissiveIntensity={v.selected ? 0.5 : 0} />
          </mesh>
        </group>
        <mesh castShadow position={[0, y0 + 1.1 + down, 0]} {...holdProps(part)}>
          <cylinderGeometry args={[w * 0.28, w * 0.3, 0.35, 20]} />
          <meshStandardMaterial color="#e5484d" roughness={0.4} />
        </mesh>
      </group>
    </BoardFrame>
  );
}

export function Potentiometer3D({ part, host, v, h }: { part: Part; host: Part; v: Visual; h: Handlers }) {
  const { legs, y0, z, xs } = useLegs(part);
  if (legs.length < 3) return null;
  const mid = xs[1];
  const pos = Number(propOf(part, "pos"));
  return (
    <BoardFrame host={host}>
      <group position={[mid, 0, z]} {...boardDownProps(part, h)}>
        <Legs xs={xs.map((x) => x - mid)} y0={y0} />
        <RoundedBox args={[Math.abs(xs[2] - xs[0]) + 0.5, 0.7, 1.4]} radius={0.12} smoothness={2} position={[0, y0 + 0.9, -0.3]} castShadow>
          <meshStandardMaterial color="#2f5fbf" roughness={0.45} emissive={v.selected ? ACCENT : "#000000"} emissiveIntensity={v.selected ? 0.5 : 0} />
        </RoundedBox>
        <group position={[0, y0 + 1.5, -0.3]} rotation={[0, -(pos - 0.5) * 1.5 * Math.PI, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.42, 0.42, 0.5, 20]} />
            <meshStandardMaterial color="#e8ecf2" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.26, 0.2]}>
            <boxGeometry args={[0.08, 0.04, 0.4]} />
            <meshStandardMaterial color="#2b2d31" />
          </mesh>
        </group>
      </group>
    </BoardFrame>
  );
}
