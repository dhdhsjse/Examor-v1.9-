"use client";
// The small models of the DNA lesson's own elements, about 2 units across.

import { useMemo } from "react";
import * as THREE from "three";
import type { Vec3 } from "../../core/lesson";
import { rng } from "../../core/math";
import { ADNASE_COLOR } from "./cells";
import { DNA_COLOR, PROTEASE_COLOR, PROTEIN_COLOR } from "./chromosome";
import { EGG_COLOR, GENE_COLOR, GLASS, MOUSE_COLOR, RAT_COLOR, Rodent } from "./mouse";

const std = (color: string, emissive = "#000000") => <meshStandardMaterial color={color} roughness={0.45} emissive={emissive} />;

/** a DNA thread, coiled */
export function DnaThreadMini() {
  const g = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 200; i++) {
      const s = i / 200;
      const a = s * Math.PI * 2 * 6;
      pts.push(new THREE.Vector3((s - 0.5) * 2, 0.35 * Math.sin(a), 0.35 * Math.cos(a)));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 400, 0.05, 6, false);
  }, []);
  return <mesh geometry={g}>{std(DNA_COLOR, "#5a1048")}</mesh>;
}

/** a few enzyme molecules (the shape of a cut-open ball) */
function Enzymes({ color }: { color: string }) {
  const pts = useMemo(() => {
    const r = rng(3);
    return Array.from({ length: 6 }, (): Vec3 => [(r() - 0.5) * 1.6, (r() - 0.5) * 1.2, (r() - 0.5) * 1.0]);
  }, []);
  return (
    <group>
      {pts.map((p, i) => (
        <mesh key={i} position={p} rotation={[i, i * 2, 0]}>
          <sphereGeometry args={[0.26, 20, 14, 0, Math.PI * 1.7]} />
          <meshStandardMaterial color={color} roughness={0.4} side={THREE.DoubleSide} emissive={color} emissiveIntensity={0.2} />
        </mesh>
      ))}
    </group>
  );
}
export const AdnaseMini = () => <Enzymes color={ADNASE_COLOR} />;
export const ProteaseMini = () => <Enzymes color={PROTEASE_COLOR} />;

/** DNA wound round proteins */
export function ProteinsMini() {
  return (
    <group>
      <DnaThreadMini />
      {[-0.7, 0, 0.7].map((x) => (
        <mesh key={x} position={[x, 0, 0]}>
          <sphereGeometry args={[0.27, 20, 14]} />
          {std(PROTEIN_COLOR, "#16243a")}
        </mesh>
      ))}
    </group>
  );
}

/** a chromosome: two chromatids joined at the centromere */
export function ChromosomeMini() {
  const g = useMemo(() => new THREE.CapsuleGeometry(0.2, 1.5, 8, 16), []);
  return (
    <group>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh geometry={g} position={[s * 0.32, 0.45, 0]} rotation={[0, 0, s * 0.35]}>
            {std(DNA_COLOR, "#5a1048")}
          </mesh>
          <mesh geometry={g} position={[s * 0.32, -0.45, 0]} rotation={[0, 0, -s * 0.35]}>
            {std(DNA_COLOR, "#5a1048")}
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function BacteriumMini() {
  const g = useMemo(() => {
    const c = new THREE.CapsuleGeometry(0.42, 1.2, 10, 24);
    c.rotateZ(Math.PI / 2);
    return c;
  }, []);
  return (
    <mesh geometry={g}>
      <meshStandardMaterial color="#8e8cff" roughness={0.4} transparent opacity={0.6} emissive="#1c1a66" />
    </mesh>
  );
}

/** a photographic plate with an X of spots */
export function PlateMini() {
  return (
    <group rotation={[0, -0.4, 0]}>
      <mesh>
        <planeGeometry args={[1.5, 2]} />
        <meshStandardMaterial color="#1c1c1e" roughness={0.8} side={THREE.DoubleSide} />
      </mesh>
      {[1, 2, 3].flatMap((n) =>
        [-1, 1].flatMap((sx) =>
          [-1, 1].map((sy) => (
            <mesh key={`${n}${sx}${sy}`} position={[sx * 0.15 * n, sy * 0.22 * n, 0.02]}>
              <circleGeometry args={[0.06, 12]} />
              <meshBasicMaterial color="#e5e5ea" />
            </mesh>
          )),
        ),
      )}
    </group>
  );
}

export const RatMini = () => (
  <group scale={0.3} position={[-0.2, 0, 0]}>
    <Rodent color={RAT_COLOR} tail={1.2} />
  </group>
);
export const MouseMini = () => (
  <group scale={0.32}>
    <Rodent color={MOUSE_COLOR} />
  </group>
);

/** a piece of DNA, the gene in its middle */
export function GeneMini() {
  return (
    <group>
      <DnaThreadMini />
      <mesh>
        <cylinderGeometry args={[0.42, 0.42, 0.7, 20, 1, true]} />
        <meshStandardMaterial color={GENE_COLOR} roughness={0.4} transparent opacity={0.45} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

export function EggMini() {
  return (
    <group>
      <mesh>
        <sphereGeometry args={[0.9, 32, 20]} />
        <meshStandardMaterial color={EGG_COLOR} roughness={0.4} transparent opacity={0.35} depthWrite={false} />
      </mesh>
      {[-0.3, 0.3].map((x) => (
        <mesh key={x} position={[x, 0, 0]}>
          <sphereGeometry args={[0.24, 20, 14]} />
          <meshStandardMaterial color="#bf5af2" roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

export function PipetteMini() {
  return (
    <mesh rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[0.25, 0.02, 2.2, 20, 1, true]} />
      <meshStandardMaterial color={GLASS} roughness={0.15} transparent opacity={0.6} side={THREE.DoubleSide} />
    </mesh>
  );
}
