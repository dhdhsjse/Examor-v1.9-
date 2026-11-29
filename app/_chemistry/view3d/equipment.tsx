"use client";
// The rest of the bench's pieces in 3D (phase 2): racks, funnels, flasks' rings, stoppers, the gas syringe, the trough and
// baths, the heating mantle, burner and tripod, condensers and the distillation set-up, electrodes and the salt bridge,
// meters, the supply, the balance, the small tools. Each is drawn in its own frame in mm (its bottom's centre at the origin,
// y up, the viewer on +z) to the sizes of its solid bodies (core/bodies.ts): what is seen is what collides.

import { RoundedBox } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { FLAME, RACK, SYRINGE, specOf } from "../catalog/glass";
import { depthOfBox, HOLDER_HANDLE } from "../core/bodies";
import { stopperHoles, terminalLocal } from "../ui/draw";
import { BLACK, CLEAR_PLASTIC, CORK, DARK, GLASS, GLASS_PICKED, JACKET, METAL, PLASTIC, Picked, PTFE, PTFE_KEY, type Look3D } from "./materials";
import { colourOf } from "./geometry";
import { labelTexture, printTexture, scaleTexture, screenTexture, wireMeshTexture } from "./textures";

type V = Look3D;
const glassOf = (v: V) => (v.selected ? GLASS_PICKED : GLASS);
const WOOD = new THREE.MeshStandardMaterial({ color: "#d9b27c", roughness: 0.8 });
const RUBBER = new THREE.MeshStandardMaterial({ color: "#4a4d55", roughness: 0.85 });
const STEEL = new THREE.MeshStandardMaterial({ color: "#d6d9de", roughness: 0.35, metalness: 0.45 });
const ZINC = new THREE.MeshStandardMaterial({ color: "#a9b0b8", roughness: 0.4, metalness: 0.6 });
const COPPER = new THREE.MeshStandardMaterial({ color: "#c8794a", roughness: 0.35, metalness: 0.6 });
const GRAPHITE = new THREE.MeshStandardMaterial({ color: "#2b2d30", roughness: 0.7 });
const RED = new THREE.MeshStandardMaterial({ color: "#d63b30", roughness: 0.5 });
const GEL = new THREE.MeshStandardMaterial({ color: "#f2ead2", transparent: true, opacity: 0.8, roughness: 0.4 });

/** a lathe from (radius, height) points, mm; kept until its points change (compared by their text) */
function useLathe(points: [number, number][], segments = 40): THREE.LatheGeometry {
  const key = JSON.stringify(points);
  const g = useMemo(
    () =>
      new THREE.LatheGeometry(
        (JSON.parse(key) as [number, number][]).map(([r, y]) => new THREE.Vector2(r, y)),
        segments,
      ),
    [key, segments],
  );
  useEffect(() => () => g.dispose(), [g]);
  return g;
}

/** a tube along a path of points (mm), its radius r */
function useTube(points: [number, number, number][], r: number): THREE.TubeGeometry {
  const key = JSON.stringify(points);
  const g = useMemo(() => {
    const pts = (JSON.parse(key) as [number, number, number][]).map((p) => new THREE.Vector3(...p));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.05), 64, r, 12, false);
  }, [key, r]);
  useEffect(() => () => g.dispose(), [g]);
  return g;
}

/** words printed flat on a face (facing +z): centre `at`, w × h mm */
function Print({
  text,
  at,
  w,
  h,
  light,
  rotation,
}: {
  text: string;
  at: [number, number, number];
  w: number;
  h: number;
  light?: boolean;
  rotation?: [number, number, number];
}) {
  const px = (mm: number) => Math.min(1024, Math.max(32, Math.round(mm * 16)));
  return (
    <mesh position={at} rotation={rotation} raycast={() => null}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={printTexture(text, light, px(w), px(h))} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

/** a round knob on a front face (facing +z), its pointer line */
function Knob({ at, r = 8 }: { at: [number, number, number]; r?: number }) {
  return (
    <group position={at}>
      <mesh rotation-x={Math.PI / 2} material={BLACK} castShadow>
        <cylinderGeometry args={[r, r * 1.08, 7, 24]} />
      </mesh>
      <mesh position={[0, r * 0.45, 3.6]}>
        <boxGeometry args={[1.4, r * 0.8, 0.4]} />
        <meshBasicMaterial color="#f2f2f7" />
      </mesh>
    </group>
  );
}

/** a small light on a front face: lit (its colour) or grey */
function Light({ at, on, color = "#ff9f0a" }: { at: [number, number, number]; on?: boolean; color?: string }) {
  return (
    <mesh position={at}>
      <circleGeometry args={[3, 16]} />
      <meshBasicMaterial color={on ? color : "#8e8e93"} toneMapped={false} />
    </mesh>
  );
}

/** a screen as large as fits in w × h while keeping the 2:1 shape its reading is painted in */
const screenSize = (w: number, h: number): [number, number] => (w / h > 2 ? [h * 2, h] : [w, w / 2]);

/** a small display on a front face (facing +z): its lines, as large as fits in w × h keeping its shape; dim when off */
export function Lcd({
  lines,
  at,
  w,
  h,
  off,
  align,
}: {
  lines: string[];
  at: [number, number, number];
  w: number;
  h: number;
  off?: boolean;
  align?: "left" | "right";
}) {
  return (
    <mesh position={at} raycast={() => null}>
      <planeGeometry args={screenSize(w, h)} />
      <meshBasicMaterial map={screenTexture(lines, align, off)} toneMapped={false} />
    </mesh>
  );
}

/** a red light blinking (a logger recording) */
export function RecLight({ at }: { at: [number, number, number] }) {
  const ref = useRef<THREE.MeshBasicMaterial>(null);
  const invalidate = useThree((st) => st.invalidate);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    m.opacity = clock.elapsedTime % 1 < 0.6 ? 1 : 0.2;
    invalidate();
  });
  return (
    <mesh position={at} raycast={() => null}>
      <circleGeometry args={[3.2, 16]} />
      <meshBasicMaterial ref={ref} color="#ff3b30" transparent toneMapped={false} />
    </mesh>
  );
}

