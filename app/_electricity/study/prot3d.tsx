"use client";
// Electricity Lab, study of parts: protections in 3D — fuses (glass 5×20, ceramic with sand, car blade) whose wire glows as
// it heats and melts with a flash, and breakers: the MCB (lever, magnetic coil and plunger, contacts, arc chute, bimetal
// strip that bends as it heats) and the residual-current device (toroid core round the phase and the neutral, sense coil,
// trip relay, test button). Everything follows the protection's state every frame (protStore).

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { S } from "../strings";
import { glowTexture, labelTexture } from "../view3d/textures";
import { Electrons, useCircuitOn } from "./charges3d";
import { glowOf } from "./dc";
import { helixGeometry, helixPoints, ringProfile } from "./geometry";
import { BLADE_COLORS, type BreakerState, type FuseState, MCB, RCD, protStore } from "./p6";
import { Block, type Look, Mat, Piece, TIN, Turned, Wire } from "./pieces";

type V3 = [number, number, number];
const PF = () => S.study.fuse.pieces;
const PB = () => S.study.breaker.pieces;

const GLASS: Look = { color: "#e8f1fb", rough: 0.05, opacity: 0.25 };
const NICKEL: Look = { color: "#c9ccd1", metal: 0.6, rough: 0.3 };
const CERAMIC: Look = { color: "#f2efe8", rough: 0.7 };
const SAND: Look = { color: "#e4d3a8", rough: 0.95, opacity: 0.45 };
const SILVER: Look = { color: "#e6e8eb", metal: 0.6, rough: 0.25 };
const COPPER: Look = { color: "#c87533", metal: 0.55, rough: 0.35 };
const CASE: Look = { color: "#f2f2f0", rough: 0.5 };
const DARK: Look = { color: "#2b2d31", rough: 0.5 };
const STEEL: Look = { color: "#9aa0a6", metal: 0.55, rough: 0.35 };
const BRASS: Look = { color: "#d4b25a", metal: 0.6, rough: 0.3 };

/** the glow of a hot wire, read every frame from its temperature */
const wireGlow = (): [string, number] => {
  const { temp, open } = protStore.get();
  if (open || temp < 450) return ["#000000", 0];
  // dull red from about 450 °C, brighter and yellower up to the melting point
  const g = glowOf(Math.max(1100, temp + 273 + 600));
  return [g.color, Math.min(3, 0.4 + ((temp - 450) / 550) * 2.6)];
};

/** shows its children only while the protection is (or is not) open, checked every frame */
function WhenOpen({ open, children }: { open: boolean; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    if (ref.current) ref.current.visible = protStore.get().open === open;
  });
  return <group ref={ref}>{children}</group>;
}

/** the halo of a hot wire: as bright as it is hot, from about 450 °C */
function HotHalo({ at, size = 2.6 }: { at: V3; size?: number }) {
  const mat = useRef<THREE.SpriteMaterial>(null);
  useFrame(() => {
    const { temp, open } = protStore.get();
    if (mat.current) mat.current.opacity = open ? 0 : Math.max(0, Math.min(0.9, (temp - 450) / 550));
  });
  return (
    <sprite position={at} scale={[size, size * 0.55, 1]}>
      <spriteMaterial ref={mat} map={glowTexture()} color="#ff7a1a" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
    </sprite>
  );
}

/** the flash when it opens: a bright halo that fades */
function Flash({ at, size = 3 }: { at: V3; size?: number }) {
  const mat = useRef<THREE.SpriteMaterial>(null);
  useFrame(() => {
    if (mat.current) mat.current.opacity = Math.min(1, protStore.get().flash * 1.8);
  });
  return (
    <sprite position={at} scale={[size, size, 1]}>
      <spriteMaterial ref={mat} map={glowTexture()} color="#ffd60a" transparent opacity={0} depthTest={false} blending={THREE.AdditiveBlending} />
    </sprite>
  );
}

const flowDrift = () => protStore.get().drift;

