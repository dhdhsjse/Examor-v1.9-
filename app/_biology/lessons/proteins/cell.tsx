"use client";
// Protein synthesis, level 1: the cell (units: µm). A eukaryotic cell seen whole through its glowing membrane: the nucleus,
// the rough reticulum, the Golgi apparatus, mitochondria, free ribosomes. Labelled amino acids enter from the start;
// the mRNA comes out of the nucleus through its pores (phase 2), ribosomes take it and make polysomes (3–4), the
// labelled amino acids gather on them (the site of synthesis is the cytoplasm), the ribosomes leave at the stop codon (5)
// and the chains fold into proteins (6).

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { clock, usePhase } from "../../core/clock";
import type { Vec3 } from "../../core/lesson";
import { lerp, ramp, randDir, rng, wobble } from "../../core/math";
import { alongX, blobGeometry, pointIn, spreadOnSphere, tubeGeometry, walk } from "../../view3d/geometry";
import { Label } from "../../view3d/Label";
import { C, dotTexture } from "../../view3d/materials";
import { Pick } from "../../view3d/Pick";
import { Fill, Glow, Golgi, Mitochondrion, Pores, ribosomeGeometry, riboMaterials, RoughER } from "./parts";
import { PHASES } from "./timing";

const R = 10;
export const NUCLEUS: Vec3 = [-1.6, 0.5, 0.2];
const NR = 3.4;
const GOLGI: Vec3 = [5.2, -2.6, 3.0];
const NV = new THREE.Vector3(...NUCLEUS);

const r0 = rng(5);
const avoid = [
  { c: NUCLEUS, r: 5.9 },
  { c: GOLGI, r: 2.6 },
];
const MITOS = Array.from({ length: 6 }, () => ({
  p: pointIn(r0, 4.2, 8.4, avoid),
  rot: [r0() * 3, r0() * 3, r0() * 3] as [number, number, number],
}));
const FREE_RIBOS = Array.from({ length: 40 }, () => pointIn(r0, 4.6, 9.0, [{ c: NUCLEUS, r: 4.2 }, { c: GOLGI, r: 2.2 }]));

// ---------- the mRNA strands, their ribosomes, their chains ----------

const STRANDS = 6;
const RIBOS = 5;
const BEADS = 10;
const SITES: Vec3[] = Array.from({ length: STRANDS }, () => pointIn(r0, 5.6, 8.0, [{ c: NUCLEUS, r: 5.6 }, { c: GOLGI, r: 2.8 }]));
const PORES: Vec3[] = spreadOnSphere(28, NR * 1.01, 9);
/** for each strand: the pore it leaves by (the one facing its site), the pore's outward normal, its site */
/** where each mRNA ends up in the cytoplasm (its polysome) */
export const STRAND_SITES = SITES;

const ROUTE = SITES.map((s, i) => {
  const toSite = new THREE.Vector3(...s).sub(NV).normalize();
  let best = 0;
  let bd = -2;
  PORES.forEach((p, k) => {
    const d = new THREE.Vector3(...p).normalize().dot(toSite);
    if (d > bd) {
      bd = d;
      best = k;
    }
  });
  const n = new THREE.Vector3(...PORES[best]).normalize();
  const pore = n.clone().multiplyScalar(NR).add(NV);
  const site = new THREE.Vector3(...s);
  const ctrl = pore.clone().addScaledVector(n, 2.2);
  const dir = site.clone().sub(pore).normalize();
  // lying across once arrived (not pointing back into the nucleus)
  const across = dir.clone().cross(new THREE.Vector3(0.3, 1, 0.2).normalize()).normalize();
  return { pore, ctrl, site, out: alongX(dir.clone().negate()), lie: alongX(across), seed: i };
});