/** a stopcock on a burette or a separating funnel, as in the photo: its white body across the tube, a red cap at one end, a
 *  big ribbed white knob at the other; the knob's bar is along the tube when it is open, across it when shut */
export function Stopcock({ y, open }: { y: number; open?: boolean }) {
  return (
    <group position={[0, y, 0]}>
      <mesh rotation-z={Math.PI / 2} material={PTFE} castShadow>
        <cylinderGeometry args={[4.6, 4.6, 26, 20]} />
      </mesh>
      <mesh position={[-15, 0, 0]} rotation-z={Math.PI / 2} castShadow>
        <cylinderGeometry args={[5.6, 5.6, 5, 20]} />
        <meshStandardMaterial color="#c8342b" roughness={0.45} />
      </mesh>
      <mesh position={[16.5, 0, 0]} rotation-z={Math.PI / 2} material={PTFE} castShadow>
        <cylinderGeometry args={[10, 10, 7, 14]} />
      </mesh>
      <mesh position={[20.3, 0, 0]} rotation-x={open ? 0 : Math.PI / 2} material={PTFE_KEY}>
        <boxGeometry args={[1.2, 15, 3]} />
      </mesh>
    </group>
  );
}

/** the test-tube rack: a base, two end posts, the top plate with its holes (the tubes go through them) */
function Rack({ kind, v }: { kind: string; v: V }) {
  const s = specOf(kind);
  const D = depthOfBox(s);
  const top = s.h - 6;
  return (
    <group>
      <RoundedBox args={[s.w, 8, D]} radius={2} smoothness={2} position={[0, 4, 0]} material={WOOD} castShadow receiveShadow>
        <Picked on={v.selected} />
      </RoundedBox>
      {[-1, 1].map((k) => (
        <RoundedBox key={k} args={[8, s.h, D]} radius={2} smoothness={2} position={[k * (s.w / 2 - 4), s.h / 2, 0]} material={WOOD} castShadow />
      ))}
      {/* the top plate: a frame round each hole */}
      {RACK.slotXs.map((x) => (
        <mesh key={x} position={[x, top, 0]} rotation-x={Math.PI / 2} material={WOOD} castShadow>
          <torusGeometry args={[RACK.slotR, 3, 8, 24]} />
        </mesh>
      ))}
      <RoundedBox args={[s.w - 16, 6, 8]} radius={2} smoothness={2} position={[0, top, D / 2 - 6]} material={WOOD} />
      <RoundedBox args={[s.w - 16, 6, 8]} radius={2} smoothness={2} position={[0, top, -D / 2 + 6]} material={WOOD} />
    </group>
  );
}

/** a funnel: its stem, its cone */
function Funnel({ kind, v }: { kind: string; v: V }) {
  const s = specOf(kind);
  const g = useLathe([
    [3.6, 0],
    [3.6, 45],
    [s.w / 2, s.h - 2],
    [s.w / 2 + 1, s.h],
    [s.w / 2 - 1.4, s.h],
    [2.4, 45.5],
    [2.4, 0],
  ]);
  return <mesh geometry={g} material={glassOf(v)} renderOrder={2} />;
}

/** a round-bottom flask stands on a cork ring */
export function CorkRing() {
  return (
    <mesh position={[0, 4, 0]} rotation-x={Math.PI / 2} material={CORK} castShadow>
      <torusGeometry args={[24, 4, 10, 32]} />
    </mesh>
  );
}

/** the wash bottle: a soft white bottle, its cap, its nozzle bent over toward the front */
function WashBottle({ kind, v }: { kind: string; v: V }) {
  const s = specOf(kind);
  const R = s.w / 2;
  const body = useLathe([
    [0, 0],
    [R - 3, 0],
    [R, 4],
    [R, 118],
    [R * 0.6, 136],
    [13, 142],
    [13, 148],
    [0, 148],
  ]);
  const nozzle = useTube(
    [
      [0, 148, 0],
      [0, 170, 0],
      [4, 174, 0],
      [R - 6, 170, 0],
      [R - 4, 160, 0],
    ],
    2,
  );
  return (
    <group>
      <mesh geometry={body} castShadow scale={v.squeezed ? [0.9, 1, 0.9] : [1, 1, 1]}>
        <meshStandardMaterial color="#f3f6fa" roughness={0.6} transparent opacity={0.86} />
        <Picked on={v.selected} />
      </mesh>
      <mesh position={[0, 152, 0]} material={PLASTIC}>
        <cylinderGeometry args={[14, 14, 10, 24]} />
      </mesh>
      <mesh geometry={nozzle} material={PLASTIC} />
      <mesh position={[0, 60, R + 0.3]}>
        <planeGeometry args={[34, 22]} />
        <meshStandardMaterial map={labelTexture(["H₂O"], "#5ac8fa")} />
      </mesh>
    </group>
  );
}

