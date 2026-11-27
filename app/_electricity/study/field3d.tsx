"use client";
// Electricity Lab, study of parts: what a coil does while the circuit is on — the magnetic field it makes (lines through
// the coil that close outside it, as strong as the current), its N and S faces, and the spark when its current is cut.
// Everything reads the circuit's state every frame (rlStore).

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { glowTexture } from "../view3d/textures";
import { useCircuitOn } from "./charges3d";
import { rlStore } from "./rl";

type V3 = [number, number, number];
export const FIELD = "#bf5af2";

/** field lines of a coil lying along x (turn the group for another axis): inside, straight from S to N; outside, back
 * round. `half` = half the coil's length, `rIn` = how far inside the lines go, `rOut` = the coil's outside. */
export function CoilField({
  center,
  axis = "x",
  half,
  rIn,
  rOut,
  lines = 2,
}: {
  center: V3;
  axis?: "x" | "y";
  half: number;
  rIn: number;
  rOut: number;
  lines?: number;
}) {
  const on = useCircuitOn();
  const mats = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const geos = useMemo(() => {
    const tubes: THREE.BufferGeometry[] = [];
    const cones: THREE.BufferGeometry[] = [];
    const planes = [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4];
    for (const phi of planes)
      for (let j = 0; j < lines; j++) {
        const ri = rIn * (lines === 1 ? 0.5 : 0.25 + (0.6 * j) / (lines - 1));
        const ro = rOut + 0.7 + j * 1.1;
        const h = ro - ri;
        const a = half;
        // the line in its plane: (x, ρ)
        const xr: [number, number][] = [
          [-a, ri],
          [-a / 2, ri],
          [0, ri],
          [a / 2, ri],
          [a, ri],
          [a + 0.45 * h, ri + 0.25 * h],
          [a + 0.6 * h, ri + 0.6 * h],
          [a + 0.35 * h, ro - 0.05 * h],
          [a / 2, ro],
          [0, ro],
          [-a / 2, ro],
          [-a - 0.35 * h, ro - 0.05 * h],
          [-a - 0.6 * h, ri + 0.6 * h],
          [-a - 0.45 * h, ri + 0.25 * h],
        ];
        const to3 = ([x, r]: [number, number]) => new THREE.Vector3(x, r * Math.cos(phi), r * Math.sin(phi));
        const curve = new THREE.CatmullRomCurve3(xr.map(to3), true, "centripetal");
        tubes.push(new THREE.TubeGeometry(curve, 96, 0.035, 6, true));
        // arrows: inside towards +x (N), outside back towards −x
        for (const [x, r, dir] of [
          [0, ri, 1],
          [0, ro, -1],
        ]) {
          const c = new THREE.ConeGeometry(0.13, 0.34, 10);
          c.rotateZ((-dir * Math.PI) / 2);
          const p = to3([x, r]);
          c.translate(p.x, p.y, p.z);
          cones.push(c);
        }
      }
    return { tubes: mergeGeometries(tubes)!, cones: mergeGeometries(cones)! };
  }, [half, rIn, rOut, lines]);
  useFrame(() => {
    const f = rlStore.get().fill;
    for (const m of mats.current) if (m) m.opacity = 0.8 * f;
  });
  if (!on) return null;
  return (
    <group position={center} rotation={axis === "y" ? [0, 0, Math.PI / 2] : undefined}>
      {[geos.tubes, geos.cones].map((g, k) => (
        <mesh key={k} geometry={g}>
          <meshBasicMaterial ref={(m) => void (mats.current[k] = m)} color={FIELD} transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}
      <Pole at={[half + 0.9, 0, 0]} letter="N" />
      <Pole at={[-half - 0.9, 0, 0]} letter="S" />
    </group>
  );
}

const poleTextures = new Map<string, THREE.Texture>();
function poleTexture(letter: "N" | "S") {
  let t = poleTextures.get(letter);
  if (t) return t;
  const c = document.createElement("canvas");
  c.width = c.height = 96;
  const g = c.getContext("2d")!;
  g.fillStyle = letter === "N" ? "#ff3b30" : "#0a84ff";
  g.beginPath();
  g.arc(48, 48, 44, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#ffffff";
  g.font = "700 56px -apple-system, 'Segoe UI', system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(letter, 48, 52);
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  poleTextures.set(letter, t);
  return t;
}

/** the N or S face of the coil, shown as the current grows */
function Pole({ at, letter }: { at: V3; letter: "N" | "S" }) {
  const mat = useRef<THREE.SpriteMaterial>(null);
  useFrame(() => {
    if (mat.current) mat.current.opacity = Math.min(1, rlStore.get().fill * 1.6);
  });
  return (
    <sprite position={at} scale={[0.75, 0.75, 0.75]}>
      <spriteMaterial ref={mat} map={poleTexture(letter)} transparent opacity={0} depthTest={false} />
    </sprite>
  );
}

/** the spark where the circuit was broken: a flickering zigzag and a flash, while it lasts */
export function Spark({ at }: { at: V3 }) {
  const on = useCircuitOn();
  const group = useRef<THREE.Group>(null);
  const glow = useRef<THREE.SpriteMaterial>(null);
  const line = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(3 * 18), 3));
    return g;
  }, []);
  useFrame(() => {
    const s = rlStore.get().spark;
    if (group.current) group.current.visible = s > 0;
    if (s <= 0) return;
    const pos = line.getAttribute("position") as THREE.BufferAttribute;
    // a new zigzag every frame, from the wire's end across a small gap
    const zig = Array.from({ length: 10 }, (_, k) => [(Math.random() - 0.5) * 0.35, -k * 0.09, (Math.random() - 0.5) * 0.35]);
    for (let k = 0; k < 9; k++) {
      pos.setXYZ(2 * k, zig[k][0], zig[k][1], zig[k][2]);
      pos.setXYZ(2 * k + 1, zig[k + 1][0], zig[k + 1][1], zig[k + 1][2]);
    }
    pos.needsUpdate = true;
    if (glow.current) glow.current.opacity = Math.min(1, s * 2) * (0.6 + Math.random() * 0.4);
  });
  if (!on) return null;
  return (
    <group ref={group} position={at} visible={false}>
      <lineSegments geometry={line}>
        <lineBasicMaterial color="#fff6c2" depthTest={false} transparent />
      </lineSegments>
      <sprite scale={[1.8, 1.8, 1.8]} position={[0, -0.4, 0]}>
        <spriteMaterial ref={glow} map={glowTexture()} color="#ffd60a" transparent depthTest={false} blending={THREE.AdditiveBlending} />
      </sprite>
    </group>
  );
}
