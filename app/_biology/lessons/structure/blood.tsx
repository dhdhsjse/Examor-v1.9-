"use client";
// Structure and function of proteins — sickle cell, the blood (units: µm). Two small vessels (capillaries) with a narrow
// place. A healthy person's red cells (biconcave discs, supple) fold and get through. A sick person's red cells, full of
// hemoglobin S fibres once they have given up their oxygen, are bent into stiff sickles: they jam at the narrow place
// and block the vessel; behind it the tissues get no oxygen (pain, damage), and sickled cells are destroyed (anaemia).

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { clock, useAfter } from "../../core/clock";
import type { Tx, Vec3 } from "../../core/lesson";
import { ramp } from "../../core/math";
import { tx, useLang } from "../../i18n";
import { MovingLabel, textMaterial } from "../../view3d/inst";
import { Pick } from "../../view3d/Pick";
import { PHASES, T_SICKLE } from "./timing";

export const RBC_COLOR = "#e0303a";
export const VESSEL_COLOR = "#ff8a8a";

const STEP = PHASES.find((p) => p.id === "sickle")!.steps!.find((s) => s.id === "sicklecell")!;
const T0 = STEP.start;
const ROW_Y = { A: 9, S: -9 } as const;
const LEN = 84;
const NARROW_X = 14;
const R_VESSEL = 4.4;
const SPEED = 5.5;
const N = 9;
const GAP = 9.5;
/** where the jam starts (just before the narrow place) and the room each stuck cell takes */
const JAM_X = NARROW_X - 4.5;
const JAM_GAP = 6.2;

/** the vessel's radius along it (narrower at NARROW_X) */
const radiusAt = (x: number) => R_VESSEL - 1.9 * Math.exp(-(((x - NARROW_X) / 3.2) ** 2));

/** a red cell: a biconcave disc (thickness after Evans and Fung), its axis along y */
export function discGeometry() {
  const R = 3.75;
  const pts: THREE.Vector2[] = [];
  const half = (r: number) => {
    const q = Math.min(1, r / R);
    return (0.5 * Math.sqrt(Math.max(0, 1 - q * q)) * (0.81 + 7.83 * q * q - 4.39 * q ** 4)) / 1.0;
  };
  for (let i = 0; i <= 24; i++) {
    const r = (i / 24) * R;
    pts.push(new THREE.Vector2(r, half(r) * 0.55 + 0.02));
  }
  for (let i = 24; i >= 0; i--) {
    const r = (i / 24) * R;
    pts.push(new THREE.Vector2(r, -half(r) * 0.55 - 0.02));
  }
  return new THREE.LatheGeometry(pts, 40);
}

/** a sickled red cell: a stiff crescent with pointed ends */
export function sickleGeometry() {
  const s = new THREE.Shape();
  const a0 = (200 * Math.PI) / 180;
  const a1 = (340 * Math.PI) / 180;
  s.moveTo(4.2 * Math.cos(a0), 4.2 * Math.sin(a0));
  s.absarc(0, 0, 4.2, a0, a1, false);
  s.absarc(0, 4.7, 7.3, (-57.2 * Math.PI) / 180, (-122.8 * Math.PI) / 180, true);
  const g = new THREE.ExtrudeGeometry(s, { depth: 1.2, bevelEnabled: true, bevelThickness: 0.4, bevelSize: 0.35, bevelSegments: 3, curveSegments: 24 });
  g.translate(0, 2.4, -0.6);
  return g;
}

/** where cell i of a row is at time t; sick: jammed once sickled */
function cellX(i: number, t: number, sick: boolean): number {
  const free = -LEN / 2 + 6 - i * GAP + SPEED * (t - T0);
  if (!sick) return ((((free + LEN / 2) % (LEN + 10)) + LEN + 10) % (LEN + 10)) - LEN / 2;
  const sickled = ramp(t, T_SICKLE[0], T_SICKLE[1]) > 0.5;
  return sickled ? Math.min(free, JAM_X - i * JAM_GAP) : free;
}

