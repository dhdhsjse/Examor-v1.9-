"use client";
// Electricity Lab: the house installation in 3D — a wall with the panel (energy meter, differential breaker, the two
// circuits' breakers or fuses), the light switch and lamp, two sockets with appliances, the wiring in conduits, the house's
// earth, a person and a phase tester. Clicking the switch, the breakers or an appliance works them; the rest are settings.
import { Environment, Lightformer, OrbitControls, RoundedBox } from "@react-three/drei";
import { Canvas, type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { APPLIANCES, type HouseReadings, HOUSE_DEFAULTS } from "../catalog/house";
import type { Part, PropValue } from "../core/doc";
import { L } from "../i18n/lang";
import { benchStore, edit } from "../core/store";
import { useLcd } from "./instruments3d";
import { photoView, useBenchBackground } from "./photo";
import { glowTexture, labelTexture } from "./textures";
import { setCursor } from "./theme";

/** Calls `f` once the canvas has drawn its first frame (two animation frames after it is made). */
export function afterFirstFrame(f?: () => void) {
  if (f) requestAnimationFrame(() => requestAnimationFrame(f));
}

const CAMERA: [number, number, number] = [10, 150, 430];
const TARGET: [number, number, number] = [10, 105, 0];

/** where a person or a tester touches each place */
export const TOUCH_AT: Record<string, [number, number, number]> = {
  socketL: [37, 35, 3],
  socketN: [43, 35, 3],
  lampHolder: [10, 186, 26],
  bareWire: [-70, 78, 7],
  case2: [125, 70, 69],
};

export interface HouseProps {
  part: Part;
  r: HouseReadings;
  /** energy counted by the meter, kWh */
  kwh: number;
  quality: "high" | "low";
  viewKey: number;
  /** the first picture is on screen (the loading screen can go) */
  onShown?: () => void;
}

export default function HouseCanvas(props: HouseProps) {
  const high = props.quality === "high";
  return (
    <Canvas shadows={high} dpr={high ? [1, 2] : 1} camera={{ position: CAMERA, fov: 34, near: 5, far: 3000 }} gl={{ antialias: true, preserveDrawingBuffer: true }} onCreated={() => afterFirstFrame(props.onShown)}>
      <HouseScene {...props} high={high} />
    </Canvas>
  );
}

const val = (p: Part, k: string) => p.props[k] ?? HOUSE_DEFAULTS[k];
const flag = (p: Part, k: string) => val(p, k) === true;
const set = (p: Part, props: Record<string, PropValue>) => benchStore.change((d) => edit.setProps(d, p.id, props));

function clickable(onClick: () => void) {
  return {
    onPointerDown: (e: ThreeEvent<PointerEvent>) => e.stopPropagation(),
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      if (e.delta < 6) onClick();
    },
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      setCursor("pointer");
    },
    onPointerOut: () => setCursor(""),
  };
}

function Label({ text, at, w = 14, color = "#3a4150" }: { text: string; at: [number, number, number]; w?: number; color?: string }) {
  const tex = useMemo(() => labelTexture(text, color, 800, 512, 128), [text, color]);
  return (
    <mesh position={at} raycast={() => null}>
      <planeGeometry args={[w, w / 4]} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} />
    </mesh>
  );
}

function Glow({ glow, color, size, at, light }: { glow: number; color: string; size: number; at: [number, number, number]; light: number }) {
  const tex = useMemo(() => glowTexture(), []);
  if (glow <= 0.01) return null;
  return (
    <group position={at}>
      <sprite scale={[size * (0.5 + glow), size * (0.5 + glow), 1]} raycast={() => null}>
        <spriteMaterial map={tex} color={color} transparent opacity={0.85 * glow} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </sprite>
      <pointLight color={color} intensity={light * glow} distance={400} decay={2} />
    </group>
  );
}

