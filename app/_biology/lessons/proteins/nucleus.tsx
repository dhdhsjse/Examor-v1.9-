"use client";
// Protein synthesis, level 2: the nucleus (1 unit = 0.3 µm). Its double envelope crossed by pores, the chromatin, the
// nucleolus, and the genes being transcribed: during phase 1 an mRNA grows at each one, in phase 2 each goes to a pore
// and through it to the cytoplasm, where the rough reticulum carries on from the outer membrane.

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { clock, usePhase } from "../../core/clock";
import type { Vec3 } from "../../core/lesson";
import { ramp, rng, wobble } from "../../core/math";
import { alongX, blobGeometry, pointIn, spreadOnSphere, tubeGeometry, walk } from "../../view3d/geometry";
import { Label } from "../../view3d/Label";
import { C, dotTexture } from "../../view3d/materials";
import { Pick } from "../../view3d/Pick";
import { Fill, Glow, Pores, ribosomeGeometry, riboMaterials, RoughER } from "./parts";
import { PHASES } from "./timing";

const NR = 10;
const NUCLEOLUS: Vec3 = [2.6, -1.8, 1.2];
const PORES = spreadOnSphere(56, NR + 0.3, 12);

const FIBRES = Array.from({ length: 12 }, (_, i) => {
  const r = rng(300 + i);
  return walk(300 + i, pointIn(r, 1, NR * 0.7, [{ c: NUCLEOLUS, r: 3 }]), 60, 0.55, NR * 0.95, { c: NUCLEOLUS, r: 2.6 });
});

/** the chromatin's label: a fibre point toward the front, away from the middle */
const CHROM_LABEL: Vec3 = FIBRES.flat().reduce((b, p) =>
  p[2] - Math.abs(p[1]) * 0.3 > b[2] - Math.abs(b[1]) * 0.3 && Math.hypot(...p) < 8.5 ? p : b,
);

/** the genes being transcribed: points along some fibres */
export const SITES = [0, 2, 4, 6, 8, 10].map((f, i): Vec3 => FIBRES[f][18 + i * 5]);

const STRAND_PTS: Vec3[][] = SITES.map((_, i) => {
  const r = rng(500 + i);
  const out: Vec3[] = [];
  let x = 0;
  for (let k = 0; k < 14; k++) {
    x += 0.38;
    out.push([x, 0.45 * Math.sin(k * 0.8 + r() * 2), 0.45 * Math.cos(k * 0.6 + r() * 2)]);
  }
  out.unshift([0, 0, 0]);
  return out;
});

/** each mRNA's way out: from its gene to the nearest pore, then through it */
const ROUTE = SITES.map((s, i) => {
  const site = new THREE.Vector3(...s);
  let best = PORES[0];
  let bd = Infinity;
  for (const p of PORES) {
    const d = site.distanceTo(new THREE.Vector3(...p));
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  const pore = new THREE.Vector3(...best);
  const inside = pore.clone().multiplyScalar(0.92);
  const out = pore.clone().multiplyScalar(1.45);
  const r = rng(700 + i);
  const lie = alongX(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5));
  return { site, inside, pore, out, lie, trail: alongX(site.clone().sub(pore)) };
});

export const growAt = (i: number): [number, number] => [3 + i * 2, 30 + i * 1.5];
const leaveAt = (i: number) => 40 + i * 1.6;

const tq = new THREE.Quaternion();
const axis = new THREE.Vector3(0, 0, 1);

/** where mRNA i is: its 5′ end, its turn, and how much of it exists (0…1) */
function strandAt(i: number, t: number, head: THREE.Vector3, q: THREE.Quaternion): number {
  const [g0, g1] = growAt(i);
  const grown = ramp(t, g0, g1);
  const route = ROUTE[i];
  const l = leaveAt(i);
  const a = ramp(t, l, l + 5);
  const b = ramp(t, l + 5, l + 8.5);
  if (a <= 0) {
    head.copy(route.site);
    q.copy(route.lie).multiply(tq.setFromAxisAngle(axis, 0.15 * wobble(t * 0.5, i)));
  } else {
    // to the pore's inside, then through it: the 5′ end first, the rest trailing behind
    head.copy(route.site).lerp(route.inside, a);
    if (b > 0) head.copy(route.inside).lerp(route.out, b);
    q.copy(route.lie).slerp(route.trail, ramp(a, 0, 0.6));
  }
  return grown;
}

