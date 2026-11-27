"use client";
// Electricity Lab, study of parts: the cell in 3D — the Daniell cell (zinc in zinc sulfate, copper in copper sulfate, a
// salt bridge), a zinc–carbon AA cell (zinc can, MnO₂ paste, carbon rod) and a flat 4.5 V battery (three cells in
// series in a box). While it gives current: electrons leave the zinc by the wire, Zn²⁺ ions leave the zinc, Cu²⁺ ions
// settle on the copper, K⁺ and Cl⁻ ions cross the salt bridge.

import { useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import * as THREE from "three";
import { S } from "../strings";
import { labelTexture } from "../view3d/textures";
import { Electrons, particleTexture, useCircuitOn } from "./charges3d";
import { dcFlow } from "./dc";
import { type Profile, ringProfile } from "./geometry";
import { type CellState, solveCell, CELL_EMF } from "./p5";
import { Block, type Look, Piece, TIN, Turned, Wire, useStudyView } from "./pieces";

type V3 = [number, number, number];
const P = () => S.study.cell.pieces;

const GLASS: Look = { color: "#e8f1fb", rough: 0.05, opacity: 0.25 };
const ZINC: Look = { color: "#a9b1ba", metal: 0.5, rough: 0.4 };
const COPPER: Look = { color: "#c87533", metal: 0.55, rough: 0.35 };
const ZNSO4: Look = { color: "#dfeefa", rough: 0.1, opacity: 0.35 };
const CUSO4: Look = { color: "#3d8be0", rough: 0.1, opacity: 0.5 };
const GEL: Look = { color: "#f4f4f4", rough: 0.4, opacity: 0.85 };
const MIX: Look = { color: "#3a3a3c", rough: 0.9 };
const CARBON: Look = { color: "#1f1f21", rough: 0.6 };
const PAPER: Look = { color: "#e8dcc0", rough: 0.9 };
const SEAL: Look = { color: "#222224", rough: 0.5 };
const NICKEL: Look = { color: "#c9ccd1", metal: 0.6, rough: 0.3 };
const BRASS: Look = { color: "#d4b25a", metal: 0.6, rough: 0.3 };

export function cellFrame(st: CellState, view: string): { center: V3; radius: number } {
  const out = view === "exploded";
  if (st.model === "daniell") return out ? { center: [0, 4, 0], radius: 7.6 } : { center: [0, 3.2, 0], radius: 6.4 };
  if (st.model === "zinc") return out ? { center: [1.2, 4, 0], radius: 6.6 } : { center: [0, 3.6, 0], radius: 4.8 };
  return out ? { center: [0, 6, 0], radius: 8.6 } : { center: [0, 3.6, 0], radius: 6 };
}

export function Cell3D({ st }: { st: CellState }) {
  const flow = solveCell(st).i / (CELL_EMF[st.model].e / (CELL_EMF[st.model].r + 2));
  if (st.model === "daniell") return <Daniell flow={flow} />;
  if (st.model === "zinc") return <ZincCarbon flow={flow} />;
  return <Flat />;
}

/** particles that move each frame by their own rule (ions in a solution) */
function Particles({
  count,
  init,
  step,
  tex,
  size = 0.3,
}: {
  count: number;
  init: (k: number, rnd: () => number) => V3;
  step: (p: V3, dt: number, rnd: () => number) => V3;
  tex: THREE.Texture;
  size?: number;
}) {
  const on = useCircuitOn();
  const geo = useMemo(() => {
    let seed = count * 7 + 1;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const a = new Float32Array(count * 3);
    for (let k = 0; k < count; k++) a.set(init(k, rnd), 3 * k);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(a, 3));
    return g;
  }, [count, init]);
  useFrame((_, dt) => {
    if (!on) return;
    const pos = geo.getAttribute("position") as THREE.BufferAttribute;
    const a = pos.array as Float32Array;
    for (let k = 0; k < count; k++) a.set(step([a[3 * k], a[3 * k + 1], a[3 * k + 2]], Math.min(dt, 0.1), Math.random), 3 * k);
    pos.needsUpdate = true;
    geo.computeBoundingSphere();
  });
  if (!on) return null;
  return (
    <points geometry={geo}>
      <pointsMaterial map={tex} size={size / Math.tan(THREE.MathUtils.degToRad(15))} sizeAttenuation transparent alphaTest={0.3} depthWrite={false} />
    </points>
  );
}

// ---- the Daniell cell -------------------------------------------------------------------------------------------------
const BX = 2.3;
/** an open glass beaker */
const beaker: Profile = [
  [0, 0.3],
  [1.6, 0.3],
  [1.6, 4.1],
  [1.54, 4.1],
  [1.54, 0.36],
  [0, 0.36],
];
const BRIDGE: V3[] = [
  [-BX + 1.1, 1.4, 0],
  [-BX + 1.1, 4.8, 0],
  [-BX + 1.4, 5.25, 0],
  [BX - 1.4, 5.25, 0],
  [BX - 1.1, 4.8, 0],
  [BX - 1.1, 1.4, 0],
];

