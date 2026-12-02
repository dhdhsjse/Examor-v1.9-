"use client";
// Structure and function of proteins — the electrophoresis bench (a diagram, not to scale). A tank of buffer at the pH
// set in the bench's window, a gel across it, the cathode (−) at the left and the anode (+) at the right, joined to a
// generator. The samples are put in four wells on the middle line (a micropipette), the current is switched on: each
// amino acid moves by its charge at that pH (cations toward the cathode, anions toward the anode, a dipolar ion stays),
// the smaller ones further; then the gel is sprayed with ninhydrin, which colours the amino acids violet: the spots.
// Later (sickle cell) the same bench runs hemoglobins at pH 8.6: a healthy person's (HbA), a sick person's (HbS) and a
// carrier's (both); hemoglobin is red, no ninhydrin needed.

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, useSyncExternalStore } from "react";
import * as THREE from "three";
import { clock } from "../../core/clock";
import type { Vec3 } from "../../core/lesson";
import { lerp, ramp } from "../../core/math";
import { Instances, MovingLabel, Pen, textMaterial } from "../../view3d/inst";
import { Label } from "../../view3d/Label";
import { Pick } from "../../view3d/Pick";
import { isHb, lanesAt, mobilityOf, phAt, type Sample, samplesOf, type SpotKey, usePhNow, usePhState, useRunKey } from "./ph";
import { GEL_RUNS, runKeyAt } from "./timing";

export const CATHODE_COLOR = "#5e9cff";
export const ANODE_COLOR = "#ff453a";
export const GEL_COLOR = "#dfeefa";
export const BUFFER_COLOR = "#3a8dde";
export const SPOT_COLOR = "#a64dff";
export const HB_COLOR = "#e0303a";

const LANES_Z = [-5.4, -1.8, 1.8, 5.4];
const GEL_X = 16;
const GEL_TOP = 1.05;
/** how far a mobility of 1 goes in a whole run */
const RUN_LEN = 10;
const ELECTRODE_X = 21;
const GEN_AT: Vec3 = [0, 1.5, -17];

/** the run on the bench at time t (its deposit, its current, its ninhydrin) */
const runAt = (t: number) => GEL_RUNS[runKeyAt(t)];
const isRunning = (t: number) => {
  const r = runAt(t).run;
  return t > r[0] && t < r[1];
};

/** where a sample's spot is along the gel at time t (0: the deposit line) */
export function spotX(k: SpotKey, ph: number, t: number): number {
  const r = runAt(t).run;
  const run = ramp(t, r[0], r[1]);
  return Math.max(-GEL_X + 0.8, Math.min(GEL_X - 0.8, -mobilityOf(k, ph) * RUN_LEN * run));
}

/** how far the ninhydrin has swept along the gel (0 … 1, from the cathode's end); 1 with hemoglobin (red anyway) */
const revealAt = (t: number) => {
  const r = runAt(t).reveal;
  return r ? ramp(t, r[0], r[1]) : 1;
};

/** where the bench is in its run: for the labels (re-renders only when that changes) */
type Moment = "before" | "deposit" | "ready" | "run" | "spray" | "done";
function momentAt(t: number): Moment {
  const r = runAt(t);
  if (t < r.deposit[0]) return "before";
  if (t < r.deposit[1] + 0.5) return "deposit";
  if (t < r.run[0]) return "ready";
  if (t < r.run[1]) return "run";
  if (r.reveal && t < r.reveal[1]) return t < r.reveal[0] ? "run" : "spray";
  return "done";
}
const momentSnap = () => momentAt(clock.get().t);
const useMoment = () => useSyncExternalStore(clock.subscribe, momentSnap, (): Moment => "before");

export function GelScene() {
  return (
    <group>
      <Tank />
      <Electrodes />
      <Generator />
      <Wells />
      <Spots />
      <Pipette />
      <Sprayer />
      <Bubbles />
      <LaneNames />
      <PhSign />
      <GelLabels />
    </group>
  );
}

