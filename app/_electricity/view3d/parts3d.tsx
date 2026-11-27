"use client";
// Electricity Lab: the parts in 3D, built from simple shapes (no model files). Clean, stylised look.
// Bench parts stand on a plate with banana sockets; board parts (resistor, LED) sit in a breadboard's holes.
import { RoundedBox } from "@react-three/drei";
import { type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { LAMP_RATINGS, LED_COLORS, MATERIALS, defOf, propOf } from "../catalog/parts";
import { BB_COLS, BB_PITCH, BB_ROWS, type Part, SOCKET_H, type TerminalId, bbColX, holeName, rowZ, stripOf } from "../core/doc";
import { legHoles } from "../core/geometry";
import { L } from "../i18n/lang";
import type { MeterReading } from "../catalog/instruments";
import { Analog3D, Multimeter3D, ResistorModule3D, Rheostat3D, Supply3D } from "./instruments3d";
import { Calorimeter3D, Hoist3D } from "./energy3d";
import { Capacitor3D, Gbf3D, Inductor3D, NegR3D } from "./rlc3d";
import { AcSupply3D, Alternator3D, Electroscope3D, Oscilloscope3D, PaperBits3D, Rod3D } from "./ac3d";
import { BarMagnet3D, Coil3D, Compass3D, Filings3D, Laplace3D, Objects3D, Oersted3D, Speaker3D, Teslameter3D, UMagnet3D } from "./magnets3d";
import { BbButton3D, BbCapacitor3D, BbDiode3D, Button3D, Buzzer3D, Cell3D, Diode3D, Frame3D, Microphone3D, PithBall3D, Potentiometer3D } from "./extras3d";
import { glowTexture, labelTexture } from "./textures";
import { ACCENT, PLATE_COLOR, setCursor } from "./theme";

export interface Handlers {
  /** pointer pressed on a bench part: drag it, or run `onClick` (default: select it) if the pointer did not move */
  onPartDown: (part: Part, e: ThreeEvent<PointerEvent>, onClick?: () => void) => void;
  /** pointer pressed on a board part: slide it along its board's holes, or select it */
  onBoardPartDown: (part: Part, e: ThreeEvent<PointerEvent>) => void;
  /** a hole of a board clicked (no drag) */
  onHole: (boardId: string, hole: string) => void;
  onTerminal: (t: TerminalId) => void;
  onToggleSwitch: (id: string) => void;
  /** pointer pressed on a slider (rheostat): slide it along its track */
  onSlide: (part: Part, e: ThreeEvent<PointerEvent>) => void;
}

export interface Visual {
  selected: boolean;
  pending: TerminalId | null;
  /** 0..1 brightness (lamps, LEDs) */
  glow: number;
  shorted: boolean;
  /** breadboards: holes in use */
  used?: Set<string>;
  /** −1..1 motors: how fast and which way */
  speed?: number;
  /** instruments: what they show */
  reading?: MeterReading;
  /** lab supply: holding its current limit, and the current it gives */
  limited?: boolean;
  supplyCurrent?: number;
  /** the magnetic field on the bench (compass, filings, objects, rails) */
  field?: (at: [number, number, number]) => [number, number, number];
  /** the current through the part's main element (rails, loudspeaker) */
  current?: number;
  /** oscilloscope: each input's samples over the window */
  traces?: number[][];
}

// ---- Shell: plate + transform + selection ring -----------------------------------------------------------------
export function Shell({ part, v, h, children }: { part: Part; v: Visual; h: Handlers; children: React.ReactNode }) {
  const plate = defOf(part.kind)!.plate!;
  return (
    <group
      position={[part.x, 0, part.z]}
      rotation={[0, (part.rot * Math.PI) / 2, 0]}
      onPointerDown={(e) => {
        e.stopPropagation();
        h.onPartDown(part, e);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setCursor("grab");
      }}
      onPointerOut={() => setCursor("")}
      // the click that follows a press on a part must not reach the table (which clears the selection)
      onClick={(e) => e.stopPropagation()}
    >
      {!defOf(part.kind)!.bare && (
        <RoundedBox args={[plate.w, plate.h, plate.d]} radius={0.35} smoothness={3} position={[0, plate.h / 2, 0]} castShadow receiveShadow>
          <meshStandardMaterial color={PLATE_COLOR[part.kind] ?? "#eef0f3"} roughness={0.75} />
        </RoundedBox>
      )}
      {v.selected && (
        <RoundedBox args={[plate.w + 0.9, 0.25, plate.d + 0.9]} radius={0.12} smoothness={2} position={[0, 0.13, 0]}>
          <meshStandardMaterial color={ACCENT} emissive={ACCENT} emissiveIntensity={0.5} roughness={0.5} />
        </RoundedBox>
      )}
      {children}
      <Sockets part={part} v={v} h={h} />
    </group>
  );
}

export function FlatLabel({ text, x, z, y, w = 2.4, color }: { text: string; x: number; z: number; y: number; w?: number; color?: string }) {
  const tex = useMemo(() => labelTexture(text, color), [text, color]);
  return (
    <mesh position={[x, y + 0.01, z]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
      <planeGeometry args={[w, w / 2]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

// ---- Banana sockets ------------------------------------------------------------------------------------------------
function Socket({ part, name, x, z, color, v, h }: { part: Part; name: string; x: number; z: number; color: string; v: Visual; h: Handlers }) {
  const term = `${part.id}:${name}`;
  const [hover, setHover] = useState(false);
  const lit = hover || v.pending === term;
  const y = defOf(part.kind)!.plate!.h;
  return (
    <group position={[x, y, z]}>
      <mesh castShadow position={[0, 0.12, 0]}>
        <cylinderGeometry args={[0.75, 0.8, 0.24, 28]} />
        <meshStandardMaterial color="#c9ced6" metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh castShadow position={[0, SOCKET_H / 2 + 0.1, 0]}>
        <cylinderGeometry args={[0.52, 0.56, SOCKET_H - 0.2, 28]} />
        <meshStandardMaterial color={color} roughness={0.45} />
      </mesh>
      <mesh position={[0, SOCKET_H + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.2, 20]} />
        <meshStandardMaterial color="#14161a" roughness={0.9} />
      </mesh>
      {lit && (
        <mesh position={[0, SOCKET_H + 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
          <ringGeometry args={[0.62, 0.86, 32]} />
          <meshBasicMaterial color={ACCENT} toneMapped={false} />
        </mesh>
      )}
      <mesh
        position={[0, SOCKET_H / 2, 0]}
        userData={{ terminal: term }}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          h.onTerminal(term);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHover(true);
          setCursor("crosshair");
        }}
        onPointerOut={() => {
          setHover(false);
          setCursor("");
        }}
      >
        <cylinderGeometry args={[1.0, 1.0, SOCKET_H + 0.8, 12]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}

function Sockets({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const sockets = defOf(part.kind)?.sockets ?? [];
  return (
    <>
      {sockets.map((s) => (
        <Socket key={s.name} part={part} name={s.name} x={s.x} z={s.z} color={s.color} v={v} h={h} />
      ))}
    </>
  );
}

// ---- Halo + light for anything that glows ------------------------------------------------------------------------
export function Glow({ glow, color, size, y, light }: { glow: number; color: string; size: number; y: number; light: number }) {
  const tex = useMemo(() => glowTexture(), []);
  if (glow <= 0.01) return null;
  return (
    <group position={[0, y, 0]}>
      <sprite scale={[size * (0.5 + glow), size * (0.5 + glow), 1]} raycast={() => null}>
        <spriteMaterial map={tex} color={color} transparent opacity={0.85 * glow} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </sprite>
      <pointLight color={color} intensity={light * glow} distance={40} decay={2} />
    </group>
  );
}

// ---- Battery (flat 4.5 V) ------------------------------------------------------------------------------------------
function Battery3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("battery")!.plate!.h;
  const tex = useMemo(() => labelTexture("4,5 V", "#ffffff", 800), []);
  const body = useRef<THREE.MeshStandardMaterial>(null);
  const { invalidate } = useThree();
  useFrame(({ clock }) => {
    if (!body.current) return;
    body.current.emissiveIntensity = v.shorted ? 0.35 + 0.3 * Math.sin(clock.elapsedTime * 8) : 0;
    if (v.shorted) invalidate();
  });
  return (
    <Shell part={part} v={v} h={h}>
      <RoundedBox args={[6.4, 6.6, 2.3]} radius={0.45} smoothness={4} position={[0, y0 + 3.3, -1.2]} castShadow receiveShadow>
        <meshStandardMaterial ref={body} color="#f0855f" emissive="#ff2a00" emissiveIntensity={0} roughness={0.5} />
      </RoundedBox>
      <RoundedBox args={[6.5, 1.3, 2.4]} radius={0.3} smoothness={3} position={[0, y0 + 5.9, -1.2]} castShadow>
        <meshStandardMaterial color="#3a3f4b" roughness={0.6} />
      </RoundedBox>
      <mesh position={[0, y0 + 2.9, -1.2 + 1.16]}>
        <planeGeometry args={[4.6, 2.3]} />
        <meshBasicMaterial map={tex} transparent toneMapped={false} />
      </mesh>
      <mesh castShadow position={[1.6, y0 + 6.9, -1.2]}>
        <boxGeometry args={[0.9, 0.9, 0.12]} />
        <meshStandardMaterial color="#d4a94a" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh castShadow position={[-1.6, y0 + 7.3, -1.2]}>
        <boxGeometry args={[0.9, 1.7, 0.12]} />
        <meshStandardMaterial color="#d4a94a" metalness={0.8} roughness={0.3} />
      </mesh>
      <FlatLabel text="+" x={3.2} z={1.0} y={y0} w={2} color="#e5484d" />
      <FlatLabel text="−" x={-3.2} z={1.0} y={y0} w={2} />
      <FlatLabel text={part.label} x={0} z={3.0} y={y0} w={2.6} color="#55607a" />
    </Shell>
  );
}

// ---- Lamp on its holder ----------------------------------------------------------------------------------------------
function Lamp3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("lamp")!.plate!.h;
  const g = part.state.blown ? 0 : v.glow;
  const bulbY = y0 + 1.5 + 0.9 + 1.4;
  const rating = LAMP_RATINGS[String(propOf(part, "rating"))] ?? LAMP_RATINGS["4.5V"];
  return (
    <Shell part={part} v={v} h={h}>
      <group position={[0, 0, -0.9]}>
        <mesh castShadow receiveShadow position={[0, y0 + 0.75, 0]}>
          <cylinderGeometry args={[1.35, 1.5, 1.5, 32]} />
          <meshStandardMaterial color="#3a3f4b" roughness={0.55} />
        </mesh>
        <mesh castShadow position={[0, y0 + 1.5 + 0.45, 0]}>
          <cylinderGeometry args={[0.72, 0.72, 0.9, 24]} />
          <meshStandardMaterial color="#c7ccd4" metalness={0.85} roughness={0.25} />
        </mesh>
        <group position={[0, bulbY, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[1.55, 40, 28]} />
            <meshStandardMaterial
              color={part.state.blown ? "#8a8d93" : "#ffffff"}
              transparent
              opacity={part.state.blown ? 0.55 : 0.32 + 0.4 * g}
              emissive="#ffd27a"
              emissiveIntensity={1.6 * g}
              roughness={0.08}
              depthWrite={false}
            />
          </mesh>
          {!part.state.blown && (
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.38, 0.05, 8, 24, Math.PI]} />
              <meshStandardMaterial color="#5b5048" emissive="#ffb347" emissiveIntensity={6 * g} toneMapped={g < 0.05} />
            </mesh>
          )}
          {[-0.38, 0.38].map((x) => (
            <mesh key={x} position={[x, -0.55, 0]}>
              <cylinderGeometry args={[0.03, 0.03, 1.1, 6]} />
              <meshStandardMaterial color="#9aa0a8" />
            </mesh>
          ))}
        </group>
        <Glow glow={g} color="#ffcf70" size={6.5} y={bulbY} light={900} />
      </group>
      <FlatLabel text={part.label} x={-1.3} z={3.0} y={y0} w={2.6} color="#7a6543" />
      <FlatLabel text={`${rating.u} V`} x={1.4} z={3.0} y={y0} w={2.6} color="#a08a63" />
    </Shell>
  );
}

// ---- Knife switch -------------------------------------------------------------------------------------------------------
function Switch3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("switch")!.plate!.h;
  const blade = useRef<THREE.Group>(null);
  const { invalidate } = useThree();
  const target = part.state.closed ? 0 : 0.95;
  useFrame((_, dt) => {
    const b = blade.current;
    if (!b) return;
    const d = target - b.rotation.z;
    if (Math.abs(d) > 0.002) {
      b.rotation.z += d * Math.min(1, dt * 14);
      invalidate();
    } else b.rotation.z = target;
  });
  const toggle = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    h.onPartDown(part, e, () => h.onToggleSwitch(part.id));
  };
  return (
    <Shell part={part} v={v} h={h}>
      <group position={[0, y0, -0.8]}>
        <RoundedBox args={[6.2, 0.6, 2.2]} radius={0.2} smoothness={3} position={[0, 0.3, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#2f343d" roughness={0.6} />
        </RoundedBox>
        <mesh castShadow position={[-2.3, 1.1, 0]}>
          <boxGeometry args={[0.5, 1.0, 0.9]} />
          <meshStandardMaterial color="#d0a24c" metalness={0.8} roughness={0.3} />
        </mesh>
        {[0.28, -0.28].map((z) => (
          <mesh key={z} castShadow position={[2.3, 1.0, z]}>
            <boxGeometry args={[0.5, 0.8, 0.12]} />
            <meshStandardMaterial color="#d0a24c" metalness={0.8} roughness={0.3} />
          </mesh>
        ))}
        <group ref={blade} position={[-2.3, 1.35, 0]} rotation={[0, 0, target]}>
          <mesh castShadow position={[2.45, 0, 0]}>
            <boxGeometry args={[4.9, 0.22, 0.42]} />
            <meshStandardMaterial color="#e3b75c" metalness={0.85} roughness={0.25} />
          </mesh>
          <mesh castShadow position={[5.15, 0.55, 0]}>
            <cylinderGeometry args={[0.32, 0.36, 1.1, 20]} />
            <meshStandardMaterial color="#e5484d" roughness={0.45} />
          </mesh>
          <mesh
            position={[2.8, 0.3, 0]}
            onPointerDown={toggle}
            onPointerOver={(e) => {
              e.stopPropagation();
              setCursor("pointer");
            }}
            onPointerOut={() => setCursor("")}
          >
            <boxGeometry args={[6, 2.2, 1.8]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>
      </group>
      <FlatLabel text={part.label} x={0} z={3.0} y={y0} w={2.6} color="#3f6b52" />
    </Shell>
  );
}

// ---- Breadboard -----------------------------------------------------------------------------------------------------------
const HOLES = BB_ROWS.flatMap((r) => Array.from({ length: BB_COLS }, (_, c) => ({ col: c, row: r.name, x: bbColX(c), z: r.z })));
const HOLE_BASE = new THREE.Color("#4a4e57");
const HOLE_STRIP = new THREE.Color("#8fb0f5");
const HOLE_HOVER = new THREE.Color(ACCENT);

/** The hole under a world point (on the board's pick surface), or null between holes. */
function holeAt(surface: THREE.Object3D, world: THREE.Vector3): number | null {
  const l = surface.worldToLocal(world.clone()); // the surface lies flat: local y = −z
  const x = l.x;
  const z = -l.y;
  const col = Math.round(x / BB_PITCH + (BB_COLS - 1) / 2);
  if (col < 0 || col >= BB_COLS || Math.abs(x - bbColX(col)) > 0.3) return null;
  let best = 0;
  BB_ROWS.forEach((r, i) => {
    if (Math.abs(r.z - z) < Math.abs(BB_ROWS[best].z - z)) best = i;
  });
  if (Math.abs(BB_ROWS[best].z - z) > 0.3) return null;
  return best * BB_COLS + col;
}

function Breadboard3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("breadboard")!.plate!.h;
  const holes = useRef<THREE.InstancedMesh | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const { invalidate } = useThree();
  const pendingHole = v.pending?.startsWith(`${part.id}:`) ? v.pending.slice(part.id.length + 1) : null;

  const paint = (mesh: THREE.InstancedMesh, hv: number | null) => {
    const strip = hv !== null ? stripOf(holeName(HOLES[hv].col, HOLES[hv].row)) : null;
    HOLES.forEach((ho, i) => {
      const name = holeName(ho.col, ho.row);
      const c = i === hv || name === pendingHole ? HOLE_HOVER : strip && stripOf(name) === strip ? HOLE_STRIP : HOLE_BASE;
      mesh.setColorAt(i, c);
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };
  const setupHoles = (mesh: THREE.InstancedMesh | null) => {
    holes.current = mesh;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    HOLES.forEach((ho, i) => mesh.setMatrixAt(i, m.makeTranslation(ho.x, y0 + 0.005, ho.z)));
    mesh.instanceMatrix.needsUpdate = true;
    paint(mesh, hover);
  };
  useEffect(() => {
    if (!holes.current) return;
    paint(holes.current, hover);
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hover, pendingHole, invalidate]);

  return (
    <Shell part={part} v={v} h={h}>
      {[
        { z: -4.45, c: "#e5484d" },
        { z: -3.3, c: "#3b82f6" },
        { z: 3.3, c: "#e5484d" },
        { z: 4.45, c: "#3b82f6" },
      ].map((l) => (
        <mesh key={l.z} position={[0, y0 + 0.004, l.z]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
          <planeGeometry args={[9.2, 0.08]} />
          <meshBasicMaterial color={l.c} />
        </mesh>
      ))}
      <mesh position={[0, y0 + 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <planeGeometry args={[9.8, 0.42]} />
        <meshStandardMaterial color="#d9dad6" roughness={0.9} />
      </mesh>
      <instancedMesh ref={setupHoles} args={[undefined, undefined, HOLES.length]} raycast={() => null} frustumCulled={false}>
        <boxGeometry args={[0.3, 0.02, 0.3]} />
        <meshStandardMaterial roughness={0.9} />
      </instancedMesh>
      {/* one invisible surface over the hole field: the pointer snaps to the nearest hole */}
      <mesh
        position={[0, y0 + 0.03, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        onPointerMove={(e) => {
          e.stopPropagation();
          const id = holeAt(e.object, e.point);
          if (id !== hover) setHover(id);
          setCursor(id !== null && !v.used?.has(holeName(HOLES[id].col, HOLES[id].row)) ? "crosshair" : "grab");
        }}
        onPointerOut={() => {
          setHover(null);
          setCursor("");
        }}
        onPointerDown={(e) => {
          e.stopPropagation();
          const id = holeAt(e.object, e.point);
          const name = id !== null ? holeName(HOLES[id].col, HOLES[id].row) : null;
          h.onPartDown(part, e, name ? () => h.onHole(part.id, name) : undefined);
        }}
      >
        <planeGeometry args={[BB_COLS * BB_PITCH + 0.2, 9.0]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </Shell>
  );
}

// ---- Board parts --------------------------------------------------------------------------------------------------------
export const LEAD = "#b9bec6";
const BANDS = ["#1b1b1b", "#7a4a24", "#d23b3b", "#f08a24", "#f2d22e", "#2f9e44", "#2f6fdf", "#8a4fd8", "#8b8f96", "#f4f4f4"];

/** colour bands of a resistor value: two digits and the multiplier */
function bandsOf(ohms: number): string[] {
  const exp = Math.max(0, Math.floor(Math.log10(ohms)) - 1);
  const two = Math.round(ohms / 10 ** exp);
  return [BANDS[Math.floor(two / 10) % 10], BANDS[two % 10], BANDS[exp] ?? BANDS[0]];
}

export function BoardFrame({ host, children }: { host: Part; children: React.ReactNode }) {
  return (
    <group position={[host.x, 0, host.z]} rotation={[0, (host.rot * Math.PI) / 2, 0]}>
      {children}
    </group>
  );
}

export function boardDownProps(part: Part, h: Handlers) {
  return {
    onPointerDown: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      h.onBoardPartDown(part, e);
    },
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      setCursor("grab");
    },
    onPointerOut: () => setCursor(""),
    onClick: (e: ThreeEvent<MouseEvent>) => e.stopPropagation(),
  };
}

function Resistor3D({ part, host, v, h }: { part: Part; host: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("breadboard")!.plate!.h;
  const legs = legHoles(part);
  if (legs.length < 2) return null;
  const x1 = bbColX(Math.min(legs[0].col, legs[1].col));
  const x2 = bbColX(Math.max(legs[0].col, legs[1].col));
  const z = rowZ(part.row!);
  const mid = (x1 + x2) / 2;
  const burnt = !!part.state.blown;
  const bands = bandsOf(Number(propOf(part, "ohms")));
  const emissive = v.selected ? ACCENT : "#000000";
  return (
    <BoardFrame host={host}>
      <group {...boardDownProps(part, h)}>
        <mesh castShadow position={[mid, y0 + 0.55, z]} rotation={[0, 0, Math.PI / 2]}>
          <capsuleGeometry args={[0.2, 0.95, 6, 16]} />
          <meshStandardMaterial color={burnt ? "#3b2a1e" : "#e6cf9f"} roughness={0.6} emissive={emissive} emissiveIntensity={v.selected ? 0.5 : 0} />
        </mesh>
        {!burnt &&
          [...bands, "#caa23f"].map((c, i) => (
            <mesh key={i} position={[mid - 0.36 + i * 0.2 + (i === 3 ? 0.14 : 0), y0 + 0.55, z]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.215, 0.215, 0.09, 16]} />
              <meshStandardMaterial color={c} roughness={0.5} metalness={i === 3 ? 0.7 : 0} />
            </mesh>
          ))}
        {[x1, x2].map((x) => (
          <mesh key={x} position={[x, y0 + 0.28, z]}>
            <cylinderGeometry args={[0.035, 0.035, 0.56, 6]} />
            <meshStandardMaterial color={LEAD} metalness={0.8} roughness={0.3} />
          </mesh>
        ))}
        <mesh position={[mid, y0 + 0.55, z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.035, 0.035, x2 - x1, 6]} />
          <meshStandardMaterial color={LEAD} metalness={0.8} roughness={0.3} />
        </mesh>
        {/* a little easier to grab (the body only: holes behind it stay clickable) */}
        <mesh position={[mid, y0 + 0.55, z]} rotation={[0, 0, Math.PI / 2]}>
          <capsuleGeometry args={[0.3, 1.0, 4, 10]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
    </BoardFrame>
  );
}

function Led3D({ part, host, v, h }: { part: Part; host: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("breadboard")!.plate!.h;
  const legs = legHoles(part);
  if (legs.length < 2) return null;
  const xa = bbColX(legs[0].col);
  const xk = bbColX(legs[1].col);
  const z = rowZ(part.row!);
  const mid = (xa + xk) / 2;
  const c = LED_COLORS[String(propOf(part, "color"))] ?? LED_COLORS.red;
  const burnt = !!part.state.blown;
  const g = burnt ? 0 : v.glow;
  const body = burnt ? "#3a1c1c" : c.color;
  const mat = (
    <meshStandardMaterial
      color={body}
      transparent
      opacity={0.85}
      emissive={v.selected && g < 0.05 ? ACCENT : c.glow}
      emissiveIntensity={v.selected && g < 0.05 ? 0.5 : 2.5 * g}
      roughness={0.15}
    />
  );
  return (
    <BoardFrame host={host}>
      <group position={[mid, 0, z]} {...boardDownProps(part, h)}>
        <mesh castShadow position={[0, y0 + 1.15, 0]}>
          <cylinderGeometry args={[0.27, 0.27, 0.5, 24]} />
          {mat}
        </mesh>
        <mesh castShadow position={[0, y0 + 1.4, 0]}>
          <sphereGeometry args={[0.27, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          {mat}
        </mesh>
        <mesh position={[0, y0 + 0.92, 0]}>
          <cylinderGeometry args={[0.31, 0.31, 0.06, 24]} />
          <meshStandardMaterial color={body} roughness={0.3} />
        </mesh>
        {/* long leg = anode, short leg = cathode */}
        <mesh position={[xa - mid, y0 + 0.45, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 0.9, 6]} />
          <meshStandardMaterial color={LEAD} metalness={0.8} roughness={0.3} />
        </mesh>
        <mesh position={[xk - mid, y0 + 0.45, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 0.9, 6]} />
          <meshStandardMaterial color={LEAD} metalness={0.8} roughness={0.3} />
        </mesh>
        <mesh position={[0, y0 + 1.25, 0]}>
          <cylinderGeometry args={[0.38, 0.38, 0.9, 12]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        <Glow glow={g} color={c.glow} size={3.2} y={y0 + 1.3} light={60} />
      </group>
    </BoardFrame>
  );
}

// ---- Shared bits for the 1AM modules ----------------------------------------------------------------------------------
export const METAL = { color: "#c7ccd4", metalness: 0.85, roughness: 0.25 } as const;
const BRASS = { color: "#d0a24c", metalness: 0.8, roughness: 0.3 } as const;

/** a crocodile clip on a post, its jaws pointing to the middle of the plate (side −1 = left, +1 = right) */
function Clip({ x, y0, side, color }: { x: number; y0: number; side: -1 | 1; color: string }) {
  return (
    <group position={[x, y0, -0.6]}>
      <mesh castShadow position={[0, 0.75, 0]}>
        <cylinderGeometry args={[0.18, 0.22, 1.5, 12]} />
        <meshStandardMaterial {...METAL} />
      </mesh>
      <group position={[-side * 0.45, 1.65, 0]}>
        <mesh castShadow rotation={[0, 0, side * 0.12]}>
          <boxGeometry args={[1.3, 0.22, 0.5]} />
          <meshStandardMaterial color={color} roughness={0.5} />
        </mesh>
        <mesh castShadow position={[0, -0.32, 0]} rotation={[0, 0, -side * 0.12]}>
          <boxGeometry args={[1.3, 0.22, 0.5]} />
          <meshStandardMaterial color={color} roughness={0.5} />
        </mesh>
      </group>
    </group>
  );
}

/** a lever you click (switches, breakers): toggles without dragging the part */
export function toggleProps(part: Part, h: Handlers) {
  return {
    onPointerDown: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      h.onPartDown(part, e, () => h.onToggleSwitch(part.id));
    },
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      setCursor("pointer");
    },
    onPointerOut: () => setCursor(""),
  };
}

/** eases a group's rotation towards a target (switch blades and levers) */
export function useEase(target: number, axis: "x" | "y" | "z") {
  const ref = useRef<THREE.Group>(null);
  const { invalidate } = useThree();
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const d = target - g.rotation[axis];
    if (Math.abs(d) > 0.002) {
      g.rotation[axis] += d * Math.min(1, dt * 14);
      invalidate();
    } else g.rotation[axis] = target;
  });
  return ref;
}

/** a battery body that pulses red while short-circuited */
function useShortPulse(shorted: boolean) {
  const body = useRef<THREE.MeshStandardMaterial>(null);
  const { invalidate } = useThree();
  useFrame(({ clock }) => {
    if (!body.current) return;
    body.current.emissiveIntensity = shorted ? 0.35 + 0.3 * Math.sin(clock.elapsedTime * 8) : 0;
    if (shorted) invalidate();
  });
  return body;
}

// ---- Battery 9 V -----------------------------------------------------------------------------------------------------
function Battery9_3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("battery9")!.plate!.h;
  const tex = useMemo(() => labelTexture("9 V", "#ffffff", 800), []);
  const body = useShortPulse(v.shorted);
  return (
    <Shell part={part} v={v} h={h}>
      <RoundedBox args={[4.6, 4.8, 2.6]} radius={0.35} smoothness={4} position={[0, y0 + 2.4, -1.2]} castShadow receiveShadow>
        <meshStandardMaterial ref={body} color="#2f3b59" emissive="#ff2a00" emissiveIntensity={0} roughness={0.45} />
      </RoundedBox>
      <RoundedBox args={[4.7, 1.0, 2.7]} radius={0.25} smoothness={3} position={[0, y0 + 4.3, -1.2]} castShadow>
        <meshStandardMaterial color="#c9874a" metalness={0.5} roughness={0.35} />
      </RoundedBox>
      <mesh position={[0, y0 + 2.2, -1.2 + 1.31]}>
        <planeGeometry args={[3.4, 1.7]} />
        <meshBasicMaterial map={tex} transparent toneMapped={false} />
      </mesh>
      <mesh castShadow position={[1.0, y0 + 5.0, -1.2]}>
        <cylinderGeometry args={[0.45, 0.45, 0.45, 20]} />
        <meshStandardMaterial {...METAL} />
      </mesh>
      <mesh castShadow position={[-1.0, y0 + 5.0, -1.2]}>
        <cylinderGeometry args={[0.55, 0.55, 0.45, 6]} />
        <meshStandardMaterial {...METAL} />
      </mesh>
      <FlatLabel text="+" x={2.6} z={1.0} y={y0} w={2} color="#e5484d" />
      <FlatLabel text="−" x={-2.6} z={1.0} y={y0} w={2} />
      <FlatLabel text={part.label} x={0} z={3.0} y={y0} w={2.6} color="#55607a" />
    </Shell>
  );
}

// ---- Motor with a fan ------------------------------------------------------------------------------------------------
function Motor3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("motor")!.plate!.h;
  const fan = useRef<THREE.Group>(null);
  const { invalidate } = useThree();
  const speed = v.speed ?? 0;
  useFrame((_, dt) => {
    if (!fan.current || !speed) return;
    fan.current.rotation.x += speed * dt * 28;
    invalidate();
  });
  return (
    <Shell part={part} v={v} h={h}>
      <group position={[-0.8, y0, -0.9]}>
        <RoundedBox args={[3.2, 0.5, 2.4]} radius={0.15} smoothness={2} position={[0, 0.25, 0]} castShadow>
          <meshStandardMaterial color="#3a3f4b" roughness={0.6} />
        </RoundedBox>
        <mesh castShadow position={[0, 1.75, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[1.25, 1.25, 3.2, 28]} />
          <meshStandardMaterial {...METAL} />
        </mesh>
        <mesh castShadow position={[-1.7, 1.75, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[1.0, 1.1, 0.3, 24]} />
          <meshStandardMaterial color="#e5484d" roughness={0.45} />
        </mesh>
        <mesh castShadow position={[2.2, 1.75, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.1, 0.1, 1.2, 10]} />
          <meshStandardMaterial {...METAL} />
        </mesh>
        <group ref={fan} position={[2.75, 1.75, 0]}>
          <mesh castShadow rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.32, 0.32, 0.35, 16]} />
            <meshStandardMaterial color="#5b8def" roughness={0.4} />
          </mesh>
          {[0, 1, 2].map((k) => (
            <mesh key={k} castShadow rotation={[(k * 2 * Math.PI) / 3, 0, 0]}>
              <boxGeometry args={[0.12, 2.6, 0.7]} />
              <meshStandardMaterial color="#5b8def" roughness={0.4} transparent opacity={speed ? 0.75 : 1} />
            </mesh>
          ))}
        </group>
      </group>
      <FlatLabel text={part.label} x={0} z={3.0} y={y0} w={2.6} color="#55607a" />
    </Shell>
  );
}

// ---- LED module (protective resistor inside) -------------------------------------------------------------------------
function LedModule3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("ledModule")!.plate!.h;
  const c = LED_COLORS[String(propOf(part, "color"))] ?? LED_COLORS.red;
  const g = part.state.blown ? 0 : v.glow;
  const body = part.state.blown ? "#3a1c1c" : c.color;
  const mat = <meshStandardMaterial color={body} transparent opacity={0.85} emissive={c.glow} emissiveIntensity={2.5 * g} roughness={0.15} />;
  return (
    <Shell part={part} v={v} h={h}>
      <group position={[0, y0, -0.9]}>
        <mesh castShadow position={[0, 0.5, 0]}>
          <cylinderGeometry args={[0.9, 1.0, 1.0, 24]} />
          <meshStandardMaterial color="#3a3f4b" roughness={0.55} />
        </mesh>
        <mesh castShadow position={[0, 1.6, 0]}>
          <cylinderGeometry args={[0.62, 0.62, 1.2, 28]} />
          {mat}
        </mesh>
        <mesh castShadow position={[0, 2.2, 0]}>
          <sphereGeometry args={[0.62, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
          {mat}
        </mesh>
        <mesh position={[0, 1.04, 0]}>
          <cylinderGeometry args={[0.72, 0.72, 0.1, 28]} />
          <meshStandardMaterial color={body} roughness={0.3} />
        </mesh>
        <Glow glow={g} color={c.glow} size={5} y={2.0} light={180} />
      </group>
      <FlatLabel text="+" x={-2.6} z={1.0} y={y0} w={2} color="#e5484d" />
      <FlatLabel text="−" x={2.6} z={1.0} y={y0} w={2} />
      <FlatLabel text={part.label} x={0} z={3.0} y={y0} w={2.6} color="#55607a" />
    </Shell>
  );
}

// ---- Two-way switch ----------------------------------------------------------------------------------------------------
function TwoWay3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("twoway")!.plate!.h;
  // the blade turns about the common post towards contact 1 (back) or 2 (front)
  const target = part.state.closed ? -0.32 : 0.32;
  const blade = useEase(target, "y");
  return (
    <Shell part={part} v={v} h={h}>
      <group position={[0, y0, -0.9]}>
        <RoundedBox args={[6.2, 0.6, 2.8]} radius={0.2} smoothness={3} position={[0, 0.3, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#2f343d" roughness={0.6} />
        </RoundedBox>
        <mesh castShadow position={[-2.4, 1.0, 0]}>
          <cylinderGeometry args={[0.35, 0.35, 0.9, 16]} />
          <meshStandardMaterial {...BRASS} />
        </mesh>
        {[-0.85, 0.85].map((z) => (
          <mesh key={z} castShadow position={[2.3, 0.95, z]}>
            <boxGeometry args={[0.5, 0.7, 0.35]} />
            <meshStandardMaterial {...BRASS} />
          </mesh>
        ))}
        <group ref={blade} position={[-2.4, 1.35, 0]} rotation={[0, target, 0]}>
          <mesh castShadow position={[2.4, 0, 0]}>
            <boxGeometry args={[4.9, 0.18, 0.4]} />
            <meshStandardMaterial color="#e3b75c" metalness={0.85} roughness={0.25} />
          </mesh>
          <mesh castShadow position={[1.2, 0.5, 0]}>
            <cylinderGeometry args={[0.3, 0.34, 0.9, 18]} />
            <meshStandardMaterial color="#e5484d" roughness={0.45} />
          </mesh>
          <mesh position={[2.4, 0.3, 0]} {...toggleProps(part, h)}>
            <boxGeometry args={[5.2, 1.6, 1.6]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>
      </group>
      <FlatLabel text="1" x={1.2} z={1.2} y={y0} w={1.6} color="#55607a" />
      <FlatLabel text="2" x={3.4} z={1.2} y={y0} w={1.6} color="#55607a" />
      <FlatLabel text={part.label} x={-1.0} z={3.4} y={y0} w={2.4} color="#3f6b52" />
    </Shell>
  );
}

// ---- Fuse --------------------------------------------------------------------------------------------------------------
function Fuse3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("fuse")!.plate!.h;
  const blown = !!part.state.blown;
  return (
    <Shell part={part} v={v} h={h}>
      <group position={[0, y0, -0.9]}>
        <RoundedBox args={[5.4, 0.5, 1.8]} radius={0.15} smoothness={2} position={[0, 0.25, 0]} castShadow>
          <meshStandardMaterial color="#3a3f4b" roughness={0.6} />
        </RoundedBox>
        {[-1.9, 1.9].map((x) => (
          <mesh key={x} castShadow position={[x, 1.0, 0]}>
            <boxGeometry args={[0.35, 1.1, 0.9]} />
            <meshStandardMaterial {...METAL} />
          </mesh>
        ))}
        <mesh castShadow position={[0, 1.4, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.42, 0.42, 3.4, 24]} />
          <meshStandardMaterial color={blown ? "#9a9ca3" : "#ffffff"} transparent opacity={blown ? 0.6 : 0.3} roughness={0.05} depthWrite={false} />
        </mesh>
        {[-1.7, 1.7].map((x) => (
          <mesh key={x} castShadow position={[x, 1.4, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.45, 0.45, 0.5, 24]} />
            <meshStandardMaterial {...METAL} />
          </mesh>
        ))}
        {blown ? (
          <>
            <mesh position={[-0.7, 1.4, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.03, 0.03, 1.1, 6]} />
              <meshStandardMaterial color="#5a4a3a" />
            </mesh>
            <mesh position={[0.15, 1.4, 0]}>
              <sphereGeometry args={[0.3, 12, 8]} />
              <meshStandardMaterial color="#2a2522" transparent opacity={0.55} />
            </mesh>
          </>
        ) : (
          <mesh position={[0, 1.4, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.03, 0.03, 2.9, 6]} />
            <meshStandardMaterial color="#b9bec6" metalness={0.8} roughness={0.3} />
          </mesh>
        )}
      </group>
      <FlatLabel text={part.label} x={-1.3} z={3.0} y={y0} w={2.6} color="#55607a" />
      <FlatLabel text={`${propOf(part, "amps")} A`} x={1.4} z={3.0} y={y0} w={2.6} color="#8a7d63" />
    </Shell>
  );
}

// ---- Circuit breaker ---------------------------------------------------------------------------------------------------
function Breaker3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("breaker")!.plate!.h;
  const on = !!part.state.closed;
  const target = on ? -0.5 : 0.5;
  const lever = useEase(target, "x");
  return (
    <Shell part={part} v={v} h={h}>
      <group position={[0, y0, -1.0]}>
        <RoundedBox args={[2.4, 4.2, 3.0]} radius={0.25} smoothness={3} position={[0, 2.1, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#f2f3f5" roughness={0.55} />
        </RoundedBox>
        <mesh position={[0, 2.9, 1.51]}>
          <planeGeometry args={[1.6, 0.5]} />
          <meshBasicMaterial color={on ? "#2fae5a" : "#e5484d"} />
        </mesh>
        <group ref={lever} position={[0, 4.2, 0.2]} rotation={[target, 0, 0]}>
          <mesh castShadow position={[0, 0.6, 0]}>
            <boxGeometry args={[0.9, 1.2, 0.45]} />
            <meshStandardMaterial color="#3a3f4b" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.6, 0]} {...toggleProps(part, h)}>
            <boxGeometry args={[1.8, 2.0, 1.4]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>
      </group>
      <FlatLabel text={part.label} x={-1.3} z={3.0} y={y0} w={2.6} color="#55607a" />
      <FlatLabel text={`${propOf(part, "amps")} A`} x={1.4} z={3.0} y={y0} w={2.6} color="#8a7d63" />
    </Shell>
  );
}

// ---- Material tester -----------------------------------------------------------------------------------------------------
function Sample({ material }: { material: string }) {
  switch (material) {
    case "copper":
      return (
        <mesh castShadow rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.07, 0.07, 3.6, 10]} />
          <meshStandardMaterial color="#c8743c" metalness={0.8} roughness={0.3} />
        </mesh>
      );
    case "aluminium":
      return (
        <mesh castShadow rotation={[0.2, 0, 0.05]}>
          <boxGeometry args={[3.4, 0.05, 1.0]} />
          <meshStandardMaterial color="#d7dbe0" metalness={0.9} roughness={0.35} />
        </mesh>
      );
    case "iron":
      return (
        <group rotation={[0, 0, Math.PI / 2]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.1, 0.1, 3.4, 10]} />
            <meshStandardMaterial color="#8d939b" metalness={0.8} roughness={0.4} />
          </mesh>
          <mesh castShadow position={[0, 1.7, 0]}>
            <cylinderGeometry args={[0.28, 0.28, 0.08, 16]} />
            <meshStandardMaterial color="#8d939b" metalness={0.8} roughness={0.4} />
          </mesh>
        </group>
      );
    case "coin":
      return (
        <group>
          <mesh castShadow rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.06, 0.06, 3.2, 8]} />
            <meshStandardMaterial color="#b9bec6" metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh castShadow rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.8, 0.8, 0.12, 28]} />
            <meshStandardMaterial color="#d8b45a" metalness={0.85} roughness={0.3} />
          </mesh>
        </group>
      );
    case "graphite":
      return (
        <mesh castShadow rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.09, 0.09, 3.4, 8]} />
          <meshStandardMaterial color="#3a3c40" metalness={0.4} roughness={0.5} />
        </mesh>
      );
    case "plastic":
      return (
        <mesh castShadow>
          <boxGeometry args={[3.4, 0.12, 0.7]} />
          <meshStandardMaterial color="#e86a6a" roughness={0.35} />
        </mesh>
      );
    case "wood":
      return (
        <mesh castShadow>
          <boxGeometry args={[3.4, 0.25, 0.5]} />
          <meshStandardMaterial color="#c49a63" roughness={0.8} />
        </mesh>
      );
    case "glass":
      return (
        <mesh castShadow rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.16, 0.16, 3.4, 16]} />
          <meshStandardMaterial color="#e6f2f6" transparent opacity={0.45} roughness={0.05} />
        </mesh>
      );
    case "rubber":
      return (
        <mesh castShadow>
          <boxGeometry args={[3.0, 0.5, 0.8]} />
          <meshStandardMaterial color="#f29bb0" roughness={0.8} />
        </mesh>
      );
    case "saltwater":
    case "water":
      // a small beaker with both clips dipping in
      return (
        <group position={[0, -0.6, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[1.3, 1.2, 2.2, 28, 1, true]} />
            <meshStandardMaterial color="#e6f2f6" transparent opacity={0.35} roughness={0.05} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, -0.25, 0]}>
            <cylinderGeometry args={[1.22, 1.18, 1.6, 28]} />
            <meshStandardMaterial color={material === "saltwater" ? "#bfe0ef" : "#d8eef7"} transparent opacity={0.65} roughness={0.1} />
          </mesh>
        </group>
      );
    default:
      return (
        <mesh castShadow rotation={[0.15, 0, 0]}>
          <boxGeometry args={[3.4, 0.02, 1.2]} />
          <meshStandardMaterial color="#fbfbf8" roughness={0.9} />
        </mesh>
      );
  }
}

