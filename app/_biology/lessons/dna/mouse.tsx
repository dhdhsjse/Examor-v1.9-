"use client";
// The structural unity of DNA — transgenesis, the giant mouse (a diagram). A rat; a piece of its DNA, the gene of its
// growth hormone, is cut out by enzymes and taken into a micropipette; the fertilised egg of a mouse, held by a pipette,
// gets the gene injected into one of its nuclei; the young mouse from this egg grows about twice as big as a mouse from a
// normal egg: its cells read the rat's gene. A gene works in another species: DNA has the same structure in all.

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { clock, useAfter } from "../../core/clock";
import type { Vec3 } from "../../core/lesson";
import { lerp, ramp } from "../../core/math";
import { Fade } from "../../view3d/cut";
import { tubeGeometry } from "../../view3d/geometry";
import { Label } from "../../view3d/Label";
import { Pick } from "../../view3d/Pick";
import { DNA_COLOR } from "./chromosome";
import { T_BORN, T_CUT, T_DNA, T_EGG, T_GENE_IN, T_GROW, T_LOAD, T_NEEDLE_IN, T_NEEDLE_OUT, T_RAT } from "./timing";

export const GENE_COLOR = "#ffd60a";
/** the rat in soft grey-taupe fur; the lab mice almost white */
export const RAT_COLOR = "#a8a29b";
export const MOUSE_COLOR = "#ecebe8";
export const EGG_COLOR = "#ffd1dc";
export const GLASS = "#cfe8ff";

const RAT_AT: Vec3 = [-15, -3.5, 0];
const EGG_AT: Vec3 = [0, 0.5, 0];
const EGG_R = 2.3;
/** the nucleus the gene goes into (one of the two of the fertilised egg) */
const PRONUC: Vec3 = [EGG_AT[0] + 0.7, EGG_AT[1] - 0.2, 0.3];
const MOUSE_AT: Vec3 = [11, -3.5, 1.5];
const GIANT_AT: Vec3 = [18.5, -3.5, -1.5];
/** the DNA taken from the rat, above it; the gene is its middle part */
const DNA_Y = 4.5;
const DNA_X: [number, number] = [-21, -9];
const GENE_X: [number, number] = [-16.5, -13.5];

/** the rodent's colours: soft fur, pink skin (ears inside, nose, feet), the tail's darker skin */
const SKIN = "#f2a596";
const NOSE = "#f08a8f";
const FEET = "#f3b4a4";
const TAIL = "#a3806d";