export function NucleusScene() {
  const phase = usePhase(PHASES);
  const inner = useMemo(() => blobGeometry(NR, 0.15, 2, 5), []);
  const outer = useMemo(() => blobGeometry(NR + 0.6, 0.15, 2, 5), []);
  const ball = useMemo(() => blobGeometry(2.3, 0.3, 6, 4), []);
  const fibres = useMemo(() => FIBRES.map((p, i) => tubeGeometry(`nucchrom${i}`, p, 0.1, 6, 5)), []);
  const showTx = phase.id === "tx";
  const showMrna = phase.id === "tx" || phase.id === "exit";
  return (
    <group>
      <Pick id="envelope" rim={0.5}>
        <Glow geometry={outer} color={C.nucleus} power={2.4} strength={1} base={0.02} />
        <Glow geometry={inner} color={C.nucleus} power={3} strength={0.7} base={0.015} />
      </Pick>
      <Pick id="pore">
        <PoreComplexes />
      </Pick>
      <Pick id="nucleoplasm">
        <Fill r={NR * 0.97} color={C.nucleus} />
      </Pick>
      <Pick id="chromatin">
        {fibres.map((g, i) => (
          <mesh key={i} geometry={g}>
            <meshStandardMaterial color={C.chromatin} roughness={0.5} emissive="#4a0c3c" />
          </mesh>
        ))}
      </Pick>
      <Pick id="nucleolus">
        <mesh geometry={ball} position={NUCLEOLUS}>
          <meshStandardMaterial color={C.nucleolus} roughness={0.9} emissive="#24093a" />
        </mesh>
        <Granules />
      </Pick>
      <Pick id="tsite">
        <Sites />
      </Pick>
      <Pick id="mrna">
        <Strands />
      </Pick>
      <Pick id="rer">
        <RoughER center={[0, 0, 0]} radii={[NR + 1.8, NR + 2.8, NR + 3.8]} theta={[0.6, 1.9]} phi={[2.4, 3.9]} ribos={60} riboScale={0.2} seed={11} />
      </Pick>
      <Pick id="ribosome">
        <OutsideRibosomes />
      </Pick>

      <Label id="envelope" at={new THREE.Vector3(0.55, 0.62, 0.55).normalize().multiplyScalar(NR + 0.6).toArray() as Vec3} />
      <Label id="pore" at={PORES[20]} />
      <Label id="nucleolus" at={[NUCLEOLUS[0] + 1.6, NUCLEOLUS[1] + 1.7, NUCLEOLUS[2] + 0.4]} />
      <Label id="chromatin" at={CHROM_LABEL} />
      <Label id="nucleoplasm" at={[-4, -4.5, 3]} />
      <Label id="tsite" at={SITES[0]} visible={showTx} />
      <MrnaLabel visible={showMrna} />
      <Label id="rer" at={[-11.9, 4.7, 1.7]} />
    </group>
  );
}

function MrnaLabel({ visible }: { visible: boolean }) {
  const ref = useRef<THREE.Group>(null);
  const tmp = useMemo(() => ({ h: new THREE.Vector3(), q: new THREE.Quaternion(), p: new THREE.Vector3() }), []);
  useFrame(() => {
    if (!ref.current) return;
    const t = clock.get().t;
    strandAt(1, t, tmp.h, tmp.q);
    ref.current.position.copy(tmp.h);
  });
  return (
    <group ref={ref}>
      <Label id="mrna" at={[0, 0.3, 0]} visible={visible} />
    </group>
  );
}

