"use client";
// The cell, structural unit — a paramecium (units: 7.75 µm), cut away: a being of one cell, 200 µm long. Its membrane
// covered with beating cilia, the oral groove leading to the gullet, a large nucleus (macronucleus) and a small one
// (micronucleus), two contractile vacuoles filling and emptying in turn, food vacuoles carried round by the cytoplasm;
// under the electron microscope its many mitochondria.

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { clock } from "../../core/clock";
import type { Vec3 } from "../../core/lesson";
import { rng } from "../../core/math";
import { Cut, Fade, FACES, surfaceOutline } from "../../view3d/cut";
import { tubeGeometry } from "../../view3d/geometry";
import { Label } from "../../view3d/Label";
import { C } from "../../view3d/materials";
import { Lit, Pick } from "../../view3d/Pick";
import { CutNucleus, electronK, Layer, litK, Mitochondria, type NucleusShape, type Outlines, STAIN, type Tint, useNamed, useTints } from "./cellParts";

const K = 2.8;
const Y = new THREE.Vector3(0, 1, 0);
const X = new THREE.Vector3(1, 0, 0);

/** the slipper: a direction of the unit sphere to the body's surface (keeps the cut planes) */
function body(d: THREE.Vector3, grow = 0): THREE.Vector3 {
  const wide = 1 + 0.18 * d.x;
  const k = K + grow;
  return new THREE.Vector3(d.x * 4.6 * k, (d.y * 1.65 * wide + 0.35 * d.x * d.x) * k, d.z * 1.25 * wide * k);
}

export const PARA_COLOR = "#bfe3ff";
export const CILIA_COLOR = "#dff3ff";
export const CVAC_COLOR = "#f5f5f7";
export const FVAC_COLOR = "#ffd60a";
export const GROOVE_COLOR = "#5ac8fa";

const NUC: NucleusShape = { c: [1.0, 0.9, 0.3], radii: [3.0, 1.7, 1.4], nucleolus: { c: [0.6, 1.1, 0.1], r: 0.001 } };
const MICRO: Vec3 = [-1.7, 2.3, -0.9];
/** the contractile vacuoles: near each end, on the side away from the cut */
const CVACS: Vec3[] = [
  [-7.6, 2.6, -1.2],
  [7.0, 2.4, -1.6],
];

const r0 = rng(59);
const MITOS = (() => {
  const out: { p: Vec3; rot: [number, number, number]; s: number }[] = [];
  while (out.length < 70) {
    const d = new THREE.Vector3(r0() * 2 - 1, r0() * 2 - 1, r0() * 2 - 1);
    if (d.length() > 1) continue;
    const p = body(d.multiplyScalar(0.9));
    if (p.x > 0.3 && p.z > 0.3) continue;
    out.push({ p: [p.x, p.y, p.z], rot: [r0() * 3, r0() * 3, r0() * 3], s: 0.2 });
  }
  return out;
})();

/** the cilia: a point of the body and the way out from it */
const CILIA = (() => {
  const n = 900;
  const out: { p: THREE.Vector3; n: THREE.Vector3; u: number }[] = [];
  const g = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n;
    const r = Math.sqrt(1 - y * y);
    const d = new THREE.Vector3(Math.cos(i * g) * r, y, Math.sin(i * g) * r);
    // the body is a deformed sphere: its normal, from two points a little apart
    const p = body(d);
    const t1 = new THREE.Vector3().crossVectors(d, Math.abs(d.y) < 0.9 ? Y : X).normalize();
    const t2 = new THREE.Vector3().crossVectors(d, t1);
    const a = body(d.clone().addScaledVector(t1, 0.01).normalize()).sub(p);
    const b = body(d.clone().addScaledVector(t2, 0.01).normalize()).sub(p);
    const nn = new THREE.Vector3().crossVectors(a, b).normalize();
    if (nn.dot(d) < 0) nn.negate();
    out.push({ p, n: nn, u: p.x });
  }
  return out;
})();

const TINTS: Record<string, Tint> = {
  cyto: { light: "#cfe6ff", electron: C.membrane, op: [0.06, 0.12, 0.06] },
};

