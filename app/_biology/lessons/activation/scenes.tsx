"use client";
// Amino-acid activation, levels 1 and 2. The cytoplasm: several activating enzymes, each with its own amino acid and the
// tRNA of that amino acid (an enzyme for each amino acid). The enzyme: the one for methionine, close up.

import * as THREE from "three";
import type { Vec3 } from "../../core/lesson";
import { Station, StationLabels } from "./station";

/** the enzymes in the cytoplasm: where they are, their amino acid and its tRNA (by a codon), a little out of step */
export const STATIONS: { at: Vec3; turn: number; aa: "Met" | "Val" | "His" | "Leu"; codon: string; lag: number }[] = [
  { at: [-12, 4, 2], turn: 0.1, aa: "Met", codon: "AUG", lag: 0 },
  { at: [12, 9, -8], turn: -0.4, aa: "Val", codon: "GUG", lag: 1.4 },
  { at: [-2, -11, -4], turn: 0.5, aa: "His", codon: "CAU", lag: 2.8 },
  { at: [21, -8, 0], turn: -0.2, aa: "Leu", codon: "CUG", lag: 4.2 },
];
export const STATION_SCALE = 0.42;
const FRAME0 = new THREE.Matrix4().compose(
  new THREE.Vector3(...STATIONS[0].at),
  new THREE.Quaternion().setFromEuler(new THREE.Euler(0, STATIONS[0].turn, 0)),
  new THREE.Vector3(STATION_SCALE, STATION_SCALE, STATION_SCALE),
);
/** the first enzyme's seed (as Station makes it) */
const SEED0 = STATIONS[0].lag * 3.7 + STATIONS[0].aa.length;

export function CytoplasmScene() {
  return (
    <group>
      {STATIONS.map((s) => (
        <group key={s.aa} position={s.at} rotation={[0, s.turn, 0]} scale={STATION_SCALE}>
          <Station aa={s.aa} codon={s.codon} lag={s.lag} />
        </group>
      ))}
      <StationLabels lag={STATIONS[0].lag} seed={SEED0} detail={false} frame={FRAME0} />
    </group>
  );
}

export function EnzymeScene() {
  return <Station aa="Met" codon="AUG" detail labels />;
}
