"use client";
// Electricity Lab, study of parts: what every studied part is made of in 3D. A piece is a group that moves out to its
// place in the exploded view, turns see-through in the X-ray view if it is a casing, and carries its name in the cut
// and exploded views (a label at the end of a thin line).

import { Html, Line } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { labelRegistry, useStudyPhoto } from "./capture";
import { useChargeGlow } from "./charges3d";
import { AXIS_ROT, CUTS, type Profile, boxGeometry, latheGeometry, ringsGeometry, wireGeometry } from "./geometry";

export type StudyView = "outside" | "cut" | "exploded" | "xray";
export const STUDY_VIEWS: StudyView[] = ["outside", "cut", "exploded", "xray"];

const ViewCtx = createContext<StudyView>("outside");
const ShellCtx = createContext(false);
export const ViewProvider = ViewCtx.Provider;
export const useStudyView = () => useContext(ViewCtx);

type V3 = [number, number, number];

export interface PieceLabel {
  text: string;
  /** the point named, in the piece's own place */
  at: V3;
  /** where the label sits, from that point */
  to: V3;
  /** views it is shown in (cut and exploded unless said) */
  views?: StudyView[];
}

/** a piece: moved by `offset` in the exploded view; `shell` = a casing (see-through in X-ray) */
export function Piece({
  offset = [0, 0, 0],
  shell,
  label,
  children,
  hidden,
}: {
  offset?: V3;
  shell?: boolean;
  label?: PieceLabel | PieceLabel[];
  children: ReactNode;
  hidden?: StudyView[];
}) {
  const view = useStudyView();
  const ref = useRef<THREE.Group>(null);
  const target = useMemo(() => new THREE.Vector3(), []);
  const out = view === "exploded";
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    target.set(...(out ? offset : ([0, 0, 0] as V3)));
    g.position.lerp(target, 1 - Math.exp(-Math.min(dt, 0.1) * 6));
  });
  const labels = label ? (Array.isArray(label) ? label : [label]) : [];
  return (
    <ShellCtx.Provider value={!!shell}>
      <group ref={ref} visible={!hidden?.includes(view)}>
        {children}
        {labels
          .filter((l) => !hidden?.includes(view) && (l.views ?? ["cut", "exploded"]).includes(view))
          .map((l) => (
            <Label key={l.text} {...l} />
          ))}
      </group>
    </ShellCtx.Provider>
  );
}

function Label({ text, at, to }: PieceLabel) {
  const end: V3 = [at[0] + to[0], at[1] + to[1], at[2] + to[2]];
  // a picture for an exam draws the labels itself (names, numbers or none): their line and dot leave the 3D picture
  const photo = useStudyPhoto();
  const atRef = useRef<THREE.Group>(null);
  const endRef = useRef<THREE.Group>(null);
  useEffect(() => {
    if (!atRef.current || !endRef.current) return;
    const reg = { text, at: atRef.current, end: endRef.current };
    labelRegistry.add(reg);
    return () => labelRegistry.remove(reg);
  }, [text]);
  return (
    <>
      <group ref={atRef} position={at} />
      <group ref={endRef} position={end} />
      {!photo && (
        <>
          <Line points={[at, end]} color="#8e8e93" lineWidth={1} transparent opacity={0.9} depthTest={false} renderOrder={10} />
          <mesh position={at} renderOrder={10}>
            <sphereGeometry args={[0.07, 12, 12]} />
            <meshBasicMaterial color="#8e8e93" depthTest={false} />
          </mesh>
        </>
      )}
      <Html position={end} center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
        <div
          className="whitespace-nowrap rounded-full bg-(--e-panel) px-2.5 py-1 text-[12px] font-medium text-(--e-ink) shadow-(--e-card-shadow)"
          data-testid="piece-label"
        >
          {text}
        </div>
      </Html>
    </>
  );
}

export interface Look {
  color: string;
  metal?: number;
  rough?: number;
  /** see-through material (glass, thin plastic) */
  opacity?: number;
  /** a plate of the capacitor: glows red (+) or blue (−) as it charges, while the circuit is on */
  charge?: "+" | "-";
  /** a glow read every frame while the circuit is on: its colour and strength */
  emit?: () => [string, number];
}

/** the material of a piece: see-through when it is a casing in the X-ray view */
export function Mat({ color, metal = 0, rough = 0.5, opacity, charge, emit }: Look) {
  const glow = useChargeGlow(charge, emit);
  const view = useStudyView();
  const shell = useContext(ShellCtx);
  const ghost = view === "xray" && shell;
  // a charged plate stays a little visible, so its charges can be seen through it
  const o = ghost ? (charge ? 0.3 : 0.09) : (opacity ?? 1);
  return (
    <meshStandardMaterial
      ref={glow}
      color={color}
      metalness={ghost ? 0 : metal}
      roughness={ghost ? 0.2 : rough}
      transparent={o < 1}
      opacity={o}
      depthWrite={o >= 1}
      side={THREE.DoubleSide}
    />
  );
}

/** a round piece: its profile (r, y) turned around y (axis "y") or around z (axis "z", facing the camera); opened in
 * the cut view unless `whole` */
export function Turned({
  profile,
  look,
  axis = "y",
  position,
  whole,
  segments,
}: {
  profile: Profile;
  look: Look;
  axis?: "x" | "y" | "z";
  position?: V3;
  whole?: boolean;
  segments?: number;
}) {
  const cut = useStudyView() === "cut" && !whole;
  const geo = latheGeometry(profile, cut ? CUTS[axis] : null, segments);
  return (
    <mesh geometry={geo} position={position} rotation={AXIS_ROT[axis]} castShadow receiveShadow>
      <Mat {...look} />
    </mesh>
  );
}

/** many thin rings of one material around one axis (the layers of a roll or a winding), opened in the cut view */
export function Rings({
  rings,
  look,
  axis = "y",
  position,
}: {
  rings: [number, number, number, number][];
  look: Look;
  axis?: "x" | "y" | "z";
  position?: V3;
}) {
  const cut = useStudyView() === "cut";
  return (
    <mesh geometry={ringsGeometry(rings, cut ? CUTS[axis] : null)} position={position} rotation={AXIS_ROT[axis]} castShadow receiveShadow>
      <Mat {...look} />
    </mesh>
  );
}

/** a box standing on its base at `position`; opened in the cut view unless `whole`; hollow with `wall` */
export function Block({
  size,
  look,
  position,
  rotation,
  wall,
  whole,
}: {
  size: V3;
  look: Look;
  position?: V3;
  rotation?: V3;
  wall?: number;
  whole?: boolean;
}) {
  const cut = useStudyView() === "cut" && !whole;
  const geo = boxGeometry(size[0], size[1], size[2], cut, wall);
  return (
    <mesh geometry={geo} position={position} rotation={rotation} castShadow receiveShadow>
      <Mat {...look} />
    </mesh>
  );
}

/** a wire through points */
export function Wire({ points, look = TIN, r }: { points: V3[]; look?: Look; r?: number }) {
  return (
    <mesh geometry={wireGeometry(points, r)} castShadow>
      <Mat {...look} />
    </mesh>
  );
}

export const TIN: Look = { color: "#c9ccd1", metal: 0.6, rough: 0.32 };
export const ALU: Look = { color: "#dfe3e8", metal: 0.5, rough: 0.34 };
export const RUBBER: Look = { color: "#2b2d31", rough: 0.8 };
