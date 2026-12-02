"use client";
// The enzymes lesson — the oxygen-probe bench (ExAO, a diagram): a reaction vessel of buffer with glucose oxidase on a
// magnetic stirrer, the O₂ probe dipped in, syringes of glucose and fructose above, and the computer drawing the O₂
// curve as it is measured (the run time-lapsed). The lesson plays the course's experiments; the bench's window runs
// the user's own.

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { clock } from "../../core/clock";
import type { Tx, Vec3 } from "../../core/lesson";
import { ramp } from "../../core/math";
import { tx, useLang } from "../../i18n";
import { MovingLabel, TextPool, Texts } from "../../view3d/inst";
import { Label } from "../../view3d/Label";
import { Pick } from "../../view3d/Pick";
import { drawO2 } from "./chart";
import { INJECT_AT, o2At } from "./exao";
import { benchAt } from "./exaoState";
import { FRUCTOSE_COLOR, GLUCOSE_COLOR } from "./sugars";

const VESSEL: Vec3 = [-6, 0, 0];
const BASE_H = 1.6;
const LAPTOP: Vec3 = [8, 0, 0];

let screen: { cv: HTMLCanvasElement; tex: THREE.CanvasTexture } | null = null;
/** the computer's screen: a canvas drawn on, as a texture (one for the lab) */
function getScreen() {
  if (!screen) {
    const cv = document.createElement("canvas");
    cv.width = 960;
    cv.height = 600;
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    screen = { cv, tex };
  }
  return screen;
}

const SUB: Record<"glucose" | "fructose", Tx> = {
  glucose: { en: "glucose", fr: "glucose", ar: "غلوكوز" },
  fructose: { en: "fructose", fr: "fructose", ar: "فركتوز" },
};

const readout = new Texts();

