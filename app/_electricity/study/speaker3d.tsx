"use client";
// Electricity Lab, study of parts: the loudspeaker and the dynamic microphone in 3D — a magnet with its pole piece and top
// plate, a voice coil in the gap, fixed to a cone (or a diaphragm) held by a spider and a surround. While it works, the
// cone moves back and forth and sound waves leave it (loudspeaker), or sound waves arrive and move the diaphragm, and
// electrons go to and fro in the leads (microphone). Everything is slowed down for the eye.

import { useFrame } from "@react-three/fiber";
import { useRef, type ReactNode } from "react";
import * as THREE from "three";
import { S } from "../strings";
import { Electrons, useCircuitOn } from "./charges3d";
import { type Profile, ringProfile, rounded } from "./geometry";
import { type SoundState, solveMic, solveSpeaker } from "./p5";
import { Block, type Look, Piece, TIN, Turned, Wire } from "./pieces";

type V3 = [number, number, number];
const P = () => S.study.speaker.pieces;

const STEEL: Look = { color: "#9aa0a6", metal: 0.55, rough: 0.35 };
const FERRITE: Look = { color: "#2b2d31", rough: 0.7 };
const FRAME: Look = { color: "#3a3d42", metal: 0.4, rough: 0.5 };
const COPPER: Look = { color: "#c87533", metal: 0.55, rough: 0.35 };
const PAPER_LIGHT: Look = { color: "#e8dcc0", rough: 0.9 };
const CONE: Look = { color: "#2f3136", rough: 0.85 };
const SPIDER: Look = { color: "#d8c48a", rough: 0.9 };
const RUBBER: Look = { color: "#1d1d1f", rough: 0.7 };

/** the motion seen: slowed down, one phase shared by the cone, the waves and the electrons */
const anim = { phase: 0, drift: 0 };

/** how fast it seems to vibrate (Hz on screen) and how far the cone seems to move, from the real values */
function seen(st: SoundState) {
  const fv = 0.8 + Math.log2(st.f / 50) * 0.35;
  if (st.model === "speaker") {
    const x = solveSpeaker(st).x;
    return { fv, amp: Math.min(0.45, (x / 1e-3) * 0.3), loud: Math.min(1, st.u / 3) };
  }
  const x = solveMic(st).x;
  return {
    fv,
    amp: Math.max(0, Math.min(0.18, (Math.log10(Math.max(x, 1e-12) / 1e-9) / 3) * 0.18)),
    loud: Math.min(1, Math.log10(st.p / 0.005) / 2.8),
  };
}

export function soundFrame(st: SoundState, view: string): { center: V3; radius: number } {
  const out = view === "exploded";
  if (st.model === "speaker") return out ? { center: [0, 4.2, 0.6], radius: 8 } : { center: [0, 4.2, 1.2], radius: 6.4 };
  return out ? { center: [0, 4.2, 0.4], radius: 6.4 } : { center: [0, 4.2, 0.8], radius: 5 };
}

export function Sound3D({ st }: { st: SoundState }) {
  return st.model === "speaker" ? <Speaker st={st} /> : <Mic st={st} />;
}

/** what moves with the sound: shifted along z by the cone's motion, every frame */
function Moving({ st, children }: { st: SoundState; children: ReactNode }) {
  const on = useCircuitOn();
  const ref = useRef<THREE.Group>(null);
  const { fv, amp } = seen(st);
  useFrame((_, dt) => {
    anim.phase += 2 * Math.PI * fv * Math.min(dt, 0.1);
    anim.drift = on ? Math.sin(anim.phase) * 0.6 * Math.min(1, amp * 4 + 0.2) : 0;
    if (ref.current) ref.current.position.z = on ? amp * Math.sin(anim.phase) : 0;
  });
  return <group ref={ref}>{children}</group>;
}