const STRAND_PTS: Vec3[][] = Array.from({ length: STRANDS }, (_, i) =>
  Array.from({ length: 11 }, (_, k): Vec3 => [k * 0.3, 0.22 * Math.sin(k * 0.9 + i * 1.3), 0.22 * Math.cos(k * 0.7 + i * 2.1)]),
);
const CURVES = STRAND_PTS.map((p) => new THREE.CatmullRomCurve3(p.map((v) => new THREE.Vector3(...v))));

const exitAt = (i: number) => 40 + i * 1.8;

interface Frame {
  visible: boolean;
  head: THREE.Vector3;
  q: THREE.Quaternion;
  sx: number;
}

const tq = new THREE.Quaternion();
const axis = new THREE.Vector3(0, 1, 0);

/** where strand i is at time t: its 5′ end (the head), its turn, its stretch along its length */
function strandFrame(i: number, t: number, f: Frame): Frame {
  const e = exitAt(i);
  const route = ROUTE[i];
  f.visible = t >= e;
  const m = ramp(t, e, e + 6.5);
  // a curve from the pore to the site
  const a = 1 - m;
  f.head.set(0, 0, 0).addScaledVector(route.pore, a * a).addScaledVector(route.ctrl, 2 * a * m).addScaledVector(route.site, m * m);
  f.q.copy(route.out).slerp(route.lie, ramp(m, 0.55, 1));
  f.q.multiply(tq.setFromAxisAngle(axis, 0.08 * wobble(t * 0.4, i)));
  f.sx = lerp(0.25, 1, ramp(m, 0, 0.6));
  return f;
}

const newFrame = (): Frame => ({ visible: false, head: new THREE.Vector3(), q: new THREE.Quaternion(), sx: 1 });

/** a point of strand i (u: 0 at the 5′ end, 1 at the 3′ end) in the cell */
function strandPoint(i: number, u: number, f: Frame, out: THREE.Vector3): THREE.Vector3 {
  CURVES[i].getPointAt(Math.min(Math.max(u, 0), 1), out);
  out.x *= f.sx;
  return out.applyQuaternion(f.q).add(f.head);
}

const attachAt = (i: number, j: number) => 56 + j * 8 + i * 0.6;
const finishAt = (j: number) => 125.5 + j * 2.2;
const SPEED = 0.9 / (125 - 60);

/** how far ribosome j of strand i has read (u), or −1 before it is on */
function readU(i: number, j: number, t: number): number {
  const a = attachAt(i, j);
  if (t < a) return -1;
  const at = (x: number) => Math.min(0.05 + SPEED * Math.max(0, x - (a + 4)), 0.95);
  if (t < 125) return at(t);
  return lerp(at(125), 0.95, ramp(t, 125, finishAt(j)));
}

// a peptide folded: beads gathered in a small ball
const FOLD: Vec3[] = (() => {
  const r = rng(31);
  return Array.from({ length: BEADS }, (_, k): Vec3 => {
    const d = randDir(r);
    const s = 0.05 + 0.13 * Math.cbrt(r()) + k * 0.004;
    return [d[0] * s, d[1] * s, d[2] * s];
  });
})();

// ---------- the labelled amino acids ----------

const NAA = 420;
const AA = (() => {
  const r = rng(21);
  return Array.from({ length: NAA }, (_, i) => ({
    d: randDir(r),
    enter: 1 + r() * 26,
    base: pointIn(r, 4.3, 9.0, [{ c: NUCLEUS, r: 3.9 }]),
    gather: 72 + r() * 48,
    strand: i % STRANDS,
    u: 0.08 + r() * 0.86,
    off: randDir(r).map((x) => x * (0.12 + r() * 0.4)) as Vec3,
    seed: r() * 100,
  }));
})();
/** where each gathers: by its strand, once the strand has arrived */
const GATHER: THREE.Vector3[] = (() => {
  const f = newFrame();
  return AA.map((a) => {
    strandFrame(a.strand, 60, f);
    return strandPoint(a.strand, a.u, f, new THREE.Vector3()).add(new THREE.Vector3(...a.off));
  });
})();
const FIRST_AA = AA.reduce((b, a, i) => (a.enter < AA[b].enter ? i : b), 0);