export function ExaoScene() {
  const lang = useLang();
  const langRef = useRef(lang);
  useEffect(() => {
    langRef.current = lang;
  }, [lang]);
  const bar = useRef<THREE.Mesh>(null);
  const syringes = useRef<(THREE.Group | null)[]>([]);
  const drops = useRef<(THREE.Mesh | null)[]>([]);
  const last = useRef("");
  useFrame(({ camera }) => {
    const t = clock.get().t;
    const b = benchAt(t);
    const main = b.runs[0];
    // the stirrer turning
    if (bar.current) bar.current.rotation.y = t * 9;
    // the screen, drawn again when the run moves on
    const key = `${JSON.stringify(b.runs.map((r) => [r.enzyme, r.substrate, r.dose, r.doses, r.pH, r.temp]))}|${b.control ? 1 : 0}|${Math.round(b.runT * 2)}|${langRef.current}`;
    if (key !== last.current) {
      last.current = key;
      const s = getScreen();
      drawO2(s.cv.getContext("2d")!, s.cv.width, s.cv.height, b.runs, b.control, b.runT, "screen", tx(SUB[main.substrate], langRef.current));
      s.tex.needsUpdate = true;
    }
    // the syringe of the substrate pushes at each injection, a drop falls
    (["glucose", "fructose"] as const).forEach((sub, i) => {
      const g = syringes.current[i];
      const d = drops.current[i];
      const used = main.substrate === sub;
      let push = 0;
      let fall = -1;
      for (let k = 0; k < main.doses; k++) {
        const at = INJECT_AT[k];
        if (used && b.runT > at - 8 && b.runT < at + 6) {
          push = ramp(b.runT, at - 8, at);
          fall = ramp(b.runT, at - 1, at + 4);
        }
      }
      if (g) g.children[1].position.y = 2.2 - 1.4 * push;
      if (d) {
        d.visible = fall > 0 && fall < 1;
        d.position.set(VESSEL[0] + (i ? 1.2 : -0.6), 10.5 - 6.5 * fall, 0.3);
      }
    });
    // the probe's reading
    readout.toward.copy(camera.position).normalize();
    const o2 = o2At(main, b.runT);
    readout.put(`O₂ ${o2.toFixed(1)} mg/L`, new THREE.Vector3(VESSEL[0] - 3.6, 14.6, 0.6), 0.9, "#64d2ff", 0.4);
    // a series: the range it goes through
    const final = b.runs[b.runs.length - 1];
    const phText = b.runs.length > 1 && final.pH !== main.pH ? `pH ${main.pH}–${final.pH}` : `pH ${main.pH.toFixed(1)}`;
    const tText = b.runs.length > 1 && final.temp !== main.temp ? `${main.temp}–${final.temp} °C` : `${Math.round(main.temp)} °C`;
    readout.put(`${phText} · ${tText}`, new THREE.Vector3(VESSEL[0], 0.8, 4.2), 0.75, "#f5f5f7", 0.4);
    readout.done();
  });
  const cable = useMemo(() => {
    const a = new THREE.Vector3(VESSEL[0] - 1.6, 13.4, 0.6);
    // over the back of the vessel, down behind it, along the bench to the computer's side
    const b = new THREE.Vector3(LAPTOP[0] - 6.4, 0.4, 2.5);
    return new THREE.TubeGeometry(new THREE.CubicBezierCurve3(a, a.clone().add(new THREE.Vector3(0, 2.5, -4)), new THREE.Vector3(VESSEL[0] + 5, 0.3, -5), b), 60, 0.1, 8, false);
  }, []);
  return (
    <group>
      {/* the magnetic stirrer */}
      <Pick id="stirrer">
        <mesh position={[VESSEL[0], BASE_H / 2, 0]}>
          <boxGeometry args={[9, BASE_H, 7.5]} />
          <meshStandardMaterial color="#3a3a3c" roughness={0.5} />
        </mesh>
        <mesh position={[VESSEL[0] + 3.2, BASE_H / 2, 3.8]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.5, 0.5, 0.3, 20]} />
          <meshStandardMaterial color="#8e8e93" />
        </mesh>
        <mesh ref={bar} position={[VESSEL[0], BASE_H + 0.35, 0]} rotation={[0, 0, Math.PI / 2]}>
          <capsuleGeometry args={[0.22, 1.6, 6, 12]} />
          <meshStandardMaterial color="#f2f2f7" />
        </mesh>
      </Pick>
      {/* the vessel and its liquid */}
      <Pick id="vessel" rim={0.6}>
        <mesh position={[VESSEL[0], BASE_H + 3.6, 0]}>
          <cylinderGeometry args={[3.2, 3.2, 7.2, 48, 1, true]} />
          <meshStandardMaterial color="#dfeefa" transparent opacity={0.2} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      </Pick>
      <Pick id="vessel">
        <mesh position={[VESSEL[0], BASE_H + 2.6, 0]}>
          <cylinderGeometry args={[3.05, 3.05, 5, 48]} />
          <meshStandardMaterial color="#9ad0ff" transparent opacity={0.3} depthWrite={false} emissive="#3a8dde" emissiveIntensity={0.15} />
        </mesh>
      </Pick>
      {/* the O₂ probe */}
      <Pick id="probe">
        <mesh position={[VESSEL[0] - 1.6, 8.6, 0.6]}>
          <cylinderGeometry args={[0.38, 0.38, 9.6, 20]} />
          <meshStandardMaterial color="#1c1c1e" roughness={0.4} />
        </mesh>
        <mesh position={[VESSEL[0] - 1.6, 3.7, 0.6]}>
          <cylinderGeometry args={[0.4, 0.3, 0.5, 20]} />
          <meshStandardMaterial color="#c7c7cc" metalness={0.6} roughness={0.3} />
        </mesh>
        <mesh geometry={cable}>
          <meshStandardMaterial color="#2c2c2e" />
        </mesh>
      </Pick>
      {/* the syringes: glucose, fructose */}
      {(["glucose", "fructose"] as const).map((sub, i) => (
        <group key={sub}>
          <group ref={(g) => void (syringes.current[i] = g)} position={[VESSEL[0] + (i ? 1.2 : -0.6), 12, i ? 0.3 : -0.4]}>
            <Pick id="syringe">
              <mesh>
                <cylinderGeometry args={[0.45, 0.45, 3.4, 20, 1, true]} />
                <meshStandardMaterial color="#e5e5ea" transparent opacity={0.45} side={THREE.DoubleSide} depthWrite={false} />
              </mesh>
            </Pick>
            <mesh position={[0, 2.2, 0]}>
              <cylinderGeometry args={[0.32, 0.32, 2.4, 16]} />
              <meshStandardMaterial color={i ? FRUCTOSE_COLOR : GLUCOSE_COLOR} />
            </mesh>
            <mesh position={[0, -2, 0]} rotation={[Math.PI, 0, 0]}>
              <coneGeometry args={[0.12, 0.8, 12]} />
              <meshStandardMaterial color="#c7c7cc" />
            </mesh>
          </group>
          <mesh ref={(m) => void (drops.current[i] = m)} visible={false}>
            <sphereGeometry args={[0.2, 12, 10]} />
            <meshStandardMaterial color={i ? FRUCTOSE_COLOR : GLUCOSE_COLOR} emissive={i ? FRUCTOSE_COLOR : GLUCOSE_COLOR} emissiveIntensity={0.4} />
          </mesh>
        </group>
      ))}
      {/* the computer */}
      <Pick id="computer">
        <mesh position={[LAPTOP[0], 0.25, 1]}>
          <boxGeometry args={[13, 0.5, 8]} />
          <meshStandardMaterial color="#48484a" roughness={0.4} />
        </mesh>
        <group position={[LAPTOP[0], 4.6, -3.2]} rotation={[-0.18, 0, 0]}>
          <mesh>
            <boxGeometry args={[13, 8.4, 0.35]} />
            <meshStandardMaterial color="#2c2c2e" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0, 0.19]}>
            <planeGeometry args={[12.2, 7.6]} />
            <meshBasicMaterial map={getScreen().tex} toneMapped={false} />
          </mesh>
        </group>
      </Pick>
      <TextPool max={2} pool={readout} />
      <ExaoLabels />
    </group>
  );
}

function ExaoLabels() {
  return (
    <group>
      <Label id="vessel" at={[VESSEL[0] + 3.2, BASE_H + 5, 0]} />
      <Label id="probe" at={[VESSEL[0] - 1.6, 11, 0.6]} />
      <Label id="stirrer" at={[VESSEL[0] - 3.5, BASE_H, 3.8]} />
      <Label id="syringe" at={[VESSEL[0] + 1.2, 13.6, 0.3]} />
      <Label id="computer" at={[LAPTOP[0] + 5, 8.2, -3.6]} />
      <MovingLabel id="curve" where={(_t, out) => out.set(LAPTOP[0] - 2, 6.4, -2.4)} />
    </group>
  );
}