export function BloodScene() {
  const disc = useMemo(() => discGeometry(), []);
  const sickle = useMemo(() => sickleGeometry(), []);
  const vessel = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 120; i++) {
      const x = -LEN / 2 + (i / 120) * LEN;
      pts.push(new THREE.Vector2(radiusAt(x), x));
    }
    const g = new THREE.LatheGeometry(pts, 40);
    g.rotateZ(-Math.PI / 2);
    return g;
  }, []);
  const discs = useRef<(THREE.Mesh | null)[]>([]);
  const sickles = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => {
    const t = clock.get().t;
    const k = ramp(t, T_SICKLE[0], T_SICKLE[1]);
    for (const who of ["A", "S"] as const) {
      for (let i = 0; i < N; i++) {
        const sick = who === "S";
        const x = cellX(i, t, sick);
        const inside = x > -LEN / 2 + 2 && x < LEN / 2 - 2;
        // a healthy cell folds to get through the narrow place
        const squeeze = radiusAt(x) / R_VESSEL;
        const d = discs.current[(sick ? N : 0) + i];
        if (d) {
          const shown = sick ? 1 - k : 1;
          d.visible = inside && shown > 0.02;
          d.position.set(x, ROW_Y[who] + Math.sin(i * 2.1 + t) * 0.4 * (1 - k * (sick ? 1 : 0)), 0);
          // the disc's axis turned along the vessel: its radius (local x and z) narrows in the narrow place
          d.scale.set(shown * squeeze, shown, shown * squeeze);
          d.rotation.set(0, 0, Math.PI / 2 + Math.sin(i * 1.7) * 0.25);
        }
        const c = sickles.current[i];
        if (c && sick) {
          c.visible = inside && k > 0.02;
          c.position.set(x, ROW_Y.S - 0.3, 0);
          c.scale.setScalar(Math.max(k, 0.001) * 0.85);
          c.rotation.set(0.25 * Math.sin(i), 0.4 * Math.cos(i * 1.3), Math.sin(i * 2.3) * 0.5);
        }
      }
    }
  });
  return (
    <group>
      {(["A", "S"] as const).map((who) => (
        <Pick key={who} id="capillary" rim={0.5}>
          <mesh geometry={vessel} position={[0, ROW_Y[who], 0]}>
            <meshStandardMaterial color={VESSEL_COLOR} transparent opacity={0.16} depthWrite={false} side={THREE.DoubleSide} emissive={VESSEL_COLOR} emissiveIntensity={0.1} />
          </mesh>
        </Pick>
      ))}
      <Pick id="rbc">
        {Array.from({ length: N * 2 }, (_, k) => (
          <mesh key={k} ref={(m) => void (discs.current[k] = m)} geometry={disc} visible={false}>
            <meshStandardMaterial color={RBC_COLOR} roughness={0.45} emissive="#5a0a0e" />
          </mesh>
        ))}
      </Pick>
      <Pick id="sicklecell">
        {Array.from({ length: N }, (_, k) => (
          <mesh key={k} ref={(m) => void (sickles.current[k] = m)} geometry={sickle} visible={false}>
            <meshStandardMaterial color="#b8323a" roughness={0.5} emissive="#3a0608" />
          </mesh>
        ))}
      </Pick>
      <Titles />
      <BloodLabels />
    </group>
  );
}

const W: Record<string, Tx> = {
  a: { en: "Healthy person", fr: "Personne saine", ar: "شخص سليم" },
  s: { en: "Sick person", fr: "Personne malade", ar: "شخص مريض" },
};

function Word({ at, text, color, h }: { at: Vec3; text: string; color: string; h: number }) {
  const m = useMemo(() => textMaterial(text, color, 56), [text, color]);
  return <sprite position={at} material={m} scale={[h * (m.userData.aspect as number), h, 1]} renderOrder={6} />;
}

function Titles() {
  const lang = useLang();
  return (
    <group>
      <Word at={[-LEN / 2 + 8, ROW_Y.A + 7, 0]} text={tx(W.a, lang)} color="#30d158" h={2.2} />
      <Word at={[-LEN / 2 + 8, ROW_Y.S + 7, 0]} text={tx(W.s, lang)} color="#ff9f0a" h={2.2} />
    </group>
  );
}

function BloodLabels() {
  const sickled = useAfter(T_SICKLE[1]);
  const jammed = useAfter(T_SICKLE[1] + 2);
  return (
    <group>
      <MovingLabel id="capillary" where={(_t, out) => out.set(LEN / 2 - 10, ROW_Y.A + R_VESSEL, 0)} />
      <MovingLabel id="rbc" where={(t, out) => out.set(cellX(1, t, false), ROW_Y.A + 3.2, 0)} />
      <MovingLabel id="sicklecell" visible={sickled} where={(t, out) => out.set(cellX(2, t, true), ROW_Y.S + 3.2, 0)} />
      <MovingLabel id="blockage" visible={jammed} where={(_t, out) => out.set(NARROW_X, ROW_Y.S - R_VESSEL - 0.5, 0)} />
    </group>
  );
}