/** sound waves: rings going out from the cone (loudspeaker) or coming in to the diaphragm (microphone) */
function Waves({ st, from, outward }: { st: SoundState; from: number; outward: boolean }) {
  const on = useCircuitOn();
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const { loud } = seen(st);
  const n = 6;
  const span = 7;
  useFrame(() => {
    // one ring per period: the spacing is the (seen) wavelength
    const k = (anim.phase / (2 * Math.PI)) % 1;
    refs.current.forEach((m, j) => {
      if (!m) return;
      const s = (j + k) / n;
      const d = outward ? s : 1 - s;
      m.position.z = from + d * span;
      const r = outward ? 1.6 + d * 4.5 : 2.6;
      m.scale.set(r, r, 1);
      (m.material as THREE.MeshBasicMaterial).opacity = loud * 0.55 * (outward ? 1 - s : s) * Math.min(1, s * 6);
    });
  });
  if (!on || loud <= 0.01) return null;
  return (
    <group position={[0, 4.2, 0]}>
      {Array.from({ length: n }, (_, j) => (
        <mesh key={j} ref={(m) => void (refs.current[j] = m)}>
          <torusGeometry args={[1, 0.025, 6, 72]} />
          <meshBasicMaterial color="#0a84ff" transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

const soundDrift = () => anim.drift;

// ---- the loudspeaker ---------------------------------------------------------------------------------------------------
const frameProfile: Profile = [
  [1.6, 0.85],
  [1.7, 0.85],
  [3.65, 2.55],
  [3.95, 2.55],
  [3.95, 2.7],
  [3.55, 2.7],
  [1.6, 0.95],
  [1.6, 0.85],
];
const coneProfile: Profile = [
  [0.6, 0.97],
  [3.4, 2.57],
  [3.4, 2.63],
  [0.6, 1.03],
  [0.6, 0.97],
];
/** the rubber half-roll round the cone's edge: over the top from the outside in, then back underneath */
function surroundProfile(): Profile {
  const n = 10;
  const outer: [number, number][] = Array.from({ length: n + 1 }, (_, k) => {
    const a = (k / n) * Math.PI;
    return [3.6 + 0.2 * Math.cos(a), 2.6 + 0.2 * Math.sin(a)];
  });
  const inner: [number, number][] = Array.from({ length: n + 1 }, (_, k) => {
    const a = Math.PI - (k / n) * Math.PI;
    return [3.6 + 0.17 * Math.cos(a), 2.6 + 0.17 * Math.sin(a)];
  });
  return [...outer, ...inner, outer[0]];
}
const dustCap: Profile = [[0, 1.0], [0.8, 1.0], ...rounded([0.8, 1.0], [0.8, 1.35], [0, 1.35], 0.32), [0, 1.35]];

function Speaker({ st }: { st: SoundState }) {
  const on = useCircuitOn();
  const pos: V3 = [0, 4.2, 0];
  const tab = (s: number): V3[] => [
    [s * 1.2, 4.2 - 3.2, 1.9],
    [s * 1.2, 0.2, 1.9],
    [s * 2.6, 0.2, 1.9],
  ];
  return (
    <group>
      <Piece offset={[0, 0, 1.4]} shell label={{ text: P().frame, at: [-3.6, 4.2 + 1.2, 2.6], to: [-1.8, 0.8, 0.2] }}>
        <Turned axis="z" profile={frameProfile} look={FRAME} position={pos} segments={72} />
        {[-1, 1].map((s) => (
          <Block key={s} size={[0.5, 0.7, 0.06]} look={TIN} position={[s * 1.2, 4.2 - 3.2, 1.9]} whole />
        ))}
      </Piece>
      <Piece
        offset={[0, 0, -2.6]}
        label={[
          { text: P().magnet, at: [1.4, 4.2, -0.4], to: [2.8, 0.4, -0.4] },
          { text: P().plate, at: [1.6, 4.2, 0.11], to: [2.6, 1.8, 0.4] },
          { text: P().pole, at: [0.3, 4.2, 0.0], to: [1.6, 3.0, 0.6], views: ["cut", "exploded"] },
        ]}
      >
        <Turned axis="z" profile={ringProfile(0.9, 2.0, -0.8, 0)} look={FERRITE} position={pos} />
        <Turned axis="z" profile={ringProfile(0.62, 2.0, 0, 0.22)} look={STEEL} position={pos} />
        <Turned
          axis="z"
          profile={[
            [0, -1.05],
            [2.0, -1.05],
            [2.0, -0.8],
            [0.55, -0.8],
            [0.55, 0.25],
            [0, 0.25],
          ]}
          look={STEEL}
          position={pos}
        />
      </Piece>
      <Moving st={st}>
        <Piece
          offset={[0, 0, 3.6]}
          label={[
            { text: P().cone, at: [-1.6, 4.2 - 1.2, 1.75], to: [-1.4, -2.0, 0.4] },
            { text: P().cap, at: [-0.3, 4.2 + 0.4, 1.33], to: [-1.0, 2.4, 0.4] },
            { text: P().surround, at: [-3.6, 4.2 - 0.6, 2.8], to: [-1.6, -1.4, 0.4] },
          ]}
        >
          <Turned axis="z" profile={coneProfile} look={CONE} position={pos} segments={72} />
          <Turned axis="z" profile={dustCap} look={CONE} position={pos} />
          <Turned axis="z" profile={surroundProfile()} look={RUBBER} position={pos} segments={72} />
        </Piece>
        <Piece
          offset={[0, 0, 1.6]}
          label={[
            { text: P().coil, at: [0.59, 4.2, 0.1], to: [2.4, -1.2, 1.2] },
            { text: P().spider, at: [1.1, 4.2, 0.9], to: [2.6, -2.4, 1.6] },
          ]}
        >
          <Turned axis="z" profile={ringProfile(0.57, 0.61, -0.15, 0.4)} look={COPPER} position={pos} />
          <Turned axis="z" profile={ringProfile(0.555, 0.57, -0.15, 1.0)} look={PAPER_LIGHT} position={pos} />
          <Turned axis="z" profile={ringProfile(0.6, 1.6, 0.88, 0.93)} look={SPIDER} position={pos} />
        </Piece>
      </Moving>
      <Piece hidden={["exploded"]}>
        <Waves st={st} from={3.0} outward />
        {[-1, 1].map((s) => (
          <group key={s}>
            {on && <Wire points={tab(s)} look={{ color: s < 0 ? "#e5484d" : "#2b2d31", rough: 0.5 }} r={0.08} />}
            <Electrons points={tab(s)} side={s < 0 ? "+" : "-"} drift={soundDrift} />
          </group>
        ))}
      </Piece>
    </group>
  );
}

// ---- the dynamic microphone --------------------------------------------------------------------------------------------
const grille: Profile = (() => {
  const n = 12;
  const outer: [number, number][] = Array.from({ length: n + 1 }, (_, k) => {
    const a = (k / n) * (Math.PI / 2);
    return [1.5 * Math.cos(a), 0.6 + 1.5 * Math.sin(a)];
  });
  const inner = outer.map(([r, y]) => [r * 0.95, 0.6 + (y - 0.6) * 0.95] as [number, number]).reverse();
  return [[1.42, 0.6], ...outer, ...inner.slice(1), [1.42, 0.6]];
})();
const diaphragm: Profile = [[0, 0.95], [1.1, 0.95], ...rounded([1.1, 0.95], [1.1, 1.2], [0, 1.2], 0.6), [0, 1.2]];

function Mic({ st }: { st: SoundState }) {
  const on = useCircuitOn();
  const pos: V3 = [0, 4.2, 0];
  const lead = (s: number): V3[] => [
    [s * 0.4, 4.2, -3.2],
    [s * 0.4, 4.2, -4.0],
    [s * 0.4, 0.2, -4.0],
  ];
  return (
    <group>
      <Piece offset={[0, 0, -3]} shell label={{ text: P().body, at: [-1.45, 4.2 + 0.6, -1.6], to: [-1.4, 1.6, -0.4] }}>
        <Turned axis="z" profile={ringProfile(1.4, 1.5, -3.2, 0.6)} look={FERRITE} position={pos} />
      </Piece>
      <Piece offset={[0, 0, 3.2]} shell label={{ text: P().grille, at: [0.9, 4.2 + 1.0, 1.4], to: [1.6, 1.4, 0.4] }}>
        <Turned axis="z" profile={grille} look={{ color: "#9aa0a6", metal: 0.5, rough: 0.35, opacity: 0.45 }} position={pos} />
      </Piece>
      <Moving st={st}>
        <Piece
          offset={[0, 0, 1.6]}
          label={[
            { text: P().diaphragm, at: [-0.7, 4.2 + 0.4, 1.18], to: [-2.0, 1.2, 0.6] },
            { text: P().coil, at: [0.55, 4.2 - 0.1, 0.6], to: [2.2, -1.4, 0.6] },
          ]}
        >
          <Turned axis="z" profile={diaphragm} look={{ color: "#d8d8dc", rough: 0.4, opacity: 0.9 }} position={pos} />
          <Turned axis="z" profile={ringProfile(0.5, 0.56, 0.4, 0.95)} look={COPPER} position={pos} />
        </Piece>
      </Moving>
      <Piece offset={[0, 0, -1.4]} label={{ text: P().magnet, at: [-0.9, 4.2 + 0.2, 0.2], to: [-2.0, -1.4, 0.6], views: ["cut", "exploded"] }}>
        <Turned axis="z" profile={ringProfile(0, 0.45, -0.6, 0.65)} look={STEEL} position={pos} />
        <Turned axis="z" profile={ringProfile(0.62, 1.25, -0.6, 0.2)} look={FERRITE} position={pos} />
        <Turned axis="z" profile={ringProfile(0.62, 1.25, 0.2, 0.32)} look={STEEL} position={pos} />
      </Piece>
      <Piece hidden={["exploded"]}>
        <Waves st={st} from={2.2} outward={false} />
        {[-1, 1].map((s) => (
          <group key={s}>
            {on && <Wire points={lead(s)} look={{ color: s < 0 ? "#e5484d" : "#2b2d31", rough: 0.5 }} r={0.07} />}
            <Electrons points={lead(s)} side={s < 0 ? "+" : "-"} drift={soundDrift} />
          </group>
        ))}
      </Piece>
    </group>
  );
}
