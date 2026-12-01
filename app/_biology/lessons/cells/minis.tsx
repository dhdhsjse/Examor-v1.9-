"use client";
// The small models of the cell lesson's own elements, about 2 units across.

import { useMemo } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three-stdlib";
import { C } from "../../view3d/materials";
import { CAPSULE_COLOR, CELLWALL_COLOR, RINGDNA_COLOR } from "./bacterium";
import { Centrosome, SmoothER, STAIN, VESICLE_COLOR } from "./cellParts";
import { PYRENOID_COLOR } from "./chlorella";
import { CILIA_COLOR, CVAC_COLOR, FVAC_COLOR, GROOVE_COLOR, PARA_COLOR } from "./paramecium";
import { YEAST_WALL } from "./yeast";
import { CHLORO_COLOR, VACUOLE_COLOR, WALL_COLOR } from "./plant";
import { Bacteria, Cheek, Chlorella, Elodea, Paramecium, Yeast } from "./specimens";

export const CheekMini = () => (
  <group scale={0.19} rotation={[-0.35, 0, 0]}>
    <Cheek />
  </group>
);
export const ElodeaMini = () => (
  <group scale={0.2} rotation={[-0.35, 0, 0]}>
    <Elodea />
  </group>
);
export const BacteriaMini = () => (
  <group scale={0.2} rotation={[-0.35, 0, 0]}>
    <Bacteria />
  </group>
);
export const YeastMini = () => (
  <group scale={0.2} rotation={[-0.35, 0, 0]}>
    <Yeast />
  </group>
);
export const ParameciumMini = () => (
  <group scale={0.24} rotation={[-0.35, 0, 0]}>
    <Paramecium />
  </group>
);
export const ChlorellaMini = () => (
  <group scale={0.2} rotation={[-0.35, 0, 0]}>
    <Chlorella />
  </group>
);
export const SerMini = () => <SmoothER at={[0, 0, 0]} size={0.75} seed={3} />;
export const CentrosomeMini = () => (
  <group scale={1.7}>
    <Centrosome at={[-0.1, -0.15, 0]} />
  </group>
);

/** a corner of a plant cell: the wall (a rounded box) */
export function WallMini() {
  const g = useMemo(() => new RoundedBoxGeometry(2.2, 1.4, 1.4, 3, 0.25), []);
  return (
    <mesh geometry={g}>
      <meshStandardMaterial color={WALL_COLOR} roughness={0.5} transparent opacity={0.45} emissive="#1c4a18" />
    </mesh>
  );
}

export function VacuoleMini() {
  return (
    <mesh scale={[1.1, 0.75, 0.8]}>
      <sphereGeometry args={[1, 40, 28]} />
      <meshStandardMaterial color={VACUOLE_COLOR} roughness={0.3} transparent opacity={0.55} emissive="#4a0a1a" />
    </mesh>
  );
}

export function ChloroplastMini() {
  return (
    <mesh scale={[1.15, 0.5, 0.75]}>
      <sphereGeometry args={[1, 40, 28]} />
      <meshStandardMaterial color={CHLORO_COLOR} roughness={0.5} emissive="#0b4a1a" />
    </mesh>
  );
}

/** vesicles budding off and on their way */
export function VesicleMini() {
  return (
    <group>
      {(
        [
          [-0.6, 0.1, 0, 0.32],
          [0.15, 0.35, 0.2, 0.26],
          [0.7, -0.15, -0.1, 0.22],
          [-0.05, -0.45, 0.1, 0.18],
        ] as const
      ).map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]}>
          <sphereGeometry args={[r, 24, 16]} />
          <meshStandardMaterial color={VESICLE_COLOR} roughness={0.35} emissive="#2a2866" />
        </mesh>
      ))}
    </group>
  );
}

const rodGeo = (r: number) => {
  const g = new THREE.CapsuleGeometry(r, 1.4, 10, 24);
  g.rotateZ(Math.PI / 2);
  return g;
};

/** the capsule around the wall of a bacterium */
export function CapsuleMini() {
  const outer = useMemo(() => rodGeo(0.62), []);
  const inner = useMemo(() => rodGeo(0.45), []);
  return (
    <group>
      <mesh geometry={outer}>
        <meshStandardMaterial color={CAPSULE_COLOR} roughness={0.4} transparent opacity={0.3} depthWrite={false} />
      </mesh>
      <mesh geometry={inner}>
        <meshStandardMaterial color={CELLWALL_COLOR} roughness={0.5} emissive="#1c1a66" />
      </mesh>
    </group>
  );
}

export function CellWallMini() {
  const g = useMemo(() => rodGeo(0.5), []);
  return (
    <mesh geometry={g}>
      <meshStandardMaterial color={CELLWALL_COLOR} roughness={0.5} transparent opacity={0.75} emissive="#1c1a66" />
    </mesh>
  );
}

