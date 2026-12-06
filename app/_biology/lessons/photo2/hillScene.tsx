"use client";
// Photosynthesis, lesson 2 — Hill's bench (1 unit = 1 cm): a stirred cell of isolated chloroplasts in a medium without
// CO₂, an oxygen probe dipped in, a desk lamp over it, two syringes above (Fe³⁺, the electron acceptor; hydrogen
// carbonate, a source of CO₂), and a computer drawing the O₂ curve. The run's 12 minutes go by time-lapsed: each event
// (light on, Fe³⁺ added, dark…) shows on the bench and is marked on the curve. Fe³⁺ (yellow) turns the liquid
// yellow-green, and it fades as it is reduced to Fe²⁺.

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { clock } from "../../core/clock";
import { Instances, Pen } from "../../view3d/inst";
import { Label } from "../../view3d/Label";
import { Pick } from "../../view3d/Pick";
import { Glow, type LitFn, glassMaterial } from "../photo/shared";
import { hillAt, hillCurve, type HillEvent, O2_START, RUN_MIN } from "./hill";
import { hillView } from "./hillState";
import { LAMP2_COLOR } from "./ruben";

export const SUSPENSION_COLOR = "#2f9a4a";
export const FERRIC_COLOR = "#f5c400";
export const BICARB_COLOR = "#e5eef5";
export const PROBE_COLOR = "#1c1c1e";
export const SCREEN_LINE = "#3ddc6e";

const VESSEL: [number, number, number] = [-8, 0, 0];
const BASE_H = 1.6;
const LAPTOP: [number, number, number] = [9, 0, 0];
const SYRINGE = { fe: [VESSEL[0] - 0.9, 12.4, -0.5] as const, co2: [VESSEL[0] + 1.1, 12.4, 0.4] as const };
const O2_MAX = O2_START + 2;
const C_GREEN = new THREE.Color(SUSPENSION_COLOR);
const C_YELLOW = new THREE.Color("#c3c934");

// changed every frame (made once, here)
let _liquid: THREE.MeshStandardMaterial | null = null;
const liquidMaterial = () => (_liquid ??= new THREE.MeshStandardMaterial({ color: SUSPENSION_COLOR, transparent: true, opacity: 0.75, roughness: 0.2, emissive: SUSPENSION_COLOR, emissiveIntensity: 0.25, depthWrite: false }));
let _lampHead: THREE.MeshStandardMaterial | null = null;
const lampHeadMaterial = () => (_lampHead ??= new THREE.MeshStandardMaterial({ color: LAMP2_COLOR, emissive: LAMP2_COLOR, emissiveIntensity: 0.1, toneMapped: false }));
let _screen: { cv: HTMLCanvasElement; tex: THREE.CanvasTexture } | null = null;
function screen() {
  if (_screen) return _screen;
  const cv = document.createElement("canvas");
  cv.width = 960;
  cv.height = 600;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  _screen = { cv, tex };
  return _screen;
}

const MARK: Record<HillEvent["kind"], string> = { light: "☀", dark: "☾", fe: "Fe³⁺", co2: "CO₂" };
const MARK_COLOR: Record<HillEvent["kind"], string> = { light: "#ffd60a", dark: "#8e8e93", fe: FERRIC_COLOR, co2: "#9ad7ff" };