/** a tail that thins to its tip: a tube along the points, each ring narrower than the one before */
function taperedTail(pts: THREE.Vector3[], r0: number, r1: number): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3(pts);
  const N = 96;
  const R = 10;
  const g = new THREE.TubeGeometry(curve, N, 1, R, false);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const c = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i <= N; i++) {
    curve.getPointAt(i / N, c);
    const r = r0 + (r1 - r0) * (i / N);
    for (let j = 0; j <= R; j++) {
      const k = i * (R + 1) + j;
      v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  return g;
}

/**
 * A rodent, soft and rounded (about 6 units long at size 1, facing +x): a pear-shaped body, the head running into a short
 * snout with a pink nose, big round ears pink inside, glossy black eyes, whiskers, pink feet with little toes, and a
 * long tail thinning as it curls round to the front.
 */
export function Rodent({ color, tail = 1 }: { color: string; tail?: number }) {
  const tailGeo = useMemo(() => {
    const k = tail;
    const pts = [
      [-2.05, -0.35, -0.1],
      [-2.75, -0.75, 0.15],
      [-3.2 - 0.3 * (k - 1), -1.05, 0.9],
      [-2.9 - 0.4 * (k - 1), -1.18, 1.9],
      [-1.8, -1.2, 2.55 + 0.3 * (k - 1)],
      [-0.4, -1.2, 2.75 + 0.4 * (k - 1)],
      [0.7 + 0.8 * (k - 1), -1.18, 2.5 + 0.3 * (k - 1)],
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z));
    return taperedTail(pts, 0.17, 0.035);
  }, [tail]);
  const whiskers = useMemo(() => {
    const out: { p: Vec3; q: THREE.Quaternion; len: number }[] = [];
    for (const side of [-1, 1])
      for (const [up, len] of [
        [0.22, 1.05],
        [0.02, 1.15],
        [-0.2, 1.0],
      ] as const) {
        const d = new THREE.Vector3(-0.15, up, side * 1).normalize();
        const root = new THREE.Vector3(3.0, 0.3 + up * 0.25, side * 0.32);
        const mid = root.addScaledVector(d, len / 2);
        out.push({ p: [mid.x, mid.y, mid.z], q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d), len });
      }
    return out;
  }, []);
  // fur: matte and soft at the edges (a little sheen)
  const fur = <meshPhysicalMaterial color={color} roughness={0.85} sheen={0.7} sheenRoughness={0.6} sheenColor="#ffffff" />;
  const skin = (c: string) => <meshStandardMaterial color={c} roughness={0.6} />;
  return (
    <group>
      {/* the body: round haunches behind, the chest in front, the head */}
      <mesh position={[-0.7, 0.2, 0]} scale={[1.55, 1.4, 1.35]}>
        <sphereGeometry args={[1, 40, 28]} />
        {fur}
      </mesh>
      <mesh position={[0.6, 0.05, 0]} scale={[1.35, 1.12, 1.08]}>
        <sphereGeometry args={[1, 36, 24]} />
        {fur}
      </mesh>
      <mesh position={[1.85, 0.5, 0]} scale={[1.0, 0.92, 0.92]}>
        <sphereGeometry args={[1, 36, 24]} />
        {fur}
      </mesh>
      {/* the snout and the nose */}
      <mesh position={[2.65, 0.32, 0]} scale={[0.72, 0.5, 0.52]}>
        <sphereGeometry args={[1, 28, 18]} />
        {fur}
      </mesh>
      <mesh position={[3.33, 0.3, 0]} scale={[0.75, 0.85, 1]}>
        <sphereGeometry args={[0.16, 16, 12]} />
        {skin(NOSE)}
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          {/* a big round ear: fur behind, pink inside */}
          {/* turned to face forward and out, the pink side to the front */}
          <group position={[1.5, 1.38, s * 0.66]} rotation={[0, s > 0 ? 0.55 : Math.PI - 0.55, 0.12]}>
            <mesh scale={[1, 1, 0.22]}>
              <sphereGeometry args={[0.78, 28, 18]} />
              {fur}
            </mesh>
            <mesh position={[0, 0.02, 0.1]} scale={[1, 1, 0.12]}>
              <sphereGeometry args={[0.6, 24, 16]} />
              {skin(SKIN)}
            </mesh>
          </group>
          {/* a glossy eye, a spark of light in it */}
          {/* (on the head's surface: half of it stands out) */}
          <mesh position={[2.45, 0.74, s * 0.58]}>
            <sphereGeometry args={[0.18, 20, 14]} />
            <meshStandardMaterial color="#0b0b0e" roughness={0.08} metalness={0.1} />
          </mesh>
          <mesh position={[2.56, 0.83, s * 0.7]}>
            <sphereGeometry args={[0.04, 10, 8]} />
            <meshBasicMaterial color="#ffffff" toneMapped={false} />
          </mesh>
          {/* the feet: pink, a few toes */}
          {(
            [
              [1.55, -0.92, 0.42, 0.34],
              [-1.0, -1.0, 0.72, 0.46],
            ] as const
          ).map(([x, y, z, r]) => (
            <group key={x} position={[x, y, s * z]}>
              <mesh scale={[r * 1.3, r * 0.32, r * 0.75]}>
                <sphereGeometry args={[1, 18, 12]} />
                {skin(FEET)}
              </mesh>
              {[-1, 0, 1].map((t) => (
                <mesh key={t} position={[r * 1.15, -0.02, t * r * 0.42]}>
                  <sphereGeometry args={[r * 0.24, 12, 8]} />
                  {skin(FEET)}
                </mesh>
              ))}
            </group>
          ))}
        </group>
      ))}
      {/* whiskers, fine and dark */}
      {whiskers.map((w, i) => (
        <mesh key={i} position={w.p} quaternion={w.q}>
          <cylinderGeometry args={[0.018, 0.008, w.len, 5, 1]} />
          {/* light, to show on the lab's black (they print dark on the white pictures) */}
          <meshStandardMaterial color="#d6d0ca" roughness={0.6} />
        </mesh>
      ))}
      <mesh geometry={tailGeo}>{skin(TAIL)}</mesh>
    </group>
  );
}

const S = { p: new THREE.Vector3() };