/** a straight conduit between two points on the wall */
function Conduit({ from, to, color = "#f4f4f1", r = 1.3 }: { from: [number, number]; to: [number, number]; color?: string; r?: number }) {
  const a = new THREE.Vector3(from[0], from[1], 1.4);
  const b = new THREE.Vector3(to[0], to[1], 1.4);
  const mid = a.clone().add(b).multiplyScalar(0.5);
  const len = a.distanceTo(b);
  const horizontal = Math.abs(from[1] - to[1]) < 1e-6;
  return (
    <mesh position={mid} rotation={[0, 0, horizontal ? Math.PI / 2 : 0]} castShadow>
      <cylinderGeometry args={[r, r, len, 10]} />
      <meshStandardMaterial color={color} roughness={0.6} />
    </mesh>
  );
}

function HouseScene({ part, r, kwh, high, viewKey }: HouseProps & { high: boolean }) {
  const { camera, get, gl } = useThree();
  useEffect(() => {
    const canvas = gl.domElement;
    photoView.register(canvas, () => get().invalidate());
    return () => photoView.unregister(canvas);
  }, [gl, get]);
  useEffect(() => {
    camera.position.set(...CAMERA);
    const c = get().controls as unknown as { target: THREE.Vector3; update: () => void } | null;
    c?.target.set(...TARGET);
    c?.update();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewKey]);

  const backdrop = useBenchBackground();
  const fuses = val(part, "protection") === "fuses";
  const meter = useLcd(kwh.toFixed(2), "kWh", { w: 320, h: 96 });

  return (
    <>
      <color attach="background" args={[backdrop]} />
      <hemisphereLight args={["#ffffff", "#c9c2b4", 0.8]} />
      <directionalLight
        position={[150, 380, 300]}
        intensity={1.5}
        castShadow={high}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-250}
        shadow-camera-right={250}
        shadow-camera-top={300}
        shadow-camera-bottom={-50}
        shadow-camera-far={1200}
        shadow-bias={-0.0004}
      />
      {high && (
        <Environment resolution={128} frames={1}>
          <Lightformer intensity={0.8} position={[0, 400, 200]} rotation-x={Math.PI / 2} scale={[600, 600, 1]} />
        </Environment>
      )}

      {/* room */}
      <mesh position={[0, 125, -1]} receiveShadow>
        <boxGeometry args={[340, 250, 2]} />
        <meshStandardMaterial color="#f1ebdf" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0, 125]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[340, 250]} />
        <meshStandardMaterial color="#c9a57a" roughness={0.85} />
      </mesh>
      <mesh position={[0, 4, 1]} receiveShadow>
        <boxGeometry args={[340, 8, 2]} />
        <meshStandardMaterial color="#e2d9c8" roughness={0.8} />
      </mesh>

      {/* conduits: panel → ceiling → switch and lamp; panel → sockets; earth to the ground */}
      <Conduit from={[-120, 195]} to={[-120, 232]} />
      <Conduit from={[-120, 232]} to={[10, 232]} />
      <Conduit from={[-40, 232]} to={[-40, 126]} />
      <Conduit from={[10, 232]} to={[10, 202]} />
      <Conduit from={[-120, 110]} to={[-120, 35]} />
      <Conduit from={[-120, 35]} to={[121, 35]} />
      <Conduit from={[-100, 110]} to={[-100, 8]} color="#7cbf4a" r={0.9} />
      <Label text={L("Earth")} at={[-92, 16, 2]} w={12} color="#4b8a2a" />
      {/* a bare phase wire out of a junction box */}
      <RoundedBox args={[10, 10, 4]} radius={1} position={[-70, 92, 2]} castShadow>
        <meshStandardMaterial color="#f4f4f1" roughness={0.6} />
      </RoundedBox>
      <mesh position={[-70, 82, 5]} rotation={[0.3, 0, 0]}>
        <cylinderGeometry args={[0.6, 0.6, 12, 8]} />
        <meshStandardMaterial color="#8a5a2c" roughness={0.5} />
      </mesh>
      <mesh position={[-70, 76.5, 6.6]} rotation={[0.3, 0, 0]}>
        <cylinderGeometry args={[0.4, 0.4, 3, 8]} />
        <meshStandardMaterial color="#c8743c" metalness={0.8} roughness={0.3} />
      </mesh>

      <Panel part={part} fuses={fuses} meter={meter} />
      <LightSwitch part={part} />
      <WallLamp glow={r.lampGlow} />
      <Socket x={40} />
      <Socket x={125} />
      <Appliance part={part} slot={1} x={40} />
      <Appliance part={part} slot={2} x={125} />
      <Person part={part} r={r} />
      <Tester part={part} lit={r.testerLit} />

      <OrbitControls makeDefault enableDamping dampingFactor={0.12} minDistance={60} maxDistance={900} maxPolarAngle={Math.PI / 2 - 0.05} target={TARGET} />
    </>
  );
}