/** a solid's jar: wide glass, its powder or crystals, a lid, its label */
function Jar({ kind, v }: { kind: string; v: V }) {
  const s = specOf(kind);
  const R = s.w / 2;
  const body = useLathe([
    [0, 0],
    [R - 3, 0],
    [R, 4],
    [R, s.h * 0.82],
    [R - 3, s.h * 0.85],
  ]);
  const pile = useLathe([
    [0, 3],
    [R - 3.5, 3],
    [R - 3.5, s.h * 0.4],
    [0, s.h * 0.46],
  ]);
  const solid = colourOf(v.stock ?? "#e8e8e8");
  return (
    <group>
      <mesh geometry={pile} castShadow>
        <meshStandardMaterial color={solid.color} roughness={0.95} />
      </mesh>
      <mesh geometry={body} material={glassOf(v)} renderOrder={2} />
      <mesh position={[0, s.h * 0.91, 0]} material={DARK} castShadow visible={!v.tilted}>
        <cylinderGeometry args={[R - 1, R - 1, s.h * 0.15, 32]} />
        <Picked on={v.selected} />
      </mesh>
      {v.label && (
        <mesh position={[0, s.h * 0.55, 0]} renderOrder={3}>
          <cylinderGeometry args={[R + 0.4, R + 0.4, s.h * 0.26, 32, 1, true, -1.1, 2.2]} />
          <meshStandardMaterial map={labelTexture(v.label, "#34c759")} roughness={0.8} />
        </mesh>
      )}
    </group>
  );
}

/** a rubber stopper, narrower at its bottom, sized to the neck it is in; its holes (for delivery tubes) dark on its top, where
 *  the diagram has them */
function Stopper({ kind, v }: { kind: string; v: V }) {
  const s = specOf(kind);
  const neck = v.neckR ?? 10;
  const rt = neck + 2.5;
  const rb = Math.max(4, neck - 0.5);
  return (
    <group>
      <mesh position={[0, s.h / 2, 0]} material={RUBBER} castShadow>
        <cylinderGeometry args={[rt, rb, s.h, 28]} />
        <Picked on={v.selected} />
      </mesh>
      {stopperHoles(kind, neck).map((x) => (
        <mesh key={x} position={[x, s.h + 0.1, 0]} rotation-x={-Math.PI / 2} material={BLACK}>
          <circleGeometry args={[2.6, 16]} />
        </mesh>
      ))}
    </group>
  );
}

/** the gas syringe on its stand: a glass barrel along the row with its mL scale, its plunger out as far as the gas it holds
 *  pushes it */
function Syringe({ kind, v }: { kind: string; v: V }) {
  const s = specOf(kind);
  const x0 = -s.w / 2 + 4;
  const axis = SYRINGE.axis;
  const out = Math.max(0, Math.min(1, (v.syringeML ?? 0) / SYRINGE.mL)) * SYRINGE.length;
  return (
    <group>
      {/* the stand's two cradles */}
      {[x0 + 30, x0 + SYRINGE.length - 10].map((x) => (
        <RoundedBox key={x} args={[10, axis - 6, 40]} radius={2} smoothness={2} position={[x, (axis - 6) / 2, 0]} material={DARK} castShadow>
          <Picked on={v.selected} />
        </RoundedBox>
      ))}
      {/* the barrel, its nozzle, its scale (0 to 100 mL from the nozzle) */}
      <mesh position={[x0 + 10 + SYRINGE.length / 2, axis, 0]} rotation-z={Math.PI / 2} material={glassOf(v)} renderOrder={2}>
        <cylinderGeometry args={[16, 16, SYRINGE.length, 32, 1, true]} />
      </mesh>
      <mesh position={[x0 + 5, axis, 0]} rotation-z={Math.PI / 2} material={glassOf(v)} renderOrder={2}>
        <cylinderGeometry args={[3, 3, 10, 12]} />
      </mesh>
      <mesh position={[x0 + 12 + SYRINGE.length / 2, axis + 6, 15.4]} rotation-x={-0.38} raycast={() => null} renderOrder={3}>
        <planeGeometry args={[SYRINGE.length + 4, 7]} />
        <meshBasicMaterial map={scaleTexture(0, 100, 10, 2, SYRINGE.length + 4, 7)} transparent depthWrite={false} />
      </mesh>
      {/* the plunger: its seal in the barrel, its rod and handle out to the right */}
      <mesh position={[x0 + 12 + out, axis, 0]} rotation-z={Math.PI / 2} material={RUBBER}>
        <cylinderGeometry args={[15.5, 15.5, 4, 32]} />
      </mesh>
      <mesh position={[x0 + 14 + out + SYRINGE.length * 0.5, axis, 0]} rotation-z={Math.PI / 2} material={glassOf(v)} renderOrder={2}>
        <cylinderGeometry args={[4, 4, SYRINGE.length, 16]} />
      </mesh>
      <mesh
        position={[Math.min(s.w / 2 - 2, x0 + 16 + out + SYRINGE.length), axis, 0]}
        rotation-z={Math.PI / 2}
        material={glassOf(v)}
        renderOrder={2}
      >
        <cylinderGeometry args={[14, 14, 3, 32]} />
      </mesh>
    </group>
  );
}