export function fuseFrame(st: FuseState, view: string): { center: V3; radius: number } {
  const out = view === "exploded";
  if (st.model === "blade") return out ? { center: [0, 3.2, 0], radius: 4.6 } : { center: [0, 2.8, 0], radius: 3.6 };
  return out ? { center: [0, 3.6, 0], radius: 6.6 } : { center: [0, 2.8, 0], radius: 5 };
}

export function breakerFrame(st: BreakerState, view: string): { center: V3; radius: number } {
  return view === "exploded" ? { center: [1.4, 4.4, 0], radius: 7.4 } : { center: [0, 4.4, 0], radius: 5.6 };
}

// ---- fuses -------------------------------------------------------------------------------------------------------------
export function Fuse3D({ st }: { st: FuseState }) {
  if (st.model === "blade") return <BladeFuse st={st} />;
  return <Cartridge st={st} />;
}

function Cartridge({ st }: { st: FuseState }) {
  const on = useCircuitOn();
  const ceramic = st.model === "ceramic";
  const yc = 3.2;
  const pos: V3 = [0, yc, 0];
  const R = ceramic ? 1.15 : 0.9;
  const half = ceramic ? 2.6 : 2.4;
  const capR = R + 0.1;
  const capL = ceramic ? 1.0 : 0.9;
  const end = half + 0.6;
  const wr = 0.022 + 0.01 * Math.log2(st.rating / 0.5 + 1);
  const stub = (s: number): V3[] => [
    [s * end, yc, 0],
    [s * (end + 1.4), yc, 0],
    [s * (end + 1.4), 0.6, 0],
  ];
  const path: V3[] = [...stub(-1).reverse(), [-end + 0.1, yc - (ceramic ? 0 : 0.5), 0], [end - 0.1, yc + (ceramic ? 0 : 0.5), 0], ...stub(1)];
  return (
    <group>
      <Piece offset={[0, 2.6, 0]} shell label={{ text: ceramic ? PF().body : PF().tube, at: [-1.2, yc + R, 0.2], to: [-1.0, 1.6, 0.4] }}>
        <Turned axis="x" profile={ringProfile(R - (ceramic ? 0.35 : 0.08), R, -half, half)} look={ceramic ? CERAMIC : GLASS} position={pos} />
        {!ceramic && (
          <WhenOpen open>
            <Turned
              axis="x"
              profile={ringProfile(R - 0.12, R - 0.08, -1, 1)}
              look={{ color: "#4a4a4a", rough: 0.6, opacity: 0.4 }}
              position={pos}
              whole
            />
          </WhenOpen>
        )}
      </Piece>
      {ceramic && (
        <Piece offset={[0, -2.4, 0]} label={{ text: PF().sand, at: [-1.6, yc - 0.5, 0.5], to: [-1.4, -1.6, 0.6] }}>
          <Turned axis="x" profile={ringProfile(0, R - 0.36, -half + 0.05, half - 0.05)} look={SAND} position={pos} />
        </Piece>
      )}
      {[-1, 1].map((s) => (
        <Piece key={s} offset={[s * 1.8, 0, 0]} label={s > 0 ? { text: PF().cap, at: [end - 0.4, yc + capR, 0.2], to: [1.2, 1.4, 0.4] } : undefined}>
          <Turned
            axis="x"
            profile={
              s < 0
                ? [
                    [0, -end],
                    [capR, -end],
                    [capR, -end + capL],
                    [R + 0.01, -end + capL],
                    [R + 0.01, -end + 0.08],
                    [0, -end + 0.08],
                  ]
                : [
                    [0, end - 0.08],
                    [R + 0.01, end - 0.08],
                    [R + 0.01, end - capL],
                    [capR, end - capL],
                    [capR, end],
                    [0, end],
                  ]
            }
            look={NICKEL}
            position={pos}
          />
          {on && <Wire points={stub(s)} look={{ color: s < 0 ? "#e5484d" : "#2b2d31", rough: 0.5 }} r={0.08} />}
        </Piece>
      ))}
      <Piece label={{ text: ceramic ? PF().element : PF().wire, at: [0.9, yc + (ceramic ? 0 : 0.15), 0], to: [1.6, 2.0, 0.6] }}>
        {ceramic ? <Element half={half} yc={yc} /> : <FuseWire yc={yc} half={half} r={wr} />}
        <Electrons points={path} side="-" drift={flowDrift} spacing={0.55} size={0.15} />
        <HotHalo at={[0, yc, 0.1]} size={ceramic ? 3.4 : 3} />
        <Flash at={[0, yc, 0.2]} />
      </Piece>
    </group>
  );
}