/** the O₂ curve on a canvas, up to a minute: on the computer's screen, or on paper for an exam */
export function drawHill(g: CanvasRenderingContext2D, w: number, h: number, events: HillEvent[], min: number, paper = false) {
  const ink = paper ? "#1c1c1e" : "#e5e5ea";
  g.fillStyle = paper ? "#ffffff" : "#0b1220";
  g.fillRect(0, 0, w, h);
  const L = w * 0.12;
  const R = w * 0.95;
  const T = h * 0.1;
  const B = h * 0.84;
  const X = (m: number) => L + (m / RUN_MIN) * (R - L);
  const Y = (o: number) => B - ((o - (O2_START - 0.5)) / (O2_MAX - (O2_START - 0.5))) * (B - T);
  g.strokeStyle = ink;
  g.globalAlpha = 0.6;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(L, T);
  g.lineTo(L, B);
  g.lineTo(R, B);
  g.stroke();
  g.globalAlpha = 1;
  g.fillStyle = ink;
  g.font = `600 ${Math.round(h * 0.045)}px 'Segoe UI', system-ui, sans-serif`;
  g.textAlign = "center";
  for (let m = 0; m <= RUN_MIN; m += 2) g.fillText(String(m), X(m), B + h * 0.06);
  g.fillText("t (min)", R - w * 0.04, B + h * 0.12);
  g.textAlign = "right";
  for (let o = Math.ceil(O2_START - 0.5); o <= O2_MAX; o++) g.fillText(String(o), L - w * 0.015, Y(o) + h * 0.015);
  g.textAlign = "left";
  g.fillText("[O₂] (mg/L)", L + w * 0.01, T - h * 0.02);
  // the events, marked where they happened
  for (const e of events) {
    if (e.at > min) continue;
    g.strokeStyle = MARK_COLOR[e.kind];
    g.setLineDash([8, 8]);
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(X(e.at), T + h * 0.06);
    g.lineTo(X(e.at), B);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = paper ? "#1c1c1e" : MARK_COLOR[e.kind];
    g.textAlign = "center";
    g.font = `700 ${Math.round(h * 0.05)}px 'Segoe UI', system-ui, sans-serif`;
    g.fillText(MARK[e.kind], X(e.at), T + h * 0.04);
  }
  // the curve so far
  if (min > 0) {
    g.strokeStyle = paper ? "#1c1c1e" : SCREEN_LINE;
    g.lineWidth = 6;
    g.beginPath();
    hillCurve(events, min, 160).forEach(([m, o], i) => (i ? g.lineTo(X(m), Y(o)) : g.moveTo(X(m), Y(o))));
    g.stroke();
  }
  if (!paper) {
    const s = hillAt(events, min);
    g.textAlign = "right";
    g.fillStyle = SCREEN_LINE;
    g.font = `700 ${Math.round(h * 0.07)}px 'Segoe UI', system-ui, sans-serif`;
    g.fillText(`${s.o2.toFixed(2)} mg/L`, R, T + h * 0.12);
  }
}

const bubbles = new Pen(null);
const V = new THREE.Vector3();

