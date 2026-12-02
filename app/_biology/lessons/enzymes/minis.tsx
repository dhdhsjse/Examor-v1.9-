"use client";
// The small models of the enzymes lesson's elements, about 2 units across.

import { useMemo } from "react";
import * as THREE from "three";
import type { Vec3 } from "../../core/lesson";
import { AGAR_COLOR, HALO_COLOR, IODINE_BLUE, SEED_COLOR, BOILED_COLOR } from "./seeds";
import { BINDING_COLOR, CATALYTIC_COLOR, FAD_COLOR } from "./site";
import { ENZYME_COLOR, FRUCTOSE_COLOR, GALACTOSE_COLOR, GLUCOSE_COLOR, HEX, PENT, PHOSPHATE_COLOR, PRODUCT_COLOR } from "./sugars";

const std = (color: string, emissive = "#000000") => <meshStandardMaterial color={color} roughness={0.45} emissive={emissive} />;

function Ring({ color, at = [0, 0, 0], s = 0.6, five = false }: { color: string; at?: Vec3; s?: number; five?: boolean }) {
  return (
    <mesh geometry={five ? PENT : HEX} position={at} scale={s}>
      {std(color)}
    </mesh>
  );
}
function Bond({ a, b, r = 0.06, color = "#e5e5ea" }: { a: Vec3; b: Vec3; r?: number; color?: string }) {
  const { mid, q, len } = useMemo(() => {
    const A = new THREE.Vector3(...a);
    const B = new THREE.Vector3(...b);
    return { mid: A.clone().add(B).multiplyScalar(0.5), q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()), len: A.distanceTo(B) };
  }, [a, b]);
  return (
    <mesh position={mid} quaternion={q} scale={[r, len, r]}>
      <cylinderGeometry args={[1, 1, 1, 8]} />
      {std(color)}
    </mesh>
  );
}

export const GlucoseMini = () => <Ring color={GLUCOSE_COLOR} s={0.8} />;
export const GalactoseMini = () => <Ring color={GALACTOSE_COLOR} s={0.8} />;
export const FructoseMini = () => <Ring color={FRUCTOSE_COLOR} s={0.8} five />;
export const ProductMini = () => <Ring color={PRODUCT_COLOR} s={0.8} />;
export const LactoseMini = () => (
  <group>
    <Ring color={GLUCOSE_COLOR} at={[-0.6, 0, 0]} s={0.55} />
    <Ring color={GALACTOSE_COLOR} at={[0.6, 0, 0]} s={0.55} />
  </group>
);
export const G6pMini = () => (
  <group>
    <Ring color={GLUCOSE_COLOR} s={0.65} />
    <mesh position={[0.65, 0.55, 0.2]}>
      <sphereGeometry args={[0.3, 16, 12]} />
      {std(PHOSPHATE_COLOR)}
    </mesh>
  </group>
);
export const GlycogenMini = () => (
  <group>
    {(
      [
        [-0.8, 0],
        [-0.2, 0.1],
        [0.4, 0.2],
        [0.1, 0.65],
        [0.6, 0.95],
        [0.9, -0.3],
        [-0.5, -0.5],
      ] as const
    ).map(([x, y], i) => (
      <Ring key={i} color={GLUCOSE_COLOR} at={[x, y, 0]} s={0.3} />
    ))}
  </group>
);

/** an enzyme: a ball with a notch (its active site) */
export function EnzymeMini({ color = ENZYME_COLOR }: { color?: string }) {
  return (
    <group rotation={[0.2, -0.5, 0]}>
      <mesh>
        <sphereGeometry args={[0.85, 32, 20, 0.5, Math.PI * 2 - 1]} />
        <meshStandardMaterial color={color} roughness={0.4} side={THREE.DoubleSide} emissive={color} emissiveIntensity={0.15} />
      </mesh>
    </group>
  );
}
export const ActiveSiteMini = () => (
  <group>
    <EnzymeMini />
    <mesh position={[0.25, 0, 0.55]}>
      <sphereGeometry args={[0.3, 16, 12]} />
      <meshStandardMaterial color="#ffd60a" transparent opacity={0.6} />
    </mesh>
  </group>
);
export const ComplexMini = () => (
  <group>
    <EnzymeMini />
    <Ring color={GLUCOSE_COLOR} at={[0.3, 0, 0.6]} s={0.35} />
  </group>
);