/** the glass fuse's wire: across the tube, a little slanted; melted, two stubs with beads */
function FuseWire({ yc, half, r }: { yc: number; half: number; r: number }) {
  const a: V3 = [-half - 0.4, yc - 0.5, 0];
  const b: V3 = [half + 0.4, yc + 0.5, 0];
  const at = (k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, 0];
  return (
    <group>
      <WhenOpen open={false}>
        <Wire points={[a, b]} look={{ ...TIN, emit: wireGlow }} r={r} />
      </WhenOpen>
      <WhenOpen open>
        <Wire points={[a, at(0.44)]} look={TIN} r={r} />
        <Wire points={[at(0.58), b]} look={TIN} r={r} />
        {[0.44, 0.58].map((k) => (
          <mesh key={k} position={at(k)}>
            <sphereGeometry args={[r * 2.6, 12, 12]} />
            <Mat {...TIN} />
          </mesh>
        ))}
      </WhenOpen>
    </group>
  );
}

/** the ceramic fuse's silver strip, narrowed at three notches where it melts first */
function Element({ half, yc }: { half: number; yc: number }) {
  const necks = [-1.2, 0, 1.2];
  const wide: [number, number][] = [
    [-half - 0.3, -1.35],
    [-1.05, -0.15],
    [0.15, 1.05],
    [1.35, half + 0.3],
  ];
  return (
    <group>
      {wide.map(([x0, x1]) => (
        <mesh key={x0} position={[(x0 + x1) / 2, yc, 0]}>
          <boxGeometry args={[x1 - x0, 0.04, 0.55]} />
          <Mat {...SILVER} emit={wireGlow} />
        </mesh>
      ))}
      <WhenOpen open={false}>
        {necks.map((x) => (
          <mesh key={x} position={[x, yc, 0]}>
            <boxGeometry args={[0.3, 0.04, 0.12]} />
            <Mat {...SILVER} emit={wireGlow} />
          </mesh>
        ))}
      </WhenOpen>
      <WhenOpen open>
        {necks.map((x) => (
          <mesh key={x} position={[x, yc, 0]}>
            <sphereGeometry args={[0.16, 10, 10]} />
            <meshStandardMaterial color="#5a5048" roughness={0.6} />
          </mesh>
        ))}
      </WhenOpen>
    </group>
  );
}

function Print({ text, position, size, color = "#1d1d1f" }: { text: string; position: V3; size: [number, number]; color?: string }) {
  const tex = useMemo(() => labelTexture(text, color, 800, 256, 160), [text, color]);
  return (
    <mesh position={position}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} depthWrite={false} />
    </mesh>
  );
}

