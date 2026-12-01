"use client";
// The structural unity of DNA — level 1, cells (a diagram: an animal cell, a plant cell, a bacterium side by side, each in
// the light microscope's look). The Feulgen reaction colours their genetic material red-violet (the nucleus's chromatin,
// the bacterium's chromosome); then ADNase comes in and takes it apart: nothing is coloured any more, so what was
// coloured is DNA.

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three-stdlib";
import { clock, useAfter } from "../../core/clock";
import type { Tx, Vec3 } from "../../core/lesson";
import { ramp, rng, wobble } from "../../core/math";
import { tx, useLang } from "../../i18n";
import { eachRole } from "../../view3d/cut";
import { blobGeometry, tubeGeometry, walk } from "../../view3d/geometry";
import { textMaterial } from "../../view3d/inst";
import { Label } from "../../view3d/Label";
import { C, dotTexture } from "../../view3d/materials";
import { Pick } from "../../view3d/Pick";
import { Glow } from "../proteins/parts";
import { stainedAt, T_ADNASE_EAT, T_ADNASE_IN } from "./timing";

export const FEULGEN = "#d63384";
export const UNSTAINED = "#6e6e78";
export const ADNASE_COLOR = "#5ee0c0";

export const ANIMAL_AT: Vec3 = [-15, 0, 0];
export const PLANT_AT: Vec3 = [0, 0, 0];
export const BACT_AT: Vec3 = [14, 0, 0];
/** where the DNA of each cell is (the ADNase goes there) */
const NUC_A: Vec3 = [ANIMAL_AT[0] + 0.4, 0.3, 0];
const NUC_P: Vec3 = [PLANT_AT[0] + 3.0, 1.0, 0.8];
const DNA_TARGETS: Vec3[] = [NUC_A, NUC_P, BACT_AT];

const TITLES: { at: Vec3; text: Tx }[] = [
  { at: [ANIMAL_AT[0], -6.6, 0], text: { en: "Animal cell", fr: "Cellule animale", ar: "خلية حيوانية" } },
  { at: [PLANT_AT[0], -6.6, 0], text: { en: "Plant cell", fr: "Cellule végétale", ar: "خلية نباتية" } },
  { at: [BACT_AT[0], -6.6, 0], text: { en: "Bacterium", fr: "Bactérie", ar: "بكتيريا" } },
];

const GREY = new THREE.Color(UNSTAINED);
const MAGENTA = new THREE.Color(FEULGEN);
const COL = new THREE.Color();

export function CellsScene() {
  const root = useRef<THREE.Group>(null);
  // the genetic material: grey, red-violet once stained, grey again once ADNase has taken its DNA apart
  useFrame(() => {
    const k = stainedAt(clock.get().t);
    COL.copy(GREY).lerp(MAGENTA, k);
    eachRole(root.current, "dna", (m) => {
      m.color.copy(COL);
      if ("emissive" in m) m.emissive.copy(COL).multiplyScalar(0.25 + 0.35 * k);
    });
  });
  return (
    <group ref={root}>
      <AnimalCell />
      <PlantCell />
      <Bacterium />
      <Adnase />
      {TITLES.map((t, i) => (
        <Title key={i} at={t.at} text={t.text} />
      ))}
      <Labels />
    </group>
  );
}