export function ParameciumScene() {
  const root = useRef<THREE.Group>(null);
  useTints(root, TINTS);
  const geo = useMemo(() => {
    const g = new THREE.SphereGeometry(1, 96, 64);
    const p = g.attributes.position as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      const q = body(v.fromBufferAttribute(p, i));
      p.setXYZ(i, q.x, q.y, q.z);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  const outline = useMemo(() => Object.fromEntries(FACES.map((f) => [f, surfaceOutline(f, (d) => body(d))])) as Outlines, []);
  return (
    <group ref={root}>
      <Cut>
        <Layer id="membrane" geometry={geo} outline={outline} color={PARA_COLOR} ring={0.14} lift={0.014} glow={{ strength: 0.9 }} rim={0.45} />
        <Layer id="cytoplasm" outline={outline} color={C.membrane} fill={0.07} lift={0.011} role="cyto" />
        <Pick id="cytoplasm">
          <mesh geometry={geo} scale={0.97}>
            <meshBasicMaterial transparent opacity={0} depthWrite={false} side={THREE.BackSide} />
          </mesh>
        </Pick>
        <Cilia />
        <Groove />
        <Lit id="macronucleus" k={litK("nucleus")}>
          <CutNucleus shape={NUC} seed={8} id="macronucleus" />
        </Lit>
        <Pick id="micronucleus">
          <mesh position={MICRO}>
            <sphereGeometry args={[0.6, 24, 16]} />
            <meshStandardMaterial color={STAIN.nucleus} roughness={0.5} emissive="#101850" />
          </mesh>
        </Pick>
        <ContractileVacuoles />
        <FoodVacuoles />
        <Fade k={electronK("mito")}>
          <Pick id="mito">
            <Lit id="mito" k={litK("mito")}>
              <Mitochondria list={MITOS} />
            </Lit>
          </Pick>
        </Fade>
      </Cut>
      <Labels />
    </group>
  );
}

/** the cilia beating, a wave running along the body */
function Cilia() {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(CILIA.length * 6), 3));
    return g;
  }, []);
  const ref = useRef<THREE.LineSegments>(null);
  useFrame(() => {
    const ls = ref.current;
    if (!ls) return;
    const t = clock.get().t;
    const pos = ls.geometry.attributes.position as THREE.BufferAttribute;
    CILIA.forEach((c, i) => {
      AX.crossVectors(c.n, X);
      if (AX.lengthSq() < 1e-4) AX.set(0, 0, 1);
      AX.normalize();
      TIP.copy(c.n)
        .applyAxisAngle(AX, 0.7 * Math.sin(t * 7 - c.u * 0.7))
        .multiplyScalar(0.75)
        .add(c.p);
      pos.setXYZ(i * 2, c.p.x, c.p.y, c.p.z);
      pos.setXYZ(i * 2 + 1, TIP.x, TIP.y, TIP.z);
    });
    pos.needsUpdate = true;
  });
  return (
    <Pick id="cilia">
      <lineSegments ref={ref} geometry={geo} frustumCulled={false}>
        <lineBasicMaterial color={CILIA_COLOR} transparent opacity={0.7} toneMapped={false} />
      </lineSegments>
    </Pick>
  );
}
const AX = new THREE.Vector3();
const TIP = new THREE.Vector3();

/** the oral groove: a furrow along the side facing the camera, ending in the gullet */
function Groove() {
  const tube = useMemo(() => {
    const pts: Vec3[] = [];
    for (let i = 0; i <= 12; i++) {
      const s = i / 12;
      const d = new THREE.Vector3(-0.75 + 0.7 * s, -0.25 - 0.1 * s, 0.6 + 0.3 * s).normalize();
      const p = body(d, -0.04);
      pts.push([p.x, p.y, p.z]);
    }
    // the gullet: into the body
    const end = new THREE.Vector3(...pts[pts.length - 1]);
    pts.push([end.x + 0.3, end.y - 0.4, end.z - 1.2]);
    pts.push([end.x + 0.6, end.y - 0.6, end.z - 2.2]);
    return tubeGeometry("paraGroove", pts, 0.32, 10, 5);
  }, []);
  return (
    <Pick id="groove">
      <mesh geometry={tube}>
        <meshStandardMaterial color={GROOVE_COLOR} roughness={0.4} transparent opacity={0.75} emissive="#0a3a55" />
      </mesh>
    </Pick>
  );
}