function BladeFuse({ st }: { st: FuseState }) {
  const on = useCircuitOn();
  const color = BLADE_COLORS[st.rating] ?? "#e5484d";
  const link: V3[] = [
    [-0.6, 3.05, 0],
    [-0.35, 3.7, 0],
    [0, 3.25, 0],
    [0.35, 3.7, 0],
    [0.6, 3.05, 0],
  ];
  const leg = (s: number): V3[] => [
    [s * 0.6, 3.0, 0],
    [s * 0.6, 1.0, 0],
    [s * 1.6, 1.0, 0],
  ];
  return (
    <group>
      <Piece offset={[0, 2.4, 0]} shell label={{ text: PF().housing, at: [-0.9, 3.9, 0.36], to: [-1.4, 1.0, 0.4] }}>
        <Block size={[2.0, 1.6, 0.7]} look={{ color, rough: 0.3, opacity: 0.72 }} position={[0, 2.6, 0]} />
        <Block size={[2.2, 0.3, 0.8]} look={{ color, rough: 0.4 }} position={[0, 4.2, 0]} />
        <Print text={String(st.rating)} position={[0, 4.36, 0.41]} size={[0.8, 0.5]} />
      </Piece>
      <Piece
        label={[
          { text: PF().blades, at: [0.6, 1.6, 0.07], to: [1.4, -0.4, 0.4] },
          { text: PF().link, at: [0.35, 3.7, 0], to: [1.4, 1.2, 0.6] },
        ]}
      >
        {[-1, 1].map((s) => (
          <Block key={s} size={[0.55, 2.2, 0.12]} look={NICKEL} position={[s * 0.6, 0.9, 0]} whole />
        ))}
        <WhenOpen open={false}>
          <Wire points={link} look={{ ...NICKEL, emit: wireGlow }} r={0.06} />
        </WhenOpen>
        <WhenOpen open>
          <Wire points={link.slice(0, 2)} look={NICKEL} r={0.06} />
          <Wire points={link.slice(3)} look={NICKEL} r={0.06} />
        </WhenOpen>
        {[-1, 1].map((s) => on && <Wire key={s} points={leg(s).slice(1)} look={{ color: s < 0 ? "#e5484d" : "#2b2d31", rough: 0.5 }} r={0.07} />)}
        <Electrons points={[...leg(-1).reverse(), ...link, ...leg(1)]} side="-" drift={flowDrift} spacing={0.35} size={0.2} />
        <HotHalo at={[0, 3.4, 0.1]} size={1.8} />
        <Flash at={[0, 3.4, 0.2]} size={2.4} />
      </Piece>
    </group>
  );
}

// ---- breakers ----------------------------------------------------------------------------------------------------------
export function Breaker3D({ st }: { st: BreakerState }) {
  return st.model === "mcb" ? <Mcb st={st} /> : <Rcd st={st} />;
}

/** a part that turns about x to an angle given every frame */
function Turning({ at, angle, children }: { at: V3; angle: () => number; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    const g = ref.current;
    if (g) g.rotation.x += (angle() - g.rotation.x) * (1 - Math.exp(-Math.min(dt, 0.1) * 12));
  });
  return (
    <group position={at}>
      <group ref={ref}>{children}</group>
    </group>
  );
}

/** the lever on the front: up when on, down when off or tripped */
function Lever({ st, at }: { st: BreakerState; at: V3 }) {
  return (
    <Turning at={at} angle={() => (st.on && !protStore.get().open ? -0.45 : 0.45)}>
      <mesh position={[0, 0, 0.75]}>
        <boxGeometry args={[0.6, 0.42, 1.4]} />
        <Mat {...DARK} />
      </mesh>
    </Turning>
  );
}