/** chromatin threads in a nucleus (radius r) */
function Chromatin({ r, seed }: { r: number; seed: number }) {
  const fibres = useMemo(
    () => Array.from({ length: 6 }, (_, i) => tubeGeometry(`dnaCellsChrom${seed}|${i}`, walk(900 + seed * 10 + i, [0, 0, 0], 26, r * 0.13, r * 0.8), r * 0.035, 6, 4)),
    [r, seed],
  );
  return (
    <group>
      {fibres.map((g, i) => (
        <mesh key={i} geometry={g} userData={{ role: "dna" }}>
          <meshStandardMaterial color={UNSTAINED} roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

function AnimalCell() {
  const body = useMemo(() => blobGeometry(5, 0.3, 21, 4), []);
  const nuc = useMemo(() => new THREE.SphereGeometry(1.9, 40, 28), []);
  return (
    <group position={ANIMAL_AT}>
      <Pick id="membrane" rim={0.45}>
        <Glow geometry={body} color={C.membrane} power={2.6} strength={0.9} base={0.03} />
      </Pick>
      <group position={[NUC_A[0] - ANIMAL_AT[0], NUC_A[1], NUC_A[2]]}>
        <Pick id="nucleus" rim={0.5}>
          <Glow geometry={nuc} color={C.nucleus} power={2} strength={0.8} base={0.04} />
        </Pick>
        <Pick id="dna">
          <Chromatin r={1.8} seed={1} />
        </Pick>
      </group>
    </group>
  );
}

function PlantCell() {
  const wall = useMemo(() => new RoundedBoxGeometry(11, 7, 6.4, 3, 0.9), []);
  const vac = useMemo(() => new THREE.SphereGeometry(1, 40, 28), []);
  const nuc = useMemo(() => new THREE.SphereGeometry(1.5, 40, 28), []);
  const chloros = useMemo(() => {
    const r = rng(17);
    return Array.from({ length: 14 }, (_, i): Vec3 => {
      const a = (i / 14) * Math.PI * 2;
      return [Math.cos(a) * 4.3 + (r() - 0.5) * 0.4, Math.sin(a) * 2.6 + (r() - 0.5) * 0.3, (r() - 0.5) * 3.6];
    });
  }, []);
  return (
    <group position={PLANT_AT}>
      <Pick id="wall" rim={0.5}>
        <Glow geometry={wall} color="#a8f0a0" power={2.2} strength={0.85} base={0.03} />
      </Pick>
      <mesh geometry={vac} position={[-1.2, -0.2, -0.2]} scale={[3, 2.3, 2.2]}>
        <meshBasicMaterial color="#cfe0ff" transparent opacity={0.06} depthWrite={false} />
      </mesh>
      {chloros.map((p, i) => (
        <mesh key={i} position={p} scale={[0.45, 0.2, 0.3]}>
          <sphereGeometry args={[1, 16, 10]} />
          <meshStandardMaterial color="#30d158" roughness={0.5} emissive="#0b4a1a" />
        </mesh>
      ))}
      <group position={[NUC_P[0] - PLANT_AT[0], NUC_P[1], NUC_P[2]]}>
        <Pick id="nucleus" rim={0.5}>
          <Glow geometry={nuc} color={C.nucleus} power={2} strength={0.8} base={0.04} />
        </Pick>
        <Pick id="dna">
          <Chromatin r={1.4} seed={2} />
        </Pick>
      </group>
    </group>
  );
}

function Bacterium() {
  const rod = useMemo(() => {
    const g = new THREE.CapsuleGeometry(1.15, 3.6, 12, 32);
    g.rotateZ(Math.PI / 2);
    return g;
  }, []);
  const tangle = useMemo(() => {
    const pts: Vec3[] = [];
    for (let i = 0; i <= 120; i++) {
      const u = (i / 120) * Math.PI * 2;
      pts.push([1.6 * Math.cos(u) + 0.35 * Math.sin(5 * u), 0.45 * Math.sin(3 * u), 0.5 * Math.sin(u) + 0.25 * Math.cos(7 * u)]);
    }
    return tubeGeometry("dnaCellsNucleoid", pts, 0.06, 6, 5);
  }, []);
  return (
    <group position={BACT_AT}>
      <Pick id="bacterium" rim={0.5}>
        <Glow geometry={rod} color="#8e8cff" power={2.2} strength={0.9} base={0.04} />
      </Pick>
      <Pick id="ringdna">
        <mesh geometry={tangle} userData={{ role: "dna" }}>
          <meshStandardMaterial color={UNSTAINED} roughness={0.5} />
        </mesh>
      </Pick>
    </group>
  );
}

const ENZ = 60;

/** ADNase molecules coming in from above and gathering on the DNA of each cell */
function Adnase() {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(ENZ * 3), 3));
    return g;
  }, []);
  const seeds = useMemo(() => {
    const r = rng(33);
    return Array.from({ length: ENZ }, (_, i) => ({ cell: i % 3, from: [(r() - 0.5) * 12, 9 + r() * 4, (r() - 0.5) * 6] as Vec3, off: [(r() - 0.5) * 2.4, (r() - 0.5) * 2.2, (r() - 0.5) * 2] as Vec3, lag: r() * 1.6, s: r() * 10 }));
  }, []);
  const tex = useMemo(() => dotTexture(), []);
  const ref = useRef<THREE.Points>(null);
  useFrame(() => {
    const pts = ref.current;
    if (!pts) return;
    const t = clock.get().t;
    const shown = ramp(t, T_ADNASE_IN[0], T_ADNASE_IN[0] + 0.8) * (1 - ramp(t, T_ADNASE_EAT[1] + 2, T_ADNASE_EAT[1] + 3.5));
    pts.visible = shown > 0.01;
    (pts.material as THREE.PointsMaterial).opacity = shown;
    const pos = pts.geometry.attributes.position as THREE.BufferAttribute;
    seeds.forEach((e, i) => {
      const target = DNA_TARGETS[e.cell];
      const k = ramp(t, T_ADNASE_IN[0] + e.lag, T_ADNASE_IN[1] + e.lag);
      const fx = target[0] + e.from[0] * 0.4;
      pos.setXYZ(
        i,
        fx + (target[0] + e.off[0] - fx) * k + 0.15 * wobble(t, e.s),
        e.from[1] + (target[1] + e.off[1] - e.from[1]) * k + 0.15 * wobble(t, e.s + 2),
        e.from[2] + (target[2] + e.off[2] - e.from[2]) * k,
      );
    });
    pos.needsUpdate = true;
  });
  return (
    <Pick id="adnase">
      <points ref={ref} geometry={geo} frustumCulled={false} visible={false}>
        <pointsMaterial map={tex} color={ADNASE_COLOR} size={0.95} sizeAttenuation transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </points>
    </Pick>
  );
}

function Title({ at, text }: { at: Vec3; text: Tx }) {
  const lang = useLang();
  const m = useMemo(() => textMaterial(tx(text, lang), "#f5f5f7", 56), [text, lang]);
  const h = 1.05;
  return <sprite position={at} material={m} scale={[h * (m.userData.aspect as number), h, 1]} renderOrder={6} />;
}

function Labels() {
  const stained = useAfter(6);
  const enzymes = useAfter(T_ADNASE_IN[0] + 2);
  const gone = useAfter(T_ADNASE_EAT[1] + 3);
  return (
    <group>
      <Label id="membrane" at={[ANIMAL_AT[0] - 2.4, 4.3, 0]} />
      <Label id="nucleus" at={[NUC_P[0], NUC_P[1] + 1.5, NUC_P[2]]} />
      <Label id="dna" at={[NUC_A[0] + 0.3, NUC_A[1] + 0.6, 0.4]} visible={stained} />
      <Label id="wall" at={[PLANT_AT[0] - 3.2, 3.5, 0]} />
      <Label id="bacterium" at={[BACT_AT[0] + 1.2, 1.15, 0]} />
      <Label id="ringdna" at={[BACT_AT[0] - 0.8, 0.3, 0.3]} visible={stained} />
      <Label id="adnase" at={[NUC_P[0] + 1.6, NUC_P[1] - 1.4, NUC_P[2]]} visible={enzymes && !gone} />
    </group>
  );
}