function Tank() {
  const edges = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(46, 5, 20)), []);
  return (
    <group>
      <Pick id="tank">
        <mesh>
          <boxGeometry args={[46, 5, 20]} />
          <meshStandardMaterial color="#9ad0ff" transparent opacity={0.08} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
        <lineSegments geometry={edges}>
          <lineBasicMaterial color="#9ad0ff" transparent opacity={0.5} />
        </lineSegments>
      </Pick>
      <Pick id="buffer">
        <mesh position={[0, -1, 0]}>
          <boxGeometry args={[45.6, 2.9, 19.6]} />
          <meshStandardMaterial color={BUFFER_COLOR} transparent opacity={0.28} depthWrite={false} emissive={BUFFER_COLOR} emissiveIntensity={0.15} />
        </mesh>
      </Pick>
      <Pick id="gelplate">
        <mesh position={[0, GEL_TOP - 0.3, 0]}>
          <boxGeometry args={[GEL_X * 2, 0.6, 15]} />
          <meshStandardMaterial color={GEL_COLOR} transparent opacity={0.5} roughness={0.3} emissive={GEL_COLOR} emissiveIntensity={0.06} />
        </mesh>
      </Pick>
      {/* the deposit line */}
      <mesh position={[0, GEL_TOP + 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.08, 14.4]} />
        <meshBasicMaterial color="#8e8e93" />
      </mesh>
    </group>
  );
}

function Electrodes() {
  return (
    <group>
      {(
        [
          ["cathode", -1, CATHODE_COLOR],
          ["anode", 1, ANODE_COLOR],
        ] as const
      ).map(([id, s, c]) => (
        <Pick key={id} id={id}>
          <mesh position={[s * ELECTRODE_X, -1.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.18, 0.18, 17, 10]} />
            <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.35} metalness={0.6} roughness={0.3} />
          </mesh>
          <mesh position={[s * ELECTRODE_X, 3.1, -8.6]}>
            <cylinderGeometry args={[0.5, 0.5, 1.2, 16]} />
            <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.2} />
          </mesh>
          <SignWord at={[s * ELECTRODE_X, 4.6, -8.6]} text={s < 0 ? "−" : "+"} color={c} h={2.2} />
        </Pick>
      ))}
    </group>
  );
}

function SignWord({ at, text, color, h }: { at: Vec3; text: string; color: string; h: number }) {
  const m = useMemo(() => textMaterial(text, color, 64), [text, color]);
  return <sprite position={at} material={m} scale={[h * (m.userData.aspect as number), h, 1]} renderOrder={6} />;
}