function Mcb({ st }: { st: BreakerState }) {
  const coilPts = useMemo(() => helixPoints(4.5, 6.1, 0.45, 7, 0, 10).map(([y, x, z]) => [-x, y, z + 0.2] as V3), []);
  const path: V3[] = [
    [0, 7.6, -1.8],
    [0, 6.5, 0.2],
    ...[...coilPts].reverse(),
    [0, 4.2, 0.4],
    [0, 3.75, 1.6],
    [0, 3.95, 1.9],
    [0, 3.7, -0.8],
    [0, 1.8, -0.8],
    [0, 1.0, -1.8],
  ];
  // the bimetal bends as it heats; the plunger strikes on a magnetic trip; the moving contact opens with the lever
  const bend = () => ((protStore.get().temp - 20) / (MCB.bend - 20)) * 0.32;
  const arm = () => (st.on && !protStore.get().open ? 0 : -0.5);
  const plunger = useRef<THREE.Group>(null);
  const arc = useRef<THREE.Sprite>(null);
  useFrame(() => {
    const s = protStore.get();
    if (plunger.current) plunger.current.position.y += ((s.why === "magnetic" && s.flash > 0 ? -0.5 : 0) - plunger.current.position.y) * 0.3;
    if (arc.current) {
      // the arc is drawn into the chute, then it is gone
      arc.current.position.y = 3.6 - (1 - Math.min(1, s.flash / 0.7)) * 1.2;
      (arc.current.material as THREE.SpriteMaterial).opacity = Math.min(1, s.flash * 1.8);
    }
  });
  return (
    <group>
      <Piece offset={[3.2, 0, 0]} shell label={{ text: PB().case, at: [0.9, 7.6, -2.0], to: [1.2, 1.4, -0.4] }}>
        <Block size={[1.8, 8, 6.5]} look={CASE} wall={0.12} position={[0, 0.4, 0]} />
      </Piece>
      <Piece offset={[0, 0, 1.6]} label={{ text: PB().lever, at: [0, 6.1, 4.0], to: [0.6, 1.4, 1.0] }}>
        <Lever st={st} at={[0, 6.0, 2.4]} />
      </Piece>
      <Piece
        label={[
          { text: PB().terminal, at: [0, 7.9, -1.8], to: [-0.6, 1.4, -1.2] },
          { text: PB().coil, at: [0, 5.6, 0.7], to: [-1.2, 1.6, 1.4] },
          { text: PB().plunger, at: [0, 4.4, 0.2], to: [-1.6, 0.4, 1.6] },
          { text: PB().contacts, at: [0, 3.7, 1.7], to: [1.2, 0.4, 2.2] },
          { text: PB().chute, at: [0, 2.4, 1.4], to: [1.4, -1.0, 2.2] },
          { text: PB().bimetal, at: [0, 2.6, -0.85], to: [2.2, -0.8, -0.6] },
        ]}
      >
        {[7.6, 1.0].map((y) => (
          <group key={y}>
            <Block size={[1.0, 0.7, 1.4]} look={BRASS} position={[0, y - 0.35, -1.8]} whole />
            <Turned profile={ringProfile(0, 0.25, y + 0.35, y + 0.6)} look={STEEL} position={[0, 0, -1.8]} whole />
          </group>
        ))}
        <mesh geometry={helixGeometry(4.5, 6.1, 0.45, 7, 0, 0.07, false)} position={[0, 0, 0.2]} rotation={[0, 0, Math.PI / 2]}>
          <Mat {...COPPER} />
        </mesh>
        <group ref={plunger}>
          <Turned profile={ringProfile(0, 0.22, 4.0, 6.0)} look={STEEL} position={[0, 0, 0.2]} whole />
        </group>
        <Wire
          points={[
            [0, 7.6, -1.8],
            [0, 6.5, 0.2],
            [0, 6.1, 0.2],
          ]}
          look={COPPER}
          r={0.06}
        />
        <Wire
          points={[
            [0, 4.5, 0.2],
            [0, 4.2, 0.4],
            [0, 3.75, 1.4],
          ]}
          look={COPPER}
          r={0.06}
        />
        <Block size={[0.5, 0.2, 0.4]} look={SILVER} position={[0, 3.55, 1.6]} whole />
        {/* the moving contact on its arm, turning about a pin near the lever */}
        <Turning at={[0, 4.6, 2.6]} angle={arm}>
          <Wire
            points={[
              [0, 0, 0],
              [0, -0.75, -0.9],
            ]}
            look={STEEL}
            r={0.08}
          />
          <Block size={[0.5, 0.18, 0.4]} look={SILVER} position={[0, -0.95, -1.0]} whole />
        </Turning>
        {Array.from({ length: 7 }, (_, k) => (
          <Block key={k} size={[0.9, 0.06, 1.2]} look={STEEL} position={[0, 2.1 + k * 0.17, 1.2]} whole />
        ))}
        <Turning at={[0, 1.8, -0.8]} angle={bend}>
          <Block size={[0.5, 1.9, 0.08]} look={BRASS} position={[0, 0, -0.05]} whole />
          <Block size={[0.5, 1.9, 0.08]} look={STEEL} position={[0, 0, 0.04]} whole />
        </Turning>
        <Wire
          points={[
            [0, 3.7, -0.8],
            [0, 4.3, 0.6],
            [0, 3.95, 1.9],
          ]}
          look={COPPER}
          r={0.05}
        />
        <Wire
          points={[
            [0, 1.8, -0.8],
            [0, 1.2, -1.8],
          ]}
          look={COPPER}
          r={0.06}
        />
        <Electrons points={path} side="-" drift={flowDrift} spacing={0.4} size={0.22} />
        <sprite ref={arc} position={[0, 3.6, 1.6]} scale={[1.8, 1.8, 1]}>
          <spriteMaterial map={glowTexture()} color="#9ecbff" transparent opacity={0} depthTest={false} blending={THREE.AdditiveBlending} />
        </sprite>
      </Piece>
    </group>
  );
}

