"use client";
// What the 3D pieces share: what a piece shows besides its shape (Look3D), the materials (clear glass catching the light at
// its edges, as in the studio photo the look comes from; metal, plastic, rubber…), and the thin outline of a selected solid.

import { Outlines } from "@react-three/drei";
import * as THREE from "three";

export const ACCENT = "#0a84ff";

/** what a piece shows besides its shape */
export interface Look3D {
  selected: boolean;
  /** a stand's or a clamp's side */
  dir: 1 | -1;
  /** the liquid in it (mm from its bottom) and its colour; a lower layer under it */
  /** the liquid in it (its level, mm from its bottom: the meniscus's bottom), its colour, how cloudy it is (0–0.9); `from`:
   *  where it starts (a tube upside down: under the gas at its closed end); `flat`: no meniscus */
  liquid?: { level: number; color: string; cloud?: number; from?: number; flat?: boolean };
  under?: { level: number; color: string; cloud?: number };
  /** a shaken emulsion not settled yet (share, 0–1) */
  emulsion?: number;
  /** what was just poured in and is not mixed in yet: its colour and its share */
  plume?: { color: string; share: number };
  /** the solids on its floor: their colour, grams, whether a precipitate, whether dissolving */
  solids?: { color: string; g: number; ppt: boolean; dissolving?: boolean }[];
  /** a stopper: the inner radius of the neck it is in, mm */
  neckR?: number;
  /** the burner's flame coloured by the ions held in it (a flame test); a wire loop's sample glowing in a flame */
  flameTint?: string;
  loopTint?: string;
  /** a liquid warmed (0 to 1) or cooled (−1 to 0) by what reacted in it */
  warmth?: number;
  /** a data logger taking readings over time */
  recording?: boolean;
  /** tipped over a target to pour from it */
  tilted?: boolean;
  /** the wash bottle being squeezed */
  squeezed?: boolean;
  /** a precipitate forming: its colour, and the how-manieth time (a new one lets its flakes fall again) */
  forming?: { color: string; n: number };
  /** the radius a clamp grips, mm */
  gripR?: number;
  /** a burette's stopcock open */
  open?: boolean;
  /** a magnetic stirrer on, or a stir bar in a liquid standing on one that is on */
  on?: boolean;
  stirBar?: boolean;
  /** a bottle's label lines, and the colour of what it holds */
  label?: string[];
  stock?: string;
  /** an instrument's screen */
  screen?: string[];
  /** a thermometer's reading, °C */
  T?: number;
  /** the gas syringe: the gas it holds, mL */
  syringeML?: number;
  /** a strip of pH paper: the colour it took */
  paper?: string;
  /** a meter's, the supply's, the pressure sensor's or the balance's reading */
  display?: string;
  /** an electrode: what has deposited on it (g by metal) */
  coat?: Record<string, number>;
  /** a splint: burning, glowing, out */
  splint?: "lit" | "glowing" | "out";
  /** the burner: its air hole open (a blue flame) */
  air?: boolean;
}

/** Clear glass as in the photo the lab's look comes from: clear in the middle, its walls catching the light at their edges as
 *  thick clear glass does (more opaque and whiter where it is seen at a grazing angle), bright reflections of the studio's
 *  tall lights. `rim`: the colour its edges take (a selected piece: blue edges, still clear). */
export function clearGlass(color: string, opacity: number, rim = "vec3(0.96, 0.98, 0.97)", rimK = 0.45): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({
    color,
    transparent: true,
    opacity,
    roughness: 0.02,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    specularIntensity: 1,
    envMapIntensity: 2.4,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <dithering_fragment>",
      `float fres = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.4);
      gl_FragColor.a = clamp(gl_FragColor.a + fres * 0.62, 0.0, 1.0);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, ${rim}, fres * ${rimK});
      #include <dithering_fragment>`,
    );
  };
  m.customProgramCacheKey = () => `clear-${rim}-${rimK}`;
  return m;
}

export const GLASS = clearGlass("#eef6f4", 0.06);
export const GLASS_PICKED = clearGlass("#e4efff", 0.08, "vec3(0.45, 0.68, 1.0)", 0.8);
/** a condenser's cooling jacket (water in it): a faint blue */
export const JACKET = clearGlass("#d7ecff", 0.12);
/** the clear plastic of a water trough or an ice bath */
export const CLEAR_PLASTIC = clearGlass("#eaf3fb", 0.1);
/** a pH probe's thin glass bulb */
export const BULB_GLASS = clearGlass("#e8f1ff", 0.16);

/** Low quality (a weak graphics card): the glass without its clear coat (a second reflection over the whole of it, the most
 *  costly part of drawing it); its edges still catch the light */
export function glassFor(quality: "high" | "low") {
  for (const m of [GLASS, GLASS_PICKED, JACKET, CLEAR_PLASTIC, BULB_GLASS]) {
    const k = quality === "low" ? 0 : 1;
    if (m.clearcoat === k) continue;
    m.clearcoat = k;
    m.needsUpdate = true;
  }
}
export const METAL = new THREE.MeshStandardMaterial({ color: "#c7cad1", roughness: 0.32, metalness: 0.55 });
export const DARK = new THREE.MeshStandardMaterial({ color: "#3b3f47", roughness: 0.6, metalness: 0.25 });
export const PLASTIC = new THREE.MeshStandardMaterial({ color: "#f4f4f6", roughness: 0.45 });
export const BLACK = new THREE.MeshStandardMaterial({ color: "#232529", roughness: 0.5 });
export const CORK = new THREE.MeshStandardMaterial({ color: "#c79a6b", roughness: 0.9 });
export const PTFE = new THREE.MeshStandardMaterial({ color: "#e9eef7", roughness: 0.35 });
export const PTFE_KEY = new THREE.MeshStandardMaterial({ color: "#3a7bd5", roughness: 0.4 });

/** a solid piece selected: a thin outline round it */
export const Picked = ({ on }: { on: boolean }) => (on ? <Outlines thickness={1.6} screenspace color={ACCENT} /> : null);
