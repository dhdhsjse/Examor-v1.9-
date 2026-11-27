"use client";
// Electricity Lab: magnetism parts in 3D — magnets, compass, iron filings, small objects, the Oersted wire, the coil,
// the teslameter, the Laplace rails and the loudspeaker.
import { RoundedBox } from "@react-three/drei";
import { type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { COIL, LAPLACE, OBJECTS, OERSTED, PROBE_TIP, PULL_FROM, laplaceForce, toWorld } from "../catalog/magnets";
import { defOf, propOf } from "../catalog/parts";
import type { Part } from "../core/doc";
import { useLcd } from "./instruments3d";
import { FlatLabel, type Handlers, Shell, type Visual } from "./parts3d";
import { setCursor } from "./theme";

type V3 = [number, number, number];
const COPPER = { color: "#c8743c", metalness: 0.8, roughness: 0.3 } as const;
const WOOD = { color: "#c49a63", roughness: 0.8 } as const;

/** the angle (about y) that turns a part's −z towards the field's horizontal direction, in the part's own frame */
function headingLocal(b: V3, rot: number) {
  const theta = Math.atan2(b[0], -b[2]);
  return -theta - (rot * Math.PI) / 2;
}

// ---- Magnets -----------------------------------------------------------------------------------------------------------------
export function BarMagnet3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  return (
    <Shell part={part} v={v} h={h}>
      <RoundedBox args={[5, 1.6, 2.4]} radius={0.12} smoothness={2} position={[2.5, 0.8, 0]} castShadow>
        <meshStandardMaterial color="#e5484d" roughness={0.5} />
      </RoundedBox>
      <RoundedBox args={[5, 1.6, 2.4]} radius={0.12} smoothness={2} position={[-2.5, 0.8, 0]} castShadow>
        <meshStandardMaterial color="#3b82f6" roughness={0.5} />
      </RoundedBox>
      <FlatLabel text="N" x={3.6} z={0} y={1.6} w={2.4} color="#ffffff" />
      <FlatLabel text="S" x={-3.6} z={0} y={1.6} w={2.4} color="#ffffff" />
    </Shell>
  );
}

export function UMagnet3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  return (
    <Shell part={part} v={v} h={h}>
      <RoundedBox args={[5, 1.6, 1.6]} radius={0.12} smoothness={2} position={[0, 0.8, 3.4]} castShadow>
        <meshStandardMaterial color="#8a929e" roughness={0.5} />
      </RoundedBox>
      {[
        { x: 1.8, c: "#e5484d", t: "N" },
        { x: -1.8, c: "#3b82f6", t: "S" },
      ].map((arm) => (
        <group key={arm.x}>
          <RoundedBox args={[1.4, 1.6, 6]} radius={0.12} smoothness={2} position={[arm.x, 0.8, 0.6]} castShadow>
            <meshStandardMaterial color="#8a929e" roughness={0.5} />
          </RoundedBox>
          <RoundedBox args={[1.4, 1.6, 1.6]} radius={0.12} smoothness={2} position={[arm.x, 0.8, -3.4]} castShadow>
            <meshStandardMaterial color={arm.c} roughness={0.5} />
          </RoundedBox>
          <FlatLabel text={arm.t} x={arm.x} z={-3.4} y={1.6} w={1.6} color="#ffffff" />
        </group>
      ))}
    </Shell>
  );
}

// ---- Compass --------------------------------------------------------------------------------------------------------------------
export function Compass3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const needle = useRef<THREE.Group>(null);
  const { invalidate } = useThree();
  const b = v.field ? v.field([part.x, 0.9, part.z]) : ([0, 0, -1] as V3);
  const target = headingLocal(b, part.rot);
  useFrame((_, dt) => {
    const n = needle.current;
    if (!n) return;
    // the shortest way round
    let d = target - n.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    if (Math.abs(d) > 0.002) {
      n.rotation.y += d * Math.min(1, dt * 6);
      invalidate();
    }
  });
  return (
    <Shell part={part} v={v} h={h}>
      <mesh castShadow position={[0, 0.25, 0]}>
        <cylinderGeometry args={[2.2, 2.3, 0.5, 36]} />
        <meshStandardMaterial color="#3a3f4b" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.52, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.9, 36]} />
        <meshStandardMaterial color="#fbfaf5" roughness={0.8} />
      </mesh>
      <FlatLabel text="N" x={0} z={-1.45} y={0.52} w={1.1} color="#c93636" />
      <group ref={needle} position={[0, 0.7, 0]}>
        <mesh position={[0, 0, -0.8]} rotation={[-Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.22, 1.6, 4]} />
          <meshStandardMaterial color="#e5484d" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0, 0.8]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.22, 1.6, 4]} />
          <meshStandardMaterial color="#e9ecef" roughness={0.4} />
        </mesh>
        <mesh>
          <cylinderGeometry args={[0.12, 0.12, 0.2, 10]} />
          <meshStandardMaterial color="#c7ccd4" metalness={0.8} />
        </mesh>
      </group>
      <mesh position={[0, 0.85, 0]}>
        <cylinderGeometry args={[2.0, 2.0, 0.1, 36]} />
        <meshStandardMaterial color="#ffffff" transparent opacity={0.15} roughness={0.05} depthWrite={false} />
      </mesh>
    </Shell>
  );
}

