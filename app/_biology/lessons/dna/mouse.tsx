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
export const RAT_COLOR = "#9c8a76";
export const MOUSE_COLOR = "#d8d8dc";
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

/** a rodent, stylised: body, head and snout, ears, eye, feet, tail (about 6 units long at size 1) */
export function Rodent({ color, ear = "#f2b8c6", tail = 1 }: { color: string; ear?: string; tail?: number }) {
  const tailGeo = useMemo(() => {
    const pts: Vec3[] = [];
    for (let i = 0; i <= 12; i++) {
      const s = i / 12;
      pts.push([-2.1 - s * 3.6 * tail, -0.3 + 0.6 * Math.sin(s * 3) - s * 0.6, 0.4 * Math.sin(s * 5)]);
    }
    return tubeGeometry(`rodentTail${tail}`, pts, 0.09, 6, 4);
  }, [tail]);
  const fur = <meshStandardMaterial color={color} roughness={0.8} />;
  return (
    <group>
      <mesh scale={[2.3, 1.35, 1.25]}>
        <sphereGeometry args={[1, 32, 20]} />
        {fur}
      </mesh>
      <mesh position={[2.3, 0.45, 0]} scale={[1.05, 0.85, 0.85]}>
        <sphereGeometry args={[1, 28, 18]} />
        {fur}
      </mesh>
      <mesh position={[3.35, 0.25, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <coneGeometry args={[0.45, 0.9, 20]} />
        {fur}
      </mesh>
      <mesh position={[3.8, 0.22, 0]}>
        <sphereGeometry args={[0.13, 12, 8]} />
        <meshStandardMaterial color="#ff8fa3" roughness={0.5} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[2.0, 1.3, s * 0.55]} rotation={[s * 0.3, 0, 0.2]}>
            <cylinderGeometry args={[0.45, 0.45, 0.08, 20]} />
            <meshStandardMaterial color={ear} roughness={0.6} />
          </mesh>
          <mesh position={[2.85, 0.75, s * 0.48]}>
            <sphereGeometry args={[0.12, 12, 8]} />
            <meshStandardMaterial color="#111114" roughness={0.3} />
          </mesh>
          {[-1.2, 1.1].map((x) => (
            <mesh key={x} position={[x, -1.25, s * 0.7]} scale={[0.45, 0.18, 0.25]}>
              <sphereGeometry args={[1, 12, 8]} />
              <meshStandardMaterial color={ear} roughness={0.6} />
            </mesh>
          ))}
        </group>
      ))}
      <mesh geometry={tailGeo}>
        <meshStandardMaterial color={ear} roughness={0.6} />
      </mesh>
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
        <group position={RAT_AT} scale={0.75}>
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