export const IntestineMini = () => (
  <mesh rotation={[0.3, 0, 0]}>
    <boxGeometry args={[2, 0.4, 1]} />
    {std("#ff8a9a")}
  </mesh>
);
export const BloodMini = () => (
  <mesh rotation={[0, 0, Math.PI / 2]}>
    <cylinderGeometry args={[0.4, 0.4, 2, 24, 1, true]} />
    <meshStandardMaterial color="#c0303a" transparent opacity={0.6} side={THREE.DoubleSide} />
  </mesh>
);
export const BacteriaMini = () => (
  <group>
    {[-0.5, 0.2, 0.7].map((x, i) => (
      <Bond key={i} a={[x - 0.3, -0.2 + i * 0.25, 0]} b={[x + 0.3, 0.1 + i * 0.25, 0]} r={0.16} color="#8e8cff" />
    ))}
  </group>
);
export const LiverCellMini = () => (
  <mesh>
    <boxGeometry args={[1.8, 1.1, 0.6]} />
    <meshStandardMaterial color="#a8783c" transparent opacity={0.45} />
  </mesh>
);

export function DishMini({ halo = false, blue = false }: { halo?: boolean; blue?: boolean }) {
  return (
    <group rotation={[0.7, 0, 0]}>
      <mesh>
        <cylinderGeometry args={[0.9, 0.9, 0.12, 40]} />
        {std(blue ? IODINE_BLUE : AGAR_COLOR)}
      </mesh>
      {halo && (
        <mesh position={[0.2, 0.07, 0.1]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.35, 24]} />
          {std(HALO_COLOR)}
        </mesh>
      )}
    </group>
  );
}
export const AgarMini = () => <DishMini />;
export const HaloMini = () => <DishMini halo blue />;
export const IodineMini = () => (
  <group rotation={[0, 0, 0.3]}>
    <mesh position={[0, 0.3, 0]}>
      <cylinderGeometry args={[0.25, 0.25, 1, 16]} />
      {std("#5a3a1a")}
    </mesh>
    <mesh position={[0, -0.45, 0]} rotation={[Math.PI, 0, 0]}>
      <coneGeometry args={[0.18, 0.5, 16]} />
      {std("#e5e5ea")}
    </mesh>
  </group>
);
const seed = (color: string) =>
  function SeedMini() {
    return (
      <mesh scale={[0.9, 0.36, 0.5]} rotation={[0.5, 0.3, 0]}>
        <sphereGeometry args={[1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        {std(color)}
      </mesh>
    );
  };
export const SeedMini = seed(SEED_COLOR);
export const BoiledMini = seed(BOILED_COLOR);

const site = (color: string) =>
  function SiteMini() {
    return (
      <group>
        {[0, 1, 2, 3, 4].map((i) => {
          const a = (i * 2 * Math.PI) / 5;
          return (
            <mesh key={i} position={[0.5 * Math.cos(a), 0.5 * Math.sin(a), 0]}>
              <sphereGeometry args={[0.18, 14, 10]} />
              {std(color)}
            </mesh>
          );
        })}
      </group>
    );
  };
export const BindingMini = site(BINDING_COLOR);
export const CatalyticMini = site(CATALYTIC_COLOR);
export const FadMini = () => (
  <group>
    {[-0.6, 0, 0.6].map((x) => (
      <Ring key={x} color={FAD_COLOR} at={[x, 0, 0]} s={0.36} />
    ))}
  </group>
);
export const HbondMini = () => (
  <group>
    {[-0.6, -0.2, 0.2, 0.6].map((x) => (
      <Bond key={x} a={[x - 0.1, 0, 0]} b={[x + 0.1, 0, 0]} r={0.06} color="#f2f2f7" />
    ))}
  </group>
);
export const O2Mini = () => (
  <group>
    {[-0.3, 0.3].map((x) => (
      <mesh key={x} position={[x, 0, 0]}>
        <sphereGeometry args={[0.42, 20, 14]} />
        {std("#ff453a")}
      </mesh>
    ))}
  </group>
);

// ── the oxygen-probe bench ──

export function VesselMini() {
  return (
    <group>
      <mesh>
        <cylinderGeometry args={[0.7, 0.7, 1.5, 32, 1, true]} />
        <meshStandardMaterial color="#dfeefa" transparent opacity={0.35} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh position={[0, -0.2, 0]}>
        <cylinderGeometry args={[0.66, 0.66, 1, 32]} />
        <meshStandardMaterial color="#9ad0ff" transparent opacity={0.45} />
      </mesh>
    </group>
  );
}
export const ProbeMini = () => (
  <group rotation={[0, 0, 0.4]}>
    <mesh>
      <cylinderGeometry args={[0.14, 0.14, 1.9, 16]} />
      {std("#1c1c1e")}
    </mesh>
    <mesh position={[0, -1, 0]}>
      <cylinderGeometry args={[0.15, 0.1, 0.2, 16]} />
      <meshStandardMaterial color="#c7c7cc" metalness={0.6} roughness={0.3} />
    </mesh>
  </group>
);
export const StirrerMini = () => (
  <group>
    <mesh>
      <boxGeometry args={[1.8, 0.4, 1.4]} />
      {std("#3a3a3c")}
    </mesh>
    <mesh position={[0, 0.3, 0]} rotation={[0, 0.6, Math.PI / 2]}>
      <capsuleGeometry args={[0.08, 0.5, 6, 12]} />
      {std("#f2f2f7")}
    </mesh>
  </group>
);
export const SyringeMini = () => (
  <group rotation={[0, 0, 0.5]}>
    <mesh>
      <cylinderGeometry args={[0.2, 0.2, 1.3, 16, 1, true]} />
      <meshStandardMaterial color="#e5e5ea" transparent opacity={0.5} side={THREE.DoubleSide} />
    </mesh>
    <mesh position={[0, 0.5, 0]}>
      <cylinderGeometry args={[0.14, 0.14, 0.9, 16]} />
      {std(GLUCOSE_COLOR)}
    </mesh>
    <mesh position={[0, -0.85, 0]} rotation={[Math.PI, 0, 0]}>
      <coneGeometry args={[0.06, 0.4, 10]} />
      {std("#c7c7cc")}
    </mesh>
  </group>
);
export const ComputerMini = () => (
  <group rotation={[0.1, -0.3, 0]}>
    <mesh position={[0, -0.5, 0.3]}>
      <boxGeometry args={[1.8, 0.08, 1.1]} />
      {std("#48484a")}
    </mesh>
    <mesh position={[0, 0.15, -0.25]} rotation={[-0.2, 0, 0]}>
      <boxGeometry args={[1.8, 1.15, 0.06]} />
      {std("#0b1a2a", "#0b1a2a")}
    </mesh>
  </group>
);
export function CurveMini() {
  const g = useMemo(() => {
    const pts = Array.from({ length: 30 }, (_, i) => {
      const x = -0.9 + (i / 29) * 1.8;
      const y = i < 6 ? 0.6 : 0.6 - 1.2 * (1 - Math.exp(-(i - 6) / 6));
      return new THREE.Vector3(x, y, 0);
    });
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.04, 6, false);
  }, []);
  return <mesh geometry={g}>{std("#30d158", "#0a3a12")}</mesh>;
}
