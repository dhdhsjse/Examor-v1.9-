"use client";
// Electricity Lab: 3AS parts in 3D — capacitor, inductor, signal generator, maintaining device.
import { RoundedBox } from "@react-three/drei";
import { useMemo } from "react";
import { defOf, propOf } from "../catalog/parts";
import { fmtFarad } from "../catalog/rlc";
import type { Part } from "../core/doc";
import { useLcd } from "./instruments3d";
import { FlatLabel, type Handlers, Shell, type Visual } from "./parts3d";
import { labelTexture } from "./textures";

export function Capacitor3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("capacitor")!.plate!.h;
  const c = Number(propOf(part, "farads"));
  const tex = useMemo(() => labelTexture(fmtFarad(c), "#ffffff", 800), [c]);
  const height = 2.6 + Math.log10(c / 1e-5) * 0.9;
  return (
    <Shell part={part} v={v} h={h}>
      <group position={[0, y0, -0.8]}>
        <mesh castShadow position={[0, height / 2, 0]}>
          <cylinderGeometry args={[1.5, 1.5, height, 32]} />
          <meshStandardMaterial color="#2f5fb8" roughness={0.4} metalness={0.2} />
        </mesh>
        <mesh position={[0, height + 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.45, 32]} />
          <meshStandardMaterial color="#c7ccd4" metalness={0.8} roughness={0.3} />
        </mesh>
        <mesh position={[0, height / 2, 1.51]}>
          <planeGeometry args={[2.4, 1.2]} />
          <meshBasicMaterial map={tex} transparent toneMapped={false} />
        </mesh>
      </group>
      <FlatLabel text="+" x={-2.6} z={1.1} y={y0} w={1.8} color="#e5484d" />
      <FlatLabel text={part.label} x={0} z={3.0} y={y0} w={2.4} color="#55607a" />
    </Shell>
  );
}

export function Inductor3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("inductor")!.plate!.h;
  const l = Number(propOf(part, "henry"));
  return (
    <Shell part={part} v={v} h={h}>
      <group position={[0, y0, -1]}>
        <mesh castShadow position={[0, 2.6, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[2.2, 2.2, 6, 32]} />
          <meshStandardMaterial color="#b8642f" metalness={0.6} roughness={0.35} />
        </mesh>
        {[-3.2, 3.2].map((x) => (
          <mesh key={x} castShadow position={[x, 2.6, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[2.6, 2.6, 0.4, 32]} />
            <meshStandardMaterial color="#3a3f4b" roughness={0.5} />
          </mesh>
        ))}
        <mesh castShadow position={[0, 2.6, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.7, 0.7, 7.6, 16]} />
          <meshStandardMaterial color="#8d939b" metalness={0.8} roughness={0.4} />
        </mesh>
      </group>
      <FlatLabel text={`${l} H`} x={0} z={1.6} y={y0} w={2.4} color="#8a7d63" />
      <FlatLabel text={part.label} x={0} z={3.2} y={y0} w={2.4} color="#55607a" />
    </Shell>
  );
}

const WAVE_MARK: Record<string, string> = { square01: "⊓", square: "⊓⊔", sine: "∿", triangle: "⋀" };

export function Gbf3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("gbf")!.plate!.h;
  const wave = String(propOf(part, "wave"));
  const tex = useLcd(`${propOf(part, "freq")}`, `Hz ${WAVE_MARK[wave] ?? ""}`, { bg: "#16201a", ink: "#7cf0a0" });
  return (
    <Shell part={part} v={v} h={h}>
      <group position={[0, y0, -1.2]}>
        <RoundedBox args={[11, 4.6, 4]} radius={0.35} smoothness={3} position={[0, 2.3, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#dfe3ea" roughness={0.5} />
        </RoundedBox>
        <mesh position={[-1.8, 2.6, 2.02]}>
          <planeGeometry args={[5.6, 2]} />
          <meshBasicMaterial map={tex} toneMapped={false} />
        </mesh>
        {[2.4, 4].map((x) => (
          <mesh key={x} castShadow position={[x, 2.4, 2.1]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.6, 0.6, 0.5, 18]} />
            <meshStandardMaterial color="#2b2d31" roughness={0.5} />
          </mesh>
        ))}
      </group>
      <FlatLabel text="OUT" x={3.8} z={1.0} y={y0} w={2} color="#e5484d" />
      <FlatLabel text="⏚" x={-3.8} z={1.0} y={y0} w={2} />
      <FlatLabel text={part.label} x={0} z={3.2} y={y0} w={2.4} color="#55607a" />
    </Shell>
  );
}

export function NegR3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("negR")!.plate!.h;
  const ohms = Number(propOf(part, "ohms"));
  const tex = useLcd(ohms ? `-${ohms}` : "0", "Ω", { bg: "#16201a", ink: "#ffb347" });
  return (
    <Shell part={part} v={v} h={h}>
      <group position={[0, y0, -1]}>
        <RoundedBox args={[6.4, 3.2, 3]} radius={0.3} smoothness={3} position={[0, 1.6, 0]} castShadow>
          <meshStandardMaterial color="#5c4d8a" roughness={0.5} />
        </RoundedBox>
        <mesh position={[0, 1.8, 1.52]}>
          <planeGeometry args={[4.4, 1.6]} />
          <meshBasicMaterial map={tex} toneMapped={false} />
        </mesh>
      </group>
      <FlatLabel text={part.label} x={0} z={3.0} y={y0} w={2.4} color="#55607a" />
    </Shell>
  );
}