// ---- Panel ------------------------------------------------------------------------------------------------------------------
function Panel({ part, fuses, meter }: { part: Part; fuses: boolean; meter: THREE.Texture }) {
  const rcd = flag(part, "rcdFitted");
  return (
    <group>
      {/* energy meter */}
      <RoundedBox args={[40, 30, 10]} radius={2} position={[-120, 210, 5]} castShadow>
        <meshStandardMaterial color="#eceef1" roughness={0.6} />
      </RoundedBox>
      <mesh position={[-120, 214, 10.1]}>
        <planeGeometry args={[30, 9]} />
        <meshBasicMaterial map={meter} toneMapped={false} />
      </mesh>
      <Label text="kWh" at={[-120, 202, 10.2]} w={12} />
      {/* the board */}
      <RoundedBox args={[56, 80, 8]} radius={2} position={[-120, 150, 4]} castShadow receiveShadow>
        <meshStandardMaterial color="#f7f7f5" roughness={0.6} />
      </RoundedBox>
      <mesh position={[-120, 150, 8.1]}>
        <planeGeometry args={[46, 26]} />
        <meshStandardMaterial color="#dfe3ea" roughness={0.7} />
      </mesh>
      {rcd ? (
        <Module x={-136} on={flag(part, "rcdOn")} label="30 mA" wide onToggle={() => set(part, { rcdOn: !flag(part, "rcdOn") })} />
      ) : (
        <Label text="—" at={[-136, 150, 9]} w={8} />
      )}
      {fuses ? (
        <>
          <FuseHolder x={-116} ok={flag(part, "lightOn")} label="10 A" onReplace={() => set(part, { lightOn: true })} />
          <FuseHolder x={-104} ok={flag(part, "socketsOn")} label="16 A" onReplace={() => set(part, { socketsOn: true })} />
        </>
      ) : (
        <>
          <Module x={-116} on={flag(part, "lightOn")} label="10 A" onToggle={() => set(part, { lightOn: !flag(part, "lightOn") })} />
          <Module x={-104} on={flag(part, "socketsOn")} label="16 A" onToggle={() => set(part, { socketsOn: !flag(part, "socketsOn") })} />
        </>
      )}
      <Label text={L("Lights")} at={[-116, 132, 9]} w={11} />
      <Label text={L("Sockets")} at={[-104, 128, 9]} w={11} />
    </group>
  );
}

