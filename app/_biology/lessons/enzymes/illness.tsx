"use client";
// The enzymes lesson — the illnesses (a diagram): what happens when one enzyme is missing. In the small intestine,
// lactase cuts lactose (milk's sugar) into glucose and galactose, which pass into the blood; without it, lactose goes
// on to the colon where bacteria ferment it (gas, pain). In the liver, glycogen is cut into glucose-6-phosphate and
// glucose-6-phosphatase takes the phosphate off so glucose can leave for the blood between meals; without it,
// glucose-6-phosphate piles up in the cell and the blood sugar falls.

import { useFrame } from "@react-three/fiber";
import { useMemo, useSyncExternalStore } from "react";
import * as THREE from "three";
import { clock } from "../../core/clock";
import type { Tx, Vec3 } from "../../core/lesson";
import { lerp, ramp } from "../../core/math";
import { tx, useLang } from "../../i18n";
import { Instances, MovingLabel, Pen, textMaterial } from "../../view3d/inst";
import { Pick } from "../../view3d/Pick";
import { ENZYME_COLOR, GALACTOSE_COLOR, GLUCOSE_COLOR, HEX, PHOSPHATE_COLOR, Rings } from "./sugars";
import { liverAt, span } from "./timing";

export const WALL_COLOR = "#ff8a9a";
export const BLOOD_COLOR = "#c0303a";
export const CELL_COLOR = "#a8783c";

const ROW = { A: 9, S: -9 } as const;
const X0 = -32;
const X1 = 26;
const LACTASES = [-16, -4, 8, 20];
const T0 = span("lactase").start;
const L0 = span("g6p").start;

const glu = new Pen(null);
const gal = new Pen(null);
const links = new Pen(null);
const lac = new Pen(null);
const g6pase = new Pen(null);
const phos = new Pen(null);
const bact = new Pen(null);
const gas = new Pen(null);
const glyco = new Pen(null);
const V = new THREE.Vector3();
const W2 = new THREE.Vector3();

/** a lactose: glucose and galactose joined */
function lactose(x: number, y: number, s: number) {
  glu.ball(V.set(x - 1.05 * s, y, 0), 1.05 * s, GLUCOSE_COLOR);
  gal.ball(W2.set(x + 1.05 * s, y, 0), 1.05 * s, GALACTOSE_COLOR);
  links.stick(V, W2, 0.18 * s, "#e5e5ea");
}

/** the intestine: lactose molecules carried along; cut by lactase and taken into the blood (healthy), or on to the colon */
function drawIntestine(t: number, k: number) {
  for (const who of ["A", "S"] as const) {
    const y = ROW[who];
    if (who === "A") for (const ex of LACTASES) lac.ball(V.set(ex, y - 1.2, 0.6), 1.25 * k, ENZYME_COLOR);
    for (let i = 0; i < 8; i++) {
      const u = (((4.2 * (t - T0) + i * 7.4) % 62) + 62) % 62;
      const x = X0 + u;
      const bob = Math.sin(t * 1.3 + i * 1.7) * 0.8;
      if (who === "A") {
        const ex = LACTASES[i % 4];
        if (x < ex - 1.5) {
          lactose(x, y + 1.6 + bob, k);
          continue;
        }
        // cut, then the two sugars taken down through the wall into the blood
        const p = (x - ex + 1.5) / 7;
        if (p > 1.3) continue;
        const down = ramp(p, 0.15, 1);
        const s = k * (1 - ramp(p, 1, 1.3));
        glu.ball(V.set(ex - 1.3 - 0.4 * down, lerp(y + 1.6, y - 6, down), 0), 1.05 * s, GLUCOSE_COLOR);
        gal.ball(V.set(ex + 1.3 + 0.4 * down, lerp(y + 1.6, y - 6, down * 0.95), 0), 1.05 * s, GALACTOSE_COLOR);
      } else {
        // not cut: on to the colon at the end, where bacteria use it
        if (x > X1 - 2) continue;
        lactose(x, y + 1.6 + bob, k);
      }
    }
  }
  // the colon's bacteria and their gas (no lactase)
  for (let i = 0; i < 6; i++) {
    const bx = X1 + 1.5 + (i % 3) * 2;
    const by = ROW.S + 0.5 + Math.floor(i / 3) * 2.2;
    bact.stick(V.set(bx - 0.7, by - 0.3, 0), W2.set(bx + 0.7, by + 0.3, 0), 0.5 * k, "#8e8cff");
  }
  for (let i = 0; i < 8; i++) {
    const u = (t * 0.5 + i * 0.13) % 1;
    gas.ball(V.set(X1 + 1 + (i % 4) * 1.6 + Math.sin(i * 3 + t) * 0.4, ROW.S + 1 + u * 7, 0.5), 0.45 * k * (1 - u * 0.5), "#e5f2ff");
  }
}