/** an open tank: the water trough (clear plastic) or a bath; its water up to `level` of its height */
function Tank({
  kind,
  v,
  wall,
  level,
  warm = 0,
  children,
}: {
  kind: string;
  v: V;
  wall: THREE.Material;
  level: number;
  warm?: number;
  children?: React.ReactNode;
}) {
  const s = specOf(kind);
  const D = depthOfBox(s);
  const t = 6;
  return (
    <group>
      <mesh position={[0, t / 2, 0]} material={wall} receiveShadow>
        <boxGeometry args={[s.w, t, D]} />
      </mesh>
      {[-1, 1].map((k) => (
        <group key={k}>
          <mesh position={[k * (s.w / 2 - t / 2), s.h / 2, 0]} material={wall} castShadow>
            <boxGeometry args={[t, s.h, D]} />
            <Picked on={v.selected} />
          </mesh>
          <mesh position={[0, s.h / 2, k * (D / 2 - t / 2)]} material={wall} castShadow>
            <boxGeometry args={[s.w - 2 * t, s.h, t]} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, t + ((s.h - t) * level) / 2, 0]} renderOrder={1}>
        <boxGeometry args={[s.w - 2 * t - 1, (s.h - t) * level, D - 2 * t - 1]} />
        <meshStandardMaterial
          color={warm > 0 ? new THREE.Color("#cfe6f8").lerp(new THREE.Color("#f6d9b8"), warm) : "#cfe6f8"}
          transparent
          opacity={0.55}
          roughness={0.1}
          depthWrite={false}
        />
      </mesh>
      {children}
    </group>
  );
}

const TROUGH_WALL = CLEAR_PLASTIC;

/** the water bath: a steel tank, its rim, its panel (the set temperature, a knob, a light); the ice bath: a clear tub with ice
 *  in its water */
function Bath({ kind, v }: { kind: string; v: V }) {
  const s = specOf(kind);
  const D = depthOfBox(s);
  if (kind === "ice-bath")
    return (
      <Tank kind={kind} v={v} wall={TROUGH_WALL} level={0.62}>
        {[-70, -30, 15, 55, 85].map((x, k) => (
          <mesh key={x} position={[x, 6 + 0.62 * (s.h - 6) - 4, (k % 2 ? 1 : -1) * 30]} rotation={[0.3 * k, 0.5 * k, 0.2]}>
            <boxGeometry args={[18, 14, 18]} />
            <meshPhysicalMaterial color="#f4fbff" transparent opacity={0.7} roughness={0.15} />
          </mesh>
        ))}
      </Tank>
    );
  const tex = screenTexture([v.on ? (v.display ?? "--") : "—"], "right", !v.on);
  return (
    <Tank kind={kind} v={v} wall={STEEL} level={0.72} warm={v.on ? Math.max(0, Math.min(1, ((v.T ?? 25) - 30) / 60)) : 0}>
      {/* the rim round its top */}
      {[-1, 1].map((k) => (
        <group key={k}>
          <mesh position={[0, s.h + 1, k * (D / 2 - 3)]} material={STEEL}>
            <boxGeometry args={[s.w, 2, 6]} />
          </mesh>
          <mesh position={[k * (s.w / 2 - 3), s.h + 1, 0]} material={STEEL}>
            <boxGeometry args={[6, 2, D]} />
          </mesh>
        </group>
      ))}
      {/* the panel on its front */}
      <mesh position={[0, s.h * 0.4, D / 2 + 1]} material={DARK}>
        <boxGeometry args={[s.w * 0.7, s.h * 0.42, 2]} />
      </mesh>
      <mesh position={[-s.w * 0.12, s.h * 0.4, D / 2 + 2.1]}>
        <planeGeometry args={[60, 30]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      <Knob at={[s.w * 0.2, s.h * 0.4, D / 2 + 5.5]} r={9} />
      <Light at={[-s.w * 0.3, s.h * 0.4, D / 2 + 2.1]} on={v.on} />
    </Tank>
  );
}

/** the heating mantle: a metal housing, its glass-fibre bowl (the round flask sits down in it), its control on the front */
function Mantle({ kind, v }: { kind: string; v: V }) {
  const s = specOf(kind);
  const R = s.w / 2;
  const housing = useLathe(
    [
      [0, 0],
      [R - 6, 0],
      [R, 6],
      [R, s.h - 8],
      [R - 3, s.h],
      [52, s.h],
      [50, s.h - 2],
    ],
    56,
  );
  const bowl = useLathe(
    Array.from({ length: 13 }, (_, k) => {
      const a = (k / 12) * (Math.PI / 2);
      return [50 * Math.cos(a), s.h - 2 - 40 * Math.sin(a)] as [number, number];
    }),
    48,
  );
  return (
    <group>
      <mesh geometry={housing} castShadow receiveShadow>
        <meshStandardMaterial color="#9aa3ad" roughness={0.45} metalness={0.35} side={THREE.DoubleSide} />
        <Picked on={v.selected} />
      </mesh>
      <mesh geometry={bowl}>
        <meshStandardMaterial
          color={v.on ? "#f0c9a0" : "#ece3d2"}
          roughness={1}
          emissive={v.on ? "#ff7a2a" : "#000000"}
          emissiveIntensity={v.on ? 0.35 : 0}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* the control: a dark plate on the front, its knob, its light, its scale */}
      <mesh position={[0, 22, R - 3]} material={DARK}>
        <boxGeometry args={[70, 26, 8]} />
      </mesh>
      <Knob at={[16, 22, R + 1.5]} r={7} />
      <Light at={[-22, 22, R + 1.1]} on={v.on} />
      <Lcd lines={[v.on ? `${Math.round(v.T ?? 80)} °C` : "—"]} at={[-4, 22, R + 1.1]} w={26} h={13} off={!v.on} />
    </group>
  );
}

/** the Bunsen burner: its heavy domed base with the gas inlet, its tube with the air collar (its hole open or shut), its
 *  flame when lit (blue and hotter with the air hole open, yellow with it shut) */
function Burner({ kind, v }: { kind: string; v: V }) {
  const s = specOf(kind);
  const R = s.w / 2;
  const flame = v.on ? (v.air ? FLAME.blue : FLAME.yellow) : null;
  const base = useLathe([
    [0, 0],
    [R, 0],
    [R, 4],
    [R - 4, 9],
    [14, 13],
    [0, 13],
  ]);
  return (
    <group>
      <mesh geometry={base} material={DARK} castShadow receiveShadow>
        <Picked on={v.selected} />
      </mesh>
      {/* the gas inlet, at the back of the base */}
      <mesh position={[0, 8, -R + 8]} rotation-x={Math.PI / 2} material={METAL}>
        <cylinderGeometry args={[3.2, 3.6, 16, 14]} />
      </mesh>
      <mesh position={[0, 13 + (s.h - 13) / 2, 0]} material={METAL} castShadow>
        <cylinderGeometry args={[8, 8.5, s.h - 13, 24]} />
      </mesh>
      <mesh position={[0, s.h - 1.5, 0]} material={METAL}>
        <cylinderGeometry args={[9, 9, 3, 24]} />
      </mesh>
      {/* the air collar: its holes dark when open, closed by the collar when shut */}
      <mesh position={[0, 26, 0]} material={STEEL} castShadow>
        <cylinderGeometry args={[10.2, 10.2, 12, 24]} />
      </mesh>
      {[1, -1].map((k) => (
        <mesh key={k} position={[0, 26, k * 10.3]} rotation-y={k < 0 ? Math.PI : 0}>
          <planeGeometry args={[6, v.air ? 7 : 2]} />
          <meshBasicMaterial color="#17181b" />
        </mesh>
      ))}
      {flame && <BurnerFlame y={s.h} h={flame.h} air={!!v.air} tint={v.flameTint} />}
    </group>
  );
}

/** the burner's flame: an outer cone (yellow, or blue with the air hole open; in a flame test, the ions' colour) and, blue,
 *  its inner cone; flickering */
function BurnerFlame({ y, h, air, tint }: { y: number; h: number; air: boolean; tint?: string }) {
  const color = tint ?? (air ? "#4f8dff" : "#ffb02e");
  return (
    <group position={[0, y, 0]}>
      <Flicker y={h / 2} r={tint ? 9 : 7} h={h} color={color} opacity={tint ? 0.7 : 0.55} />
      {air && <Flicker y={h * 0.22} r={4} h={h * 0.44} color="#9ec2ff" opacity={0.75} />}
    </group>
  );
}

/** a cone of flame that never quite keeps still (pointing down: a splint held mouth down) */
function Flicker({ y, r, h, color, opacity = 0.65, down }: { y: number; r: number; h: number; color: string; opacity?: number; down?: boolean }) {
  const ref = useRef<THREE.Mesh>(null);
  const invalidate = useThree((st) => st.invalidate);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const t = clock.elapsedTime;
    m.scale.set(1 + 0.06 * Math.sin(t * 17), 1 + 0.09 * Math.sin(t * 11 + 1) + 0.04 * Math.sin(t * 29), 1 + 0.06 * Math.cos(t * 15));
    m.rotation.z = (down ? Math.PI : 0) + 0.04 * Math.sin(t * 7);
    invalidate();
  });
  return (
    <mesh ref={ref} position={[0, y, 0]} rotation-z={down ? Math.PI : 0} raycast={() => null}>
      <coneGeometry args={[r, h, 24, 1, true]} />
      <meshBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
    </mesh>
  );
}