// ---- Iron filings -----------------------------------------------------------------------------------------------------------------
const GRID = { nx: 52, nz: 34 };
const PAPER = new THREE.Color("#f4f1ea");
const IRON = new THREE.Color("#2f3136");

export function Filings3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const plate = defOf("filings")!.plate!;
  const mesh = useRef<THREE.InstancedMesh | null>(null);
  const { invalidate } = useThree();
  // a filing at each grid point, turned along the field and darker where it is strong
  const layout = useMemo(() => {
    const out: { x: number; z: number; angle: number; s: number }[] = [];
    for (let i = 0; i < GRID.nx; i++)
      for (let j = 0; j < GRID.nz; j++) {
        const x = (i + 0.5 + (j % 2) * 0.3) * (plate.w / GRID.nx) - plate.w / 2;
        const z = (j + 0.5) * (plate.d / GRID.nz) - plate.d / 2;
        const b = v.field ? v.field(toWorld(part, x, 0.3, z)) : ([0, 0, 0] as V3);
        const bh = Math.hypot(b[0], b[2]);
        out.push({ x, z, angle: headingLocal(b, part.rot), s: Math.max(0, Math.min(1, Math.log10(bh / 4e-5) / 2.6)) });
      }
    return out;
  }, [v, part, plate.w, plate.d]);
  const setup = (m: THREE.InstancedMesh | null) => {
    mesh.current = m;
    if (!m) return;
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    layout.forEach((f, k) => {
      o.position.set(f.x, 0.16, f.z);
      o.rotation.set(0, f.angle, 0);
      o.scale.set(1, 1, 0.35 + 0.65 * f.s);
      o.updateMatrix();
      m.setMatrixAt(k, o.matrix);
      m.setColorAt(k, c.copy(PAPER).lerp(IRON, 0.15 + 0.85 * f.s));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    invalidate();
  };
  return (
    <Shell part={part} v={v} h={h}>
      <mesh position={[0, 0.05, 0]} receiveShadow>
        <boxGeometry args={[plate.w, 0.1, plate.d]} />
        <meshStandardMaterial color="#f4f1ea" roughness={0.95} />
      </mesh>
      <instancedMesh key={layout.length + String(layout[0]?.angle)} ref={setup} args={[undefined, undefined, layout.length]} raycast={() => null} frustumCulled={false}>
        <boxGeometry args={[0.05, 0.03, 0.55]} />
        <meshStandardMaterial roughness={0.8} />
      </instancedMesh>
    </Shell>
  );
}

// ---- Small objects ----------------------------------------------------------------------------------------------------------------
function ObjectShape({ material, color }: { material: string; color: string }) {
  switch (material) {
    case "iron":
      return (
        <group rotation={[0, 0, Math.PI / 2]}>
          <mesh castShadow position={[0, 0, 0]}>
            <cylinderGeometry args={[0.12, 0.12, 3.2, 10]} />
            <meshStandardMaterial color={color} metalness={0.8} roughness={0.4} />
          </mesh>
          <mesh castShadow position={[0, 1.6, 0]}>
            <cylinderGeometry args={[0.3, 0.3, 0.08, 16]} />
            <meshStandardMaterial color={color} metalness={0.8} roughness={0.4} />
          </mesh>
        </group>
      );
    case "steel":
      return (
        <>
          {[-0.6, 0.6].map((dz) => (
            <mesh key={dz} castShadow position={[0, 0, dz]} rotation={[Math.PI / 2, 0, 0]} scale={[1.6, 1, 1]}>
              <torusGeometry args={[0.6, 0.06, 6, 24]} />
              <meshStandardMaterial color={color} metalness={0.85} roughness={0.25} />
            </mesh>
          ))}
        </>
      );
    case "nickel":
      return (
        <mesh castShadow>
          <cylinderGeometry args={[1, 1, 0.15, 28]} />
          <meshStandardMaterial color={color} metalness={0.85} roughness={0.3} />
        </mesh>
      );
    case "aluminium":
      return (
        <mesh castShadow rotation={[0.2, 0.4, 0.1]}>
          <dodecahedronGeometry args={[0.9, 0]} />
          <meshStandardMaterial color={color} metalness={0.9} roughness={0.4} flatShading />
        </mesh>
      );
    case "copper":
      return (
        <mesh castShadow rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.8, 0.07, 6, 28, Math.PI * 1.6]} />
          <meshStandardMaterial color={color} metalness={0.8} roughness={0.3} />
        </mesh>
      );
    case "plastic":
      return (
        <mesh castShadow>
          <cylinderGeometry args={[0.9, 0.9, 0.3, 24]} />
          <meshStandardMaterial color={color} roughness={0.4} />
        </mesh>
      );
    case "wood":
      return (
        <mesh castShadow>
          <boxGeometry args={[3, 0.35, 0.5]} />
          <meshStandardMaterial color={color} roughness={0.8} />
        </mesh>
      );
    default:
      return (
        <mesh castShadow position={[0, 0.5, 0]}>
          <sphereGeometry args={[0.6, 20, 14]} />
          <meshStandardMaterial color={color} transparent opacity={0.6} roughness={0.05} />
        </mesh>
      );
  }
}