function Daniell({ flow }: { flow: number }) {
  const on = useCircuitOn();
  const v = Math.max(0, flow);
  const zn = useMemo(() => particleTexture("Zn²⁺", "#8e8e93"), []);
  const cu = useMemo(() => particleTexture("Cu²⁺", "#0a84ff"), []);
  const k = useMemo(() => particleTexture("K⁺", "#af52de"), []);
  const cl = useMemo(() => particleTexture("Cl⁻", "#34c759"), []);
  // Zn²⁺ leave the zinc plate into the solution; Cu²⁺ in the solution go to the copper plate and settle on it
  const znInit = useMemo(
    () =>
      (_: number, r: () => number): V3 => [-BX + (r() - 0.5) * 2.4, 0.6 + r() * 2.3, (r() - 0.5) * 1.6],
    [],
  );
  const znStep = useMemo(
    () =>
      (p: V3, dt: number, r: () => number): V3 => {
        const away = p[0] >= -BX ? 1 : -1;
        let x = p[0] + away * v * 0.9 * dt;
        if (Math.abs(x + BX) > 1.35) x = -BX + away * 0.08 * (r() < 0.5 ? 1 : -1);
        return [x, p[1] + (r() - 0.5) * 0.1 * dt, p[2]];
      },
    [v],
  );
  const cuInit = useMemo(
    () =>
      (_: number, r: () => number): V3 => [BX + (r() - 0.5) * 2.4, 0.6 + r() * 2.3, (r() - 0.5) * 1.6],
    [],
  );
  const cuStep = useMemo(
    () =>
      (p: V3, dt: number, r: () => number): V3 => {
        const to = p[0] >= BX ? -1 : 1;
        let x = p[0] + to * v * 0.9 * dt;
        if (Math.abs(x - BX) < 0.1) x = BX + (r() < 0.5 ? -1 : 1) * (0.9 + r() * 0.4);
        return [x, p[1] + (r() - 0.5) * 0.1 * dt, p[2]];
      },
    [v],
  );
  const stub = (x: number, s: number): V3[] => [
    [x, 5.2, 0],
    [x, 6.2, 0],
    [x + s * 2, 6.2, 0],
  ];
  return (
    <group>
      {[-BX, BX].map((x) => (
        <Piece key={x} shell label={x > 0 ? { text: P().beaker, at: [x + 1.5, 3.6, 0.4], to: [1.6, 1.0, 0.4] } : undefined}>
          <Turned profile={beaker} look={GLASS} position={[x, 0, 0]} segments={64} />
        </Piece>
      ))}
      <Piece
        label={[
          { text: P().znso4, at: [-BX - 0.8, 1.4, 1.2], to: [-1.8, -1.4, 0.6] },
          { text: P().cuso4, at: [BX + 0.8, 1.4, 1.2], to: [1.8, -1.4, 0.6] },
        ]}
      >
        <Turned profile={ringProfile(0, 1.53, 0.37, 3.1)} look={ZNSO4} position={[-BX, 0, 0]} />
        <Turned profile={ringProfile(0, 1.53, 0.37, 3.1)} look={CUSO4} position={[BX, 0, 0]} />
        <Particles count={26} init={znInit} step={znStep} tex={zn} />
        <Particles count={26} init={cuInit} step={cuStep} tex={cu} />
      </Piece>
      <Piece
        offset={[0, 3.6, 0]}
        label={[
          { text: P().zinc, at: [-BX - 0.5, 4.6, 0.06], to: [-1.8, 1.2, 0.6] },
          { text: P().copper, at: [BX + 0.5, 4.6, 0.06], to: [1.8, 1.2, 0.6] },
        ]}
      >
        <Block size={[1.0, 4.6, 0.12]} look={ZINC} position={[-BX, 0.6, 0]} whole />
        <Block size={[1.0, 4.6, 0.12]} look={COPPER} position={[BX, 0.6, 0]} whole />
        {on && (
          <>
            <Wire points={stub(-BX, -1)} look={{ color: "#2b2d31", rough: 0.5 }} r={0.09} />
            <Wire points={stub(BX, 1)} look={{ color: "#e5484d", rough: 0.5 }} r={0.09} />
          </>
        )}
        {/* electrons leave the zinc (−) by the wire and come back to the copper (+) */}
        <Electrons points={stub(-BX, -1)} side="+" drift={dcFlow.drift} />
        <Electrons points={stub(BX, 1)} side="-" drift={dcFlow.drift} />
      </Piece>
      <Piece offset={[0, 2.6, 0]} label={{ text: P().bridge, at: [0, 5.25, 0.2], to: [0.4, 1.4, 0.6] }}>
        <Wire points={BRIDGE} look={GLASS} r={0.22} />
        <Wire points={BRIDGE} look={GEL} r={0.15} />
        {/* in the bridge, K⁺ go towards the copper side, Cl⁻ towards the zinc side */}
        <Electrons points={BRIDGE} side="-" drift={dcFlow.drift} tex={k} spacing={0.9} size={0.32} />
        <Electrons points={[...BRIDGE].reverse()} side="-" drift={dcFlow.drift} tex={cl} spacing={0.9} size={0.32} />
      </Piece>
    </group>
  );
}

