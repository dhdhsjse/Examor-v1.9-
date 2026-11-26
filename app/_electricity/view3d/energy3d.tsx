"use client";
// Electricity Lab: timed parts in 3D — the calorimeter (water heated by a resistor) and the motor lifting a load.
import { RoundedBox } from "@react-three/drei";
import { HOIST, heightOf, temperatureOf } from "../catalog/energy";
import { defOf, propOf } from "../catalog/parts";
import { useSim } from "../core/clock";
import type { Part } from "../core/doc";
import { useLcd } from "./instruments3d";
import { FlatLabel, type Handlers, Shell, type Visual } from "./parts3d";

export function Calorimeter3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("calorimeter")!.plate!.h;
  const sim = useSim();
  const T = temperatureOf(sim, part.id);
  const tex = useLcd(T.toFixed(1), "°C");
  // the thermometer's red column: 20 °C at the bottom, 100 °C at the top
  const col = Math.max(0.05, Math.min(1, (T - 10) / 90));
  return (
    <Shell part={part} v={v} h={h}>
      <group position={[0, y0, -1.2]}>
        <mesh castShadow position={[0, 3, 0]}>
          <cylinderGeometry args={[3, 3, 6, 36]} />
          <meshStandardMaterial color="#e9ecf1" roughness={0.4} metalness={0.3} />
        </mesh>
        <mesh castShadow position={[0, 6.15, 0]}>
          <cylinderGeometry args={[3.15, 3.15, 0.4, 36]} />
          <meshStandardMaterial color="#3a3f4b" roughness={0.6} />
        </mesh>
        {/* thermometer through the lid */}
        <mesh castShadow position={[1.6, 8.6, 0]}>
          <cylinderGeometry args={[0.28, 0.28, 6, 14]} />
          <meshStandardMaterial color="#f4f8fb" transparent opacity={0.55} roughness={0.1} />
        </mesh>
        <mesh position={[1.6, 5.7 + 2.9 * col, 0.02]}>
          <cylinderGeometry args={[0.1, 0.1, 5.8 * col, 8]} />
          <meshBasicMaterial color="#e5484d" />
        </mesh>
        {/* the stirrer and the resistor's wires */}
        <mesh castShadow position={[-1.2, 7.4, 0]}>
          <cylinderGeometry args={[0.12, 0.12, 3, 8]} />
          <meshStandardMaterial color="#c7ccd4" metalness={0.8} roughness={0.3} />
        </mesh>
        <mesh position={[0, 3.4, 3.02]}>
          <planeGeometry args={[4.2, 1.6]} />
          <meshBasicMaterial map={tex} toneMapped={false} />
        </mesh>
      </group>
      <FlatLabel text={part.label} x={-3.2} z={-3.6} y={y0} w={2.4} color="#55607a" />
    </Shell>
  );
}

export function Hoist3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("hoist")!.plate!.h;
  const sim = useSim();
  const height = heightOf(sim, part.id); // m
  const mast = HOIST.top * 100 + 10;
  const loadY = y0 + 1.5 + height * 100;
  const grams = Number(propOf(part, "mass"));
  const size = 1.6 + grams / 400;
  return (
    <Shell part={part} v={v} h={h}>
      {/* mast and pulley */}
      <mesh castShadow position={[3.5, y0 + mast / 2, -2.5]}>
        <boxGeometry args={[0.8, mast, 0.8]} />
        <meshStandardMaterial color="#8a929e" roughness={0.5} />
      </mesh>
      <mesh castShadow position={[2.3, y0 + mast, -2.5]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[1.1, 1.1, 0.6, 24]} />
        <meshStandardMaterial color="#3a3f4b" roughness={0.5} />
      </mesh>
      {/* motor with its drum at the bottom */}
      <RoundedBox args={[3.4, 2.6, 2.6]} radius={0.3} smoothness={2} position={[-2.6, y0 + 1.3, -2.5]} castShadow>
        <meshStandardMaterial color="#c7ccd4" metalness={0.6} roughness={0.35} />
      </RoundedBox>
      <mesh castShadow position={[-0.4, y0 + 1.3, -2.5]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.9, 0.9, 1.6, 20]} />
        <meshStandardMaterial color="#c49a63" roughness={0.7} />
      </mesh>
      {/* the string: drum → pulley → load */}
      <StringLine from={[-0.4, y0 + 2.2, -2.5]} to={[1.2, y0 + mast, -2.5]} />
      <StringLine from={[1.2, y0 + mast, -2.5]} to={[1.2, loadY + size, -2.5]} />
      <mesh castShadow position={[1.2, loadY + size / 2, -2.5]}>
        <boxGeometry args={[size, size, size]} />
        <meshStandardMaterial color="#5b6478" roughness={0.4} metalness={0.4} />
      </mesh>
      <FlatLabel text={`${grams} g`} x={1.2} z={-0.8} y={y0} w={2.4} color="#55607a" />
      <FlatLabel text={part.label} x={-2.6} z={1.0} y={y0} w={2.4} color="#55607a" />
    </Shell>
  );
}

function StringLine({ from, to }: { from: [number, number, number]; to: [number, number, number] }) {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const len = Math.hypot(dx, dy);
  const angle = Math.atan2(dx, dy);
  return (
    <mesh position={[(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, from[2]]} rotation={[0, 0, -angle]}>
      <cylinderGeometry args={[0.05, 0.05, len, 6]} />
      <meshStandardMaterial color="#2b2d31" />
    </mesh>
  );
}