export function Objects3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const material = String(propOf(part, "material"));
  const info = OBJECTS[material] ?? OBJECTS.iron;
  const body = useRef<THREE.Group>(null);
  const { invalidate } = useThree();
  // a magnetic object slides towards where the field is stronger (towards a pole), up to 3 cm
  const pull = useMemo((): V3 => {
    if (!info.magnetic || !v.field) return [0, 0, 0];
    const at = (dx: number, dz: number) => {
      const b = v.field!([part.x + dx, 0.6, part.z + dz]);
      return Math.hypot(b[0], b[1], b[2]);
    };
    const b0 = at(0, 0);
    if (b0 < PULL_FROM) return [0, 0, 0];
    const gx = at(0.5, 0) - at(-0.5, 0);
    const gz = at(0, 0.5) - at(0, -0.5);
    const g = Math.hypot(gx, gz) || 1;
    const k = Math.min(3, 0.6 + Math.log10(b0 / PULL_FROM) * 2);
    // into the part's own frame
    const wx = (gx / g) * k;
    const wz = (gz / g) * k;
    const r = (-part.rot * Math.PI) / 2;
    return [wx * Math.cos(r) + wz * Math.sin(r), 0, -wx * Math.sin(r) + wz * Math.cos(r)];
  }, [info.magnetic, v, part.x, part.z, part.rot]);
  useFrame((_, dt) => {
    const g = body.current;
    if (!g) return;
    const d = new THREE.Vector3(...pull).sub(g.position);
    if (d.length() > 0.01) {
      g.position.add(d.multiplyScalar(Math.min(1, dt * 8)));
      invalidate();
    }
  });
  return (
    <Shell part={part} v={v} h={h}>
      <group ref={body} position={[0, 0.25, 0]}>
        <ObjectShape material={material} color={info.color} />
      </group>
    </Shell>
  );
}

// ---- Oersted wire and coil ----------------------------------------------------------------------------------------------------------
export function Oersted3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  return (
    <Shell part={part} v={v} h={h}>
      {[-1, 1].map((s) => (
        <group key={s}>
          <RoundedBox args={[3, 0.6, 3]} radius={0.2} smoothness={2} position={[s * 6.4, 0.3, 0]} castShadow>
            <meshStandardMaterial {...WOOD} />
          </RoundedBox>
          <mesh castShadow position={[s * OERSTED.span, OERSTED.height / 2, 0]}>
            <cylinderGeometry args={[0.2, 0.25, OERSTED.height, 10]} />
            <meshStandardMaterial color="#3a3f4b" roughness={0.5} />
          </mesh>
        </group>
      ))}
      <mesh castShadow position={[0, OERSTED.height, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.12, 0.12, OERSTED.span * 2 + 0.4, 10]} />
        <meshStandardMaterial {...COPPER} />
      </mesh>
      <FlatLabel text={part.label} x={0} z={1.0} y={0.02} w={2.4} color="#55607a" />
    </Shell>
  );
}