function aaAt(i: number, t: number, out: THREE.Vector3): THREE.Vector3 {
  const a = AA[i];
  const [dx, dy, dz] = a.d;
  const w = 0.25;
  if (t < a.enter) {
    const k = ramp(t, a.enter - 5, a.enter);
    const rad = lerp(13.5, R, k);
    out.set(dx * rad, dy * rad, dz * rad);
    out.x += 0.3 * wobble(t * 0.5, a.seed) * (1 - k);
    out.y += 0.3 * wobble(t * 0.5, a.seed + 3) * (1 - k);
  } else {
    const k = ramp(t, a.enter, a.enter + 4);
    out.set(lerp(dx * R, a.base[0], k), lerp(dy * R, a.base[1], k), lerp(dz * R, a.base[2], k));
    out.x += w * wobble(t * 0.6, a.seed) * k;
    out.y += w * wobble(t * 0.6, a.seed + 5) * k;
    out.z += w * wobble(t * 0.6, a.seed + 9) * k;
  }
  const g = ramp(t, a.gather, a.gather + 5);
  if (g > 0) out.lerp(GATHER[i], g);
  return out;
}

// ---------- the scene ----------

export function CellScene() {
  const phase = usePhase(PHASES);
  const membrane = useMemo(() => blobGeometry(R, 0.35, 1, 5), []);
  const after = (id: string) => PHASES.findIndex((p) => p.id === phase.id) >= PHASES.findIndex((p) => p.id === id);
  const memDot = useMemo((): Vec3 => {
    const d = new THREE.Vector3(-0.55, 0.72, 0.42).normalize().multiplyScalar(R);
    return [d.x, d.y, d.z];
  }, []);
  return (
    <group>
      <Pick id="membrane" rim={0.45}>
        <Glow geometry={membrane} color={C.membrane} power={2.6} strength={1.05} base={0.025} />
      </Pick>
      <Pick id="cytoplasm">
        <Fill r={R * 0.94} color={C.membrane} />
      </Pick>
      <Pick id="nucleus">
        <SmallNucleus />
      </Pick>
      <Pick id="rer">
        <RoughER center={NUCLEUS} radii={[4.3, 4.85, 5.4]} theta={[0.7, 2.2]} phi={[3.0, 5.6]} ribos={55} riboScale={0.08} seed={3} />
      </Pick>
      <Pick id="golgi">
        <Golgi position={GOLGI} rotation={[0.5, 0, -0.7]} scale={0.95} />
      </Pick>
      <Pick id="mito">
        {MITOS.map((m, i) => (
          <Mitochondrion key={i} position={m.p} rotation={m.rot} />
        ))}
      </Pick>
      <Pick id="ribosome">
        <FreeRibosomes />
      </Pick>
      <Translation />
      <Pick id="aa">
        <AminoAcids />
      </Pick>

      <Label id="membrane" at={memDot} />
      <Label id="cytoplasm" at={[6.2, 3.6, -3.4]} />
      <Label id="nucleus" at={[NUCLEUS[0], NUCLEUS[1] + NR + 0.1, NUCLEUS[2]]} />
      <Label id="rer" at={[NUCLEUS[0] - 5.35, NUCLEUS[1] + 0.95, NUCLEUS[2] - 0.86]} />
      <Label id="golgi" at={[GOLGI[0], GOLGI[1] + 1.2, GOLGI[2]]} />
      <Label id="mito" at={[MITOS[0].p[0], MITOS[0].p[1] + 0.9, MITOS[0].p[2]]} />
      <Label id="ribosome" at={FREE_RIBOS[0]} />
      <Moving id="aa" visible where={(t, out) => aaAt(FIRST_AA, t, out)} />
      <Moving id="mrna" visible={after("exit")} where={(t, out) => strandPoint(0, 0.5, strandFrame(0, t, labelFrame), out)} />
      <Moving id="polysome" visible={after("init") && phase.id !== "fold"} where={(t, out) => strandPoint(1, 0.3, strandFrame(1, t, labelFrame), out).add(UP_LABEL)} />
    </group>
  );
}

