"use client";
// The enzymes lesson — showing an enzyme at work (units: cm). Two Petri dishes of starch agar: half grains of
// germinating wheat in one, half grains killed by boiling in the other (the control). After 48 h, iodine is poured on:
// starch turns blue-violet with iodine, so the agar is blue everywhere, except in a clear halo round each living seed,
// where the seed's amylase has broken the starch down into sugars. No halo round the boiled seeds: heat destroyed the
// enzyme.

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, useSyncExternalStore } from "react";
import * as THREE from "three";
import { clock, useAfter } from "../../core/clock";
import type { Tx, Vec3 } from "../../core/lesson";
import { ramp } from "../../core/math";
import { tx, useLang } from "../../i18n";
import { Label } from "../../view3d/Label";
import { Pick } from "../../view3d/Pick";
import { textMaterial } from "../../view3d/inst";
import { hoursAt, span, T_GROW, T_IODINE } from "./timing";

export const AGAR_COLOR = "#efe6c8";
export const IODINE_BLUE = "#2f2f8f";
export const HALO_COLOR = "#d9b45a";
export const SEED_COLOR = "#d9a55a";
export const BOILED_COLOR = "#9c7a4a";

const DISH_R = 4.5;
const DISHES = { live: -6, boiled: 6 } as const;
const SEEDS: Vec3[] = [0, 1, 2, 3].map((k) => [2.2 * Math.cos(Math.PI / 4 + (k * Math.PI) / 2), 0, 2.2 * Math.sin(Math.PI / 4 + (k * Math.PI) / 2)]);
const PLACED = span("agar").start + 0.4;

const AGAR = new THREE.Color(AGAR_COLOR);
const BLUE = new THREE.Color(IODINE_BLUE);