export function Coil3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const core = String(propOf(part, "core"));
  const iron = core === "iron" || core === "steel";
  const turns = Number(propOf(part, "turns"));
  const rings = Math.round(10 + turns / 50);
  return (
    <Shell part={part} v={v} h={h}>
      {[-1, 1].map((s) => (
        <group key={s}>
          <RoundedBox args={[2.6, 0.6, 5]} radius={0.2} smoothness={2} position={[s * 5.8, 0.3, 0.6]} castShadow>
            <meshStandardMaterial {...WOOD} />
          </RoundedBox>
          <mesh castShadow position={[s * (COIL.length / 2 + 0.3), COIL.height / 2, 0]}>
            <boxGeometry args={[0.5, COIL.height, 3]} />
            <meshStandardMaterial {...WOOD} />
          </mesh>
        </group>
      ))}
      <mesh castShadow position={[0, COIL.height, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[COIL.radius, COIL.radius, COIL.length, 32, 1, true]} />
        <meshStandardMaterial color="#b8642f" metalness={0.6} roughness={0.35} side={THREE.DoubleSide} />
      </mesh>
      {Array.from({ length: rings }, (_, k) => (
        <mesh key={k} position={[-COIL.length / 2 + (k + 0.5) * (COIL.length / rings), COIL.height, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[COIL.radius + 0.02, 0.06, 6, 28]} />
          <meshStandardMaterial {...COPPER} />
        </mesh>
      ))}
      {iron && (
        <mesh castShadow position={[0.8, COIL.height, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.35, 0.35, COIL.length + 3, 12]} />
          <meshStandardMaterial color={core === "steel" ? "#5d6b7d" : "#8d939b"} metalness={0.85} roughness={core === "steel" ? 0.25 : 0.4} />
        </mesh>
      )}
      <FlatLabel text={part.label} x={0} z={2.4} y={0.02} w={2.4} color="#55607a" />
    </Shell>
  );
}

// ---- Teslameter ----------------------------------------------------------------------------------------------------------------------
export function Teslameter3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("teslameter")!.plate!.h;
  const tex = useLcd(v.reading?.text ?? "", v.reading?.suffix ?? "");
  return (
    <Shell part={part} v={v} h={h}>
      <group position={[0, y0, 0.8]} rotation={[-0.35, 0, 0]}>
        <RoundedBox args={[6.4, 4.4, 2.2]} radius={0.4} smoothness={3} position={[0, 2.2, 0]} castShadow>
          <meshStandardMaterial color="#5b8def" roughness={0.5} />
        </RoundedBox>
        <mesh position={[0, 2.6, 1.11]}>
          <planeGeometry args={[5, 1.9]} />
          <meshBasicMaterial map={tex} toneMapped={false} />
        </mesh>
      </group>
      {/* the probe: a rod to the tip, where the field is measured */}
      <mesh castShadow position={[0, PROBE_TIP[1], (PROBE_TIP[2] - 1.5) / 2]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.15, 0.15, -PROBE_TIP[2] - 1.5, 10]} />
        <meshStandardMaterial color="#3a3f4b" roughness={0.5} />
      </mesh>
      <mesh castShadow position={PROBE_TIP}>
        <boxGeometry args={[0.6, 0.2, 0.9]} />
        <meshStandardMaterial color="#2b2d31" roughness={0.4} />
      </mesh>
      <FlatLabel text={part.label} x={0} z={3.0} y={y0} w={2.4} color="#55607a" />
    </Shell>
  );
}

// ---- Laplace rails ---------------------------------------------------------------------------------------------------------------------
const ROD_MASS = 0.01;
const FRICTION = 0.0015;