function Tester3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("tester")!.plate!.h;
  const material = String(propOf(part, "material"));
  return (
    <Shell part={part} v={v} h={h}>
      <Clip x={-2.4} y0={y0} side={-1} color="#2b2d31" />
      <Clip x={2.4} y0={y0} side={1} color="#2b2d31" />
      <group position={[0, y0 + 1.5, -0.6]}>
        <Sample material={material} />
      </group>
      <FlatLabel text={part.label} x={-3.2} z={-3.0} y={y0} w={2.2} color="#55607a" />
      <FlatLabel text={L(MATERIALS[material]?.label ?? "")} x={0} z={3.2} y={y0} w={3.4} color="#8a93a6" />
    </Shell>
  );
}

// ---- Steel wool ------------------------------------------------------------------------------------------------------------
const STRANDS = Array.from({ length: 7 }, (_, i) => ({ rot: [i * 0.9, i * 1.7, i * 0.4] as [number, number, number], s: 0.9 + (i % 3) * 0.15, p: 2 + (i % 3) }));

function SteelWool3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("steelwool")!.plate!.h;
  const burnt = !!part.state.blown;
  const g = burnt ? 0 : v.glow;
  const sparks = useRef<THREE.Group>(null);
  const { invalidate } = useThree();
  const tex = useMemo(() => glowTexture(), []);
  useFrame(({ clock }) => {
    const s = sparks.current;
    if (!s) return;
    s.visible = g > 0.3;
    if (!s.visible) return;
    const t = clock.elapsedTime;
    s.children.forEach((c, i) => {
      const k = (t * (2 + (i % 3)) + i * 0.37) % 1;
      c.position.set(Math.sin(i * 12.9) * 1.2, 0.2 + k * 2.2, Math.cos(i * 7.3) * 0.5);
      c.scale.setScalar(0.35 * (1 - k) * g);
    });
    invalidate();
  });
  const color = burnt ? "#1e1c1b" : "#9aa0a8";
  return (
    <Shell part={part} v={v} h={h}>
      <Clip x={-2.6} y0={y0} side={-1} color="#2b2d31" />
      <Clip x={2.6} y0={y0} side={1} color="#2b2d31" />
      <group position={[0, y0 + 1.5, -0.6]} scale={burnt ? 0.75 : 1}>
        {STRANDS.map((st, i) => (
          <mesh key={i} rotation={st.rot} scale={[1.6 * st.s, st.s, st.s]} castShadow>
            <torusKnotGeometry args={[0.55, 0.035, 64, 5, st.p, 3]} />
            <meshStandardMaterial color={color} metalness={0.6} roughness={0.5} emissive="#ff7a1a" emissiveIntensity={4 * g} toneMapped={g < 0.05} />
          </mesh>
        ))}
        <Glow glow={g} color="#ff8a2a" size={6} y={0} light={300} />
        <group ref={sparks}>
          {Array.from({ length: 10 }, (_, i) => (
            <sprite key={i} raycast={() => null}>
              <spriteMaterial map={tex} color="#ffb347" transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
            </sprite>
          ))}
        </group>
      </group>
      <FlatLabel text={part.label} x={0} z={3.2} y={y0} w={2.6} color="#55607a" />
    </Shell>
  );
}