/** the toroid lights up as much as the currents differ (the leak), up to the trip */
const toroidGlow = (leak: number) => (): [string, number] => ["#bf5af2", Math.min(1.5, (leak / RCD.idn) * 1.2)];

function Rcd({ st }: { st: BreakerState }) {
  const wire = (x: number): V3[] => [
    [x, 7.6, -1.8],
    [x, 6.6, -0.4],
    [x, 4.0, 0],
    [x, 1.6, -0.4],
    [x, 1.0, -1.8],
  ];
  return (
    <group>
      <Piece offset={[4.2, 0, 0]} shell label={{ text: PB().case, at: [1.8, 7.6, -2.0], to: [1.2, 1.4, -0.4] }}>
        <Block size={[3.6, 8, 6.5]} look={CASE} wall={0.12} position={[0, 0.4, 0]} />
        <Print text="30 mA" position={[1.81, 6.6, 1.2]} size={[1.6, 0.7]} />
      </Piece>
      <Piece
        offset={[0, 0, 1.6]}
        label={[
          { text: PB().lever, at: [0.6, 6.1, 4.0], to: [0.6, 1.4, 1.0] },
          { text: PB().test, at: [-0.9, 7.2, 3.3], to: [-1.2, 1.2, 0.8] },
        ]}
      >
        <Lever st={st} at={[0.6, 6.0, 2.4]} />
        <Turned axis="z" profile={ringProfile(0, 0.28, 3.1, 3.5)} look={{ color: "#ffd23d", rough: 0.4 }} position={[-0.9, 7.2, 0]} whole />
      </Piece>
      <Piece
        label={[
          { text: PB().toroid, at: [1.0, 4.0, 0.4], to: [1.6, -1.6, 1.4] },
          { text: PB().phase, at: [-0.3, 6.0, -0.3], to: [-1.6, 1.4, -0.6] },
          { text: PB().neutral, at: [0.3, 2.2, -0.2], to: [1.4, -1.6, -0.6] },
          { text: PB().sense, at: [-1.0, 4.0, 0.5], to: [-1.8, -1.2, 1.2] },
          { text: PB().relay, at: [0, 5.9, 1.6], to: [1.4, 1.2, 1.4] },
        ]}
      >
        <mesh position={[0, 4.0, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.0, 0.28, 16, 48]} />
          <Mat color="#5c5f66" metal={0.4} rough={0.5} emit={toroidGlow(st.leak)} />
        </mesh>
        {Array.from({ length: 6 }, (_, k) => {
          const a = Math.PI * 0.75 + (k - 2.5) * 0.18;
          return (
            <mesh key={k} position={[Math.cos(a), 4.0, Math.sin(a)]} rotation={[0, -a, 0]}>
              <torusGeometry args={[0.34, 0.04, 8, 20]} />
              <Mat {...COPPER} />
            </mesh>
          );
        })}
        <Wire points={wire(-0.3)} look={{ color: "#8b5a2b", rough: 0.5 }} r={0.1} />
        <Wire points={wire(0.3)} look={{ color: "#2f6fdf", rough: 0.5 }} r={0.1} />
        <Turned profile={ringProfile(0, 0.4, 5.4, 6.3)} look={DARK} position={[0, 0, 1.6]} whole />
        <Electrons points={wire(-0.3)} side="-" drift={flowDrift} spacing={0.45} size={0.22} />
        <Electrons points={[...wire(0.3)].reverse()} side="-" drift={flowDrift} spacing={0.45} size={0.22} />
        <Flash at={[0, 6.4, 1.2]} size={2.2} />
      </Piece>
    </group>
  );
}
