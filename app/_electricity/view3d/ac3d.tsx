"use client";
// Electricity Lab: 4AM parts in 3D — AC supply, alternator, oscilloscope, rods, electroscope, paper bits.
import { RoundedBox } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { ROD, cursorReading } from "../catalog/alternating";
import { defOf, propOf } from "../catalog/parts";
import { KNOB_HEIGHT, chargeOf, distToSegment, leavesAngle, leavesCharge, pivotSwing, rodEnds, rodHeight, rodHold } from "../core/charges";
import type { Part } from "../core/doc";
import { useLcd } from "./instruments3d";
import { useHideReadings } from "./photo";
import { FlatLabel, type Handlers, Shell, type Visual } from "./parts3d";

const METAL = { color: "#c7ccd4", metalness: 0.85, roughness: 0.25 } as const;

// ---- AC supply -------------------------------------------------------------------------------------------------------------
export function AcSupply3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("acSupply")!.plate!.h;
  const tex = useLcd(`${propOf(part, "volts")}`, `V~ ${propOf(part, "freq")} Hz`, { bg: "#16201a", ink: "#7cf0a0" });
  return (
    <Shell part={part} v={v} h={h}>
      <group position={[0, y0, -1.2]}>
        <RoundedBox args={[10, 5, 4]} radius={0.35} smoothness={3} position={[0, 2.5, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#e8e2f3" roughness={0.5} />
        </RoundedBox>
        <mesh position={[0, 2.8, 2.02]}>
          <planeGeometry args={[6.2, 2.2]} />
          <meshBasicMaterial map={tex} toneMapped={false} />
        </mesh>
      </group>
      <FlatLabel text="~" x={0} z={2.6} y={y0} w={2.4} color="#55607a" />
      <FlatLabel text={part.label} x={0} z={-3.4} y={y0} w={2.4} color="#55607a" />
    </Shell>
  );
}

// ---- Alternator: a magnet turning in front of a coil -----------------------------------------------------------------------------
export function Alternator3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("alternator")!.plate!.h;
  const speed = Number(propOf(part, "speed"));
  const magnet = useRef<THREE.Group>(null);
  const { invalidate } = useThree();
  useFrame((_, dt) => {
    if (!magnet.current || !speed) return;
    // fast turning is shown slowed down to a blur, as the eye sees it
    magnet.current.rotation.y += Math.min(speed, 4) * 2 * Math.PI * dt;
    invalidate();
  });
  return (
    <Shell part={part} v={v} h={h}>
      <group position={[0, y0, -1]}>
        {/* the coil, standing on the right */}
        <mesh castShadow position={[3.2, 2.6, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[1.6, 1.6, 2.6, 28]} />
          <meshStandardMaterial color="#b8642f" metalness={0.6} roughness={0.35} />
        </mesh>
        <mesh castShadow position={[4.6, 2.6, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.6, 0.6, 0.6, 16]} />
          <meshStandardMaterial color="#8d939b" metalness={0.8} />
        </mesh>
        <mesh castShadow position={[3.2, 0.5, 0]}>
          <boxGeometry args={[3, 1, 3]} />
          <meshStandardMaterial color="#3a3f4b" roughness={0.6} />
        </mesh>
        {/* the magnet on its shaft, turning */}
        <mesh castShadow position={[-1.6, 1.6, 0]}>
          <cylinderGeometry args={[0.2, 0.2, 3.2, 10]} />
          <meshStandardMaterial {...METAL} />
        </mesh>
        <group ref={magnet} position={[-1.6, 3.2, 0]}>
          <mesh castShadow position={[1.1, 0, 0]}>
            <boxGeometry args={[2.2, 1.2, 1.2]} />
            <meshStandardMaterial color="#e5484d" roughness={0.5} />
          </mesh>
          <mesh castShadow position={[-1.1, 0, 0]}>
            <boxGeometry args={[2.2, 1.2, 1.2]} />
            <meshStandardMaterial color="#3b82f6" roughness={0.5} />
          </mesh>
        </group>
        <mesh castShadow position={[-1.6, 5.6, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.15, 0.15, 2.5, 8]} />
          <meshStandardMaterial color="#2b2d31" />
        </mesh>
      </group>
      <FlatLabel text={part.label} x={0} z={3.4} y={y0} w={2.4} color="#55607a" />
    </Shell>
  );
}

// ---- Oscilloscope ----------------------------------------------------------------------------------------------------------------------
const SCREEN = { w: 512, h: 410, divX: 10, divY: 8 };

interface ScreenSettings {
  vdiv: number[];
  /** cursors: two x positions (divisions from the left) or two y positions (divisions from the middle) */
  cursors: { mode: "off" | "time" | "volt"; a: number; b: number; text: string[] };
}

/** `traces`: what each input shows, its coupling already applied */
function drawScreen(tex: THREE.CanvasTexture, traces: number[][] | undefined, set: ScreenSettings) {
  const { vdiv } = set;
  const c = tex.image as HTMLCanvasElement;
  const g = c.getContext("2d")!;
  const { w, h, divX, divY } = SCREEN;
  g.fillStyle = "#0d1f16";
  g.fillRect(0, 0, w, h);
  g.strokeStyle = "rgba(140, 220, 170, 0.22)";
  g.lineWidth = 1;
  for (let i = 0; i <= divX; i++) {
    g.beginPath();
    g.moveTo((i * w) / divX, 0);
    g.lineTo((i * w) / divX, h);
    g.stroke();
  }
  for (let j = 0; j <= divY; j++) {
    g.beginPath();
    g.moveTo(0, (j * h) / divY);
    g.lineTo(w, (j * h) / divY);
    g.stroke();
  }
  g.strokeStyle = "rgba(140, 220, 170, 0.45)";
  g.beginPath();
  g.moveTo(0, h / 2);
  g.lineTo(w, h / 2);
  g.moveTo(w / 2, 0);
  g.lineTo(w / 2, h);
  g.stroke();
  const colors = ["#ffd23d", "#46d9ef"];
  (traces ?? []).forEach((tr, k) => {
    g.strokeStyle = colors[k];
    g.lineWidth = 2.5;
    g.beginPath();
    tr.forEach((val, i) => {
      const x = (i / (tr.length - 1)) * w;
      const y = Math.max(-2, Math.min(h + 2, h / 2 - (val / vdiv[k]) * (h / divY)));
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    });
    g.stroke();
  });
  const cur = set.cursors;
  if (cur.mode !== "off") {
    g.strokeStyle = "#ff8a3d";
    g.lineWidth = 1.5;
    g.setLineDash([8, 6]);
    for (const at of [cur.a, cur.b]) {
      g.beginPath();
      if (cur.mode === "time") {
        const x = (at / divX) * w;
        g.moveTo(x, 0);
        g.lineTo(x, h);
      } else {
        const y = h / 2 - at * (h / divY);
        g.moveTo(0, y);
        g.lineTo(w, y);
      }
      g.stroke();
    }
    g.setLineDash([]);
    if (traces) {
      g.font = "bold 22px Segoe UI, Arial, sans-serif";
      g.textBaseline = "top";
      const lines = cur.text.filter(Boolean);
      const bw = Math.max(...lines.map((t) => g.measureText(t).width)) + 16;
      g.fillStyle = "rgba(13, 31, 22, 0.85)";
      g.fillRect(w - bw - 6, 6, bw, lines.length * 26 + 8);
      g.fillStyle = "#ffb27a";
      lines.forEach((t, i) => g.fillText(t, w - bw + 2, 10 + i * 26));
    }
  }
  tex.needsUpdate = true;
}

export function Oscilloscope3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("oscilloscope")!.plate!.h;
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = SCREEN.w;
    c.height = SCREEN.h;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, []);
  const v1 = Number(propOf(part, "v1"));
  const v2 = Number(propOf(part, "v2"));
  const cur = cursorReading(part);
  const time = cur.mode === "time";
  const ca = Number(propOf(part, time ? "tA" : "yA"));
  const cb = Number(propOf(part, time ? "tB" : "yB"));
  const curText = cur.text.join("|");
  const hide = useHideReadings();
  useEffect(
    () =>
      drawScreen(tex, hide ? undefined : v.traces, {
        vdiv: [v1, v2],
        cursors: { mode: hide ? "off" : cur.mode, a: ca, b: cb, text: curText.split("|") },
      }),
    [tex, v.traces, v1, v2, cur.mode, ca, cb, curText, hide],
  );
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <Shell part={part} v={v} h={h}>
      <group position={[0, y0, -1.5]}>
        <RoundedBox args={[14, 8.4, 6]} radius={0.5} smoothness={3} position={[0, 4.2, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#d9dde4" roughness={0.55} />
        </RoundedBox>
        <mesh position={[-1.6, 4.4, 3.02]}>
          <planeGeometry args={[8.4, 6.7]} />
          <meshBasicMaterial map={tex} toneMapped={false} />
        </mesh>
        {[3.6, 5.2].map((x, k) =>
          [6.2, 3.8].map((y) => (
            <mesh key={`${k}${y}`} position={[x, y, 3.1]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.5, 0.5, 0.5, 18]} />
              <meshStandardMaterial color="#2b2d31" roughness={0.5} />
            </mesh>
          )),
        )}
      </group>
      <FlatLabel text="Y1" x={-4.5} z={2.2} y={y0} w={2} color="#b58a00" />
      <FlatLabel text="Y2" x={0} z={2.2} y={y0} w={2} color="#1f8fa0" />
      <FlatLabel text="⏚" x={4.5} z={2.2} y={y0} w={2} color="#55607a" />
      <FlatLabel text={part.label} x={6.4} z={4.3} y={y0} w={2.4} color="#55607a" />
    </Shell>
  );
}

