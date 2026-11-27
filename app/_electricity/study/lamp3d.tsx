"use client";
// Electricity Lab, study of parts: the lamp in 3D — a screw bulb (glass bulb full of argon, coiled tungsten filament on
// two support wires, glass stem, screw base, insulator and foot contact) and a halogen capsule (quartz, pinch seal, two
// pins). While the circuit is on, the filament glows with the colour of its temperature and lights what is round it.

import { useMemo } from "react";
import * as THREE from "three";
import { S } from "../strings";
import { glowTexture } from "../view3d/textures";
import { Electrons, useCircuitOn } from "./charges3d";
import { type LampState, dcFlow, glowOf, solveLamp } from "./dc";
import { type Profile, helixGeometry, helixPoints, ringProfile } from "./geometry";
import { Block, type Look, Mat, Piece, TIN, Turned, Wire, useStudyView } from "./pieces";

type V3 = [number, number, number];
const P = () => S.study.lamp.pieces;

const GLASS: Look = { color: "#e8f1fb", rough: 0.05, opacity: 0.22 };
const SOOT: Look = { color: "#8a8f98", rough: 0.3, opacity: 0.45 };
const STEM: Look = { color: "#e8f1fb", rough: 0.1, opacity: 0.45 };
const BRASS: Look = { color: "#cfc6b0", metal: 0.6, rough: 0.3 };
const BLACK_GLASS: Look = { color: "#1d1d1f", rough: 0.2 };
const TUNGSTEN = { color: "#6b6e73", metal: 0.4, rough: 0.4 };

export function lampFrame(st: LampState, view: string): { center: V3; radius: number } {
  const out = view === "exploded";
  if (st.model === "halogen") return out ? { center: [0, 3.2, 0], radius: 5.4 } : { center: [0, 2.6, 0], radius: 3.8 };
  return out ? { center: [0, 3.6, 0], radius: 7.2 } : { center: [0, 3.4, 0], radius: 4.8 };
}

/** the glass of the bulb: a neck, then a sphere, with its thickness */
function bulbProfile(): Profile {
  const cy = 4.6;
  const R = 2.0;
  const t = 0.06;
  const a0 = -1.0;
  const n = 18;
  const outer: [number, number][] = Array.from({ length: n + 1 }, (_, k) => {
    const a = a0 + ((Math.PI / 2 - a0) * k) / n;
    return [R * Math.cos(a), cy + R * Math.sin(a)];
  });
  const inner = outer
    .map(([r, y]) => [Math.max(0, r - t * Math.cos(Math.atan2(y - cy, r))), y - t * Math.sin(Math.atan2(y - cy, r))] as [number, number])
    .reverse();
  return [[0.76, 2.4], [0.82, 2.4], [0.85, 2.9], ...outer, [0, cy + R - t], ...inner.slice(1), [0.79, 2.9], [0.76, 2.4]];
}

/** the screw base: a thin metal shell with its thread */
function threadProfile(): Profile {
  const pts: [number, number][] = [[0.85, 0.7]];
  for (let y = 0.7, k = 0; y <= 2.5 + 1e-6; y += 0.15, k++) pts.push([k % 2 ? 1.06 : 0.95, y]);
  pts.push([0.85, 2.5], [0.85, 0.7]);
  return pts;
}

/** the light of the filament: a soft halo and a lamp lighting the scene */
function Light({ at, color, light }: { at: V3; color: string; light: number }) {
  const on = useCircuitOn();
  if (!on || light <= 0.002) return null;
  return (
    <group position={at}>
      <pointLight color={color} intensity={light * 40} distance={30} decay={1.6} />
      <sprite scale={[1.2 + light * 3.2, 1.2 + light * 3.2, 1]}>
        <spriteMaterial
          map={glowTexture()}
          color={color}
          transparent
          opacity={Math.min(1, light * 1.2)}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
    </group>
  );
}

export function Lamp3D({ st }: { st: LampState }) {
  const on = useCircuitOn();
  const s = solveLamp(st.rating, st.burnt ? 0 : st.e);
  const g = glowOf(s.t);
  const light = st.burnt || !on ? 0 : g.light;
  // the filament glows from dull red to white; burnt out, it is broken and cold
  const emit = (): [string, number] => (st.burnt || s.t < 750 ? ["#000000", 0] : [g.color, Math.min(3, 0.4 + g.light * 2.4)]);
  return st.model === "halogen" ? (
    <Halogen st={st} emit={emit} light={light} color={g.color} />
  ) : (
    <Bulb st={st} emit={emit} light={light} color={g.color} />
  );
}

type Glow = { st: LampState; emit: () => [string, number]; light: number; color: string };

function Filament({
  x0,
  x1,
  at,
  rot,
  burnt,
  emit,
  turns = 16,
}: {
  x0: number;
  x1: number;
  at: V3;
  rot?: V3;
  burnt: boolean;
  emit: () => [string, number];
  turns?: number;
}) {
  const cut = useStudyView() === "cut";
  const mid = (x0 + x1) / 2;
  // burnt out: the coil has a gap in its middle
  const parts: [number, number, number][] = burnt
    ? [
        [x0, mid - 0.08, turns * 0.45],
        [mid + 0.1, x1, turns * 0.45],
      ]
    : [[x0, x1, turns]];
  return (
    <group position={at} rotation={rot}>
      {parts.map(([a, b, n]) => (
        <mesh key={a} geometry={helixGeometry(a, b, 0.11, n, Math.PI / 2, 0.028, cut)}>
          <Mat {...TUNGSTEN} emit={emit} />
        </mesh>
      ))}
    </group>
  );
}

