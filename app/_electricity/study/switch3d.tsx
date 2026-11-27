"use client";
// Electricity Lab, study of parts: switches in 3D — the knife switch (a copper blade on a hinge, closing into a clip),
// the push button (a cap on a spring pushing a contact plate onto two fixed contacts) and the two-way switch (a lever on
// a common terminal C, turning to contact 1 or 2). Clicking the moving part works it. Electrons flow while it is closed.

import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { S } from "../strings";
import { setCursor } from "../view3d/theme";
import { labelTexture } from "../view3d/textures";
import { Electrons, useCircuitOn } from "./charges3d";
import { dcFlow } from "./dc";
import { helixGeometry, ringProfile } from "./geometry";
import { type SwitchState, solveSwitch } from "./p6";
import { Block, type Look, Mat, Piece, TIN, Turned, Wire } from "./pieces";

type V3 = [number, number, number];
const P = () => S.study.switches.pieces;

const WOOD: Look = { color: "#d9b98a", rough: 0.8 };
const COPPER: Look = { color: "#c87533", metal: 0.55, rough: 0.35 };
const BRASS: Look = { color: "#d4b25a", metal: 0.6, rough: 0.3 };
const DARK: Look = { color: "#2b2d31", rough: 0.5 };
const RED: Look = { color: "#e5484d", rough: 0.45 };
const STEEL: Look = { color: "#9aa0a6", metal: 0.55, rough: 0.35 };

export function switchFrame(st: SwitchState, view: string): { center: V3; radius: number } {
  const out = view === "exploded";
  if (st.model === "push") return out ? { center: [0, 3.2, 0], radius: 5.2 } : { center: [0, 2.6, 0], radius: 4 };
  return out ? { center: [0, 2.6, 0], radius: 6.2 } : { center: [0, 2.2, 0], radius: 5.2 };
}

export function Switch3D({ st, onToggle }: { st: SwitchState; onToggle: () => void }) {
  if (st.model === "push") return <Push st={st} onToggle={onToggle} />;
  if (st.model === "twoway") return <TwoWay st={st} onToggle={onToggle} />;
  return <Knife st={st} onToggle={onToggle} />;
}

/** a part that moves (turns or slides) to where the switch puts it, smoothly */
function Moves({ at, rot, pos, children, onClick }: { at: V3; rot?: V3; pos?: V3; children: ReactNode; onClick: () => void }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 14);
    if (rot) {
      g.rotation.x += (rot[0] - g.rotation.x) * k;
      g.rotation.y += (rot[1] - g.rotation.y) * k;
      g.rotation.z += (rot[2] - g.rotation.z) * k;
    }
    if (pos) g.position.lerp(new THREE.Vector3(...pos), k);
  });
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onClick();
  };
  return (
    <group position={at}>
      <group ref={ref} onClick={click} onPointerOver={() => setCursor("pointer")} onPointerOut={() => setCursor("")}>
        {children}
      </group>
    </group>
  );
}

function Print({ text, position, size, color = "#1d1d1f" }: { text: string; position: V3; size: [number, number]; color?: string }) {
  const tex = useMemo(() => labelTexture(text, color, 800, 160, 160), [text, color]);
  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} depthWrite={false} />
    </mesh>
  );
}

/** a terminal post with its nut, standing on the base */
function Post({ x, z = 0, y0, look = BRASS }: { x: number; z?: number; y0: number; look?: Look }) {
  return (
    <group position={[x, 0, z]}>
      <Turned profile={ringProfile(0, 0.18, y0, y0 + 0.9)} look={STEEL} whole />
      <Turned profile={ringProfile(0, 0.36, y0 + 0.2, y0 + 0.5)} look={look} whole />
    </group>
  );
}

const Y0 = 1.0;
const BASE_TOP = Y0 + 0.4;

