"use client";
// Electricity Lab, study of parts: the 3D view. The part floats over a light floor with a soft shadow under it; the camera
// turns around it freely and frames it again when the model or the view changes.

import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { useBenchBackground, useDarkLook } from "../view3d/photo";
import { studyCanvas, useStudyPhoto } from "./capture";
import type { CapState } from "./capacitor";
import { Capacitor3D, capFrame } from "./capacitor3d";
import type { CoilState } from "./coil";
import { Coil3D, coilFrame } from "./coil3d";
import type { DiodeState, LampState, ResState } from "./dc";
import { Diode3D, diodeFrame } from "./diode3d";
import { Cell3D, cellFrame } from "./cell3d";
import { Motor3D, motorFrame } from "./motor3d";
import type { CellState, MotorState, SoundState } from "./p5";
import { Sound3D, soundFrame } from "./speaker3d";
import type { BreakerState, FuseState, SwitchState } from "./p6";
import { Breaker3D, Fuse3D, breakerFrame, fuseFrame } from "./prot3d";
import { Switch3D, switchFrame } from "./switch3d";
import { Lamp3D, lampFrame } from "./lamp3d";
import { Resistor3D, resistorFrame } from "./resistor3d";
import { CircuitProvider } from "./charges3d";
import { type StudyView, ViewProvider } from "./pieces";

export interface Study3DProps {
  part: "capacitor" | "coil" | "resistor" | "lamp" | "diode" | "cell" | "motor" | "speaker" | "fuse" | "breaker" | "switches";
  cap: CapState;
  coil: CoilState;
  res: ResState;
  lamp: LampState;
  diode: DiodeState;
  cell: CellState;
  motor: MotorState;
  sound: SoundState;
  fuse: FuseState;
  breaker: BreakerState;
  sw: SwitchState;
  /** works the switch (clicking its moving part) */
  onToggle: () => void;
  view: StudyView;
  quality: "high" | "low";
  /** changes when the view is reset */
  viewKey: number;
  /** the capacitor is in its circuit: charges, field and electrons are drawn */
  circuit: boolean;
  /** pixels covered on the left (the circuit card): the part is framed in the rest */
  inset: number;
}

/** the side the camera looks from at first: front right, a little above (the cut faces that way) */
const DIR = new THREE.Vector3(0.62, 0.36, 0.86).normalize();

export default function Study3D(props: Study3DProps) {
  const high = props.quality === "high";
  return (
    <Canvas
      shadows={high}
      dpr={high ? [1, 2] : 1}
      camera={{ position: [18, 14, 26], fov: 30, near: 0.5, far: 400 }}
      gl={{ antialias: true, preserveDrawingBuffer: true }}
      data-testid="study-canvas"
    >
      <Scene {...props} high={high} />
    </Canvas>
  );
}

function Scene({
  part,
  cap,
  coil,
  res,
  lamp,
  diode,
  cell,
  motor,
  sound,
  fuse,
  breaker,
  sw,
  onToggle,
  view,
  viewKey,
  high,
  circuit,
  inset,
}: Study3DProps & { high: boolean }) {
  const bench = useBenchBackground();
  // a picture for an exam: on white, with no shadow on the floor
  const photo = useStudyPhoto();
  const backdrop = photo ? "#ffffff" : bench;
  const dark = useDarkLook();
  const frame =
    part === "coil"
      ? coilFrame(coil, view)
      : part === "resistor"
        ? resistorFrame(res, view)
        : part === "lamp"
          ? lampFrame(lamp, view)
          : part === "diode"
            ? diodeFrame(diode, view)
            : part === "cell"
              ? cellFrame(cell, view)
              : part === "motor"
                ? motorFrame(motor, view)
                : part === "speaker"
                  ? soundFrame(sound, view)
                  : part === "fuse"
                    ? fuseFrame(fuse, view)
                    : part === "breaker"
                      ? breakerFrame(breaker, view)
                      : part === "switches"
                        ? switchFrame(sw, view)
                        : capFrame(cap, view);
  return (
    <>
      <color attach="background" args={[backdrop]} />
      <CaptureHook />
      <hemisphereLight args={["#ffffff", "#c3cbd8", 0.8]} />
      <directionalLight
        position={[14, 26, 18]}
        intensity={1.6}
        castShadow={high}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-14}
        shadow-camera-right={14}
        shadow-camera-top={14}
        shadow-camera-bottom={-14}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      <Environment resolution={128} frames={1}>
        <Lightformer intensity={1.3} position={[0, 30, 0]} rotation-x={Math.PI / 2} scale={[60, 60, 1]} />
        <Lightformer intensity={0.8} position={[-30, 10, 10]} rotation-y={Math.PI / 2} scale={[40, 16, 1]} />
        <Lightformer intensity={0.8} position={[30, 10, -10]} rotation-y={-Math.PI / 2} scale={[40, 16, 1]} />
        <Lightformer intensity={0.7} position={[10, 8, 34]} scale={[50, 18, 1]} />
      </Environment>
      <ViewProvider value={view}>
        <CircuitProvider value={circuit}>
          <Floating>
            {" "}
            {part === "capacitor" && <Capacitor3D st={cap} />}
            {part === "coil" && <Coil3D st={coil} />}
            {part === "resistor" && <Resistor3D st={res} />}
            {part === "lamp" && <Lamp3D st={lamp} />}
            {part === "diode" && <Diode3D st={diode} />}
            {part === "cell" && <Cell3D st={cell} />}
            {part === "motor" && <Motor3D st={motor} />}
            {part === "speaker" && <Sound3D st={sound} />}
            {part === "fuse" && <Fuse3D st={fuse} />}
            {part === "breaker" && <Breaker3D st={breaker} />}
            {part === "switches" && <Switch3D st={sw} onToggle={onToggle} />}
          </Floating>
        </CircuitProvider>
      </ViewProvider>
      <ContactShadows
        position={[0, -0.9, 0]}
        scale={44}
        blur={2.6}
        far={16}
        opacity={photo ? 0 : dark ? 0.55 : 0.3}
        resolution={512}
        color="#1d2433"
      />
      <Framing center={frame.center} radius={frame.radius} viewKey={viewKey} inset={inset} />
    </>
  );
}