/** glycogen in a liver cell: a branched cluster of glucose */
const GLYCOGEN: Vec3[] = (() => {
  const out: Vec3[] = [];
  const branch = (x: number, y: number, a: number, n: number, depth: number) => {
    for (let i = 0; i < n; i++) {
      x += Math.cos(a) * 2.1;
      y += Math.sin(a) * 2.1;
      out.push([x, y, 0]);
      if (depth > 0 && i === 1) branch(x, y, a + 1.1, n - 1, depth - 1);
      if (depth > 0 && i === 2) branch(x, y, a - 1.1, n - 2, depth - 1);
    }
  };
  branch(-4, 0, 0.1, 4, 2);
  branch(-4, 0, Math.PI - 0.2, 3, 1);
  return out;
})();
const CELL_X = -8;
const G6PASE_X = 9;
const MEMBRANE_X = 12;

function drawLiver(t: number, k: number) {
  for (const who of ["A", "S"] as const) {
    const y = ROW[who];
    for (const p of GLYCOGEN) glyco.ball(V.set(CELL_X - 6 + p[0] * 0.62, y + p[1] * 0.62, 0), 0.75 * k, GLUCOSE_COLOR);
    if (who === "A") {
      g6pase.ball(V.set(G6PASE_X, y + 1.8, 0.6), 1.25 * k, ENZYME_COLOR);
      // glucose-6-phosphate cut off the glycogen, its phosphate taken off, glucose out into the blood
      for (let i = 0; i < 6; i++) {
        const u = (((t - L0) * 0.3 + i / 6) % 1 + 1) % 1;
        const go = ramp(u, 0, 0.55);
        const x = lerp(CELL_X - 2, G6PASE_X - 1, go);
        const yy = y + Math.sin(i * 2.3) * 2.5 * (1 - go) + 1.8 * go;
        const out = ramp(u, 0.65, 1);
        const gx = lerp(x, MEMBRANE_X + 9, out);
        glu.ball(V.set(gx, yy - out * 1.5 * Math.sin(i), 0), 1.0 * k, GLUCOSE_COLOR);
        const pk = 1 - ramp(u, 0.55, 0.7);
        if (pk > 0.02) phos.ball(V.set(x + 1.2, yy + 0.9 + (1 - pk) * 2, 0.3), 0.55 * k * pk, PHOSPHATE_COLOR);
      }
    } else {
      // no glucose-6-phosphatase: glucose-6-phosphate piles up in the cell
      const n = Math.min(14, Math.floor((t - L0) * 1.3) + 2);
      for (let j = 0; j < n; j++) {
        const x = MEMBRANE_X - 3 - (j % 5) * 2.4;
        const yy = y - 2.5 + Math.floor(j / 5) * 2.4;
        glu.ball(V.set(x, yy, 0), 1.0 * k, GLUCOSE_COLOR);
        phos.ball(V.set(x + 1.1, yy + 0.9, 0.3), 0.55 * k, PHOSPHATE_COLOR);
      }
    }
  }
}

export function IllnessScene() {
  useFrame(() => {
    const t = clock.get().t;
    const lk = liverAt(t);
    if (lk < 0.99) drawIntestine(t, 1 - lk);
    if (lk > 0.01) drawLiver(t, lk);
    for (const p of [glu, gal, links, lac, g6pase, phos, bact, gas, glyco]) p.done();
  });
  return (
    <group>
      <Pick id="glucose">
        <Rings geometry={HEX} max={60} pen={glu} />
      </Pick>
      <Pick id="galactose">
        <Rings geometry={HEX} max={20} pen={gal} />
      </Pick>
      <Pick id="lactose">
        <Instances kind="stick" max={20} pen={links} emissive={0.2} />
      </Pick>
      <Pick id="lactase">
        <Instances kind="ball" max={8} pen={lac} emissive={0.35} />
      </Pick>
      <Pick id="g6pase">
        <Instances kind="ball" max={4} pen={g6pase} emissive={0.35} />
      </Pick>
      <Pick id="g6p">
        <Instances kind="ball" max={20} pen={phos} emissive={0.3} />
      </Pick>
      <Pick id="bacteria">
        <Instances kind="stick" max={6} pen={bact} emissive={0.25} />
        <Instances kind="ball" max={8} pen={gas} emissive={0.3} opacity={0.6} />
      </Pick>
      <Pick id="glycogen">
        <Rings geometry={HEX} max={GLYCOGEN.length * 2} pen={glyco} emissive={0.12} />
      </Pick>
      <Places />
      <IllnessWords />
      <IllnessLabels />
    </group>
  );
}

const liverSnap = () => liverAt(clock.get().t) > 0.5;
const useLiver = () => useSyncExternalStore(clock.subscribe, liverSnap, () => false);