// ---- the zinc–carbon AA cell -------------------------------------------------------------------------------------------
function Print({
  text,
  position,
  rotation,
  size,
  color = "#ffffff",
}: {
  text: string;
  position: V3;
  rotation?: V3;
  size: [number, number];
  color?: string;
}) {
  const tex = useMemo(() => labelTexture(text, color, 800, 512, 192), [text, color]);
  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} depthWrite={false} />
    </mesh>
  );
}

/** one zinc–carbon cell standing at (x, y0): zinc can, separator, MnO₂ paste, carbon rod, seal */
function CellBody({ x = 0, y0, r, h }: { x?: number; y0: number; r: number; h: number }) {
  const top = y0 + h;
  return (
    <group position={[x, 0, 0]}>
      <Turned
        profile={[
          [0, y0 + 0.05],
          [r - 0.02, y0 + 0.05],
          [r - 0.02, top - 0.4],
          [r - 0.1, top - 0.4],
          [r - 0.1, y0 + 0.13],
          [0, y0 + 0.13],
        ]}
        look={ZINC}
      />
      <Turned profile={ringProfile(r - 0.15, r - 0.1, y0 + 0.15, top - 0.6)} look={PAPER} />
      <Turned profile={ringProfile(0.32 * (r / 1.4), r - 0.15, y0 + 0.15, top - 0.8)} look={MIX} />
      <Turned profile={ringProfile(0, 0.3 * (r / 1.4), y0 + 0.3, top)} look={CARBON} />
      <Turned profile={ringProfile(0.3 * (r / 1.4), r - 0.1, top - 0.75, top - 0.4)} look={SEAL} />
    </group>
  );
}

function ZincCarbon({ flow }: { flow: number }) {
  const view = useStudyView();
  const on = useCircuitOn();
  const v = Math.max(0, flow);
  const y0 = 0.8;
  const h = 5;
  const zn = useMemo(() => particleTexture("Zn²⁺", "#8e8e93"), []);
  // Zn²⁺ leave the can's inside wall into the paste
  const init = useMemo(
    () =>
      (_: number, r: () => number): V3 => {
        const a = r() * Math.PI * 2;
        const rad = 0.5 + r() * 0.7;
        return [rad * Math.sin(a), y0 + 0.4 + r() * 3.6, rad * Math.cos(a)];
      },
    [],
  );
  const step = useMemo(
    () =>
      (p: V3, dt: number, r: () => number): V3 => {
        const rad = Math.hypot(p[0], p[2]);
        const a = Math.atan2(p[0], p[2]);
        let nr = rad - v * 0.5 * dt;
        if (nr < 0.45) nr = 1.15 - r() * 0.05;
        return [nr * Math.sin(a), p[1], nr * Math.cos(a)];
      },
    [v],
  );
  const plus: V3[] = [
    [0, y0 + h + 0.35, 0],
    [0, y0 + h + 1.4, 0],
    [2.2, y0 + h + 1.4, 0],
  ];
  const minus: V3[] = [
    [0, y0 - 0.05, 0],
    [0, 0.15, 0],
    [-2.4, 0.15, 0],
  ];
  return (
    <group>
      <Piece offset={[3.4, 0, 0]} shell label={{ text: P().jacket, at: [-1.0, y0 + 4.2, 1.0], to: [-1.8, 1.2, 0.4] }}>
        <Turned profile={ringProfile(1.4, 1.47, y0, y0 + h)} look={{ color: "#d62f2f", rough: 0.4 }} />
        {view === "outside" && (
          <Print text="1.5V" position={[1.47 * Math.sin(0.6), y0 + 2.6, 1.47 * Math.cos(0.6)]} rotation={[0, 0.6, 0]} size={[1.4, 0.55]} />
        )}
      </Piece>
      <Piece
        label={[
          { text: P().can, at: [1.36, y0 + 3.4, 0], to: [2.2, 0.8, 0.8] },
          { text: P().separator, at: [1.27, y0 + 2.4, 0], to: [2.4, -0.2, 0.8] },
          { text: P().mix, at: [0.8, y0 + 1.4, 0], to: [2.6, -1.0, 0.8] },
          { text: P().rod, at: [0.2, y0 + 3.0, 0], to: [-2.2, 1.8, 1.2] },
        ]}
      >
        <CellBody y0={y0} r={1.4} h={h} />
        <Particles count={30} init={init} step={step} tex={zn} size={0.26} />
      </Piece>
      <Piece offset={[0, 2.2, 0]} label={{ text: P().cap, at: [0.3, y0 + h + 0.3, 0], to: [1.8, 0.8, 0.4] }}>
        <Turned profile={ringProfile(0, 0.45, y0 + h - 0.02, y0 + h + 0.35)} look={NICKEL} whole />
        {on && <Wire points={plus} look={{ color: "#e5484d", rough: 0.5 }} r={0.09} />}
        <Electrons points={plus} side="-" drift={dcFlow.drift} />
      </Piece>
      <Piece offset={[0, -1.2, 0]} label={{ text: P().bottom, at: [1.0, y0, 0.3], to: [1.8, -0.6, 0.6] }}>
        <Turned profile={ringProfile(0, 1.38, y0 - 0.06, y0 + 0.04)} look={NICKEL} />
        {on && <Wire points={minus} look={{ color: "#2b2d31", rough: 0.5 }} r={0.09} />}
        <Electrons points={minus} side="+" drift={dcFlow.drift} />
      </Piece>
    </group>
  );
}