/** a DIN-rail breaker; its lever is up when on */
function Module({ x, on, label, wide, onToggle }: { x: number; on: boolean; label: string; wide?: boolean; onToggle: () => void }) {
  const w = wide ? 14 : 9;
  return (
    <group position={[x, 150, 9]}>
      <RoundedBox args={[w, 20, 6]} radius={0.8} castShadow>
        <meshStandardMaterial color="#ffffff" roughness={0.5} />
      </RoundedBox>
      <group {...clickable(onToggle)}>
        <mesh position={[0, on ? 3 : -3, 3.6]} castShadow>
          <boxGeometry args={[w * 0.45, 5, 3]} />
          <meshStandardMaterial color={on ? "#2b2d31" : "#e5484d"} roughness={0.5} />
        </mesh>
        <mesh position={[0, 0, 4]}>
          <boxGeometry args={[w, 14, 6]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
      <Label text={label} at={[0, -7.5, 3.1]} w={w} />
    </group>
  );
}

function FuseHolder({ x, ok, label, onReplace }: { x: number; ok: boolean; label: string; onReplace: () => void }) {
  return (
    <group position={[x, 150, 9]} {...clickable(() => !ok && onReplace())}>
      <RoundedBox args={[9, 20, 6]} radius={0.8} castShadow>
        <meshStandardMaterial color="#ffffff" roughness={0.5} />
      </RoundedBox>
      <mesh position={[0, 1, 3.5]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[2.6, 2.6, 2, 20]} />
        <meshStandardMaterial color={ok ? "#d8dde4" : "#3a2b25"} roughness={0.4} />
      </mesh>
      <Label text={label} at={[0, -7.5, 3.1]} w={9} />
    </group>
  );
}

// ---- Switch, lamp, sockets --------------------------------------------------------------------------------------------------
function LightSwitch({ part }: { part: Part }) {
  const onState = flag(part, "lightSwitch");
  return (
    <group position={[-40, 120, 1]} {...clickable(() => set(part, { lightSwitch: !onState }))}>
      <RoundedBox args={[9, 9, 2]} radius={0.8} castShadow>
        <meshStandardMaterial color="#fbfbf9" roughness={0.5} />
      </RoundedBox>
      <mesh position={[0, 0, 1.4]} rotation={[onState ? -0.25 : 0.25, 0, 0]} castShadow>
        <boxGeometry args={[5.5, 6.5, 1.2]} />
        <meshStandardMaterial color="#f3f3f0" roughness={0.45} />
      </mesh>
    </group>
  );
}

function WallLamp({ glow }: { glow: number }) {
  return (
    <group>
      <mesh position={[10, 200, 10]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.9, 0.9, 20, 10]} />
        <meshStandardMaterial color="#3a3f4b" roughness={0.5} />
      </mesh>
      <mesh position={[10, 196, 20]} castShadow>
        <cylinderGeometry args={[3, 3.4, 7, 20]} />
        <meshStandardMaterial color="#3a3f4b" roughness={0.5} />
      </mesh>
      <mesh position={[10, 186, 20]}>
        <sphereGeometry args={[6.5, 32, 20]} />
        <meshStandardMaterial color="#ffffff" transparent opacity={0.35 + 0.4 * glow} emissive="#ffd27a" emissiveIntensity={1.8 * glow} roughness={0.08} depthWrite={false} />
      </mesh>
      <Glow glow={glow} color="#ffcf70" size={32} at={[10, 186, 20]} light={60000} />
    </group>
  );
}

function Socket({ x }: { x: number }) {
  return (
    <group position={[x, 35, 1]}>
      <RoundedBox args={[10, 10, 2.4]} radius={1} castShadow>
        <meshStandardMaterial color="#fbfbf9" roughness={0.5} />
      </RoundedBox>
      <mesh position={[0, 0, 1.25]}>
        <circleGeometry args={[3.6, 28]} />
        <meshStandardMaterial color="#e9e9e5" roughness={0.6} />
      </mesh>
      {[-1.6, 1.6].map((dx) => (
        <mesh key={dx} position={[dx, 0, 1.3]}>
          <circleGeometry args={[0.6, 12]} />
          <meshBasicMaterial color="#2b2d31" />
        </mesh>
      ))}
      {[2.8, -2.8].map((dy) => (
        <mesh key={dy} position={[0, dy, 1.4]}>
          <boxGeometry args={[1.4, 0.6, 0.3]} />
          <meshStandardMaterial color="#c7ccd4" metalness={0.8} roughness={0.3} />
        </mesh>
      ))}
    </group>
  );
}

