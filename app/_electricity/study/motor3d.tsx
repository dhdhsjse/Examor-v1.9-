"use client";
// Electricity Lab, study of parts: the DC motor in 3D — the school model (a U magnet, a coil turning between its poles,
// a split-ring commutator and two brushes; while it runs, the Laplace forces on the coil's sides) and a small motor of
// the 130 kind (steel can, two arc magnets, a three-pole rotor, commutator, brushes in a plastic end cap, a fan). The
// rotor turns with the motor's speed, slowed down for the eye.

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { S } from "../strings";
import { labelTexture } from "../view3d/textures";
import { Electrons, useCircuitOn } from "./charges3d";
import { FIELD } from "./field3d";
import { AXIS_ROT, arcGeometry, ringProfile } from "./geometry";
import { type MotorState, motorStore } from "./p5";
import { Block, type Look, Mat, Piece, TIN, Turned, Wire } from "./pieces";

type V3 = [number, number, number];
const P = () => S.study.motor.pieces;

const WOOD: Look = { color: "#d9b98a", rough: 0.8 };
const IRON: Look = { color: "#8d939b", metal: 0.5, rough: 0.45 };
const COPPER: Look = { color: "#c87533", metal: 0.55, rough: 0.35 };
const CARBON: Look = { color: "#2b2d31", rough: 0.7 };
const STEEL: Look = { color: "#b7bcc4", metal: 0.55, rough: 0.35 };
const FERRITE: Look = { color: "#4a4d52", rough: 0.75 };
const PLASTIC: Look = { color: "#e9e6df", rough: 0.6 };

export function motorFrame(st: MotorState, view: string): { center: V3; radius: number } {
  const out = view === "exploded";
  if (st.model === "demo") return out ? { center: [0, 4.4, 0.5], radius: 8.4 } : { center: [0, 3.4, 0.5], radius: 6.4 };
  return out ? { center: [0, 3, 0], radius: 6.4 } : { center: [-0.2, 3, 0], radius: 4.4 };
}

export function Motor3D({ st }: { st: MotorState }) {
  return st.model === "demo" ? <Demo /> : <Toy />;
}

/** a part of the rotor: turned by the motor's angle about the axis, every frame */
function Rotor({ axis, at, children }: { axis: "x" | "z"; at: V3; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    const a = motorStore.get().angle;
    if (axis === "z") g.rotation.z = a;
    else g.rotation.x = a;
  });
  return (
    <group position={at}>
      <group ref={ref}>{children}</group>
    </group>
  );
}

function Print({ text, position, size, color = "#ffffff" }: { text: string; position: V3; size: [number, number]; color?: string }) {
  const tex = useMemo(() => labelTexture(text, color, 800, 256, 256), [text, color]);
  return (
    <mesh position={position}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} depthWrite={false} />
    </mesh>
  );
}

