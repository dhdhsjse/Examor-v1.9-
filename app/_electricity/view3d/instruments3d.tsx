"use client";
// Electricity Lab: 3AM parts in 3D — the lab supply, the multimeter, analog meters, resistor modules and the rheostat.
import { RoundedBox } from "@react-three/drei";
import type { ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { DIAL } from "../catalog/instruments";
import { defOf, propOf } from "../catalog/parts";
import type { Part } from "../core/doc";
import { FlatLabel, type Handlers, Shell, type Visual } from "./parts3d";
import { labelTexture } from "./textures";
import { useHideReadings } from "./photo";
import { setCursor } from "./theme";

// ---- Live textures -------------------------------------------------------------------------------------------------

/** draws an LCD's text on its canvas and marks the texture for upload */
function drawLcd(tex: THREE.CanvasTexture, text: string, suffix: string, w: number, h: number, ink: string, bg: string) {
  const c = tex.image as HTMLCanvasElement;
  const g = c.getContext("2d")!;
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = ink;
  g.textBaseline = "middle";
  g.textAlign = "right";
  g.font = `700 ${Math.round(h * 0.62)}px "Consolas", "Courier New", monospace`;
  g.fillText(text, w * 0.8, h * 0.54);
  g.font = `700 ${Math.round(h * 0.26)}px "Segoe UI", system-ui, sans-serif`;
  g.textAlign = "left";
  g.fillText(suffix, w * 0.82, h * 0.6);
  tex.needsUpdate = true;
}

/** a liquid-crystal display drawn on a canvas, redrawn when its text changes */
export function useLcd(text0: string, suffix0: string, opts: { w?: number; h?: number; ink?: string; bg?: string } = {}) {
  const { w = 256, h = 96, ink = "#1d2a22", bg = "#b9cbb5" } = opts;
  // a photo for a question: displays left blank
  const hide = useHideReadings();
  const text = hide ? "" : text0;
  const suffix = hide ? "" : suffix0;
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, [w, h]);
  useEffect(() => drawLcd(tex, text, suffix, w, h, ink, bg), [tex, text, suffix, w, h, ink, bg]);
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

/** an analog meter's face: arc scale from 0 to the range */
const faces = new Map<string, THREE.Texture>();
function faceTexture(range: number, unit: string): THREE.Texture {
  const key = `${range}${unit}`;
  const hit = faces.get(key);
  if (hit) return hit;
  const W = 512;
  const H = 320;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fbfaf5";
  g.fillRect(0, 0, W, H);
  const cx = W / 2;
  const cy = H * 0.95;
  const r = H * 0.72;
  const a0 = (-50 * Math.PI) / 180;
  const a1 = (50 * Math.PI) / 180;
  g.strokeStyle = "#2b2d31";
  g.lineWidth = 3;
  g.beginPath();
  g.arc(cx, cy, r, -Math.PI / 2 + a0, -Math.PI / 2 + a1);
  g.stroke();
  const shownMax = unit === "A" && range < 1 ? range * 1000 : range;
  const major = 5;
  for (let k = 0; k <= major * 5; k++) {
    const f = k / (major * 5);
    const a = -Math.PI / 2 + a0 + (a1 - a0) * f;
    const big = k % 5 === 0;
    const len = big ? 26 : 13;
    g.lineWidth = big ? 3 : 1.6;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    g.lineTo(cx + Math.cos(a) * (r - len), cy + Math.sin(a) * (r - len));
    g.stroke();
    if (big) {
      g.fillStyle = "#2b2d31";
      g.font = "700 26px Nunito, 'Segoe UI', sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      const v = (shownMax * f).toFixed(shownMax < 10 && shownMax * f % 1 !== 0 ? 1 : 0);
      g.fillText(v, cx + Math.cos(a) * (r - 48), cy + Math.sin(a) * (r - 48));
    }
  }
  g.font = "800 44px Nunito, 'Segoe UI', sans-serif";
  g.fillStyle = "#5b6478";
  g.fillText(unit === "A" && range < 1 ? "mA" : unit, cx, cy - r * 0.42);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  faces.set(key, t);
  return t;
}

// ---- Lab supply -------------------------------------------------------------------------------------------------------
export function Supply3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("supply")!.plate!.h;
  const volts = Number(propOf(part, "volts"));
  const amps = Math.abs(v.supplyCurrent ?? 0);
  const vTex = useLcd(volts.toFixed(1), "V", { bg: "#16201a", ink: "#ff8a3d" });
  const aTex = useLcd(amps.toFixed(2), "A", { bg: "#16201a", ink: "#ff8a3d" });
  const knob = (volts / 12) * Math.PI * 1.5 - Math.PI * 0.75;
  return (
    <Shell part={part} v={v} h={h}>
      <group position={[0, y0, -1.2]}>
        <RoundedBox args={[10, 5, 4]} radius={0.35} smoothness={3} position={[0, 2.5, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#dfe3ea" roughness={0.5} />
        </RoundedBox>
        <mesh position={[0, 2.5, 2.01]}>
          <planeGeometry args={[9.2, 4.2]} />
          <meshStandardMaterial color="#3a3f4b" roughness={0.6} />
        </mesh>
        <mesh position={[-2.6, 3.4, 2.03]}>
          <planeGeometry args={[3.4, 1.27]} />
          <meshBasicMaterial map={vTex} toneMapped={false} />
        </mesh>
        <mesh position={[-2.6, 1.7, 2.03]}>
          <planeGeometry args={[3.4, 1.27]} />
          <meshBasicMaterial map={aTex} toneMapped={false} />
        </mesh>
        {/* constant-current light */}
        <mesh position={[0.2, 1.7, 2.04]}>
          <circleGeometry args={[0.22, 16]} />
          <meshBasicMaterial color={v.limited ? "#ff3b30" : "#4a2420"} toneMapped={false} />
        </mesh>
        <group position={[2.8, 2.5, 2.0]} rotation={[Math.PI / 2, -knob, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[1.0, 1.05, 0.7, 28]} />
            <meshStandardMaterial color="#2b2d31" roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.36, 0.7]}>
            <boxGeometry args={[0.16, 0.05, 0.6]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
        </group>
      </group>
      <FlatLabel text="+" x={3.4} z={1.0} y={y0} w={2} color="#e5484d" />
      <FlatLabel text="−" x={-3.4} z={1.0} y={y0} w={2} />
      <FlatLabel text={part.label} x={0} z={3.0} y={y0} w={2.6} color="#55607a" />
    </Shell>
  );
}

// ---- Digital multimeter ------------------------------------------------------------------------------------------------
export function Multimeter3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("multimeter")!.plate!.h;
  const r = v.reading;
  const tex = useLcd(r?.text ?? "", r?.suffix ?? "");
  const dialIdx = Math.max(0, DIAL.findIndex((d) => d.value === String(propOf(part, "dial"))));
  const dialAngle = -((dialIdx - 6) / DIAL.length) * Math.PI * 1.7;
  const dialLabel = useMemo(() => labelTexture(DIAL[dialIdx].label, "#ffffff", 800, 512, 96), [dialIdx]);
  return (
    <Shell part={part} v={v} h={h}>
      {/* the meter leans back on its stand */}
      <group position={[0, y0, -1.4]} rotation={[-0.42, 0, 0]}>
        <RoundedBox args={[7.4, 11, 2]} radius={0.6} smoothness={4} position={[0, 5.5, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#f3c63f" roughness={0.55} />
        </RoundedBox>
        <RoundedBox args={[6.2, 9.8, 0.3]} radius={0.3} smoothness={3} position={[0, 5.6, 1.0]} castShadow>
          <meshStandardMaterial color="#2f343d" roughness={0.6} />
        </RoundedBox>
        <mesh position={[0, 8.6, 1.17]}>
          <planeGeometry args={[5.2, 1.95]} />
          <meshBasicMaterial map={tex} toneMapped={false} />
        </mesh>
        {/* dial */}
        <group position={[0, 4.6, 1.2]} rotation={[Math.PI / 2, dialAngle, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[1.9, 2.0, 0.6, 32]} />
            <meshStandardMaterial color="#1f2329" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.31, 1.25]}>
            <boxGeometry args={[0.28, 0.05, 1.2]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
        </group>
        <mesh position={[0, 2.0, 1.17]}>
          <planeGeometry args={[4.6, 0.86]} />
          <meshBasicMaterial map={dialLabel} transparent toneMapped={false} />
        </mesh>
      </group>
      {[
        { x: -3.6, t: "10A" },
        { x: -1.2, t: "mA" },
        { x: 1.2, t: "COM" },
        { x: 3.6, t: "VΩ" },
      ].map((s) => (
        <FlatLabel key={s.t} text={s.t} x={s.x} z={1.8} y={y0} w={2.2} color="#55607a" />
      ))}
      <FlatLabel text={part.label} x={-3.4} z={-3.6} y={y0} w={2.2} color="#55607a" />
    </Shell>
  );
}

// ---- Analog ammeter and voltmeter ----------------------------------------------------------------------------------------
export function Analog3D({ part, v, h, unit }: { part: Part; v: Visual; h: Handlers; unit: "A" | "V" }) {
  const y0 = defOf(part.kind)!.plate!.h;
  const range = Number(propOf(part, "range"));
  const face = useMemo(() => faceTexture(range, unit), [range, unit]);
  const hide = useHideReadings();
  const needle = hide ? 0 : (v.reading?.needle ?? 0);
  const angle = ((needle - 0.5) * 100 * Math.PI) / 180;
  return (
    <Shell part={part} v={v} h={h}>
      <group position={[0, y0, -0.8]} rotation={[-0.35, 0, 0]}>
        <RoundedBox args={[7.4, 5.4, 2.6]} radius={0.4} smoothness={3} position={[0, 2.7, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#3a3f4b" roughness={0.5} />
        </RoundedBox>
        <mesh position={[0, 3.0, 1.31]}>
          <planeGeometry args={[6.4, 4.0]} />
          <meshBasicMaterial map={face} toneMapped={false} />
        </mesh>
        {/* the needle pivots at the bottom middle of the face */}
        <group position={[0, 1.15, 1.34]} rotation={[0, 0, -angle]}>
          <mesh position={[0, 1.45, 0]}>
            <boxGeometry args={[0.05, 2.9, 0.02]} />
            <meshBasicMaterial color="#d12d2d" toneMapped={false} />
          </mesh>
        </group>
        <mesh position={[0, 1.15, 1.36]}>
          <circleGeometry args={[0.18, 16]} />
          <meshBasicMaterial color="#2b2d31" />
        </mesh>
        <mesh position={[0, 3.0, 1.38]}>
          <planeGeometry args={[6.4, 4.0]} />
          <meshStandardMaterial color="#ffffff" transparent opacity={0.08} roughness={0.05} depthWrite={false} />
        </mesh>
      </group>
      <FlatLabel text="−" x={-2.6} z={1.2} y={y0} w={2} />
      <FlatLabel text="+" x={2.6} z={1.2} y={y0} w={2} color="#e5484d" />
      <FlatLabel text={part.label} x={0} z={3.2} y={y0} w={2.4} color="#55607a" />
    </Shell>
  );
}

// ---- Resistor module ----------------------------------------------------------------------------------------------------
export function ResistorModule3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("resistorModule")!.plate!.h;
  const ohms = Number(propOf(part, "ohms"));
  const text = ohms >= 1000 ? `${ohms / 1000} kΩ` : `${ohms} Ω`;
  const tex = useMemo(() => labelTexture(text, "#2b2d31", 800), [text]);
  const burnt = !!part.state.blown;
  return (
    <Shell part={part} v={v} h={h}>
      <group position={[0, y0, -0.9]}>
        {[-2.2, 2.2].map((x) => (
          <mesh key={x} castShadow position={[x, 0.9, 0]}>
            <cylinderGeometry args={[0.06, 0.06, 1.8, 8]} />
            <meshStandardMaterial color="#b9bec6" metalness={0.8} roughness={0.3} />
          </mesh>
        ))}
        <RoundedBox args={[4.6, 1.2, 1.2]} radius={0.12} smoothness={2} position={[0, 1.9, 0]} castShadow>
          <meshStandardMaterial color={burnt ? "#3b3631" : "#f1efe8"} roughness={0.85} />
        </RoundedBox>
        <mesh position={[0, 1.9, 0.61]}>
          <planeGeometry args={[3.2, 1.0]} />
          <meshBasicMaterial map={tex} transparent toneMapped={false} />
        </mesh>
      </group>
      <FlatLabel text={part.label} x={0} z={3.0} y={y0} w={2.6} color="#55607a" />
    </Shell>
  );
}

// ---- Rheostat -----------------------------------------------------------------------------------------------------------------
export const RHEOSTAT_TRACK = { from: -4.6, to: 4.6 };

export function Rheostat3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("rheostat")!.plate!.h;
  const pos = Number(propOf(part, "pos"));
  const x = RHEOSTAT_TRACK.from + (RHEOSTAT_TRACK.to - RHEOSTAT_TRACK.from) * pos;
  const onSlide = {
    onPointerDown: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      h.onSlide(part, e);
    },
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      setCursor("ew-resize");
    },
    onPointerOut: () => setCursor(""),
  };
  return (
    <Shell part={part} v={v} h={h}>
      <group position={[0, y0, -1.2]}>
        {[-5.6, 5.6].map((sx) => (
          <mesh key={sx} castShadow position={[sx, 1.3, 0]}>
            <boxGeometry args={[0.6, 2.6, 2.2]} />
            <meshStandardMaterial color="#3a3f4b" roughness={0.55} />
          </mesh>
        ))}
        {/* ceramic tube with its winding */}
        <mesh castShadow position={[0, 1.4, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.85, 0.85, 10.6, 32]} />
          <meshStandardMaterial color="#c98a4a" metalness={0.6} roughness={0.35} />
        </mesh>
        {Array.from({ length: 26 }, (_, k) => (
          <mesh key={k} position={[-5 + k * 0.4, 1.4, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.86, 0.03, 6, 24]} />
            <meshStandardMaterial color="#8a5a2c" metalness={0.5} roughness={0.4} />
          </mesh>
        ))}
        {/* the bar and the slider on it */}
        <mesh castShadow position={[0, 2.9, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.12, 0.12, 11.2, 10]} />
          <meshStandardMaterial color="#c7ccd4" metalness={0.85} roughness={0.25} />
        </mesh>
        <group position={[x, 2.6, 0]} {...onSlide}>
          <RoundedBox args={[1.0, 1.0, 1.2]} radius={0.15} smoothness={2} castShadow>
            <meshStandardMaterial color="#e5484d" roughness={0.45} />
          </RoundedBox>
          <mesh position={[0, -0.75, 0]}>
            <boxGeometry args={[0.3, 0.6, 0.3]} />
            <meshStandardMaterial color="#c7ccd4" metalness={0.85} roughness={0.25} />
          </mesh>
          <mesh>
            <boxGeometry args={[1.8, 2.2, 2.0]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>
      </group>
      <FlatLabel text="A" x={-5.8} z={1.0} y={y0} w={1.6} color="#55607a" />
      <FlatLabel text="C" x={0} z={1.0} y={y0} w={1.6} color="#e5484d" />
      <FlatLabel text="B" x={5.8} z={1.0} y={y0} w={1.6} color="#55607a" />
      <FlatLabel text={part.label} x={-3.0} z={3.2} y={y0} w={2.4} color="#55607a" />
    </Shell>
  );
}