// ---- Appliances -------------------------------------------------------------------------------------------------------------
function Cord({ from, to }: { from: [number, number, number]; to: [number, number, number] }) {
  const curve = useMemo(() => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const m = a.clone().lerp(b, 0.5);
    m.y = Math.min(a.y, b.y) - 12;
    return new THREE.CatmullRomCurve3([a, a.clone().add(new THREE.Vector3(0, 0, 6)), m, b]);
  }, [from, to]);
  return (
    <mesh castShadow>
      <tubeGeometry args={[curve, 40, 0.5, 6, false]} />
      <meshStandardMaterial color="#f4f4f1" roughness={0.6} />
    </mesh>
  );
}

function Appliance({ part, slot, x }: { part: Part; slot: 1 | 2; x: number }) {
  const kind = String(val(part, `app${slot}`));
  const onState = flag(part, `app${slot}On`);
  const powered = onState && flag(part, "socketsOn") && (!flag(part, "rcdFitted") || flag(part, "rcdOn"));
  const toggle = clickable(() => set(part, { [`app${slot}On`]: !onState }));
  const drum = useRef<THREE.Mesh>(null);
  const { invalidate } = useThree();
  useFrame((_, dt) => {
    if (!drum.current || !(kind === "washer" && powered)) return;
    drum.current.rotation.z += dt * 6;
    invalidate();
  });
  if (kind === "none" || !APPLIANCES[kind]) return null;
  if (kind === "washer")
    return (
      <group>
        <Cord from={[x, 35, 3]} to={[x - 22, 40, 20]} />
        <group position={[x, 0, 40]} {...toggle}>
          <RoundedBox args={[58, 84, 56]} radius={3} position={[0, 42, 0]} castShadow receiveShadow>
            <meshStandardMaterial color="#f7f8fa" roughness={0.4} metalness={0.1} />
          </RoundedBox>
          <mesh position={[0, 40, 28.2]}>
            <ringGeometry args={[13, 17, 40]} />
            <meshStandardMaterial color="#b9bec6" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh ref={drum} position={[0, 40, 28.1]}>
            <circleGeometry args={[13, 40]} />
            <meshStandardMaterial color="#5c7aa6" roughness={0.2} transparent opacity={0.85} />
          </mesh>
          <mesh position={[0, 40, 28.3]} rotation={[0, 0, 0]}>
            <boxGeometry args={[18, 1.2, 0.4]} />
            <meshStandardMaterial color="#e6ecf5" transparent opacity={powered ? 0.8 : 0} />
          </mesh>
          <mesh position={[18, 76, 28.1]}>
            <circleGeometry args={[1.6, 16]} />
            <meshBasicMaterial color={powered ? "#2fae5a" : "#9aa0a8"} toneMapped={false} />
          </mesh>
        </group>
        {!flag(part, "earthed") && (
          <mesh position={[x - 24, 20, 20]} rotation={[0, 0, 0.6]}>
            <cylinderGeometry args={[0.6, 0.6, 8, 8]} />
            <meshStandardMaterial color="#7cbf4a" />
          </mesh>
        )}
      </group>
    );
  // small appliances stand on a little table in front of the socket
  const top = 60;
  return (
    <group>
      <Cord from={[x, 35, 3]} to={[x, top + 2, 22]} />
      <group position={[x, 0, 28]}>
        <mesh position={[0, top - 1.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[40, 3, 30]} />
          <meshStandardMaterial color="#b98a5a" roughness={0.7} />
        </mesh>
        {[-17, 17].map((dx) =>
          [-12, 12].map((dz) => (
            <mesh key={`${dx}${dz}`} position={[dx, (top - 3) / 2, dz]} castShadow>
              <boxGeometry args={[2.5, top - 3, 2.5]} />
              <meshStandardMaterial color="#a57a4d" roughness={0.7} />
            </mesh>
          )),
        )}
        <group position={[0, top, 0]} {...toggle}>
          {kind === "kettle" && (
            <>
              <mesh position={[0, 11, 0]} castShadow>
                <cylinderGeometry args={[7, 8.5, 22, 28]} />
                <meshStandardMaterial color="#e86a6a" roughness={0.35} metalness={0.2} />
              </mesh>
              <mesh position={[-9, 12, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
                <torusGeometry args={[5, 1.2, 8, 20, Math.PI]} />
                <meshStandardMaterial color="#2b2d31" roughness={0.5} />
              </mesh>
              <mesh position={[0, 1.5, 0]}>
                <cylinderGeometry args={[9, 9, 3, 28]} />
                <meshStandardMaterial color="#2b2d31" roughness={0.5} />
              </mesh>
              <mesh position={[5, 3, 7.6]}>
                <circleGeometry args={[0.9, 12]} />
                <meshBasicMaterial color={powered ? "#4d8dff" : "#5a5f69"} toneMapped={false} />
              </mesh>
            </>
          )}
          {kind === "heater" && (
            <>
              {Array.from({ length: 7 }, (_, k) => (
                <mesh key={k} position={[-12 + k * 4, 14, 0]} castShadow>
                  <boxGeometry args={[3, 28, 10]} />
                  <meshStandardMaterial color="#f1f2f4" roughness={0.5} emissive="#ff5a1a" emissiveIntensity={powered ? 0.35 : 0} />
                </mesh>
              ))}
            </>
          )}
          {kind === "lamp" && (
            <>
              <mesh position={[0, 1, 0]}>
                <cylinderGeometry args={[6, 6, 2, 24]} />
                <meshStandardMaterial color="#2b2d31" />
              </mesh>
              <mesh position={[0, 14, 0]}>
                <cylinderGeometry args={[0.6, 0.6, 26, 8]} />
                <meshStandardMaterial color="#2b2d31" />
              </mesh>
              <mesh position={[0, 28, 0]}>
                <coneGeometry args={[8, 9, 24, 1, true]} />
                <meshStandardMaterial color="#5b8def" side={THREE.DoubleSide} />
              </mesh>
              <Glow glow={powered ? 0.6 : 0} color="#ffd27a" size={22} at={[0, 25, 0]} light={4000} />
            </>
          )}
          {kind === "tv" && (
            <>
              <mesh position={[0, 2, 0]}>
                <boxGeometry args={[12, 2, 8]} />
                <meshStandardMaterial color="#2b2d31" />
              </mesh>
              <RoundedBox args={[36, 22, 2.5]} radius={0.8} position={[0, 15, 0]} castShadow>
                <meshStandardMaterial color="#1b1d21" roughness={0.4} />
              </RoundedBox>
              <mesh position={[0, 15, 1.3]}>
                <planeGeometry args={[33, 19]} />
                <meshStandardMaterial color="#0d0f12" emissive="#5b8def" emissiveIntensity={powered ? 0.9 : 0} />
              </mesh>
            </>
          )}
          <mesh position={[0, 15, 0]}>
            <boxGeometry args={[30, 32, 22]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

// ---- The person -------------------------------------------------------------------------------------------------------------
const SKIN = "#e0b08a";

function Person({ part, r }: { part: Part; r: HouseReadings }) {
  const touch = String(val(part, "touch"));
  const target = TOUCH_AT[touch];
  const body = useRef<THREE.MeshStandardMaterial>(null);
  const bolts = useRef<THREE.Group>(null);
  const { invalidate } = useThree();
  const shocked = r.danger === "danger" || r.danger === "hold";
  useFrame(({ clock }) => {
    if (body.current) body.current.emissiveIntensity = shocked ? 0.4 + 0.4 * Math.sin(clock.elapsedTime * 25) : r.danger === "felt" ? 0.15 : 0;
    if (bolts.current) {
      bolts.current.visible = shocked;
      bolts.current.rotation.y = clock.elapsedTime * 4;
    }
    if (shocked) invalidate();
  });
  // only there when touching something; stands beside it, so it stays visible
  const at: [number, number, number] = target ? [target[0] - 46, 0, Math.max(target[2] + 26, 40)] : [0, 0, 0];
  const shoulder = new THREE.Vector3(at[0] + 9, 140, at[2]);
  const hand = target ? new THREE.Vector3(...target) : shoulder.clone().add(new THREE.Vector3(2, -55, 0));
  const arm = hand.clone().sub(shoulder);
  const armLen = arm.length();
  const armQ = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), arm.clone().normalize());
  const armMid = shoulder.clone().add(arm.multiplyScalar(0.5));
  const tex = useMemo(() => glowTexture(), []);
  if (!target) return null;
  return (
    <group>
      <group position={at}>
        {[-5, 5].map((dx) => (
          <mesh key={dx} position={[dx, 40, 0]} castShadow>
            <capsuleGeometry args={[4.2, 72, 6, 12]} />
            <meshStandardMaterial color="#3f5b86" roughness={0.7} />
          </mesh>
        ))}
        {val(part, "body") === "shoes" && (
          <>
            {[-5, 5].map((dx) => (
              <mesh key={dx} position={[dx, 2, 3]} castShadow>
                <boxGeometry args={[7, 4, 14]} />
                <meshStandardMaterial color="#2b2d31" roughness={0.8} />
              </mesh>
            ))}
          </>
        )}
        <mesh position={[0, 112, 0]} castShadow>
          <capsuleGeometry args={[13, 42, 8, 16]} />
          <meshStandardMaterial ref={body} color="#5b8def" roughness={0.6} emissive="#ffe24a" emissiveIntensity={0} />
        </mesh>
        <mesh position={[0, 162, 0]} castShadow>
          <sphereGeometry args={[11, 28, 20]} />
          <meshStandardMaterial color={SKIN} roughness={0.7} />
        </mesh>
        <mesh position={[-14, 115, 0]} rotation={[0, 0, -0.08]} castShadow>
          <capsuleGeometry args={[3.3, 50, 6, 10]} />
          <meshStandardMaterial color={SKIN} roughness={0.7} />
        </mesh>
        <group ref={bolts} position={[0, 110, 0]}>
          {Array.from({ length: 6 }, (_, k) => (
            <sprite key={k} position={[Math.cos(k) * 22, Math.sin(k * 2.1) * 40, Math.sin(k) * 22]} scale={[14, 14, 1]} raycast={() => null}>
              <spriteMaterial map={tex} color="#ffe24a" transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
            </sprite>
          ))}
        </group>
      </group>
      {/* the arm reaching out (to what is touched) */}
      <mesh position={armMid} quaternion={armQ} castShadow>
        <capsuleGeometry args={[3.3, Math.max(1, armLen - 6), 6, 10]} />
        <meshStandardMaterial color={SKIN} roughness={0.7} />
      </mesh>
    </group>
  );
}

// ---- The phase tester ---------------------------------------------------------------------------------------------------------
function Tester({ part, lit }: { part: Part; lit: boolean }) {
  const where = TOUCH_AT[String(val(part, "tester"))];
  if (!where) return null;
  // held a little in front of the touched point, pointing at it
  const tip = new THREE.Vector3(...where);
  const dir = new THREE.Vector3(0.35, 0.3, 1).normalize();
  const center = tip.clone().add(dir.clone().multiplyScalar(9));
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  return (
    <group>
      <group position={center} quaternion={q}>
        <mesh position={[0, -6, 0]}>
          <cylinderGeometry args={[0.25, 0.25, 6, 8]} />
          <meshStandardMaterial color="#c7ccd4" metalness={0.85} roughness={0.25} />
        </mesh>
        <mesh position={[0, 3, 0]} castShadow>
          <cylinderGeometry args={[1.3, 1.3, 13, 16]} />
          <meshStandardMaterial color="#f2c94c" transparent opacity={0.85} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0, 0]}>
          <capsuleGeometry args={[0.6, 2, 4, 8]} />
          <meshStandardMaterial color="#ff7a2a" emissive="#ff6a1a" emissiveIntensity={lit ? 3 : 0} toneMapped={!lit} />
        </mesh>
      </group>
      <Glow glow={lit ? 0.8 : 0} color="#ff7a2a" size={10} at={[center.x, center.y, center.z]} light={600} />
    </group>
  );
}