/** a glowing ember: it breathes brighter and dimmer */
function Ember() {
  const ref = useRef<THREE.MeshStandardMaterial>(null);
  const invalidate = useThree((st) => st.invalidate);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    m.emissiveIntensity = 0.6 + 0.45 * Math.sin(clock.elapsedTime * 3.2);
    invalidate();
  });
  return <meshStandardMaterial ref={ref} color="#ff5a1f" emissive="#ff3b0a" emissiveIntensity={0.9} />;
}

/** the tripod: three legs, its ring, the wire gauze on top with its ceramic centre */
function Tripod({ kind, v }: { kind: string; v: V }) {
  const s = specOf(kind);
  const leg = s.w * 0.45;
  return (
    <group>
      {[90, 210, 330].map((deg) => (
        <mesh
          key={deg}
          position={[leg * Math.cos((deg * Math.PI) / 180), (s.h - 4) / 2, -leg * Math.sin((deg * Math.PI) / 180)]}
          material={DARK}
          castShadow
        >
          <cylinderGeometry args={[3, 3, s.h - 4, 10]} />
          <Picked on={v.selected} />
        </mesh>
      ))}
      <mesh position={[0, s.h - 6, 0]} rotation-x={Math.PI / 2} material={DARK}>
        <torusGeometry args={[leg, 3, 8, 32]} />
      </mesh>
      <mesh position={[0, s.h - 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[s.w, 1.6, s.w]} />
        <meshStandardMaterial map={wireMeshTexture()} roughness={0.6} metalness={0.4} />
      </mesh>
      <mesh position={[0, s.h - 0.9, 0]}>
        <cylinderGeometry args={[s.w * 0.27, s.w * 0.27, 0.5, 40]} />
        <meshStandardMaterial color="#e8e4dc" roughness={0.95} />
      </mesh>
    </group>
  );
}

/** a reflux condenser: the inner tube, the cooling jacket round it, its two hose nozzles */
function Condenser({ kind, v }: { kind: string; v: V }) {
  const s = specOf(kind);
  return (
    <group>
      <mesh position={[0, s.h / 2, 0]} material={glassOf(v)} renderOrder={2}>
        <cylinderGeometry args={[7, 7, s.h, 20, 1, true]} />
      </mesh>
      <mesh material={JACKET} position={[0, 40 + (s.h - 70) / 2, 0]} renderOrder={2}>
        <cylinderGeometry args={[s.w / 2, s.w / 2, s.h - 70, 28]} />
      </mesh>
      {[60, s.h - 50].map((y) => (
        <mesh key={y} position={[s.w / 2 + 3, y, 0]} rotation-z={Math.PI / 2} material={glassOf(v)} renderOrder={2}>
          <cylinderGeometry args={[3, 3, 8, 12]} />
        </mesh>
      ))}
    </group>
  );
}

/** the distillation set-up: the still head in the flask's neck (its thermometer at the side arm), the condenser slanting
 *  down to the outlet (the same line as the diagram's and the bodies') */
function Distillation({ v }: { v: V }) {
  const a = new THREE.Vector3(40, 82, 0);
  const b = new THREE.Vector3(248, 14, 0);
  const mid = a.clone().add(b).multiplyScalar(0.5);
  const len = a.distanceTo(b);
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const inner = useTube(
    [
      [0, 82, 0],
      [20, 82, 0],
      [mid.x, mid.y, 0],
      [255, 10, 0],
    ],
    3.2,
  );
  return (
    <group>
      <mesh position={[0, 59, 0]} material={glassOf(v)} renderOrder={2}>
        <cylinderGeometry args={[8, 8, 118, 20]} />
      </mesh>
      <mesh geometry={inner} material={glassOf(v)} renderOrder={2} />
      <mesh material={JACKET} position={[mid.x, mid.y, 0]} rotation-z={ang - Math.PI / 2} renderOrder={2}>
        <cylinderGeometry args={[11, 11, len, 24]} />
      </mesh>
      {/* the thermometer through the head, its bulb at the side arm */}
      <mesh position={[0, 125, 0]} material={glassOf(v)} renderOrder={2}>
        <cylinderGeometry args={[2.5, 2.5, 90, 12]} />
      </mesh>
      <mesh position={[0, 82, 0]} material={RED}>
        <sphereGeometry args={[3.2, 12, 10]} />
      </mesh>
      <Lcd lines={[`${(v.T ?? 25).toFixed(1)} °C`]} at={[31, 162, 4]} w={46} h={15} />
      <mesh position={[0, 120, 0]} material={RUBBER}>
        <cylinderGeometry args={[9, 7, 8, 16]} />
      </mesh>
    </group>
  );
}

/** an electrode: a zinc or copper strip (flat, its face to the viewer), or two graphite rods; its clip on top */
function Electrode({ kind, v }: { kind: string; v: V }) {
  const s = specOf(kind);
  const coated = Object.entries(v.coat ?? {}).some(([, g]) => g > 0.005);
  const mat = kind === "zinc-strip" ? ZINC : kind === "copper-strip" ? COPPER : GRAPHITE;
  return (
    <group>
      {kind === "graphite-electrodes" ? (
        [-3, 3].map((x) => (
          <mesh key={x} position={[x, s.h / 2, 0]} material={mat} castShadow>
            <cylinderGeometry args={[1.8, 1.8, s.h, 12]} />
            <Picked on={v.selected} />
          </mesh>
        ))
      ) : (
        <mesh position={[0, s.h / 2, 0]} material={mat} castShadow>
          <boxGeometry args={[s.w, s.h, 1.2]} />
          <Picked on={v.selected} />
        </mesh>
      )}
      {/* (a metal deposited on its lower part: copper's colour) */}
      {coated && (
        <mesh position={[0, 30, 0]}>
          <boxGeometry args={[s.w + 0.4, 50, 1.6]} />
          <meshStandardMaterial color="#b4643a" roughness={0.8} />
        </mesh>
      )}
      <mesh position={[0, s.h - 4, 0]} material={RED}>
        <boxGeometry args={[8, 8, 4]} />
      </mesh>
    </group>
  );
}

/** the salt bridge: a U tube full of gel, a cotton plug in each end */
function SaltBridge({ kind, v }: { kind: string; v: V }) {
  const s = specOf(kind);
  const leg = s.w / 2 - 8;
  const top = s.h - 4;
  const g = useTube(
    [
      [-leg, 0, 0],
      [-leg, top - 14, 0],
      [-leg + 4, top - 2, 0],
      [-leg + 14, top, 0],
      [leg - 14, top, 0],
      [leg - 4, top - 2, 0],
      [leg, top - 14, 0],
      [leg, 0, 0],
    ],
    4,
  );
  return (
    <group>
      <mesh geometry={g} material={GEL} castShadow>
        <Picked on={v.selected} />
      </mesh>
      {[-leg, leg].map((x) => (
        <mesh key={x} position={[x, 1, 0]} material={PLASTIC}>
          <sphereGeometry args={[4.2, 12, 10]} />
        </mesh>
      ))}
    </group>
  );
}

/** a box-shaped instrument: a voltmeter or an ammeter, the DC supply or the AC generator, the pressure sensor: its case,
 *  its screen with the reading, its terminals */
function Instrument({ kind, v }: { kind: string; v: V }) {
  const s = specOf(kind);
  const D = depthOfBox(s);
  const f = s.family;
  const tex = screenTexture([v.display ?? "---"]);
  const terminals = f === "meter" || f === "supply";
  return (
    <group>
      <RoundedBox
        args={[s.w, s.h, D]}
        radius={Math.min(8, s.h / 6)}
        smoothness={3}
        position={[0, s.h / 2, 0]}
        material={f === "supply" ? DARK : PLASTIC}
        castShadow
        receiveShadow
      >
        <Picked on={v.selected} />
      </RoundedBox>
      <mesh position={[0, s.h * (terminals ? 0.64 : 0.6), D / 2 + 0.5]}>
        <planeGeometry args={screenSize(s.w * 0.76, s.h * (terminals ? 0.38 : 0.4))} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      {terminals &&
        [terminalLocal(kind, "+"), terminalLocal(kind, f === "meter" ? "com" : "-")].map((o, k) => (
          <mesh key={k} position={[o.x, -o.y, D / 2 + 3]} rotation-x={Math.PI / 2} material={k === 0 ? RED : BLACK}>
            <cylinderGeometry args={[5, 5, 6, 16]} />
          </mesh>
        ))}
      {f === "meter" && <Print text={kind === "voltmeter" ? "V" : "mA"} at={[-s.w * 0.36, s.h * 0.86, D / 2 + 0.6]} w={18} h={10} />}
      {f === "meter" && (
        <Print
          text={kind === "voltmeter" ? "V" : "A"}
          at={[terminalLocal(kind, "+").x, -terminalLocal(kind, "+").y - 9.5, D / 2 + 0.6]}
          w={16}
          h={6}
        />
      )}
      {f === "meter" && <Print text="COM" at={[terminalLocal(kind, "com").x, -terminalLocal(kind, "com").y - 9.5, D / 2 + 0.6]} w={16} h={6} />}
      {f === "supply" && <Print text={kind === "ac-generator" ? "AC ~" : "DC"} at={[-s.w * 0.36, s.h * 0.9, D / 2 + 0.6]} w={26} h={9} light />}
      {f === "supply" && <Knob at={[0, s.h * 0.22, D / 2 + 3.5]} r={7} />}
      {f === "supply" && <Print text="+" at={[terminalLocal(kind, "+").x, -terminalLocal(kind, "+").y - 10, D / 2 + 0.6]} w={10} h={7} light />}
      {f === "supply" && <Print text="−" at={[terminalLocal(kind, "-").x, -terminalLocal(kind, "-").y - 10, D / 2 + 0.6]} w={10} h={7} light />}
      {f === "pressure" && (
        <mesh position={[-s.w / 2 - 4, 30, 0]} rotation-z={Math.PI / 2} material={PLASTIC}>
          <cylinderGeometry args={[3, 3, 8, 12]} />
        </mesh>
      )}
    </group>
  );
}

/** the balance: its body, its pan on top, its screen in front */
function Balance({ kind, v }: { kind: string; v: V }) {
  const s = specOf(kind);
  const D = depthOfBox(s);
  const tex = screenTexture([v.display ?? "0.00 g"]);
  return (
    <group>
      <RoundedBox args={[s.w, s.h - 6, D]} radius={8} smoothness={3} position={[0, (s.h - 6) / 2, 0]} material={PLASTIC} castShadow receiveShadow>
        <Picked on={v.selected} />
      </RoundedBox>
      <mesh position={[0, s.h - 3, -10]} material={STEEL} castShadow receiveShadow>
        <cylinderGeometry args={[60, 60, 3, 40]} />
      </mesh>
      <mesh position={[0, s.h * 0.45, D / 2 + 0.5]}>
        <planeGeometry args={screenSize(s.w * 0.5, s.h * 0.5)} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** a strip of pH paper (its colour once dipped) */
function Paper({ kind, v }: { kind: string; v: V }) {
  const s = specOf(kind);
  return (
    <mesh position={[0, s.h / 2, 0]} castShadow>
      <boxGeometry args={[s.w, s.h, 0.6]} />
      <meshStandardMaterial color={v.paper ?? "#f2d27a"} roughness={0.9} emissive={v.selected ? "#0a84ff" : "#000000"} emissiveIntensity={0.3} />
    </mesh>
  );
}

/** a wooden splint, its tip burnt (glowing red when it glows, a small flame when lit) */
function Splint({ kind, v }: { kind: string; v: V }) {
  const s = specOf(kind);
  // (held mouth down into a test tube: its burning end is its bottom)
  return (
    <group>
      <mesh position={[0, s.h / 2, 0]} material={WOOD} castShadow>
        <cylinderGeometry args={[2.4, 2.4, s.h, 10]} />
        <Picked on={v.selected} />
      </mesh>
      <mesh position={[0, 6, 0]}>
        <cylinderGeometry args={[2.5, 2.2, 12, 10]} />
        {v.splint === "glowing" ? <Ember /> : <meshStandardMaterial color="#2a2420" />}
      </mesh>
      {v.splint === "lit" && <Flicker y={-9} r={4} h={18} color="#ffb02e" down />}
    </group>
  );
}

/** the conductance cell: its black head, then a clear tube open at its foot with the two plates facing each other inside */
function Cell({ kind, v }: { kind: string; v: V }) {
  const s = specOf(kind);
  const r = s.w / 2;
  return (
    <group>
      <mesh position={[0, 70 + (s.h - 70) / 2, 0]} material={BLACK} castShadow>
        <cylinderGeometry args={[r * 0.62, r * 0.62, s.h - 70, 24]} />
        <Picked on={v.selected} />
      </mesh>
      <mesh position={[0, 35, 0]} material={glassOf(v)} renderOrder={2}>
        <cylinderGeometry args={[r * 0.8, r * 0.8, 70, 28, 1, true]} />
      </mesh>
      {[-1, 1].map((k) => (
        <mesh key={k} position={[k * 4, 18, 0]} castShadow>
          <boxGeometry args={[0.8, 22, r * 0.9]} />
          <meshStandardMaterial color="#c9ccd2" roughness={0.3} metalness={0.7} />
        </mesh>
      ))}
      <mesh position={[0, s.h + 4, 0]} material={DARK}>
        <cylinderGeometry args={[r * 0.3, r * 0.45, 8, 12]} />
      </mesh>
    </group>
  );
}

/** a glass rod */
function Rod({ kind, v }: { kind: string; v: V }) {
  const s = specOf(kind);
  return (
    <mesh material={glassOf(v)} position={[0, s.h / 2, 0]} renderOrder={2}>
      <cylinderGeometry args={[s.w / 2, s.w / 2, s.h, 14]} />
    </mesh>
  );
}

/** the flame-test wire loop: its handle, its wire, the loop at its end */
function Loop({ kind, v }: { kind: string; v: V }) {
  const s = specOf(kind);
  const hand = 90;
  return (
    <group>
      <mesh position={[0, s.h - hand / 2, 0]} material={DARK} castShadow>
        <cylinderGeometry args={[s.w / 2, s.w / 2, hand, 14]} />
        <Picked on={v.selected} />
      </mesh>
      <mesh position={[0, (s.h - hand + 5) / 2, 0]} material={METAL}>
        <cylinderGeometry args={[0.6, 0.6, s.h - hand - 5, 6]} />
      </mesh>
      <mesh position={[0, 3, 0]}>
        <torusGeometry args={[2.6, 0.6, 6, 16]} />
        <meshStandardMaterial
          color={v.loopTint ?? "#c7cad1"}
          emissive={v.loopTint ?? "#000000"}
          emissiveIntensity={v.loopTint ? 0.8 : 0}
          metalness={0.5}
          roughness={0.35}
        />
      </mesh>
    </group>
  );
}

/** the wooden test-tube holder: its jaw round the tube (a spring at the back) and its long handle toward the hand (the
 *  viewer) */
function Holder({ kind, v }: { kind: string; v: V }) {
  const s = specOf(kind);
  const D = depthOfBox(s);
  return (
    <group>
      <RoundedBox args={[s.w, s.h, D]} radius={2} smoothness={2} position={[0, s.h / 2, 0]} material={WOOD} castShadow>
        <Picked on={v.selected} />
      </RoundedBox>
      <mesh position={[0, s.h / 2, -D / 2 - 1]} rotation-y={Math.PI / 2} material={METAL}>
        <torusGeometry args={[4, 1, 8, 16]} />
      </mesh>
      <RoundedBox
        args={[10, 7, HOLDER_HANDLE]}
        radius={2.5}
        smoothness={2}
        position={[0, s.h / 2, D / 2 + HOLDER_HANDLE / 2]}
        material={WOOD}
        castShadow
      />
    </group>
  );
}

/** the ion-migration strip: a glass plate, the wet filter paper on it, a crocodile clip at each end */
function Migration({ kind, v }: { kind: string; v: V }) {
  const s = specOf(kind);
  const D = depthOfBox(s);
  return (
    <group>
      <mesh position={[0, 2, 0]} material={glassOf(v)} renderOrder={2}>
        <boxGeometry args={[s.w, 4, D]} />
      </mesh>
      <mesh position={[0, 4.4, 0]} castShadow>
        <boxGeometry args={[s.w - 20, 0.6, D * 0.6]} />
        <meshStandardMaterial color="#f4f1e8" roughness={0.95} emissive={v.selected ? "#0a84ff" : "#000000"} emissiveIntensity={0.25} />
      </mesh>
      {[-1, 1].map((k) => (
        <RoundedBox key={k} args={[14, 10, 12]} radius={2} smoothness={2} position={[k * (s.w / 2 - 8), 8, 0]} material={k < 0 ? BLACK : RED} />
      ))}
    </group>
  );
}

/** the families this file draws */
export const EQUIPMENT = new Set([
  "cell",
  "rack",
  "funnel",
  "washBottle",
  "jar",
  "stopper",
  "syringe",
  "trough",
  "bath",
  "mantle",
  "burner",
  "tripod",
  "condenser",
  "distill",
  "electrode",
  "bridge",
  "meter",
  "supply",
  "pressure",
  "balance",
  "strip",
  "splint",
  "rod",
  "loop",
  "holder",
  "migration",
]);

/** one of this file's pieces */
export function Equipment({ kind, v }: { kind: string; v: V }) {
  switch (specOf(kind).family) {
    case "cell":
      return <Cell kind={kind} v={v} />;
    case "rack":
      return <Rack kind={kind} v={v} />;
    case "funnel":
      return <Funnel kind={kind} v={v} />;
    case "washBottle":
      return <WashBottle kind={kind} v={v} />;
    case "jar":
      return <Jar kind={kind} v={v} />;
    case "stopper":
      return <Stopper kind={kind} v={v} />;
    case "syringe":
      return <Syringe kind={kind} v={v} />;
    case "trough":
      return <Tank kind={kind} v={v} wall={TROUGH_WALL} level={0.7} />;
    case "bath":
      return <Bath kind={kind} v={v} />;
    case "mantle":
      return <Mantle kind={kind} v={v} />;
    case "burner":
      return <Burner kind={kind} v={v} />;
    case "tripod":
      return <Tripod kind={kind} v={v} />;
    case "condenser":
      return <Condenser kind={kind} v={v} />;
    case "distill":
      return <Distillation v={v} />;
    case "electrode":
      return <Electrode kind={kind} v={v} />;
    case "bridge":
      return <SaltBridge kind={kind} v={v} />;
    case "meter":
    case "supply":
    case "pressure":
      return <Instrument kind={kind} v={v} />;
    case "balance":
      return <Balance kind={kind} v={v} />;
    case "strip":
      return <Paper kind={kind} v={v} />;
    case "splint":
      return <Splint kind={kind} v={v} />;
    case "rod":
      return <Rod kind={kind} v={v} />;
    case "loop":
      return <Loop kind={kind} v={v} />;
    case "holder":
      return <Holder kind={kind} v={v} />;
    case "migration":
      return <Migration kind={kind} v={v} />;
    default:
      return null;
  }
}