/** the generator, its wires to the electrodes, its light on while the current runs */
function Generator() {
  const light = useRef<THREE.MeshStandardMaterial>(null);
  const wires = useMemo(
    () =>
      ([-1, 1] as const).map((s) => {
        const a = new THREE.Vector3(GEN_AT[0] + s * 2.6, GEN_AT[1] + 1, GEN_AT[2] + 1.6);
        const b = new THREE.Vector3(s * ELECTRODE_X, 3.7, -8.6);
        const mid = a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, 4, 0));
        return new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 40, 0.15, 8, false);
      }),
    [],
  );
  useFrame(() => {
    const t = clock.get().t;
    const on = isRunning(t);
    if (light.current) light.current.emissiveIntensity = on ? 2 : 0.1;
  });
  return (
    <group>
      <Pick id="generator">
        <mesh position={GEN_AT}>
          <boxGeometry args={[8, 4.5, 3.2]} />
          <meshStandardMaterial color="#3a3a3c" roughness={0.5} />
        </mesh>
        <mesh position={[GEN_AT[0] - 1.2, GEN_AT[1] + 0.4, GEN_AT[2] + 1.62]}>
          <planeGeometry args={[3.6, 1.6]} />
          <meshBasicMaterial color="#0b2a12" />
        </mesh>
        <SignWord at={[GEN_AT[0] - 1.2, GEN_AT[1] + 0.4, GEN_AT[2] + 1.8]} text="200 V" color="#30d158" h={1} />
        <mesh position={[GEN_AT[0] + 2.4, GEN_AT[1] + 0.4, GEN_AT[2] + 1.65]}>
          <sphereGeometry args={[0.35, 16, 12]} />
          <meshStandardMaterial ref={light} color="#30d158" emissive="#30d158" emissiveIntensity={0.1} />
        </mesh>
      </Pick>
      {wires.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshStandardMaterial color={i === 0 ? CATHODE_COLOR : ANODE_COLOR} roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

function Wells() {
  return (
    <Pick id="wells">
      {LANES_Z.map((z) => (
        <mesh key={z} position={[0, GEL_TOP - 0.05, z]}>
          <boxGeometry args={[0.35, 0.2, 2.2]} />
          <meshStandardMaterial color="#1c1c1e" />
        </mesh>
      ))}
    </Pick>
  );
}

/** when lane i's drop is in its well */
const depositAt = (t: number, lane: number) => {
  const d = runAt(t).deposit;
  const per = (d[1] - d[0]) / LANES_Z.length;
  return ramp(t, d[0] + lane * per + per * 0.5, d[0] + (lane + 1) * per);
};
const GHOST = new THREE.Color("#f2f2f7");
const VIOLET = new THREE.Color(SPOT_COLOR);
const RED = new THREE.Color(HB_COLOR);

/** the spots: up to three per lane (the mixture) */
function Spots() {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => {
    const t = clock.get().t;
    const ph = phAt(t);
    const lanes = lanesAt(t);
    const r = revealAt(t);
    LANES_Z.forEach((z, i) => {
      const list = samplesOf(lanes[i] ?? "none");
      const d = depositAt(t, i);
      for (let j = 0; j < 3; j++) {
        const m = refs.current[i * 3 + j];
        if (!m) continue;
        const aa = list[j];
        m.visible = !!aa && d > 0.01;
        if (!aa) continue;
        const x = spotX(aa, ph, t);
        m.position.set(x, GEL_TOP + 0.05, z);
        m.scale.set(d, 1, d);
        const mat = m.material as THREE.MeshStandardMaterial;
        if (isHb(aa)) {
          // hemoglobin: red from the start, a band across the lane
          m.scale.set(d * 0.7, 1, d * 1.5);
          mat.color.copy(RED);
          mat.emissive.copy(RED);
          mat.opacity = 0.9;
          continue;
        }
        const shown = (x + GEL_X) / (2 * GEL_X) < r * 1.05;
        mat.color.copy(shown ? VIOLET : GHOST);
        mat.emissive.copy(shown ? VIOLET : GHOST);
        mat.opacity = shown ? 0.95 : 0.35;
      }
    });
  });
  return (
    <Pick id="spots">
      {Array.from({ length: LANES_Z.length * 3 }, (_, k) => (
        // drawn after the see-through tank, so it never fades them
        <mesh key={k} ref={(m) => void (refs.current[k] = m)} visible={false} renderOrder={3}>
          <cylinderGeometry args={[0.75, 0.75, 0.08, 24]} />
          <meshStandardMaterial transparent opacity={0.35} emissiveIntensity={0.3} depthWrite={false} />
        </mesh>
      ))}
    </Pick>
  );
}

/** the micropipette putting a drop in each well, one after the other */
function Pipette() {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    const t = clock.get().t;
    const grp = g.current;
    if (!grp) return;
    const dep = runAt(t).deposit;
    const k = ramp(t, dep[0], dep[1]);
    grp.visible = t > dep[0] - 0.5 && t < dep[1] + 0.5;
    const lane = Math.min(LANES_Z.length - 1, Math.floor(k * LANES_Z.length));
    const per = 1 / LANES_Z.length;
    const into = (k - lane * per) / per;
    const dip = Math.sin(Math.min(1, into) * Math.PI);
    grp.position.set(0, GEL_TOP + 4.6 - 2.6 * dip, lerp(LANES_Z[Math.max(0, lane - 1)], LANES_Z[lane], ramp(into, 0, 0.3)));
  });
  return (
    <group ref={g} visible={false}>
      <Pick id="pipette">
        <mesh position={[0, 0, 0]}>
          <coneGeometry args={[0.35, 3, 16, 1, true]} />
          <meshStandardMaterial color="#e5e5ea" transparent opacity={0.6} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 3, 0]}>
          <cylinderGeometry args={[0.5, 0.5, 3, 16]} />
          <meshStandardMaterial color="#5e5ce6" roughness={0.4} />
        </mesh>
      </Pick>
    </group>
  );
}