// ---- Rods ------------------------------------------------------------------------------------------------------------------------------
/** + or − signs along a charged object */
function Signs({ q, length, y, z = 0.9 }: { q: number; length: number; y: number; z?: number }) {
  const n = Math.min(6, Math.round(Math.abs(q) * 6));
  if (!n) return null;
  const text = q > 0 ? "+" : "−";
  const color = q > 0 ? "#e5484d" : "#3b82f6";
  return (
    <>
      {Array.from({ length: n }, (_, k) => (
        <FlatLabel key={k} text={text} x={-length / 2 + ((k + 0.5) * length) / n} z={z} y={y} w={2.2} color={color} />
      ))}
    </>
  );
}

export function Rod3D({ part, parts, v, h }: { part: Part; parts: Part[]; v: Visual; h: Handlers }) {
  const glass = propOf(part, "material") === "glass";
  const pivot = rodHold(part) === "pivot";
  const inHand = rodHold(part) === "hand";
  const y = rodHeight(part);
  const swing = pivotSwing(part, parts);
  const arm = useRef<THREE.Group>(null);
  const { invalidate } = useThree();
  useFrame((_, dt) => {
    const g = arm.current;
    if (!g) return;
    const d = -swing - g.rotation.y;
    if (Math.abs(d) > 0.002) {
      g.rotation.y += d * Math.min(1, dt * 4);
      invalidate();
    }
  });
  return (
    <Shell part={part} v={v} h={h}>
      {pivot && (
        <>
          <mesh castShadow position={[0, 0.3, 0]}>
            <cylinderGeometry args={[2, 2.2, 0.6, 24]} />
            <meshStandardMaterial color="#3a3f4b" roughness={0.5} />
          </mesh>
          <mesh castShadow position={[0, (y - 0.6) / 2 + 0.6, 0]}>
            <cylinderGeometry args={[0.15, 0.15, y - 0.6, 8]} />
            <meshStandardMaterial {...METAL} />
          </mesh>
        </>
      )}
      <group ref={arm} position={[0, y, 0]}>
        <mesh castShadow rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.5, 0.5, ROD.length, 20]} />
          {glass ? (
            <meshStandardMaterial color="#dff1f5" transparent opacity={0.55} roughness={0.05} />
          ) : (
            <meshStandardMaterial color="#3a3f4b" roughness={0.35} />
          )}
        </mesh>
        <Signs q={chargeOf(part)} length={ROD.length - 2} y={0.55} z={0} />
        {inHand && (
          <mesh castShadow position={[-ROD.length / 2 + 1.5, 0, 0]}>
            <sphereGeometry args={[1.6, 20, 14]} />
            <meshStandardMaterial color="#e0b08a" roughness={0.7} />
          </mesh>
        )}
      </group>
    </Shell>
  );
}