/** the pore complexes: a ring of eight subunits around a channel, set in the double envelope */
function PoreComplexes() {
  const sub = useMemo(() => new THREE.SphereGeometry(0.16, 12, 10), []);
  const set = (mesh: THREE.InstancedMesh | null) => {
    if (!mesh) return;
    const M = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const z = new THREE.Vector3(0, 0, 1);
    const one = new THREE.Vector3(1, 1, 1);
    let n = 0;
    for (const p of PORES) {
      const c = new THREE.Vector3(...p);
      q.setFromUnitVectors(z, c.clone().normalize());
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const local = new THREE.Vector3(Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0).applyQuaternion(q);
        mesh.setMatrixAt(n++, M.compose(c.clone().add(local), q, one));
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  };
  return (
    <group>
      <Pores points={PORES} ring={0.5} tube={0.13} />
      <instancedMesh ref={set} args={[sub, undefined, PORES.length * 8]}>
        <meshStandardMaterial color="#f0d4ff" roughness={0.4} emissive="#40205a" />
      </instancedMesh>
    </group>
  );
}

/** the nucleolus's dense granules */
function Granules() {
  const g = useMemo(() => new THREE.IcosahedronGeometry(0.22, 1), []);
  const set = (mesh: THREE.InstancedMesh | null) => {
    if (!mesh) return;
    const r = rng(61);
    const M = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < 90; i++) {
      const p = pointIn(r, 1.6, 2.55);
      const s = 0.7 + r() * 0.6;
      mesh.setMatrixAt(i, M.compose(new THREE.Vector3(p[0] + NUCLEOLUS[0], p[1] + NUCLEOLUS[1], p[2] + NUCLEOLUS[2]), q, new THREE.Vector3(s, s, s)));
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  };
  return (
    <instancedMesh ref={set} args={[g, undefined, 90]}>
      <meshStandardMaterial color="#b76ee6" roughness={0.8} emissive="#2a0c40" />
    </instancedMesh>
  );
}

/** the genes being transcribed: a glow on the fibre while it lasts */
function Sites() {
  const tex = useMemo(() => dotTexture(), []);
  const refs = useRef<(THREE.Sprite | null)[]>([]);
  const ball = useMemo(() => new THREE.SphereGeometry(0.32, 16, 12), []);
  const knobs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => {
    const t = clock.get().t;
    SITES.forEach((_, i) => {
      const [g0, g1] = growAt(i);
      const on = ramp(t, g0 - 1, g0) * (1 - ramp(t, g1, g1 + 2));
      const s = refs.current[i];
      if (s) {
        s.visible = on > 0.01;
        s.scale.setScalar(Math.max(0.001, on * (1.6 + 0.35 * Math.sin(t * 4 + i))));
      }
      const k = knobs.current[i];
      if (k) k.visible = on > 0.01;
    });
  });
  return (
    <group>
      {SITES.map((p, i) => (
        <group key={i} position={p}>
          <sprite ref={(s) => void (refs.current[i] = s)}>
            <spriteMaterial map={tex} color={C.mrna} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
          </sprite>
          {/* the enzyme at work (seen up close one level down) */}
          <mesh ref={(m) => void (knobs.current[i] = m)} geometry={ball}>
            <meshStandardMaterial color="#5ac8fa" roughness={0.4} emissive="#0b3a55" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** the mRNAs: growing at their genes (drawn up to the length made), then going out through a pore */
function Strands() {
  const tubes = useMemo(() => STRAND_PTS.map((p, i) => tubeGeometry(`nucmrna${i}`, p, 0.17, 8, 6)), []);
  const refs = useRef<(THREE.Group | null)[]>([]);
  const tmp = useMemo(() => ({ h: new THREE.Vector3(), q: new THREE.Quaternion() }), []);
  useFrame(() => {
    const t = clock.get().t;
    tubes.forEach((tg, i) => {
      const grp = refs.current[i];
      if (!grp) return;
      const grown = strandAt(i, t, tmp.h, tmp.q);
      const gone = t > leaveAt(i) + 12;
      grp.visible = grown > 0.002 && !gone;
      grp.position.copy(tmp.h);
      grp.quaternion.copy(tmp.q);
      // only the part already made is drawn (the tube's faces go from the 5′ end on)
      const idx = tg.index!;
      const per = idx.count / tg.parameters.tubularSegments;
      tg.setDrawRange(0, Math.floor(tg.parameters.tubularSegments * grown) * per);
    });
  });
  return (
    <group>
      {tubes.map((g, i) => (
        <group key={i} ref={(r) => void (refs.current[i] = r)} visible={false}>
          <mesh geometry={g}>
            <meshStandardMaterial color={C.mrna} roughness={0.4} emissive="#5a3000" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** a few free ribosomes in the cytoplasm just outside */
function OutsideRibosomes() {
  const pts = useMemo(() => {
    const r = rng(81);
    return Array.from({ length: 40 }, () => pointIn(r, NR + 1.5, NR + 6));
  }, []);
  const g = ribosomeGeometry();
  const m = useMemo(() => riboMaterials(), []);
  const set = (mesh: THREE.InstancedMesh | null) => {
    if (!mesh) return;
    const r = rng(82);
    const M = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    pts.forEach((p, i) => {
      q.setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6));
      mesh.setMatrixAt(i, M.compose(new THREE.Vector3(...p), q, new THREE.Vector3(0.3, 0.3, 0.3)));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  };
  return (
    <group>
      <instancedMesh ref={set} args={[g.large, m.large, pts.length]} />
      <instancedMesh ref={set} args={[g.small, m.small, pts.length]} />
    </group>
  );
}