/** two star-shaped vacuoles: their canals fill them, then they empty outside, one after the other */
function ContractileVacuoles() {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const canals = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * Math.PI * 2;
        return { rot: [Math.cos(a) * 1.2, a, Math.sin(a) * 0.8] as [number, number, number] };
      }),
    [],
  );
  useFrame(() => {
    const t = clock.get().t;
    refs.current.forEach((m, i) => {
      if (!m) return;
      // fills slowly, empties at once
      const u = ((t + i * 2.5) / 5) % 1;
      const s = u < 0.85 ? 0.35 + 0.65 * (u / 0.85) : 1 - 0.65 * ((u - 0.85) / 0.15);
      m.scale.setScalar(s);
    });
  });
  return (
    <Pick id="cvacuole">
      {CVACS.map((p, i) => (
        <group key={i} position={p}>
          <mesh ref={(m) => void (refs.current[i] = m)}>
            <sphereGeometry args={[0.85, 24, 16]} />
            <meshStandardMaterial color={CVAC_COLOR} roughness={0.3} transparent opacity={0.6} emissive="#3a3a40" />
          </mesh>
          {canals.map((c, k) => (
            <mesh key={k} rotation={c.rot}>
              <cylinderGeometry args={[0.1, 0.05, 3.6, 8]} />
              <meshStandardMaterial color={CVAC_COLOR} roughness={0.3} transparent opacity={0.45} />
            </mesh>
          ))}
        </group>
      ))}
    </Pick>
  );
}

const FOOD = 8;

/** food vacuoles, carried round the cell by the moving cytoplasm (digestion goes on inside them) */
function FoodVacuoles() {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const sizes = useMemo(() => {
    const r = rng(61);
    return Array.from({ length: FOOD }, () => 0.45 + r() * 0.4);
  }, []);
  useFrame(() => {
    const t = clock.get().t;
    refs.current.forEach((m, i) => {
      if (!m) return;
      const u = (t * 0.018 + i / FOOD) * Math.PI * 2;
      m.position.set(8.4 * Math.cos(u), -0.6 + 2.0 * Math.sin(u), -1.4 + 0.6 * Math.sin(2 * u));
    });
  });
  return (
    <Pick id="fvacuole">
      {sizes.map((s, i) => (
        <mesh key={i} ref={(m) => void (refs.current[i] = m)} scale={s}>
          <sphereGeometry args={[1, 20, 14]} />
          <meshStandardMaterial color={FVAC_COLOR} roughness={0.6} transparent opacity={0.85} emissive="#3a2c00" />
        </mesh>
      ))}
    </Pick>
  );
}

const AT = {
  membrane: body(new THREE.Vector3(0.35, -0.9, -0.3).normalize()).toArray() as Vec3,
  cilia: body(new THREE.Vector3(-0.97, -0.12, -0.2).normalize(), 0.3).toArray() as Vec3,
  cytoplasm: [9.5, -1.5, 0.05] as Vec3,
  macronucleus: [NUC.c[0] - 0.8, NUC.c[1] + 1.6, NUC.c[2] - 0.6] as Vec3,
  micronucleus: [MICRO[0], MICRO[1] + 0.6, MICRO[2]] as Vec3,
  cvacuole: [CVACS[0][0], CVACS[0][1] + 0.9, CVACS[0][2]] as Vec3,
  fvacuole: [-4.0, -2.6, -1.0] as Vec3,
  groove: body(new THREE.Vector3(-0.4, -0.3, 0.75).normalize()).toArray() as Vec3,
  mito: (MITOS.find((m) => m.p[0] > 4 && m.p[2] < -1) ?? MITOS[0]).p,
} satisfies Record<string, Vec3>;

function Named({ id }: { id: keyof typeof AT }) {
  const on = useNamed(id);
  return <Label id={id} at={AT[id]} visible={on} />;
}

function Labels() {
  return (
    <group>
      {(Object.keys(AT) as (keyof typeof AT)[]).map((id) => (
        <Named key={id} id={id} />
      ))}
    </group>
  );
}