/** straight field lines from one pole to the other (permanent magnet), with arrows */
function StraightField({ from, to, spots }: { from: V3; to: V3; spots: [number, number][] }) {
  const on = useCircuitOn();
  const geo = useMemo(() => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const dir = b.clone().sub(a);
    const len = dir.length();
    dir.normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    // the two other directions, for the grid of lines
    const u = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const w = dir.clone().cross(u).normalize();
    return spots.map(([s, t]) => ({ at: mid.clone().addScaledVector(u, s).addScaledVector(w, t), q, len }));
  }, [from, to, spots]);
  if (!on) return null;
  return (
    <group>
      {geo.map((g, k) => (
        <group key={k} position={g.at} quaternion={g.q}>
          <mesh>
            <cylinderGeometry args={[0.03, 0.03, g.len, 6]} />
            <meshBasicMaterial color={FIELD} transparent opacity={0.6} depthWrite={false} />
          </mesh>
          <mesh position={[0, g.len * 0.18, 0]}>
            <coneGeometry args={[0.11, 0.3, 10]} />
            <meshBasicMaterial color={FIELD} transparent opacity={0.8} depthWrite={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

// ---- the school model --------------------------------------------------------------------------------------------------
const D = { yc: 4.2, side: 1.5, zb: -1.8, zf: 2.0, zc: 2.6 };
/** the coil's path: from the commutator's half on +x, along the +x side to the back, across, back along the −x side */
const LOOP: V3[] = [
  [0.3, 0, D.zc - 0.2],
  [D.side, 0, D.zf],
  [D.side, 0, D.zb],
  [-D.side, 0, D.zb],
  [-D.side, 0, D.zf],
  [-0.3, 0, D.zc - 0.2],
];

/** the Laplace forces on the coil's two sides: up on the side at x > 0, down on the other (current +z there, B along +x) */
function Forces() {
  const on = useCircuitOn();
  const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame(() => {
    const { angle, i } = motorStore.get();
    // the arrows grow with the current, and stay readable at the small current of a free-running motor
    const k = Math.abs(i) < 1e-3 ? 0 : Math.min(1.6, 0.35 + 1.25 * Math.sqrt(Math.abs(i) / 3));
    [0, 1].forEach((n) => {
      const g = refs.current[n];
      if (!g) return;
      const a = angle + n * Math.PI;
      const x = D.side * Math.cos(a);
      const y = D.side * Math.sin(a);
      g.position.set(x, D.yc + y, 0);
      g.visible = k > 0.02;
      g.scale.set(1, Math.max(0.01, k), 1);
      g.rotation.z = x >= 0 ? 0 : Math.PI;
    });
  });
  if (!on) return null;
  return (
    <group>
      {[0, 1].map((n) => (
        <group key={n} ref={(g) => void (refs.current[n] = g)}>
          <mesh position={[0, 0.6, 0]}>
            <cylinderGeometry args={[0.06, 0.06, 1.2, 8]} />
            <meshBasicMaterial color="#34c759" />
          </mesh>
          <mesh position={[0, 1.35, 0]}>
            <coneGeometry args={[0.18, 0.4, 12]} />
            <meshBasicMaterial color="#34c759" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Demo() {
  const { yc } = D;
  const lead = (s: number): V3[] => [
    [s * 0.66, yc, D.zc + 0.3],
    [s * 1.0, yc - 1.2, D.zc + 0.4],
    [s * 1.4, 0.75, 3.0],
  ];
  return (
    <group>
      <Piece offset={[0, -1.2, 0]} label={{ text: P().base, at: [-4.2, 0.5, 2.4], to: [-1.2, -1.2, 0.6] }}>
        <Block size={[9.2, 0.5, 7]} look={WOOD} />
        {[-1, 1].map((s) => (
          <Turned
            key={s}
            profile={ringProfile(0, 0.22, 0.5, 0.95)}
            look={{ color: s < 0 ? "#e5484d" : "#2b2d31", rough: 0.45 }}
            position={[s * 1.4, 0, 3.0]}
            whole
          />
        ))}
      </Piece>
      {/* the U magnet: its two arms are the poles */}
      <Piece
        offset={[0, -0.6, -2.4]}
        label={[
          { text: P().north, at: [-2.9, 5.6, 1.5], to: [-1.6, 1.2, 0.4] },
          { text: P().south, at: [2.9, 5.6, 1.5], to: [1.6, 1.2, 0.4] },
        ]}
      >
        <Block size={[7.2, 0.9, 3]} look={IRON} position={[0, 0.5, 0]} />
        <Block size={[1.4, 4.6, 3]} look={{ color: "#e5484d", rough: 0.45 }} position={[-2.9, 1.4, 0]} />
        <Block size={[1.4, 4.6, 3]} look={{ color: "#0a84ff", rough: 0.45 }} position={[2.9, 1.4, 0]} />
        <Print text="N" position={[-2.9, 5.0, 1.51]} size={[0.9, 0.9]} />
        <Print text="S" position={[2.9, 5.0, 1.51]} size={[0.9, 0.9]} />
      </Piece>
      {/* bearings holding the axle */}
      <Piece offset={[0, -1.2, 0]}>
        {[-2.9].map((z) => (
          <Block key={z} size={[0.5, yc - 0.3, 0.4]} look={WOOD} position={[0, 0.5, z]} whole />
        ))}
      </Piece>
      <Piece
        offset={[0, 3.6, 0]}
        label={[
          { text: P().coil, at: [-D.side, yc, -0.6], to: [-2.4, 1.6, 0.4] },
          { text: P().commutator, at: [0.2, yc + 0.4, D.zc + 0.3], to: [1.8, 1.8, 1.0] },
          { text: P().axle, at: [0, yc + 0.12, -3.2], to: [1.2, 1.4, -0.4] },
        ]}
      >
        <Rotor axis="z" at={[0, yc, 0]}>
          <Turned axis="z" profile={ringProfile(0, 0.12, -3.3, 3.6)} look={IRON} whole />
          {[-0.1, 0, 0.1].map((dy) => (
            <Wire key={dy} points={LOOP.map(([x, y, z]) => [x, y + dy, z] as V3)} look={COPPER} r={0.07} />
          ))}
          {/* the split ring: two halves, the gaps on the coil's ±y */}
          {[Math.PI / 2, (3 * Math.PI) / 2].map((c) => (
            <mesh key={c} geometry={arcGeometry(ringProfile(0.28, 0.45, D.zc, D.zc + 0.6), c - 1.4, 2.8)} rotation={AXIS_ROT.z}>
              <Mat {...COPPER} />
            </mesh>
          ))}
          <Electrons points={LOOP} side="+" drift={loopAcc} spacing={0.45} size={0.26} />
        </Rotor>
      </Piece>
      <Piece offset={[0, 0, 2.2]} label={{ text: P().brush, at: [0.7, yc + 0.2, D.zc + 0.3], to: [2.0, 0.6, 0.8] }}>
        {[-1, 1].map((s) => (
          <group key={s}>
            <Block size={[0.5, 0.38, 0.45]} look={CARBON} position={[s * 0.7, yc - 0.19, D.zc + 0.3]} whole />
            <Wire points={lead(s)} look={TIN} r={0.05} />
            {/* electrons: out of the − terminal (right), back in at the + terminal (left) */}
            <Electrons points={lead(s)} side={s < 0 ? "+" : "-"} drift={leadAcc} />
          </group>
        ))}
      </Piece>
      <Piece hidden={["exploded"]}>
        <StraightField
          from={[-2.2, yc, 0]}
          to={[2.2, yc, 0]}
          spots={[
            [-1.1, -0.9],
            [-1.1, 0.9],
            [0, -0.9],
            [0, 0.9],
            [1.1, -0.9],
            [1.1, 0.9],
          ]}
        />
        <Forces />
      </Piece>
    </group>
  );
}

/** the electrons' progress along the leads (one way) and round the coil (the way the commutator sends them) */
const leadAcc = () => motorStore.get().drift;
let loopTotal = 0;
let lastDrift = 0;
function loopAcc() {
  const s = motorStore.get();
  const d = s.drift - lastDrift;
  lastDrift = s.drift;
  // the half of the commutator on +x is the coil's exit while cos θ > 0: electrons go along the path, else back
  loopTotal += d * (Math.cos(s.angle) >= 0 ? 1 : -1);
  return loopTotal;
}

// ---- the small motor (130 kind) ----------------------------------------------------------------------------------------
const T = { yc: 3, r: 1.25, x0: -1.6, x1: 1.4 };

function Toy() {
  const on = useCircuitOn();
  const { yc, r, x0, x1 } = T;
  const pos: V3 = [0, yc, 0];
  const lead = (s: number): V3[] => [
    [x1 + 0.75, yc + s * 0.8, 0],
    [x1 + 1.6, yc + s * 0.8, 0],
    [x1 + 1.9, yc + s * 1.6, 0],
  ];
  return (
    <group>
      <Piece
        offset={[-3.6, 0, 0]}
        shell
        label={[
          { text: P().can, at: [x0 + 0.4, yc + r, 0.2], to: [-1.0, 1.6, 0.4] },
          { text: P().magnets, at: [-0.4, yc + 0.95, 0.4], to: [0.4, 2.2, 0.8] },
        ]}
      >
        <Turned
          axis="x"
          profile={[
            [0.15, x0 - 0.05],
            [r, x0 - 0.05],
            [r, x1],
            [r - 0.07, x1],
            [r - 0.07, x0 + 0.02],
            [0.15, x0 + 0.02],
          ]}
          look={STEEL}
          position={pos}
        />
        {[(3 * Math.PI) / 2, Math.PI / 2].map((c, k) => (
          <mesh key={c} geometry={arcGeometry(ringProfile(0.86, r - 0.08, x0 + 0.2, x1 - 0.3), c - 1.0, 2.0)} position={pos} rotation={AXIS_ROT.x}>
            <Mat {...FERRITE} color={k ? "#2a3f7a" : "#7a2a2a"} />
          </mesh>
        ))}
      </Piece>
      <Piece
        label={[
          { text: P().armature, at: [-0.4, yc + 0.6, 0.4], to: [-0.6, -2.4, 1.0] },
          { text: P().windings, at: [0.3, yc - 0.45, 0.4], to: [0.6, -2.2, 1.2] },
          { text: P().shaft, at: [-2.4, yc + 0.1, 0], to: [-0.8, 1.4, 0.4] },
          { text: P().fan, at: [-2.7, yc + 0.9, 0], to: [-1.2, 0.8, 0.4], views: ["outside", "cut", "exploded"] },
        ]}
      >
        <Rotor axis="x" at={pos}>
          <Turned axis="x" profile={ringProfile(0, 0.09, -2.9, x1 + 0.6)} look={STEEL} whole />
          {[0, 1, 2].map((k) => {
            const a = (k * 2 * Math.PI) / 3;
            return (
              <group key={k} rotation={[a, 0, 0]}>
                <mesh position={[-0.3, 0.45, 0]}>
                  <boxGeometry args={[1.6, 0.55, 0.3]} />
                  <Mat {...IRON} />
                </mesh>
                <mesh position={[-0.3, 0.78, 0]}>
                  <boxGeometry args={[1.6, 0.12, 0.95]} />
                  <Mat {...IRON} />
                </mesh>
                <mesh position={[-0.3, 0.42, 0]}>
                  <boxGeometry args={[1.25, 0.4, 0.55]} />
                  <Mat {...COPPER} />
                </mesh>
              </group>
            );
          })}
          {[0, 1, 2].map((k) => (
            <mesh
              key={k}
              geometry={arcGeometry(ringProfile(0.14, 0.26, x1 - 0.1, x1 + 0.35), (k * 2 * Math.PI) / 3 + 0.12, (2 * Math.PI) / 3 - 0.24)}
              rotation={AXIS_ROT.x}
            >
              <Mat {...COPPER} />
            </mesh>
          ))}
          {/* the fan on the shaft, to see it turn */}
          {[0, Math.PI].map((a) => (
            <group key={a} position={[-2.7, 0, 0]} rotation={[a, 0, 0]}>
              <mesh position={[0, 0.55, 0]} rotation={[0, 0.5, 0]}>
                <boxGeometry args={[0.08, 1.0, 0.45]} />
                <meshStandardMaterial color="#ff9f0a" roughness={0.5} />
              </mesh>
            </group>
          ))}
        </Rotor>
      </Piece>
      <Piece
        offset={[2.6, 0, 0]}
        label={[
          { text: P().endcap, at: [x1 + 0.4, yc + r * 0.8, 0.4], to: [1.2, 1.4, 0.4] },
          { text: P().brush, at: [x1 + 0.1, yc + 0.3, 0], to: [1.6, -1.6, 1.0], views: ["cut", "exploded"] },
        ]}
      >
        <Turned axis="x" profile={ringProfile(0.1, r, x1, x1 + 0.4)} look={PLASTIC} position={pos} />
        {[-1, 1].map((s) => (
          <group key={s}>
            <Block size={[0.5, 0.06, 0.25]} look={{ color: "#d4b25a", metal: 0.6, rough: 0.3 }} position={[x1 + 0.1, yc + s * 0.3 - 0.03, 0]} whole />
            <Block size={[0.12, 0.5, 0.3]} look={{ color: "#c9ccd1", metal: 0.6, rough: 0.3 }} position={[x1 + 0.6, yc + s * 0.8 - 0.25, 0]} whole />
            {on && <Wire points={lead(s)} look={{ color: s > 0 ? "#e5484d" : "#2b2d31", rough: 0.5 }} r={0.06} />}
            <Electrons points={lead(s)} side={s > 0 ? "+" : "-"} drift={leadAcc} />
          </group>
        ))}
      </Piece>
      <Piece hidden={["exploded"]}>
        <StraightField
          from={[-0.3, yc + 0.85, 0]}
          to={[-0.3, yc - 0.85, 0]}
          spots={[
            [-0.6, 0],
            [0, 0],
            [0.6, 0],
          ]}
        />
      </Piece>
    </group>
  );
}