export function MouseScene() {
  const gene = useRef<THREE.Group>(null);
  const needle = useRef<THREE.Group>(null);
  const giant = useRef<THREE.Group>(null);
  const strands = useMemo(() => {
    // the rat's DNA, a little helix; three pieces: before the gene, the gene, after it
    const piece = (x0: number, x1: number, key: string) => {
      const pts: Vec3[] = [];
      for (let k = 0; k <= 40; k++) {
        const x = x0 + ((x1 - x0) * k) / 40;
        pts.push([x, 0.35 * Math.sin(x * 2.2), 0.35 * Math.cos(x * 2.2)]);
      }
      return tubeGeometry(`ratDna${key}`, pts, 0.14, 8, 3);
    };
    return { left: piece(DNA_X[0], GENE_X[0], "l"), gene: piece(GENE_X[0], GENE_X[1], "g"), right: piece(GENE_X[1], DNA_X[1], "r") };
  }, []);
  useFrame(() => {
    const t = clock.get().t;
    // the gene: cut, lifted, carried into the pipette, then injected into the nucleus
    const g = gene.current;
    if (g) {
      const cut = ramp(t, T_CUT[0], T_CUT[1]);
      const load = ramp(t, T_LOAD[0], T_LOAD[1]);
      const inj = ramp(t, T_GENE_IN[0], T_GENE_IN[1]);
      const tip = needleTip(t, S.p);
      const home = new THREE.Vector3((GENE_X[0] + GENE_X[1]) / 2, DNA_Y + cut * 1.2, 0);
      const inPipette = new THREE.Vector3(tip.x + 1.6, tip.y + 0.25, 0);
      const p = home.lerp(inPipette, load).lerp(new THREE.Vector3(...PRONUC), inj);
      g.position.copy(p);
      // in the pipette it is small; into the nucleus it goes
      g.scale.setScalar(lerp(1, 0.28, load) * (1 - 0.9 * ramp(t, T_GENE_IN[1] - 0.4, T_GENE_IN[1] + 0.6)));
      g.visible = t >= T_DNA[0] && t < T_GENE_IN[1] + 0.6;
    }
    const n = needle.current;
    if (n) {
      needleTip(t, S.p);
      n.position.set(S.p.x, S.p.y, 0);
      n.visible = t >= T_EGG[0] && t < T_NEEDLE_OUT[1] + 0.5;
    }
    // the giant: born the size of the other, then grows to about twice it
    giant.current?.scale.setScalar(0.55 * lerp(1, 1.85, ramp(t, T_GROW[0], T_GROW[1])));
  });
  const ratK = () => ramp(clock.get().t, T_RAT[0], T_RAT[1]);
  // the rat's DNA: shown, then (its gene gone) put away once the egg is there
  const dnaK = () => ramp(clock.get().t, T_DNA[0], T_DNA[1]) * (1 - ramp(clock.get().t, T_EGG[0], T_EGG[1]));
  const eggK = () => ramp(clock.get().t, T_EGG[0], T_EGG[1]) * (1 - ramp(clock.get().t, T_NEEDLE_OUT[1] + 0.5, T_BORN[0] + 0.5));
  const bornK = () => ramp(clock.get().t, T_BORN[0], T_BORN[1]);
  const named = {
    rat: useAfter(T_RAT[1]),
    gene: useAfter(T_DNA[1]),
    cut: useAfter(T_CUT[0]),
    egg: useAfter(T_EGG[1]),
    gone: useAfter(T_NEEDLE_OUT[1]),
    born: useAfter(T_BORN[1]),
    big: useAfter(T_GROW[1]),
  };
  return (
    <group>
      <Fade k={ratK}>
        <group position={RAT_AT} scale={0.75} rotation={[0, -0.45, 0]}>
          <Pick id="rat">
            <Rodent color={RAT_COLOR} tail={1.2} />
          </Pick>
        </group>
      </Fade>
      <Fade k={dnaK}>
        <group position={[0, DNA_Y, 0]}>
          <Pick id="dna">
            <mesh geometry={strands.left}>
              <meshStandardMaterial color={DNA_COLOR} roughness={0.5} emissive="#5a1048" transparent />
            </mesh>
            <mesh geometry={strands.right}>
              <meshStandardMaterial color={DNA_COLOR} roughness={0.5} emissive="#5a1048" transparent />
            </mesh>
          </Pick>
        </group>
        <Scissors />
      </Fade>
      {/* the gene: its middle at the group's place */}
      <group ref={gene} visible={false}>
        <Pick id="ghgene">
          <mesh geometry={strands.gene} position={[-(GENE_X[0] + GENE_X[1]) / 2, 0, 0]}>
            <meshStandardMaterial color={GENE_COLOR} roughness={0.4} emissive="#5a4a00" />
          </mesh>
        </Pick>
      </group>
      <Fade k={eggK}>
        <Egg />
        <HoldingPipette />
      </Fade>
      <group ref={needle} visible={false}>
        <Pick id="pipette">
          <Needle />
        </Pick>
      </group>
      <Fade k={bornK}>
        <group position={MOUSE_AT} scale={0.55} rotation={[0, -0.35, 0]}>
          <Pick id="mouse">
            <Rodent color={MOUSE_COLOR} />
          </Pick>
        </group>
        <group ref={giant} position={GIANT_AT} scale={0.55} rotation={[0, -0.35, 0]}>
          <Pick id="giant">
            <Rodent color={MOUSE_COLOR} />
          </Pick>
        </group>
      </Fade>
      <Label id="rat" at={[RAT_AT[0] - 0.5, RAT_AT[1] + 1.6, 0]} visible={named.rat && !named.born} />
      <Label id="ghgene" at={[(GENE_X[0] + GENE_X[1]) / 2, DNA_Y + 0.8, 0]} visible={named.gene && !named.cut} />
      <Label id="restriction" at={[GENE_X[0], DNA_Y - 1.4, 0]} visible={named.cut && !named.egg} />
      <Label id="egg" at={[EGG_AT[0] - 1, EGG_AT[1] + EGG_R + 0.2, 0]} visible={named.egg && !named.gone} />
      <Label id="pipette" at={[5.5, EGG_AT[1] + 0.8, 0]} visible={named.egg && !named.gone} />
      <Label id="mouse" at={[MOUSE_AT[0] + 0.6, MOUSE_AT[1] + 1.4, MOUSE_AT[2]]} visible={named.born} />
      <Label id="giant" at={[GIANT_AT[0] + 1, GIANT_AT[1] + 2.6, GIANT_AT[2]]} visible={named.big} />
    </group>
  );
}