const labelFrame = newFrame();
const UP_LABEL = new THREE.Vector3(0, 0.35, 0);

/** a label that follows something moving */
function Moving({ id, visible, where }: { id: string; visible: boolean; where: (t: number, out: THREE.Vector3) => THREE.Vector3 }) {
  const ref = useRef<THREE.Group>(null);
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    if (ref.current) ref.current.position.copy(where(clock.get().t, v));
  });
  return (
    <group ref={ref}>
      <Label id={id} at={[0, 0, 0]} visible={visible} />
    </group>
  );
}

/** the nucleus as seen from the cell: its envelope and pores, chromatin and nucleolus inside, and the genes glowing while
 *  they are transcribed (phase 1) */
function SmallNucleus() {
  const shell = useMemo(() => blobGeometry(NR, 0.08, 2, 4), []);
  const fibres = useMemo(
    () => Array.from({ length: 7 }, (_, i) => tubeGeometry(`cellchrom${i}`, walk(100 + i, [0, 0, 0], 26, 0.32, NR * 0.82), 0.045, 6, 4)),
    [],
  );
  const ball = useMemo(() => blobGeometry(0.95, 0.12, 6, 3), []);
  const glows = useMemo(() => {
    const r = rng(44);
    return Array.from({ length: 8 }, () => pointIn(r, 0.6, NR * 0.75));
  }, []);
  const refs = useRef<(THREE.Sprite | null)[]>([]);
  useFrame(() => {
    const t = clock.get().t;
    const on = ramp(t, 1, 4) * (1 - ramp(t, 38, 42));
    refs.current.forEach((s, k) => {
      if (!s) return;
      const s0 = on * (0.5 + 0.22 * (1 + Math.sin(t * 3 + k * 1.7)));
      s.scale.setScalar(Math.max(s0, 0.0001));
      s.visible = on > 0.01;
    });
  });
  const tex = useMemo(() => dotTexture(), []);
  return (
    <group position={NUCLEUS}>
      <Glow geometry={shell} color={C.nucleus} power={2} strength={1.1} base={0.07} />
      <Pores points={PORES} ring={0.14} tube={0.05} />
      {fibres.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshStandardMaterial color={C.chromatin} roughness={0.5} emissive="#5a1048" />
        </mesh>
      ))}
      <mesh geometry={ball} position={[0.9, -0.7, 0.6]}>
        <meshStandardMaterial color={C.nucleolus} roughness={0.85} emissive="#2a0e40" />
      </mesh>
      {glows.map((p, k) => (
        <sprite key={k} ref={(s) => void (refs.current[k] = s)} position={p}>
          <spriteMaterial map={tex} color={C.mrna} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </sprite>
      ))}
    </group>
  );
}

function FreeRibosomes() {
  const g = ribosomeGeometry();
  const m = useMemo(() => riboMaterials(), []);
  const set = (mesh: THREE.InstancedMesh | null) => {
    if (!mesh) return;
    const r = rng(8);
    const M = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3(0.13, 0.13, 0.13);
    FREE_RIBOS.forEach((p, i) => {
      q.setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6));
      mesh.setMatrixAt(i, M.compose(new THREE.Vector3(...p), q, s));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  };
  return (
    <group>
      <instancedMesh ref={set} args={[g.large, m.large, FREE_RIBOS.length]} />
      <instancedMesh ref={set} args={[g.small, m.small, FREE_RIBOS.length]} />
    </group>
  );
}

