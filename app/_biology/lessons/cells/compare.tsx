"use client";
// The cell, structural unit — the comparison (opened by a button): the animal cell, the plant cell and the bacterium side
// by side, each cut away through its own centre, drawn at about the same size (a diagram: their real sizes are in their
// titles). A row of the comparison table lights that part in every cell that has it.

import { useMemo } from "react";
import * as THREE from "three";
import type { Tx, Vec3 } from "../../core/lesson";
import { tx, useLang } from "../../i18n";
import { CutOrigin } from "../../view3d/cut";
import { textMaterial } from "../../view3d/inst";
import { AnimalCell } from "./animal";
import { BacteriumCell } from "./bacterium";
import { PlantCell } from "./plant";

/** along a line across the view (the camera looks in from the cut side) */
const ACROSS = new THREE.Vector3(1, 0, -1).normalize();

const CELLS: { at: number; scale: number; title: Tx; Cell: () => React.ReactNode }[] = [
  { at: -17, scale: 0.5, title: { en: "Animal cell · ≈ 20 µm", fr: "Cellule animale · ≈ 20 µm", ar: "خلية حيوانية · ⁦≈ 20 µm⁩" }, Cell: AnimalCell },
  { at: 0, scale: 0.46, title: { en: "Plant cell · ≈ 50 µm", fr: "Cellule végétale · ≈ 50 µm", ar: "خلية نباتية · ⁦≈ 50 µm⁩" }, Cell: PlantCell },
  { at: 17, scale: 0.55, title: { en: "Bacterium · ≈ 3 µm", fr: "Bactérie · ≈ 3 µm", ar: "بكتيريا · ⁦≈ 3 µm⁩" }, Cell: BacteriumCell },
];

export const COMPARE_AT: Vec3[] = CELLS.map((c) => [ACROSS.x * c.at, 0, ACROSS.z * c.at]);

export function CompareScene() {
  return (
    <group>
      {CELLS.map((c, i) => (
        <CutOrigin.Provider key={i} value={COMPARE_AT[i]}>
          <group position={COMPARE_AT[i]} scale={c.scale}>
            <c.Cell />
          </group>
          <Title at={[COMPARE_AT[i][0], -6.6, COMPARE_AT[i][2]]} text={c.title} />
        </CutOrigin.Provider>
      ))}
    </group>
  );
}

function Title({ at, text }: { at: Vec3; text: Tx }) {
  const lang = useLang();
  const m = useMemo(() => textMaterial(tx(text, lang), "#f5f5f7", 56), [text, lang]);
  const h = 1.15;
  return <sprite position={at} material={m} scale={[h * (m.userData.aspect as number), h, 1]} renderOrder={6} />;
}