/** the intestine's wall and the blood under it; the liver cell and the blood beside it */
function Places() {
  const liver = useLiver();
  const cellEdges = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(34, 10, 4)), []);
  return (
    <group>
      {(["A", "S"] as const).map((who) => (
        <group key={who} position={[0, ROW[who], 0]}>
          {!liver ? (
            <>
              <Pick id="intestine">
                <mesh position={[(X0 + X1) / 2 + 2, -2.6, -0.5]}>
                  <boxGeometry args={[X1 - X0 + 6, 1.4, 3]} />
                  <meshStandardMaterial color={WALL_COLOR} roughness={0.6} emissive={WALL_COLOR} emissiveIntensity={0.15} />
                </mesh>
              </Pick>
              <Pick id="blood">
                <mesh position={[(X0 + X1) / 2 + 2, -6.2, -0.8]}>
                  <boxGeometry args={[X1 - X0 + 6, 1.6, 2]} />
                  <meshStandardMaterial color={BLOOD_COLOR} transparent opacity={0.55} emissive={BLOOD_COLOR} emissiveIntensity={0.2} />
                </mesh>
              </Pick>
            </>
          ) : (
            <>
              <Pick id="livercell" rim={0.5}>
                <lineSegments geometry={cellEdges} position={[CELL_X + 3, 0, 0]}>
                  <lineBasicMaterial color={CELL_COLOR} />
                </lineSegments>
                <mesh position={[CELL_X + 3, 0, -2]}>
                  <planeGeometry args={[34, 10]} />
                  <meshStandardMaterial color={CELL_COLOR} transparent opacity={0.16} depthWrite={false} />
                </mesh>
              </Pick>
              <Pick id="blood">
                <mesh position={[MEMBRANE_X + 9, 0, -1]}>
                  <boxGeometry args={[14, 10, 1]} />
                  <meshStandardMaterial color={BLOOD_COLOR} transparent opacity={0.35} emissive={BLOOD_COLOR} emissiveIntensity={0.2} />
                </mesh>
              </Pick>
            </>
          )}
        </group>
      ))}
    </group>
  );
}

const WORDS: Record<string, Tx> = {
  healthy: { en: "Healthy person", fr: "Personne saine", ar: "شخص سليم" },
  noLactase: { en: "No lactase (lactose intolerance)", fr: "Sans lactase (intolérance au lactose)", ar: "غياب اللاكتاز (عدم تحمل اللاكتوز)" },
  noG6p: { en: "No glucose-6-phosphatase", fr: "Sans glucose-6-phosphatase", ar: "غياب الغلوكوز-6-فوسفاتاز" },
  colon: { en: "to the colon", fr: "vers le côlon", ar: "نحو القولون" },
  normal: { en: "Blood sugar normal", fr: "Glycémie normale", ar: "نسبة السكر في الدم عادية" },
  low: { en: "Blood sugar low", fr: "Glycémie basse", ar: "نسبة السكر في الدم منخفضة" },
};

function Word({ at, text, color, h }: { at: Vec3; text: string; color: string; h: number }) {
  const m = useMemo(() => textMaterial(text, color, 56), [text, color]);
  return <sprite position={at} material={m} scale={[h * (m.userData.aspect as number), h, 1]} renderOrder={6} />;
}

function IllnessWords() {
  const lang = useLang();
  const liver = useLiver();
  return (
    <group>
      <Word at={[X0 + 8, ROW.A + 6.8, 0]} text={tx(WORDS.healthy, lang)} color="#30d158" h={1.7} />
      <Word at={[X0 + 12, ROW.S + 6.8, 0]} text={tx(liver ? WORDS.noG6p : WORDS.noLactase, lang)} color="#ff9f0a" h={1.7} />
      {!liver && <Word at={[X1 + 4.5, ROW.S - 4.6, 1]} text={tx(WORDS.colon, lang)} color="#a1a1a6" h={1.1} />}
      {liver && <Word at={[MEMBRANE_X + 9, ROW.A - 6.4, 0]} text={tx(WORDS.normal, lang)} color="#30d158" h={1.2} />}
      {liver && <Word at={[MEMBRANE_X + 9, ROW.S - 6.4, 0]} text={tx(WORDS.low, lang)} color="#ff453a" h={1.2} />}
    </group>
  );
}

function IllnessLabels() {
  const liver = useLiver();
  return (
    <group>
      <MovingLabel id="lactase" visible={!liver} where={(_t, out) => out.set(LACTASES[1], ROW.A - 0.2, 0.6)} />
      <MovingLabel id="lactose" visible={!liver} where={(t, out) => out.set(X0 + 4 + ((t * 4.2) % 8), ROW.S + 2.8, 0)} />
      <MovingLabel id="bacteria" visible={!liver} where={(_t, out) => out.set(X1 + 3.5, ROW.S + 3.8, 0)} />
      <MovingLabel id="intestine" visible={!liver} where={(_t, out) => out.set(X0 + 2, ROW.A - 2, 0)} />
      <MovingLabel id="glycogen" visible={liver} where={(_t, out) => out.set(CELL_X - 6, ROW.A + 3.2, 0)} />
      <MovingLabel id="g6pase" visible={liver} where={(_t, out) => out.set(G6PASE_X, ROW.A + 3.2, 0.6)} />
      <MovingLabel id="g6p" visible={liver} where={(_t, out) => out.set(MEMBRANE_X - 5, ROW.S + 3.4, 0)} />
      <MovingLabel id="blood" where={(_t, out) => (liver ? out.set(MEMBRANE_X + 13, ROW.A + 4, 0) : out.set(X1 - 4, ROW.A - 6.2, 0))} />
    </group>
  );
}