// ---- the knife switch ------------------------------------------------------------------------------------------------
function Knife({ st, onToggle }: { st: SwitchState; onToggle: () => void }) {
  const on = useCircuitOn();
  const lit = solveSwitch(st).lit;
  const hingeY = BASE_TOP + 0.75;
  const path: V3[] = [
    [-3.0, BASE_TOP + 0.6, 0],
    [-2.4, hingeY, 0],
    [2.3, hingeY, 0],
    [3.0, BASE_TOP + 0.6, 0],
  ];
  return (
    <group>
      <Piece offset={[0, -1.4, 0]} label={{ text: P().base, at: [-3.2, BASE_TOP, 1.4], to: [-1.2, -1.2, 0.6] }}>
        <Block size={[7.4, 0.4, 3]} look={WOOD} position={[0, Y0, 0]} />
        <Post x={-3.0} y0={BASE_TOP} look={RED} />
        <Post x={3.0} y0={BASE_TOP} look={DARK} />
      </Piece>
      <Piece
        offset={[0, -0.6, 0]}
        label={[
          { text: P().hinge, at: [-2.4, hingeY - 0.3, 0.35], to: [-1.2, -1.4, 1.0] },
          { text: P().clip, at: [2.4, hingeY - 0.2, 0.3], to: [1.2, -1.4, 1.0] },
        ]}
      >
        {[-0.22, 0.22].map((z) => (
          <group key={z}>
            <Block size={[0.5, 1.0, 0.1]} look={COPPER} position={[-2.4, BASE_TOP, z]} whole />
            <Block size={[0.5, 1.0, 0.1]} look={COPPER} position={[2.4, BASE_TOP, z]} whole />
          </group>
        ))}
      </Piece>
      <Piece
        offset={[0, 2.4, 0]}
        label={[
          { text: P().blade, at: [0, hingeY + 0.06, 0], to: [0.4, 1.6, 0.6] },
          { text: P().handle, at: [3.0, hingeY + 0.9, 0], to: [1.2, 1.2, 0.4] },
        ]}
      >
        <Moves at={[-2.4, hingeY, 0]} rot={[0, 0, st.closed ? 0 : 0.85]} onClick={onToggle}>
          <Block size={[5.0, 0.12, 0.32]} look={COPPER} position={[2.4, -0.06, 0]} whole />
          <Block size={[0.4, 1.4, 0.4]} look={DARK} position={[5.2, -0.1, 0]} whole />
          <Turned profile={ringProfile(0, 0.08, -0.3, 0.3)} axis="z" look={STEEL} whole />
        </Moves>
      </Piece>
      {on && lit && <Electrons points={path} side="-" drift={dcFlow.drift} spacing={0.4} size={0.22} />}
    </group>
  );
}

// ---- the push button -------------------------------------------------------------------------------------------------
function Push({ st, onToggle }: { st: SwitchState; onToggle: () => void }) {
  const on = useCircuitOn();
  const lit = solveSwitch(st).lit;
  const d = st.closed ? -0.35 : 0;
  const spring = useRef<THREE.Group>(null);
  useFrame(() => {
    // the spring is squeezed as the cap goes down
    const g = spring.current;
    if (g) g.scale.y += ((st.closed ? 0.72 : 1) - g.scale.y) * 0.25;
  });
  const path: V3[] = [
    [-0.55, 0.2, 0],
    [-0.55, 1.35, 0],
    [0.55, 1.35, 0],
    [0.55, 0.2, 0],
  ];
  return (
    <group>
      <Piece offset={[2.8, 0, 0]} shell label={{ text: P().body, at: [-1.1, 2.6, 0.4], to: [-1.4, 0.8, 0.4] }}>
        <Turned
          profile={[
            [0.9, 1.0],
            [1.2, 1.0],
            [1.2, 3.2],
            [0.9, 3.2],
            [0.9, 1.0],
          ]}
          look={DARK}
        />
        <Turned profile={ringProfile(0, 1.2, 0.8, 1.0)} look={DARK} />
      </Piece>
      <Piece
        offset={[0, 2.6, 0]}
        label={[
          { text: P().cap, at: [0.5, 4.0 + d, 0.4], to: [1.4, 0.8, 0.4] },
          { text: P().plate, at: [0.7, 1.65 + d, 0.2], to: [1.8, -0.4, 0.8] },
        ]}
      >
        <Moves at={[0, 0, 0]} pos={[0, d, 0]} onClick={onToggle}>
          <Turned profile={ringProfile(0, 0.8, 3.2, 4.0)} look={RED} whole />
          <Turned profile={ringProfile(0, 0.14, 1.7, 3.2)} look={STEEL} whole />
          <Turned profile={ringProfile(0, 0.75, 1.55, 1.7)} look={COPPER} whole />
        </Moves>
      </Piece>
      <Piece offset={[0, 1.2, 0]} label={{ text: P().spring, at: [-0.35, 2.4, 0.3], to: [-1.6, 0.6, 0.6] }}>
        <group ref={spring} position={[0, 1.75, 0]}>
          <mesh geometry={helixGeometry(0, 1.4, 0.35, 7, 0, 0.04, false)} rotation={[0, 0, Math.PI / 2]}>
            <Mat {...STEEL} />
          </mesh>
        </group>
      </Piece>
      <Piece offset={[0, -1.0, 0]} label={{ text: P().fixed, at: [0.55, 1.3, 0.2], to: [1.6, -0.6, 0.6] }}>
        {[-0.55, 0.55].map((x) => (
          <group key={x}>
            <Block size={[0.4, 0.2, 0.4]} look={COPPER} position={[x, 1.1, 0]} whole />
            <Wire
              points={[
                [x, 1.1, 0],
                [x, 0.2, 0],
              ]}
              look={TIN}
              r={0.06}
            />
          </group>
        ))}
      </Piece>
      {on && lit && <Electrons points={path} side="-" drift={dcFlow.drift} spacing={0.3} size={0.2} />}
    </group>
  );
}