/** the cell's moving parts: the stirrer bar, the liquid's colour, the lamp, the syringes pushed, O₂ bubbles; the screen */
function Live() {
  const bar = useRef<THREE.Mesh>(null);
  const light = useRef<THREE.Mesh>(null);
  const syr = useRef<{ fe: THREE.Group | null; co2: THREE.Group | null }>({ fe: null, co2: null });
  const last = useRef("");
  useFrame(() => {
    const t = clock.get().t;
    const v = hillView(t);
    const s = hillAt(v.events, v.min);
    if (bar.current) bar.current.rotation.y = t * 9;
    // yellow while Fe³⁺ is there, back to green as it is used
    liquidMaterial().color.copy(C_GREEN).lerp(C_YELLOW, Math.min(1, s.fe) * 0.8);
    lampHeadMaterial().emissiveIntensity = s.light ? 2.2 : 0.1;
    if (light.current) light.current.visible = s.light;
    // a syringe dips while its dose goes in (0.6 min around the event)
    for (const k of ["fe", "co2"] as const) {
      const g = syr.current[k];
      if (!g) continue;
      const near = v.events.filter((e) => e.kind === k).some((e) => Math.abs(v.min - e.at) < 0.3);
      g.position.y = SYRINGE[k][1] - (near ? 2.4 : 0);
    }
    // O₂ bubbles while it is given off
    if (s.rising)
      for (let i = 0; i < 14; i++) {
        const k = (t * 0.6 + i / 14) % 1;
        const a = i * 2.39;
        bubbles.ball(V.set(VESSEL[0] + Math.cos(a) * 1.8 * (1 - k * 0.3), BASE_H + 0.6 + k * 4.6, Math.sin(a) * 1.8 * (1 - k * 0.3)), 0.16, "#e6f6ff");
      }
    bubbles.done();
    // the screen, drawn again when the run moves on
    const key = `${v.events.map((e) => e.kind + e.at).join(",")}|${v.min.toFixed(2)}`;
    if (key === last.current) return;
    last.current = key;
    drawHill(screen().cv.getContext("2d")!, screen().cv.width, screen().cv.height, v.events, v.min);
    screen().tex.needsUpdate = true;
  });
  return (
    <group>
      <mesh ref={bar} position={[VESSEL[0], BASE_H + 0.35, 0]} rotation={[0, 0, Math.PI / 2]}>
        <capsuleGeometry args={[0.22, 1.6, 6, 12]} />
        <meshStandardMaterial color="#f2f2f7" />
      </mesh>
      <mesh ref={light} position={[VESSEL[0] - 2.3, 9.6, 1]} rotation={[0, 0, -0.5]}>
        <coneGeometry args={[3.4, 6.4, 32, 1, true]} />
        <meshBasicMaterial color={LAMP2_COLOR} transparent opacity={0.12} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} />
      </mesh>
      <Instances kind="ball" max={14} pen={bubbles} emissive={0.4} opacity={0.8} />
      {(["fe", "co2"] as const).map((k) => (
        <group
          key={k}
          ref={(g) => {
            syr.current[k] = g;
          }}
          position={[SYRINGE[k][0], SYRINGE[k][1], SYRINGE[k][2]]}
        >
          <Pick id={k === "fe" ? "ferric" : "bicarbonate"}>
            <mesh>
              <cylinderGeometry args={[0.5, 0.5, 3.6, 20, 1, true]} />
              <meshStandardMaterial color="#e5e5ea" transparent opacity={0.4} side={THREE.DoubleSide} depthWrite={false} />
            </mesh>
            <mesh position={[0, -0.4, 0]}>
              <cylinderGeometry args={[0.42, 0.42, 2.6, 20]} />
              <meshStandardMaterial color={k === "fe" ? FERRIC_COLOR : BICARB_COLOR} emissive={k === "fe" ? FERRIC_COLOR : BICARB_COLOR} emissiveIntensity={0.3} transparent opacity={0.85} />
            </mesh>
            <mesh position={[0, 2.3, 0]}>
              <cylinderGeometry args={[0.18, 0.18, 1.6, 12]} />
              <meshStandardMaterial color="#c7c7cc" />
            </mesh>
            <mesh position={[0, -2.2, 0]} rotation={[Math.PI, 0, 0]}>
              <coneGeometry args={[0.12, 0.8, 12]} />
              <meshStandardMaterial color="#c7c7cc" />
            </mesh>
          </Pick>
        </group>
      ))}
    </group>
  );
}