function Arrow({ from, dir, length, color }: { from: V3; dir: V3; length: number; color: string }) {
  const q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize()), [dir]);
  if (length < 0.05) return null;
  return (
    <group position={from} quaternion={q}>
      <mesh position={[0, length / 2, 0]}>
        <cylinderGeometry args={[0.12, 0.12, length, 8]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      <mesh position={[0, length + 0.35, 0]}>
        <coneGeometry args={[0.35, 0.7, 12]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
    </group>
  );
}

export function Laplace3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("laplace")!.plate!.h;
  const rod = useRef<THREE.Group>(null);
  const state = useRef({ x: 0, v: 0 });
  const { invalidate } = useThree();
  const northTop = propOf(part, "north") === "top";
  const force = laplaceForce(part, (k) => (k === "" ? { u: 0, i: v.current ?? 0, p: 0 } : undefined));
  useFrame((_, dt) => {
    const s = state.current;
    const g = rod.current;
    if (!g) return;
    const inField = Math.abs(s.x) < LAPLACE.gap;
    const f = inField ? force : 0;
    if (s.v === 0 && Math.abs(f) <= FRICTION) return;
    const fr = s.v !== 0 ? -Math.sign(s.v) * FRICTION : 0;
    s.v += ((f + fr) / ROD_MASS) * Math.min(dt, 0.05);
    if (Math.abs(s.v) < 0.002 && Math.abs(f) <= FRICTION) s.v = 0;
    s.x += s.v * Math.min(dt, 0.05) * 100;
    if (Math.abs(s.x) > LAPLACE.travel) {
      s.x = Math.sign(s.x) * LAPLACE.travel;
      s.v = 0;
    }
    g.position.x = s.x;
    invalidate();
  });
  const putBack = {
    onPointerDown: (e: ThreeEvent<PointerEvent>) => e.stopPropagation(),
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      state.current = { x: 0, v: 0 };
      if (rod.current) rod.current.position.x = 0;
      invalidate();
    },
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      setCursor("pointer");
    },
    onPointerOut: () => setCursor(""),
  };
  const fLen = Math.min(4, Math.abs(force) * 600);
  return (
    <Shell part={part} v={v} h={h}>
      {/* rails */}
      {[-3, 3].map((z) => (
        <mesh key={z} castShadow position={[0, y0 + 0.35, z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.25, 0.25, 21.5, 12]} />
          <meshStandardMaterial {...COPPER} />
        </mesh>
      ))}
      {/* the magnet: its poles above and below the rails, joined behind */}
      <RoundedBox args={[7, 1.2, 9]} radius={0.2} smoothness={2} position={[0, y0 + 5.2, 0]} castShadow>
        <meshStandardMaterial color={northTop ? "#e5484d" : "#3b82f6"} roughness={0.5} />
      </RoundedBox>
      <mesh position={[0, y0 + 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[7, 9]} />
        <meshStandardMaterial color={northTop ? "#3b82f6" : "#e5484d"} roughness={0.5} />
      </mesh>
      <RoundedBox args={[7, 6.2, 1.4]} radius={0.2} smoothness={2} position={[0, y0 + 2.7, -5.3]} castShadow>
        <meshStandardMaterial color="#8a929e" roughness={0.5} />
      </RoundedBox>
      <FlatLabel text={northTop ? "N" : "S"} x={0} z={2} y={y0 + 5.81} w={2.4} color="#ffffff" />
      {/* B, from north to south */}
      <Arrow from={[2.5, northTop ? y0 + 4.4 : y0 + 0.9, 3.6]} dir={[0, northTop ? -1 : 1, 0]} length={2.8} color="#3b82f6" />
      <FlatLabel text="B" x={3.4} z={3.6} y={y0 + 2.6} w={1.6} color="#3b82f6" />
      {/* the rod rolls on the rails */}
      <group ref={rod} {...putBack}>
        <mesh castShadow position={[0, y0 + 0.85, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.3, 0.3, 7.2, 14]} />
          <meshStandardMaterial {...COPPER} />
        </mesh>
        <Arrow from={[0, y0 + 1.6, 0]} dir={[Math.sign(force) || 1, 0, 0]} length={fLen} color="#22a06b" />
      </group>
      <FlatLabel text={part.label} x={8} z={5.4} y={y0} w={2.6} color="#55607a" />
    </Shell>
  );
}

// ---- Loudspeaker --------------------------------------------------------------------------------------------------------------------------
export function Speaker3D({ part, v, h }: { part: Part; v: Visual; h: Handlers }) {
  const y0 = defOf("speaker")!.plate!.h;
  const push = Math.max(-0.8, Math.min(0.8, (v.current ?? 0) * 1.2));
  return (
    <Shell part={part} v={v} h={h}>
      <group position={[0, y0, -0.8]}>
        <mesh castShadow position={[0, 0.6, 0]}>
          <cylinderGeometry args={[2.0, 2.0, 1.2, 28]} />
          <meshStandardMaterial color="#3a3f4b" roughness={0.5} metalness={0.3} />
        </mesh>
        <mesh castShadow position={[0, 1.2 + 1.3 + push, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[3.4, 2.6, 36, 1, true]} />
          <meshStandardMaterial color="#2b2d31" roughness={0.8} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 1.3 + push, 0]}>
          <sphereGeometry args={[0.8, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#4a4f5b" roughness={0.6} />
        </mesh>
        <mesh position={[0, 2.6, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[3.45, 0.2, 8, 40]} />
          <meshStandardMaterial color="#1f2329" roughness={0.6} />
        </mesh>
      </group>
      <FlatLabel text={part.label} x={0} z={3.0} y={y0} w={2.6} color="#55607a" />
    </Shell>
  );
}