/** scratch values for the frame loop (kept out of React) */
const SCRATCH = {
  f: newFrame(),
  p: new THREE.Vector3(),
  up: new THREE.Vector3(),
  side: new THREE.Vector3(),
  b: new THREE.Vector3(),
  c: new THREE.Vector3(),
  M: new THREE.Matrix4(),
  q: new THREE.Quaternion(),
  s: new THREE.Vector3(),
  one: new THREE.Vector3(1, 1, 1),
  away: new THREE.Vector3(),
};

/** the mRNA strands, the ribosomes reading them (polysomes), the chains growing, the proteins folding */
function Translation() {
  const tubes = useMemo(() => STRAND_PTS.map((p, i) => tubeGeometry(`cellmrna${i}`, p, 0.065, 8, 6)), []);
  const strandRefs = useRef<(THREE.Group | null)[]>([]);
  const g = ribosomeGeometry();
  const rm = useMemo(() => riboMaterials(), []);
  const bead = useMemo(() => new THREE.IcosahedronGeometry(0.075, 2), []);
  const chainMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#ff7aa0", roughness: 0.45, emissive: "#4a0818" }), []);
  const protMat = useMemo(() => new THREE.MeshStandardMaterial({ color: C.protein, roughness: 0.4, emissive: "#55061a" }), []);
  const large = useRef<THREE.InstancedMesh>(null);
  const small = useRef<THREE.InstancedMesh>(null);
  const chain = useRef<THREE.InstancedMesh>(null);
  const prot = useRef<THREE.InstancedMesh>(null);

  useFrame(() => {
    const t = clock.get().t;
    const { f, p, up, side, b, c, M, q, s, one, away } = SCRATCH;
    let nr = 0;
    let nc = 0;
    let np = 0;
    for (let i = 0; i < STRANDS; i++) {
      strandFrame(i, t, f);
      const grp = strandRefs.current[i];
      if (grp) {
        grp.visible = f.visible;
        grp.position.copy(f.head);
        grp.quaternion.copy(f.q);
        grp.scale.set(f.sx, 1, 1);
      }
      if (!f.visible) continue;
      up.set(0, 1, 0).applyQuaternion(f.q);
      side.set(0, 0, 1).applyQuaternion(f.q);
      for (let j = 0; j < RIBOS; j++) {
        const u = readU(i, j, t);
        if (u < 0) continue;
        const a = attachAt(i, j);
        const fin = finishAt(j);
        strandPoint(i, u, f, p);
        // assembling (small subunit first, then the large one), then reading; at the stop codon they part and drift off
        const grow = ramp(t, a, a + 2.5);
        const gone = ramp(t, fin, fin + 3.5);
        const part = ramp(t, fin, fin + 1.5) * 0.9;
        const sc = 0.2 * grow * (1 - gone);
        if (sc > 0.002) {
          q.copy(f.q);
          b.copy(p).addScaledVector(up, 0.11 + part * 0.2 + gone * 0.5);
          large.current?.setMatrixAt(nr, M.compose(b, q, s.set(sc, sc * ramp(t, a + 1.2, a + 3), sc)));
          c.copy(p).addScaledVector(up, 0.11 - part * 0.2 - gone * 0.5);
          small.current?.setMatrixAt(nr, M.compose(c, q, s.set(sc, sc, sc)));
          nr++;
        }
        // the chain: one bead per stretch read, coming out of the large subunit
        const read = Math.max(0, (u - 0.05) / 0.9);
        const n = Math.min(BEADS, Math.floor(read * BEADS + 0.001));
        const released = t >= fin;
        const fold = ramp(t, Math.max(fin, 135) + j * 0.6, Math.max(fin, 135) + 6 + j * 0.6);
        const drift = released ? (t - fin) * 0.09 : 0;
        // once free, each protein drifts off its own way (around the strand)
        const turn = (j - 2) * 0.75 + i;
        away.copy(up).multiplyScalar(Math.cos(turn)).addScaledVector(side, Math.sin(turn));
        for (let k = 0; k < n; k++) {
          // along the chain, as it comes out
          b.copy(p)
            .addScaledVector(up, 0.32 + 0.14 * k + drift)
            .addScaledVector(side, 0.09 * Math.sin(k * 1.3 + i));
          if (released) {
            // folded: the beads gather into a ball by where the chain's middle was
            c.copy(p).addScaledVector(away, 0.32 + 0.14 * 4.5 + drift * 1.6);
            c.x += FOLD[k][0];
            c.y += FOLD[k][1];
            c.z += FOLD[k][2];
            b.lerp(c, fold);
            prot.current?.setMatrixAt(np++, M.compose(b, q.identity(), one));
          } else {
            chain.current?.setMatrixAt(nc++, M.compose(b, q.identity(), one));
          }
        }
      }
    }
    for (const [mesh, n] of [
      [large.current, nr],
      [small.current, nr],
      [chain.current, nc],
      [prot.current, np],
    ] as const) {
      if (!mesh) continue;
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.boundingSphere = null;
    }
  });

  const MAXR = STRANDS * RIBOS;
  return (
    <group>
      <Pick id="mrna">
        {tubes.map((tg, i) => (
          <group key={i} ref={(g) => void (strandRefs.current[i] = g)} visible={false}>
            <mesh geometry={tg}>
              <meshStandardMaterial color={C.mrna} roughness={0.4} emissive="#5a3000" />
            </mesh>
          </group>
        ))}
      </Pick>
      <Pick id="polysome">
        <instancedMesh ref={large} args={[g.large, rm.large, MAXR]} frustumCulled={false} />
        <instancedMesh ref={small} args={[g.small, rm.small, MAXR]} frustumCulled={false} />
        <instancedMesh ref={chain} args={[bead, chainMat, MAXR * BEADS]} frustumCulled={false} />
      </Pick>
      <Pick id="protein">
        <instancedMesh ref={prot} args={[bead, protMat, MAXR * BEADS]} frustumCulled={false} />
      </Pick>
      <ProteinLabel />
    </group>
  );
}