// ---- Electroscope ----------------------------------------------------------------------------------------------------------------------
export function Electroscope3D({ part, parts, v, h }: { part: Part; parts: Part[]; v: Visual; h: Handlers }) {
  const q = leavesCharge(part, parts);
  const target = leavesAngle(q);
  const left = useRef<THREE.Group>(null);
  const right = useRef<THREE.Group>(null);
  const { invalidate } = useThree();
  useFrame((_, dt) => {
    for (const [g, s] of [
      [left.current, 1],
      [right.current, -1],
    ] as const) {
      if (!g) continue;
      const d = s * target - g.rotation.z;
      if (Math.abs(d) > 0.002) {
        g.rotation.z += d * Math.min(1, dt * 6);
        invalidate();
      }
    }
  });
  return (
    <Shell part={part} v={v} h={h}>
      <mesh castShadow position={[0, 0.4, 0]}>
        <cylinderGeometry args={[3.6, 3.8, 0.8, 32]} />
        <meshStandardMaterial color="#3a3f4b" roughness={0.5} />
      </mesh>
      {/* glass jar */}
      <mesh position={[0, 5, 0]}>
        <cylinderGeometry args={[3.2, 3.2, 8.4, 32, 1, true]} />
        <meshStandardMaterial color="#e6f2f6" transparent opacity={0.25} roughness={0.05} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh position={[0, 9.3, 0]}>
        <cylinderGeometry args={[1.2, 3.2, 0.6, 32]} />
        <meshStandardMaterial color="#2f343d" roughness={0.6} />
      </mesh>
      {/* metal rod with its knob on top and the leaves at the bottom */}
      <mesh castShadow position={[0, 8.2, 0]}>
        <cylinderGeometry args={[0.15, 0.15, KNOB_HEIGHT - 4, 10]} />
        <meshStandardMaterial {...METAL} />
      </mesh>
      <mesh castShadow position={[0, KNOB_HEIGHT, 0]}>
        <sphereGeometry args={[0.9, 24, 16]} />
        <meshStandardMaterial {...METAL} />
      </mesh>
      <group ref={left} position={[0, 4.2, 0]}>
        <Leaf z={-0.02} />
      </group>
      <group ref={right} position={[0, 4.2, 0]}>
        <Leaf z={0.02} />
      </group>
      <group position={[0, KNOB_HEIGHT + 1.4, 0]}>
        <Signs q={chargeOf(part)} length={3} y={0} z={0} />
      </group>
      <FlatLabel text={part.label} x={0} z={3.0} y={0.82} w={2.2} color="#e9ecef" />
    </Shell>
  );
}