/** where the injection needle's tip is at time t (out at the right, into the egg, out again) */
function needleTip(t: number, out: THREE.Vector3) {
  const k = ramp(t, T_NEEDLE_IN[0], T_NEEDLE_IN[1]) * (1 - ramp(t, T_NEEDLE_OUT[0], T_NEEDLE_OUT[1]));
  return out.set(lerp(EGG_AT[0] + 7, PRONUC[0] + 0.15, k), lerp(EGG_AT[1] + 0.6, PRONUC[1], k), 0);
}

/** the injection pipette: a fine glass needle, its tip at the origin, going off to the right */
function Needle() {
  return (
    <group>
      <mesh position={[3.2, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.32, 0.03, 6.4, 20, 1, true]} />
        <meshStandardMaterial color={GLASS} roughness={0.15} transparent opacity={0.45} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh position={[8, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.32, 0.32, 3.2, 20, 1, true]} />
        <meshStandardMaterial color={GLASS} roughness={0.15} transparent opacity={0.45} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
    </group>
  );
}

/** the pipette holding the egg, on its left */
function HoldingPipette() {
  return (
    <mesh position={[EGG_AT[0] - EGG_R - 2.4, EGG_AT[1], 0]} rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[0.75, 0.75, 4.8, 24, 1, true]} />
      <meshStandardMaterial color={GLASS} roughness={0.15} transparent opacity={0.4} side={THREE.DoubleSide} depthWrite={false} />
    </mesh>
  );
}

/** the fertilised egg: its envelope, two nuclei (one from the egg, one from the sperm) */
function Egg() {
  return (
    <group position={EGG_AT}>
      <Pick id="egg" rim={0.6}>
        <mesh>
          <sphereGeometry args={[EGG_R, 40, 28]} />
          <meshStandardMaterial color={EGG_COLOR} roughness={0.4} transparent opacity={0.28} depthWrite={false} />
        </mesh>
        <mesh>
          <torusGeometry args={[EGG_R + 0.25, 0.12, 10, 64]} />
          <meshStandardMaterial color={EGG_COLOR} roughness={0.4} transparent opacity={0.6} />
        </mesh>
      </Pick>
      {[
        [-0.8, 0.4, -0.2],
        [PRONUC[0] - EGG_AT[0], PRONUC[1] - EGG_AT[1], PRONUC[2]],
      ].map((p, i) => (
        <mesh key={i} position={p as Vec3}>
          <sphereGeometry args={[0.62, 24, 16]} />
          <meshStandardMaterial color="#bf5af2" roughness={0.5} transparent opacity={0.8} emissive="#2a0e40" />
        </mesh>
      ))}
    </group>
  );
}

/** the enzymes that cut the gene out: two small blades closing at each end of it */
function Scissors() {
  const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame(() => {
    const t = clock.get().t;
    const k = ramp(t, T_CUT[0] - 0.8, T_CUT[0]) * (1 - ramp(t, T_CUT[1], T_CUT[1] + 0.8));
    const close = ramp(t, T_CUT[0], T_CUT[0] + 0.6);
    refs.current.forEach((g, i) => {
      if (!g) return;
      g.visible = k > 0.01;
      g.scale.setScalar(Math.max(k, 0.001));
      g.rotation.z = (i % 2 ? -1 : 1) * (0.6 - 0.55 * close);
    });
  });
  return (
    <Pick id="restriction">
      {[GENE_X[0], GENE_X[1]].flatMap((x, j) =>
        [0, 1].map((i) => (
          <group key={`${j}${i}`} ref={(g) => void (refs.current[j * 2 + i] = g)} position={[x, DNA_Y - 0.9, 0]} visible={false}>
            <mesh position={[0, 0.5, 0]}>
              <coneGeometry args={[0.16, 1.1, 12]} />
              <meshStandardMaterial color="#5ee0c0" roughness={0.4} emissive="#0b3a33" />
            </mesh>
          </group>
        )),
      )}
    </Pick>
  );
}