/** the protein's label follows the first protein made */
function ProteinLabel() {
  const phase = usePhase(PHASES);
  const show = phase.id === "term" || phase.id === "fold";
  return (
    <Moving
      id="protein"
      visible={show}
      where={(t, out) => {
        strandFrame(0, t, labelFrame);
        strandPoint(0, 0.95, labelFrame, out);
        const up = UP_LABEL.clone().normalize().applyQuaternion(labelFrame.q);
        const drift = t >= finishAt(0) ? (t - finishAt(0)) * 0.09 : 0;
        // the first protein drifts the way Translation sends it (j = 0 of strand 0)
        const side = new THREE.Vector3(0, 0, 1).applyQuaternion(labelFrame.q);
        const away = up.multiplyScalar(Math.cos(-1.5)).addScaledVector(side, Math.sin(-1.5));
        return out.addScaledVector(away, 0.32 + 0.14 * 4.5 + drift * 1.6 + 0.25);
      }}
    />
  );
}

/** the labelled amino acids: glowing green points */
function AminoAcids() {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(NAA * 3), 3));
    return g;
  }, []);
  const tex = useMemo(() => dotTexture(), []);
  const ref = useRef<THREE.Points>(null);
  useFrame(() => {
    const pts = ref.current;
    if (!pts) return;
    const t = clock.get().t;
    const v = SCRATCH.p;
    const pos = pts.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < NAA; i++) {
      aaAt(i, t, v);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    pos.needsUpdate = true;
    pts.geometry.boundingSphere = null;
  });
  return (
    <points ref={ref} geometry={geo} frustumCulled={false}>
      <pointsMaterial
        map={tex}
        color={C.aa}
        size={0.26}
        sizeAttenuation
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
      />
    </points>
  );
}