function Leaf({ z }: { z: number }) {
  return (
    <mesh position={[0, -1.6, z]}>
      <boxGeometry args={[0.7, 3.2, 0.02]} />
      <meshStandardMaterial color="#e3b75c" metalness={0.85} roughness={0.25} side={THREE.DoubleSide} />
    </mesh>
  );
}

// ---- Paper bits ---------------------------------------------------------------------------------------------------------------------------
const BITS = Array.from({ length: 14 }, (_, k) => ({ x: Math.sin(k * 7.1) * 2.2, z: Math.cos(k * 3.7) * 2.2, r: k * 0.9 }));

export function PaperBits3D({ part, parts, v, h }: { part: Part; parts: Part[]; v: Visual; h: Handlers }) {
  // a charged rod a few centimetres above pulls the bits up to it
  let lift = 0;
  for (const r of parts) {
    if (r.kind !== "rod" || !chargeOf(r)) continue;
    const [a, b] = rodEnds(r);
    const d = distToSegment([part.x, 0.2, part.z], a, b);
    if (d < 7) lift = Math.max(lift, Math.min(1, (7 - d) / 4) * Math.min(1, Math.abs(chargeOf(r))));
  }
  const rodY = Math.max(...parts.filter((r) => r.kind === "rod").map(rodHeight), 1.2);
  const group = useRef<THREE.Group>(null);
  const { invalidate } = useThree();
  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    g.children.forEach((c, k) => {
      const target = lift > 0.2 && k % 3 !== 2 ? (rodY - 0.8) * lift : 0.1;
      const d = target - c.position.y;
      if (Math.abs(d) > 0.01) {
        c.position.y += d * Math.min(1, dt * 7);
        invalidate();
      }
    });
  });
  return (
    <Shell part={part} v={v} h={h}>
      <group ref={group}>
        {BITS.map((b, k) => (
          <mesh key={k} position={[b.x, 0.1, b.z]} rotation={[0, b.r, 0]} castShadow>
            <boxGeometry args={[0.7, 0.02, 0.45]} />
            <meshStandardMaterial color="#fbfbf8" roughness={0.9} />
          </mesh>
        ))}
      </group>
    </Shell>
  );
}