export function SeedsScene() {
  const agar = useRef<THREE.MeshStandardMaterial[]>([]);
  const halos = useRef<(THREE.Mesh | null)[]>([]);
  const roots = useRef<(THREE.Mesh | null)[]>([]);
  const seeds = useRef<(THREE.Group | null)[]>([]);
  useFrame(() => {
    const t = clock.get().t;
    const iod = ramp(t, T_IODINE[0], T_IODINE[1]);
    for (const m of agar.current) if (m) m.color.copy(AGAR).lerp(BLUE, iod);
    for (const h of halos.current) if (h) {
      h.visible = iod > 0.02;
      (h.material as THREE.MeshStandardMaterial).opacity = 0.95 * iod;
    }
    // the seeds laid down, the roots growing over the 48 hours (the living ones only)
    const down = ramp(t, PLACED, PLACED + 1);
    const grow = ramp(t, T_GROW[0], T_GROW[1]);
    seeds.current.forEach((g) => {
      if (!g) return;
      g.visible = t > PLACED - 0.2;
      g.position.y = 0.26 + (1 - down) * 2.5;
    });
    roots.current.forEach((r) => {
      if (!r) return;
      r.visible = grow > 0.02;
      r.scale.set(1, Math.max(grow, 0.01), 1);
    });
  });
  return (
    <group>
      {(Object.keys(DISHES) as (keyof typeof DISHES)[]).map((which, d) => (
        <group key={which} position={[DISHES[which], 0, 0]}>
          <Pick id="dish" rim={0.6}>
            <mesh position={[0, 0.35, 0]}>
              <cylinderGeometry args={[DISH_R, DISH_R, 0.9, 64, 1, true]} />
              <meshStandardMaterial color="#dfeefa" transparent opacity={0.22} side={THREE.DoubleSide} depthWrite={false} />
            </mesh>
          </Pick>
          <Pick id="agar">
            <mesh position={[0, 0.2, 0]}>
              <cylinderGeometry args={[DISH_R - 0.1, DISH_R - 0.1, 0.4, 64]} />
              <meshStandardMaterial ref={(m) => void (m && (agar.current[d] = m))} color={AGAR_COLOR} roughness={0.5} />
            </mesh>
          </Pick>
          {SEEDS.map((p, k) => (
            <group key={k}>
              {which === "live" && (
                <Pick id="halo">
                  <mesh ref={(m) => void (halos.current[k] = m)} position={[p[0], 0.41, p[2]]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
                    <circleGeometry args={[1.15, 40]} />
                    <meshStandardMaterial color={HALO_COLOR} transparent opacity={0} depthWrite={false} />
                  </mesh>
                </Pick>
              )}
              <group ref={(g) => void (seeds.current[d * 4 + k] = g)} position={[p[0], 0.26, p[2]]} rotation={[0, (k * Math.PI) / 2 + 0.4, 0]} visible={false}>
                <Pick id={which === "live" ? "seeds" : "boiled"}>
                  <mesh scale={[0.55, 0.22, 0.3]}>
                    <sphereGeometry args={[1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
                    <meshStandardMaterial color={which === "live" ? SEED_COLOR : BOILED_COLOR} roughness={0.6} />
                  </mesh>
                </Pick>
                {which === "live" && (
                  <mesh ref={(m) => void (roots.current[k] = m)} position={[0.5, 0.05, 0]} rotation={[0, 0, Math.PI / 2]} visible={false}>
                    {/* a little root growing out: scaled along its length from its base */}
                    <cylinderGeometry args={[0.05, 0.07, 0.9, 8]} />
                    <meshStandardMaterial color="#f2f2f7" />
                  </mesh>
                )}
              </group>
            </group>
          ))}
        </group>
      ))}
      <Dropper />
      <SeedWords />
      <SeedLabels />
    </group>
  );
}

/** the dropper of iodine over each dish in turn */
function Dropper() {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    const t = clock.get().t;
    const grp = g.current;
    if (!grp) return;
    grp.visible = t > T_IODINE[0] - 0.6 && t < T_IODINE[1] + 0.4;
    const k = ramp(t, T_IODINE[0], T_IODINE[1]);
    grp.position.set(k < 0.5 ? DISHES.live : DISHES.boiled, 3.2, 0);
  });
  return (
    <group ref={g} visible={false}>
      <Pick id="iodine">
        <mesh position={[0, 0.9, 0]}>
          <cylinderGeometry args={[0.35, 0.35, 1.8, 16]} />
          <meshStandardMaterial color="#5a3a1a" />
        </mesh>
        <mesh position={[0, -0.4, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.25, 0.9, 16, 1, true]} />
          <meshStandardMaterial color="#e5e5ea" transparent opacity={0.6} side={THREE.DoubleSide} />
        </mesh>
      </Pick>
    </group>
  );
}

const W: Record<string, Tx> = {
  live: { en: "Germinating seeds", fr: "Graines en germination", ar: "بذور في حالة إنتاش" },
  boiled: { en: "Boiled seeds (control)", fr: "Graines bouillies (témoin)", ar: "بذور مغلية (شاهد)" },
};

function Word({ at, text, color, h }: { at: Vec3; text: string; color: string; h: number }) {
  const m = useMemo(() => textMaterial(text, color, 56), [text, color]);
  return <sprite position={at} material={m} scale={[h * (m.userData.aspect as number), h, 1]} renderOrder={6} />;
}

const hoursSnap = () => hoursAt(clock.get().t);
function SeedWords() {
  const lang = useLang();
  const hours = useSyncExternalStore(clock.subscribe, hoursSnap, () => 0);
  return (
    <group>
      <Word at={[DISHES.live, 0.6, DISH_R + 1.3]} text={tx(W.live, lang)} color="#30d158" h={0.6} />
      <Word at={[DISHES.boiled, 0.6, DISH_R + 1.3]} text={tx(W.boiled, lang)} color="#ff9f0a" h={0.6} />
      <Word at={[0, 1.2, -DISH_R - 0.6]} text={`${hours} h`} color="#f5f5f7" h={0.9} />
    </group>
  );
}

function SeedLabels() {
  const poured = useAfter(T_IODINE[1]);
  return (
    <group>
      <Label id="agar" at={[DISHES.boiled - 2.6, 0.4, -2.4]} />
      <Label id="seeds" at={[DISHES.live + SEEDS[1][0], 0.5, SEEDS[1][2]]} />
      <Label id="boiled" at={[DISHES.boiled + SEEDS[1][0], 0.5, SEEDS[1][2]]} />
      <Label id="halo" at={[DISHES.live + SEEDS[0][0] + 0.9, 0.42, SEEDS[0][2] + 0.6]} visible={poured} />
    </group>
  );
}
