"use client";
// Structure and function of proteins — the chain (units: Å): hemoglobin's β chain, 146 amino acids. Primary structure:
// beads in a row with their names (the sequence), from the –NH₂ end to the –COOH end; secondary: its α helices coil
// (hydrogen bonds between turns); tertiary: the helices fold into a ball held by bonds between particular amino acids
// (ionic bonds between an acidic and a basic one, hydrogen bonds, the non-polar ones inside), a pocket for the heme.
// Denaturation: heated, the bonds of the fold break (ionic, then hydrogen), the helices unwind, the chain comes apart
// into a loose coil and the heme falls out: no more oxygen carried; the sequence is still the same.

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import * as THREE from "three";
import { clock, useAfter } from "../../core/clock";
import type { Vec3 } from "../../core/lesson";
import { ramp } from "../../core/math";
import { view } from "../../core/view";
import { Instances, MovingLabel, Pen, textMaterial, TextPool, Texts } from "../../view3d/inst";
import { Label } from "../../view3d/Label";
import { Pick } from "../../view3d/Pick";
import { coil, hemePocket, primary, secondary, tertiary } from "./fold";
import { AA1, BETA, BETA_HELICES, helixOf, KIND_COLOR, kindOf } from "./seq";
import {
  denatureAt,
  hbondLeftAt,
  hemeOutAt,
  ionicLeftAt,
  namesBackAt,
  PHASES,
  shapeAt,
  T_BONDS,
  T_HEME_OUT,
  T_IONIC_BREAK,
  T_SECONDARY,
  T_TERTIARY,
  T_UNFOLD,
  temperatureAt,
} from "./timing";

export const HELIX_COLOR = "#ff9f0a";
export const LOOP_COLOR = "#a1a1a6";
export const HEME_COLOR = "#ff3b30";
export const IONIC_COLOR = "#ffd60a";

const N = BETA.length;
const v3 = (p: Vec3) => new THREE.Vector3(...p);
const P1 = primary(N).map(v3);
const P2 = secondary(N, BETA_HELICES).map(v3);
const P3 = tertiary(N, BETA_HELICES).map(v3);
const P4 = coil(N).map(v3);
const POCKET = v3(hemePocket(BETA_HELICES));
const DENATURE = PHASES.find((p) => p.id === "denature")!;
const NAMES = [...BETA].map((c) => AA1[c]);
const COLORS = NAMES.map((a) => KIND_COLOR[kindOf(a)]);
const HELIX = NAMES.map((_, i) => helixOf(BETA_HELICES, i));

/** ionic bonds of the folded chain: an acidic and a basic amino acid close to each other (not neighbours) */
const IONIC: [number, number][] = (() => {
  const out: [number, number][] = [];
  for (let i = 0; i < N; i++)
    for (let j = i + 5; j < N; j++) {
      const ki = kindOf(NAMES[i]);
      const kj = kindOf(NAMES[j]);
      if (((ki === "acidic" && kj === "basic") || (ki === "basic" && kj === "acidic")) && P3[i].distanceTo(P3[j]) < 9) out.push([i, j]);
    }
  return out.slice(0, 10);
})();

/** where amino acid i is at shape f (0 primary … 1 secondary … 2 tertiary … 3 denatured) */
function at(i: number, f: number, out: THREE.Vector3) {
  if (f <= 1) return out.lerpVectors(P1[i], P2[i], f);
  if (f <= 2) return out.lerpVectors(P2[i], P3[i], f - 1);
  return out.lerpVectors(P3[i], P4[i], f - 2);
}

const beads = new Pen(null);
const backbone = new Pen(null);
const hbonds = new Pen(null);
const ionic = new Pen(null);
const names = new Texts();
const A = new THREE.Vector3();
const B = new THREE.Vector3();

/** the fold now, as a store value (re-renders only when it crosses a level) */
const useFolded = () =>
  useSyncExternalStore(
    clock.subscribe,
    () => {
      const f = shapeAt(clock.get().t);
      return f > 1.5 && f < 2.5;
    },
    () => true,
  );