function Bulb({ st, emit, light, color }: Glow) {
  const fy = 4.6;
  const path = useMemo(() => {
    const h = helixPoints(-0.62, 0.62, 0.11, 16, Math.PI / 2, 12).map(([x, y, z]) => [x, y + fy, z] as V3);
    return [
      [-0.25, 0.5, 0] as V3,
      [-0.25, 3.6, 0] as V3,
      [-0.75, fy, 0] as V3,
      ...h,
      [0.75, fy, 0] as V3,
      [0.25, 3.6, 0] as V3,
      [0.25, 1.0, 0] as V3,
    ];
  }, []);
  return (
    <group>
      <Piece
        offset={[0, 3.6, 0]}
        shell
        label={[
          { text: P().glass, at: [-1.4, 5.8, 1.0], to: [-1.6, 1.4, 0.4] },
          { text: P().gas, at: [-0.9, 5.2, -0.3], to: [-2.6, 0.2, 0.2] },
        ]}
      >
        <Turned profile={bulbProfile()} look={st.burnt ? SOOT : GLASS} segments={72} />
      </Piece>
      <Piece
        label={[
          { text: P().filament, at: [0.3, fy + 0.1, 0.1], to: [2.4, 1.6, 0.6] },
          { text: P().supports, at: [0.5, 4.1, 0], to: [2.6, 0.2, 0.8] },
          { text: P().stem, at: [0, 3.2, 0.3], to: [2.4, -0.8, 1.0] },
        ]}
      >
        <Filament x0={-0.62} x1={0.62} at={[0, fy, 0]} burnt={st.burnt} emit={emit} />
        <Turned profile={ringProfile(0, 0.32, 2.2, 3.7)} look={STEM} />
        {[-1, 1].map((sd) => (
          <Wire
            key={sd}
            points={[
              [sd * 0.25, 0.5, 0],
              [sd * 0.25, 3.6, 0],
              [sd * 0.75, fy, 0],
            ]}
            look={TIN}
            r={0.04}
          />
        ))}
        <Electrons points={path} side="-" drift={dcFlow.drift} spacing={0.5} size={0.14} />
        <Light at={[0, fy, 0]} color={color} light={light} />
      </Piece>
      <Piece
        offset={[0, -2, 0]}
        label={[
          { text: P().base, at: [-1.0, 1.6, 0.3], to: [-2.2, 0.4, 0.6] },
          { text: P().insulator, at: [0.6, 0.5, 0.4], to: [2.2, -0.2, 0.6] },
          { text: P().foot, at: [0, 0.18, 0.2], to: [-1.8, -1.0, 0.6] },
        ]}
      >
        <Turned profile={threadProfile()} look={BRASS} segments={72} />
        <Turned profile={ringProfile(0, 0.8, 0.36, 0.72)} look={BLACK_GLASS} />
        <Turned profile={ringProfile(0, 0.32, 0.15, 0.37)} look={TIN} />
      </Piece>
    </group>
  );
}

/** the halogen capsule: a quartz tube rounded at the top, standing on its pinch seal */
function capsuleProfile(): Profile {
  const top = 4.4;
  const R = 0.55;
  const t = 0.05;
  const n = 10;
  const arc = (r: number): [number, number][] =>
    Array.from({ length: n + 1 }, (_, k) => [r * Math.cos((k / n) * (Math.PI / 2)), top + r * Math.sin((k / n) * (Math.PI / 2))]);
  return [
    [R - t, 2.05],
    [R, 2.05],
    ...arc(R),
    [0, top + R - t],
    ...arc(R - t)
      .reverse()
      .slice(1),
    [R - t, 2.05],
  ];
}

function Halogen({ st, emit, light, color }: Glow) {
  const path = useMemo(() => {
    const h = helixPoints(2.6, 4.2, 0.11, 18, Math.PI / 2, 12).map(([y, x, z]) => [-x, y, z] as V3);
    return [
      [-0.4, 0, 0] as V3,
      [-0.4, 1.6, 0] as V3,
      [-0.12, 2.55, 0] as V3,
      ...h,
      [0.15, 4.25, 0] as V3,
      [0.38, 4.2, 0] as V3,
      [0.38, 2.1, 0] as V3,
      [0.4, 1.6, 0] as V3,
      [0.4, 0, 0] as V3,
    ];
  }, []);
  return (
    <group>
      <Piece offset={[0, 2.8, 0]} shell label={{ text: P().quartz, at: [-0.5, 4.2, 0.2], to: [-1.8, 0.8, 0.4] }}>
        <Turned profile={capsuleProfile()} look={st.burnt ? SOOT : GLASS} />
        <Block size={[1.5, 0.95, 0.5]} look={STEM} position={[0, 1.15, 0]} />
      </Piece>
      <Piece
        label={[
          { text: P().filament, at: [0.1, 3.6, 0.1], to: [1.8, 0.8, 0.4] },
          { text: P().pins, at: [0.4, 0.5, 0], to: [1.6, -0.2, 0.4] },
        ]}
      >
        <Filament x0={2.6} x1={4.2} at={[0, 0, 0]} rot={[0, 0, Math.PI / 2]} burnt={st.burnt} emit={emit} turns={18} />
        <Wire
          points={[
            [-0.4, 0, 0],
            [-0.4, 1.6, 0],
            [-0.12, 2.55, 0],
          ]}
          look={TIN}
          r={0.05}
        />
        <Wire
          points={[
            [0.15, 4.25, 0],
            [0.38, 4.2, 0],
            [0.38, 2.1, 0],
            [0.4, 1.6, 0],
            [0.4, 0, 0],
          ]}
          look={TIN}
          r={0.05}
        />
        <Electrons points={path} side="-" drift={dcFlow.drift} spacing={0.45} size={0.13} />
        <Light at={[0, 3.4, 0]} color={color} light={light} />
      </Piece>
    </group>
  );
}