// ---- the flat 4.5 V battery ----------------------------------------------------------------------------------------
function Flat() {
  const view = useStudyView();
  const xs = [-2.1, 0, 2.1];
  const y0 = 0.45;
  const h = 5.3;
  const top = y0 + h;
  // series: the − strip to the first can, each rod to the next can, the last rod to the + strip
  const links: V3[][] = [
    [
      [xs[0] + 0.3, top + 0.02, 0],
      [xs[0] + 0.3, top + 0.35, 0],
      [xs[1] - 0.85, top + 0.35, 0],
      [xs[1] - 0.85, top - 0.4, 0],
    ],
    [
      [xs[1] + 0.3, top + 0.02, 0],
      [xs[1] + 0.3, top + 0.35, 0],
      [xs[2] - 0.85, top + 0.35, 0],
      [xs[2] - 0.85, top - 0.4, 0],
    ],
  ];
  const minus: V3[] = [
    [xs[0] - 0.85, top - 0.4, 0],
    [-1.1, top + 0.4, 0],
    [-1.1, top + 2.9, 0],
  ];
  const plus: V3[] = [
    [xs[2] + 0.3, top + 0.02, 0],
    [1.1, top + 0.4, 0],
    [1.1, top + 1.7, 0],
  ];
  return (
    <group>
      <Piece offset={[0, 7.4, 0]} shell label={{ text: P().box, at: [-2.6, 4.4, 1.2], to: [-1.8, 1.2, 0.4] }}>
        <Block size={[6.6, h + 0.5, 2.4]} look={{ color: "#e24a2b", rough: 0.6 }} wall={0.1} position={[0, 0.2, 0]} />
        {view === "outside" && <Print text="4,5 V" position={[0, 3.2, 1.21]} size={[3.2, 1.2]} />}
      </Piece>
      <Piece
        label={[
          { text: P().cellInside, at: [xs[2] + 0.9, 3.4, 0], to: [2.2, 0.8, 0.8] },
          { text: P().link, at: [xs[1] - 0.3, top + 0.35, 0], to: [0.6, 2.6, 0.6] },
        ]}
      >
        {xs.map((x) => (
          <CellBody key={x} x={x} y0={y0} r={0.95} h={h} />
        ))}
        {links.map((l, k) => (
          <Wire key={k} points={l} look={TIN} r={0.05} />
        ))}
      </Piece>
      <Piece
        offset={[0, 1.6, 0]}
        label={[
          { text: P().long, at: [-1.1, top + 2.5, 0], to: [-1.8, 0.6, 0.4] },
          { text: P().short, at: [1.1, top + 1.5, 0], to: [1.8, 0.6, 0.4] },
        ]}
      >
        <Block size={[0.6, 2.6, 0.06]} look={BRASS} position={[-1.1, top + 0.4, 0]} whole />
        <Block size={[0.6, 1.4, 0.06]} look={BRASS} position={[1.1, top + 0.4, 0]} whole />
        <Wire points={minus.slice(0, 2)} look={TIN} r={0.05} />
        <Wire points={plus.slice(0, 2)} look={TIN} r={0.05} />
        <Electrons points={minus} side="+" drift={dcFlow.drift} />
        <Electrons points={plus} side="-" drift={dcFlow.drift} />
      </Piece>
    </group>
  );
}