export function Part3D({ part, parts, v, h }: { part: Part; parts: Part[]; v: Visual; h: Handlers }) {
  const host = part.host ? parts.find((p) => p.id === part.host) : undefined;
  switch (part.kind) {
    case "battery":
      return <Battery3D part={part} v={v} h={h} />;
    case "lamp":
      return <Lamp3D part={part} v={v} h={h} />;
    case "switch":
      return <Switch3D part={part} v={v} h={h} />;
    case "breadboard":
      return <Breadboard3D part={part} v={v} h={h} />;
    case "battery9":
      return <Battery9_3D part={part} v={v} h={h} />;
    case "motor":
      return <Motor3D part={part} v={v} h={h} />;
    case "ledModule":
      return <LedModule3D part={part} v={v} h={h} />;
    case "twoway":
      return <TwoWay3D part={part} v={v} h={h} />;
    case "fuse":
      return <Fuse3D part={part} v={v} h={h} />;
    case "breaker":
      return <Breaker3D part={part} v={v} h={h} />;
    case "tester":
      return <Tester3D part={part} v={v} h={h} />;
    case "steelwool":
      return <SteelWool3D part={part} v={v} h={h} />;
    case "supply":
      return <Supply3D part={part} v={v} h={h} />;
    case "multimeter":
      return <Multimeter3D part={part} v={v} h={h} />;
    case "ammeter":
      return <Analog3D part={part} v={v} h={h} unit="A" />;
    case "voltmeter":
      return <Analog3D part={part} v={v} h={h} unit="V" />;
    case "resistorModule":
      return <ResistorModule3D part={part} v={v} h={h} />;
    case "rheostat":
      return <Rheostat3D part={part} v={v} h={h} />;
    case "barMagnet":
      return <BarMagnet3D part={part} v={v} h={h} />;
    case "uMagnet":
      return <UMagnet3D part={part} v={v} h={h} />;
    case "compass":
      return <Compass3D part={part} v={v} h={h} />;
    case "filings":
      return <Filings3D part={part} v={v} h={h} />;
    case "objects":
      return <Objects3D part={part} v={v} h={h} />;
    case "oersted":
      return <Oersted3D part={part} v={v} h={h} />;
    case "coil":
      return <Coil3D part={part} v={v} h={h} />;
    case "teslameter":
      return <Teslameter3D part={part} v={v} h={h} />;
    case "laplace":
      return <Laplace3D part={part} v={v} h={h} />;
    case "speaker":
      return <Speaker3D part={part} v={v} h={h} />;
    case "acSupply":
      return <AcSupply3D part={part} v={v} h={h} />;
    case "calorimeter":
      return <Calorimeter3D part={part} v={v} h={h} />;
    case "capacitor":
      return <Capacitor3D part={part} v={v} h={h} />;
    case "inductor":
      return <Inductor3D part={part} v={v} h={h} />;
    case "gbf":
      return <Gbf3D part={part} v={v} h={h} />;
    case "negR":
      return <NegR3D part={part} v={v} h={h} />;
    case "hoist":
      return <Hoist3D part={part} v={v} h={h} />;
    case "alternator":
      return <Alternator3D part={part} v={v} h={h} />;
    case "oscilloscope":
      return <Oscilloscope3D part={part} v={v} h={h} />;
    case "rod":
      return <Rod3D part={part} parts={parts} v={v} h={h} />;
    case "electroscope":
      return <Electroscope3D part={part} parts={parts} v={v} h={h} />;
    case "paperBits":
      return <PaperBits3D part={part} parts={parts} v={v} h={h} />;
    case "resistor":
      return host ? <Resistor3D part={part} host={host} v={v} h={h} /> : null;
    case "led":
      return host ? <Led3D part={part} host={host} v={v} h={h} /> : null;
    case "bbDiode":
      return host ? <BbDiode3D part={part} host={host} v={v} h={h} /> : null;
    case "bbCapacitor":
      return host ? <BbCapacitor3D part={part} host={host} v={v} h={h} /> : null;
    case "bbButton":
      return host ? <BbButton3D part={part} host={host} v={v} h={h} /> : null;
    case "potentiometer":
      return host ? <Potentiometer3D part={part} host={host} v={v} h={h} /> : null;
    case "cell":
      return <Cell3D part={part} v={v} h={h} />;
    case "button":
      return <Button3D part={part} v={v} h={h} />;
    case "buzzer":
      return <Buzzer3D part={part} v={v} h={h} />;
    case "diode":
      return <Diode3D part={part} v={v} h={h} />;
    case "microphone":
      return <Microphone3D part={part} v={v} h={h} />;
    case "frame":
      return <Frame3D part={part} v={v} h={h} />;
    case "pithBall":
      return <PithBall3D part={part} parts={parts} v={v} h={h} />;
    default:
      return null;
  }
}