/** the ninhydrin spray sweeping along the gel */
function Sprayer() {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    const t = clock.get().t;
    const grp = g.current;
    if (!grp) return;
    const rv = runAt(t).reveal;
    grp.visible = !!rv && t > rv[0] - 0.3 && t < rv[1] + 0.3;
    grp.position.set(-GEL_X + 2 * GEL_X * revealAt(t), GEL_TOP + 6, 0);
  });
  return (
    <group ref={g} visible={false}>
      <Pick id="ninhydrin">
        <mesh>
          <boxGeometry args={[1.2, 1.2, 16]} />
          <meshStandardMaterial color="#8e8e93" roughness={0.4} />
        </mesh>
        <mesh position={[0, -2.8, 0]}>
          <boxGeometry args={[1.4, 4.4, 15.5]} />
          <meshBasicMaterial color={SPOT_COLOR} transparent opacity={0.16} depthWrite={false} />
        </mesh>
      </Pick>
    </group>
  );
}

const bubbles = new Pen(null);
const BV = new THREE.Vector3();
/** gas at the electrodes while the current runs */
function Bubbles() {
  useFrame(() => {
    const t = clock.get().t;
    if (isRunning(t)) {
      for (const s of [-1, 1])
        for (let i = 0; i < 10; i++) {
          const u = (t * 0.6 + i * 0.37) % 1;
          BV.set(s * ELECTRODE_X + Math.sin(i * 7.1) * 0.3, -1.2 + u * 2.4, -7.5 + i * 1.6);
          bubbles.ball(BV, 0.14 * (1 - u * 0.4), "#e5f2ff");
        }
    }
    bubbles.done();
  });
  return <Instances kind="ball" max={20} pen={bubbles} emissive={0.3} opacity={0.7} />;
}

/** each lane's sample, past the anode's end of the gel */
const laneName = (s: Sample | undefined) => (s === "mix" ? "Glu+Gly+Lys" : s === "HbAS" ? "HbA+HbS" : !s || s === "none" ? "" : s);
function LaneNames() {
  const { lanes } = usePhState();
  const run = useRunKey();
  return (
    <group>
      {LANES_Z.map((z, i) =>
        laneName(lanes[run][i]) ? <SignWord key={i} at={[GEL_X + 1.8, GEL_TOP + 0.6, z]} text={laneName(lanes[run][i])} color="#f5f5f7" h={0.9} /> : null,
      )}
    </group>
  );
}

function PhSign() {
  const ph = usePhNow();
  return <SignWord at={[0, -1.2, 10.4]} text={`pH ${ph.toFixed(1)}`} color="#64d2ff" h={1.8} />;
}

function GelLabels() {
  const m = useMoment();
  const revealed = m === "done";
  const depositing = m === "deposit";
  const spraying = m === "spray";
  return (
    <group>
      <Label id="cathode" at={[-ELECTRODE_X, -1.2, 7]} />
      <Label id="anode" at={[ELECTRODE_X, -1.2, 7]} />
      <Label id="gelplate" at={[-11, GEL_TOP, 6.8]} />
      <Label id="buffer" at={[-18.5, -1.5, 9]} />
      <Label id="generator" at={[GEN_AT[0], GEN_AT[1] + 2.3, GEN_AT[2]]} />
      <Label id="wells" at={[0, GEL_TOP, -6.6]} visible={m !== "before" && m !== "spray" && m !== "done"} />
      <MovingLabel id="pipette" visible={depositing} where={(t, out) => out.set(0, GEL_TOP + 7.5, LANES_Z[0])} />
      <MovingLabel id="ninhydrin" visible={spraying} where={(t, out) => out.set(-GEL_X + 2 * GEL_X * revealAt(t), GEL_TOP + 7, -7)} />
      <MovingLabel
        id="spots"
        visible={revealed}
        where={(t, out) => {
          const first = samplesOf(lanesAt(t)[0] ?? "none")[0] ?? "Gly";
          return out.set(spotX(first, phAt(t), t), GEL_TOP, LANES_Z[0]);
        }}
      />
    </group>
  );
}