export function ChainScene() {
  const folded = useFolded();
  // the camera comes closer once the chain is folded (and back for the long primary structure)
  useEffect(() => {
    // only while the chain is the level shown (not as it is left for another level)
    if (view.get().level === "chain") view.frame(folded ? 0.62 : 1);
  }, [folded]);
  useFrame(({ camera }) => {
    const t = clock.get().t;
    const f = shapeAt(t);
    // denatured: the bonds gone, the names back (the sequence has not changed)
    const back = namesBackAt(t);
    const hLeft = hbondLeftAt(t);
    // beads: big with their names in the primary structure, small once coiled and folded
    const beadR = 1.5 - 0.8 * Math.min(f, 1) + 0.6 * back;
    const tube = 0.35 + 0.55 * Math.min(f, 1) - 0.4 * ramp(f, 2, 3);
    const named = Math.max(1 - ramp(f, 0.1, 0.4), back);
    names.toward.copy(camera.position).normalize();
    for (let i = 0; i < N; i++) {
      at(i, f, A);
      beads.ball(A, beadR, COLORS[i]);
      if (named > 0.02) names.put(NAMES[i], A, 1.5 * named, "#ffffff", 1.6);
      if (i > 0) {
        at(i - 1, f, B);
        const inHelix = HELIX[i] >= 0 && HELIX[i] === HELIX[i - 1];
        backbone.stick(B, A, tube, inHelix && f > 0.3 && f < 2.4 && hLeft > 0.3 ? HELIX_COLOR : LOOP_COLOR);
      }
      // the helices' hydrogen bonds: from each amino acid to the one four further on, in the same helix
      const h = HELIX[i];
      if (h >= 0 && i + 4 < N && HELIX[i + 4] === h && f > 0.7 && hLeft > 0.01) {
        at(i + 4, f, B);
        hbonds.stick(A, B, 0.12 * ramp(f, 0.7, 1) * hLeft, "#f2f2f7");
      }
    }
    // the ionic bonds holding the fold
    const k = ramp(t, T_BONDS[0], T_BONDS[1]) * ramp(f, 1.8, 2) * ionicLeftAt(t);
    if (k > 0.01) for (const [i, j] of IONIC) ionic.stick(at(i, f, A), at(j, f, B), 0.3 * k, IONIC_COLOR);
    beads.done();
    backbone.done();
    hbonds.done();
    ionic.done();
    names.done();
  });
  return (
    <group>
      <Pick id="aminoacid">
        <Instances kind="ball" max={N} pen={beads} emissive={0.2} />
      </Pick>
      <Pick id="polypeptide">
        <Instances kind="stick" max={N} pen={backbone} emissive={0.2} />
      </Pick>
      <Pick id="hbond">
        <Instances kind="stick" max={N} pen={hbonds} emissive={0.5} />
      </Pick>
      <Pick id="ionic">
        <Instances kind="stick" max={IONIC.length} pen={ionic} emissive={0.4} />
      </Pick>
      <TextPool max={N} pool={names} />
      <Heme />
      <Thermometer />
      <ChainLabels />
    </group>
  );
}

/** the heme in its pocket, once the chain is folded */
function Heme() {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    const t = clock.get().t;
    // in its pocket once folded; heated, it falls out of the opened pocket and away
    const out = hemeOutAt(t);
    const k = ramp(shapeAt(t), 1.7, 2) * (1 - ramp(out, 0.6, 1));
    g.visible = k > 0.01;
    g.scale.setScalar(Math.max(k, 0.001));
    g.position.copy(POCKET).addScaledVector(POCKET.clone().normalize(), 30 * out);
    g.position.y -= 12 * out * out;
  });
  return (
    <group ref={ref} position={POCKET} visible={false}>
      <Pick id="heme">
        <mesh rotation={[Math.PI / 2, 0, 0.4]}>
          <cylinderGeometry args={[3.2, 3.2, 0.7, 6]} />
          <meshStandardMaterial color={HEME_COLOR} roughness={0.4} emissive="#4a0a08" />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.9, 16, 12]} />
          <meshStandardMaterial color="#ff9f0a" roughness={0.3} emissive="#4a2a00" />
        </mesh>
      </Pick>
    </group>
  );
}