/** the part rises and falls a little, as if it floated in the air */
function Floating({ children }: { children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.y = Math.sin(clock.elapsedTime * 1.1) * 0.12;
  });
  return <group ref={ref}>{children}</group>;
}

/** the camera control; it flies to frame the part when what it must take in changes (another model, the exploded view,
 * a bigger part, a resized window), keeping the side it looks from, and back to the first side when the view is reset.
 * Grabbing the view stops a flight. */
/** lets a picture be taken of the view (canvas and camera) */
function CaptureHook() {
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    const c = gl.domElement;
    studyCanvas.register(c, camera);
    return () => studyCanvas.unregister(c);
  }, [gl, camera]);
  return null;
}

function Framing({ center, radius, viewKey, inset }: { center: [number, number, number]; radius: number; viewKey: number; inset: number }) {
  const controls = useRef<OrbitControlsImpl>(null);
  const camera = useThree((s) => s.camera);
  const { width, height } = useThree((s) => s.size);
  const [cx, cy, cz] = center;
  const fly = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const first = useRef(true);
  const lastView = useRef(viewKey);

  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const cam = camera as THREE.PerspectiveCamera;
    // the part must fit between the bars over the view (about 110 px above, 130 px below) and on the sides
    const half = THREE.MathUtils.degToRad(cam.fov / 2);
    const free = Math.max(0.4, (height - 250) / height);
    const fit = Math.min(Math.atan(Math.tan(half) * free), Math.atan(Math.tan(half) * ((width - 40 - inset) / height)));
    const dist = (radius / Math.sin(fit)) * 0.88;
    const target = new THREE.Vector3(cx, cy, cz);
    const reset = first.current || lastView.current !== viewKey;
    const dir = reset ? DIR.clone() : cam.position.clone().sub(c.target).normalize();
    const pos = target.clone().addScaledVector(dir, dist);
    if (first.current) {
      cam.position.copy(pos);
      c.target.copy(target);
      c.update();
    } else fly.current = { pos, target };
    first.current = false;
    lastView.current = viewKey;
  }, [cx, cy, cz, radius, viewKey, camera, width, height, inset]);

  // a card over the left of the view: the picture's middle moves to the middle of what is left
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    if (inset > 0) cam.setViewOffset(width, height, -inset / 2, 0, width, height);
    else cam.clearViewOffset();
    cam.updateProjectionMatrix();
  }, [camera, inset, width, height]);

  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const stop = () => (fly.current = null);
    c.addEventListener("start", stop);
    return () => c.removeEventListener("start", stop);
  }, []);

  useFrame((_, dt) => {
    const f = fly.current;
    const c = controls.current;
    if (!f || !c) return;
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 5);
    camera.position.lerp(f.pos, k);
    c.target.lerp(f.target, k);
    c.update();
    if (camera.position.distanceTo(f.pos) < 0.02 && c.target.distanceTo(f.target) < 0.02) fly.current = null;
  });

  return <OrbitControls ref={controls} makeDefault enableDamping dampingFactor={0.12} minDistance={5} maxDistance={90} zoomToCursor />;
}