// ---- the two-way switch ------------------------------------------------------------------------------------------------
function TwoWay({ st, onToggle }: { st: SwitchState; onToggle: () => void }) {
  const on = useCircuitOn();
  const lit = solveSwitch(st).lit;
  const y = BASE_TOP + 0.55;
  const to = st.closed ? 1 : -1;
  const path: V3[] = [
    [-2.6, y, 0],
    [2.3, y, to * 1.0],
    [2.9, y, to * 1.0],
  ];
  return (
    <group>
      <Piece offset={[0, -1.4, 0]} label={{ text: P().base, at: [-3.2, BASE_TOP, 1.6], to: [-1.2, -1.2, 0.6] }}>
        <Block size={[7.4, 0.4, 4]} look={WOOD} position={[0, Y0, 0]} />
        <Print text="C" position={[-3.0, BASE_TOP + 0.01, 1.2]} size={[0.6, 0.6]} />
        <Print text="1" position={[3.0, BASE_TOP + 0.01, -1.9]} size={[0.6, 0.6]} />
        <Print text="2" position={[3.0, BASE_TOP + 0.01, 1.9]} size={[0.6, 0.6]} />
      </Piece>
      <Piece
        offset={[0, -0.6, 0]}
        label={[
          { text: P().common, at: [-2.6, y, 0.3], to: [-1.2, 1.4, 0.8] },
          { text: P().contact1, at: [2.5, y, -1.0], to: [1.0, 1.2, -0.8] },
          { text: P().contact2, at: [2.5, y, 1.0], to: [1.0, -1.4, 1.0] },
        ]}
      >
        <Post x={-3.0} y0={BASE_TOP} look={DARK} />
        <Post x={3.0} z={-1.0} y0={BASE_TOP} />
        <Post x={3.0} z={1.0} y0={BASE_TOP} />
        {[-1, 1].map((s) => (
          <Block key={s} size={[0.5, 0.7, 0.5]} look={COPPER} position={[2.4, BASE_TOP, s * 1.0]} whole />
        ))}
        <Turned profile={ringProfile(0, 0.3, BASE_TOP, y + 0.1)} look={COPPER} position={[-2.6, 0, 0]} whole />
      </Piece>
      <Piece offset={[0, 2.0, 0]} label={{ text: P().lever, at: [0, y + 0.08, 0], to: [0.4, 1.6, 0.4] }}>
        <Moves at={[-2.6, y, 0]} rot={[0, -Math.atan2(to * 1.0, 4.9), 0]} onClick={onToggle}>
          <Block size={[5.0, 0.14, 0.32]} look={COPPER} position={[2.5, -0.07, 0]} whole />
          <Block size={[0.4, 1.0, 0.4]} look={DARK} position={[3.4, 0.07, 0]} whole />
        </Moves>
      </Piece>
      {on && lit && <Electrons points={path} side="-" drift={dcFlow.drift} spacing={0.4} size={0.22} />}
    </group>
  );
}