function ChainLabels() {
  const second = useAfter(T_SECONDARY[1]);
  const third = useAfter(T_TERTIARY[1]);
  const bonds = useAfter(T_BONDS[1]);
  const folding = useAfter(T_TERTIARY[0]);
  const before = !useAfter(T_SECONDARY[0] - 15);
  // during the denaturation: the ionic bonds broken, the heme gone, the chain open
  const inFrom = useAfter(DENATURE.start);
  const inTo = useAfter(DENATURE.end);
  const inPhase = inFrom && !inTo;
  const ionicGone = useAfter(T_IONIC_BREAK[1]) && inPhase;
  const hemeGone = useAfter(T_HEME_OUT[0]) && inPhase;
  const open = useAfter(T_UNFOLD[1]) && inPhase;
  const fold = (second && !folding) || before;
  // the first helix's middle, an ionic bond's middle
  const helixMid = Math.round((BETA_HELICES[4][0] + BETA_HELICES[4][1]) / 2);
  return (
    <group>
      <MovingLabel id="nterm" where={(t, out) => at(0, shapeAt(t), out)} />
      <MovingLabel id="cterm" where={(t, out) => at(N - 1, shapeAt(t), out)} />
      <MovingLabel id="helix" visible={fold} where={(t, out) => at(helixMid, shapeAt(t), out)} />
      <MovingLabel id="hbond" visible={fold} where={(t, out) => at(helixMid + 2, shapeAt(t), out).add(new THREE.Vector3(0, -1.5, 0))} />
      {IONIC.length > 0 && (
        <MovingLabel id="ionic" visible={(bonds || before) && !ionicGone} where={(t, out) => at(IONIC[0][0], shapeAt(t), out).lerp(at(IONIC[0][1], shapeAt(t), B), 0.5)} />
      )}
      <Label id="heme" at={[POCKET.x, POCKET.y + 3.2, POCKET.z]} visible={(third || before) && !hemeGone} />
      <MovingLabel id="denatured" visible={open} where={(t, out) => at(Math.round(N / 2), shapeAt(t), out)} />
    </group>
  );
}

const tempSnap = () => Math.round(temperatureAt(clock.get().t));
const heatSnap = () => denatureAt(clock.get().t) > 0 || temperatureAt(clock.get().t) > 37.5;
/** a thermometer at the side while the chain is heated, its column and its reading */
function Thermometer() {
  const temp = useSyncExternalStore(clock.subscribe, tempSnap, () => 37);
  const on = useSyncExternalStore(clock.subscribe, heatSnap, () => false);
  const word = useMemo(() => textMaterial(`${temp} °C`, temp > 60 ? "#ff453a" : "#ffd60a", 64), [temp]);
  if (!on) return null;
  const h = 26 * ((temp - 20) / 60);
  return (
    <group position={[-44, -14, 0]}>
      <Pick id="heat">
        <mesh position={[0, 14, 0]}>
          <capsuleGeometry args={[1.6, 28, 8, 20]} />
          <meshStandardMaterial color="#e5e5ea" transparent opacity={0.18} depthWrite={false} />
        </mesh>
        <mesh position={[0, 0, 0]}>
          <sphereGeometry args={[2.4, 24, 16]} />
          <meshStandardMaterial color="#ff453a" emissive="#ff453a" emissiveIntensity={0.5} />
        </mesh>
        <mesh position={[0, h / 2, 0]}>
          <cylinderGeometry args={[0.8, 0.8, Math.max(h, 0.1), 16]} />
          <meshStandardMaterial color="#ff453a" emissive="#ff453a" emissiveIntensity={0.5} />
        </mesh>
      </Pick>
      <sprite position={[0, 34, 0]} material={word} scale={[6 * (word.userData.aspect as number), 6, 1]} renderOrder={6} />
    </group>
  );
}