/** a DNA molecule closed in a ring, folded */
export function RingDnaMini() {
  const g = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < 120; i++) {
      const u = (i / 120) * Math.PI * 2;
      pts.push(new THREE.Vector3(0.9 * Math.cos(u) + 0.15 * Math.sin(5 * u), 0.25 * Math.sin(3 * u), 0.6 * Math.sin(u) + 0.15 * Math.cos(7 * u)));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 300, 0.04, 6, true);
  }, []);
  return (
    <mesh geometry={g}>
      <meshStandardMaterial color={RINGDNA_COLOR} roughness={0.5} emissive="#5a1048" />
    </mesh>
  );
}

export function BudMini() {
  return (
    <group>
      <mesh position={[-0.35, -0.1, 0]} scale={[1, 0.82, 0.82]}>
        <sphereGeometry args={[0.8, 32, 20]} />
        <meshStandardMaterial color={YEAST_WALL} roughness={0.4} transparent opacity={0.55} emissive="#3a2a08" />
      </mesh>
      <mesh position={[0.7, 0.35, 0]}>
        <sphereGeometry args={[0.38, 24, 16]} />
        <meshStandardMaterial color={YEAST_WALL} roughness={0.4} transparent opacity={0.65} emissive="#3a2a08" />
      </mesh>
    </group>
  );
}

export function MacronucleusMini() {
  return (
    <mesh scale={[1.1, 0.6, 0.5]}>
      <sphereGeometry args={[1, 32, 20]} />
      <meshStandardMaterial color={C.nucleus} roughness={0.5} emissive="#2a0e40" />
    </mesh>
  );
}

export function MicronucleusMini() {
  return (
    <group>
      <mesh scale={[0.9, 0.5, 0.42]} position={[0.3, 0, 0]}>
        <sphereGeometry args={[1, 32, 20]} />
        <meshStandardMaterial color={C.nucleus} roughness={0.5} transparent opacity={0.35} />
      </mesh>
      <mesh position={[-0.8, 0.25, 0]}>
        <sphereGeometry args={[0.28, 24, 16]} />
        <meshStandardMaterial color={STAIN.nucleus} roughness={0.5} emissive="#101850" />
      </mesh>
    </group>
  );
}

export function CiliaMini() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.4, 0]}>
        <planeGeometry args={[2, 1.4]} />
        <meshStandardMaterial color={PARA_COLOR} roughness={0.5} transparent opacity={0.4} side={THREE.DoubleSide} />
      </mesh>
      {Array.from({ length: 30 }, (_, i) => (
        <mesh key={i} position={[((i % 6) - 2.5) * 0.32, 0.05, (Math.floor(i / 6) - 2) * 0.28]} rotation={[0, 0, 0.5 * Math.sin(i * 0.7)]}>
          <cylinderGeometry args={[0.02, 0.02, 0.9, 6]} />
          <meshStandardMaterial color={CILIA_COLOR} roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
}

export function ContractileMini() {
  return (
    <group>
      <mesh>
        <sphereGeometry args={[0.38, 24, 16]} />
        <meshStandardMaterial color={CVAC_COLOR} roughness={0.3} transparent opacity={0.7} />
      </mesh>
      {Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * Math.PI * 2;
        return (
          <mesh key={i} rotation={[0, 0, a]}>
            <cylinderGeometry args={[0.05, 0.03, 1.9, 8]} />
            <meshStandardMaterial color={CVAC_COLOR} roughness={0.3} transparent opacity={0.55} />
          </mesh>
        );
      })}
    </group>
  );
}

export function FoodVacuoleMini() {
  return (
    <mesh>
      <sphereGeometry args={[0.7, 32, 20]} />
      <meshStandardMaterial color={FVAC_COLOR} roughness={0.6} transparent opacity={0.85} emissive="#3a2c00" />
    </mesh>
  );
}

export function GrooveMini() {
  const g = useMemo(() => {
    const c = new THREE.CatmullRomCurve3([new THREE.Vector3(-1, 0.4, 0), new THREE.Vector3(-0.3, 0.1, 0.2), new THREE.Vector3(0.4, -0.1, 0.1), new THREE.Vector3(0.8, -0.5, -0.4)]);
    return new THREE.TubeGeometry(c, 40, 0.18, 10, false);
  }, []);
  return (
    <mesh geometry={g}>
      <meshStandardMaterial color={GROOVE_COLOR} roughness={0.4} emissive="#0a3a55" />
    </mesh>
  );
}

export function PyrenoidMini() {
  return (
    <group>
      <mesh>
        <sphereGeometry args={[0.55, 32, 20]} />
        <meshStandardMaterial color={PYRENOID_COLOR} roughness={0.5} />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.95, 32, 20, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55]} />
        <meshStandardMaterial color={CHLORO_COLOR} roughness={0.5} side={THREE.DoubleSide} transparent opacity={0.6} />
      </mesh>
    </group>
  );
}