/** Hill's bench; in a lesson: its parts lit in turn */
export function HillScene({ lit }: { lit?: LitFn } = {}) {
  const glass = useMemo(() => glassMaterial({ color: "#d8f0ff", opacity: 0.16, rim: 1.1, side: THREE.DoubleSide }), []);
  const cable = useMemo(() => {
    const a = new THREE.Vector3(VESSEL[0] - 1.6, 13.4, 0.6);
    const b = new THREE.Vector3(LAPTOP[0] - 6.4, 0.4, 2.5);
    return new THREE.TubeGeometry(new THREE.CubicBezierCurve3(a, a.clone().add(new THREE.Vector3(0, 2.5, -4)), new THREE.Vector3(VESSEL[0] + 5, 0.3, -5), b), 60, 0.1, 8, false);
  }, []);
  return (
    <group>
      <mesh position={[0, -0.5, -1]}>
        <boxGeometry args={[46, 1, 26]} />
        <meshStandardMaterial color="#3b4552" roughness={0.6} />
      </mesh>
      <Pick id="isolated">
        <Glow id="isolated" lit={lit}>
          <mesh position={[VESSEL[0], BASE_H / 2, 0]}>
            <boxGeometry args={[9, BASE_H, 7.5]} />
            <meshStandardMaterial color="#3a3a3c" roughness={0.5} />
          </mesh>
          <mesh position={[VESSEL[0], BASE_H + 3.6, 0]} material={glass}>
            <cylinderGeometry args={[3.2, 3.2, 7.2, 48, 1, true]} />
          </mesh>
          <mesh position={[VESSEL[0], BASE_H + 2.6, 0]} material={liquidMaterial()}>
            <cylinderGeometry args={[3.05, 3.05, 5, 48]} />
          </mesh>
        </Glow>
      </Pick>
      <Pick id="o2probe">
        <Glow id="o2probe" lit={lit}>
          <mesh position={[VESSEL[0] - 1.6, 8.6, 0.6]}>
            <cylinderGeometry args={[0.38, 0.38, 9.6, 20]} />
            <meshStandardMaterial color={PROBE_COLOR} roughness={0.4} />
          </mesh>
          <mesh geometry={cable}>
            <meshStandardMaterial color="#2c2c2e" />
          </mesh>
        </Glow>
      </Pick>
      <Pick id="lamp">
        <Glow id="lamp" lit={lit}>
          <mesh position={[VESSEL[0] - 9, 0.3, 0]}>
            <cylinderGeometry args={[2, 2.2, 0.6, 32]} />
            <meshStandardMaterial color="#3a424c" roughness={0.4} />
          </mesh>
          <mesh position={[VESSEL[0] - 9, 5.8, 0]}>
            <cylinderGeometry args={[0.25, 0.25, 11, 12]} />
            <meshStandardMaterial color="#9aa3ad" />
          </mesh>
          <mesh position={[VESSEL[0] - 6.6, 11.9, 0.5]} rotation={[0, 0, Math.PI / 2 - 0.5]}>
            <cylinderGeometry args={[0.25, 0.25, 6, 12]} />
            <meshStandardMaterial color="#9aa3ad" />
          </mesh>
          <mesh position={[VESSEL[0] - 4.3, 13.1, 1]} rotation={[0, 0, -0.5]} material={lampHeadMaterial()}>
            <cylinderGeometry args={[0.6, 1.7, 1.8, 32, 1, true]} />
          </mesh>
        </Glow>
      </Pick>
      <Pick id="o2curve">
        <Glow id="o2curve" lit={lit}>
          <mesh position={[LAPTOP[0], 0.25, 1]}>
            <boxGeometry args={[15, 0.5, 9]} />
            <meshStandardMaterial color="#48484a" roughness={0.4} />
          </mesh>
          <group position={[LAPTOP[0], 5.2, -3.4]} rotation={[-0.18, 0, 0]}>
            <mesh>
              <boxGeometry args={[15, 9.6, 0.35]} />
              <meshStandardMaterial color="#2c2c2e" roughness={0.4} />
            </mesh>
            <mesh position={[0, 0, 0.19]}>
              <planeGeometry args={[14.2, 8.8]} />
              <meshBasicMaterial map={screen().tex} toneMapped={false} />
            </mesh>
          </group>
        </Glow>
      </Pick>
      <Live />
      <Label id="isolated" at={[VESSEL[0] + 3.2, BASE_H + 3, 0]} side="right" />
      <Label id="o2probe" at={[VESSEL[0] - 1.6, 13, 0.6]} side="left" />
      <Label id="ferric" at={[SYRINGE.fe[0] - 0.5, SYRINGE.fe[1] + 2.4, SYRINGE.fe[2]]} side="above" />
      <Label id="bicarbonate" at={[SYRINGE.co2[0] + 0.5, SYRINGE.co2[1] + 1.6, SYRINGE.co2[2]]} side="right" />
      <Label id="lamp" at={[VESSEL[0] - 5.2, 14, 1]} side="left" />
      <Label id="o2curve" at={[LAPTOP[0] + 6, 9.6, -3.6]} side="right" />
    </group>
  );
}
