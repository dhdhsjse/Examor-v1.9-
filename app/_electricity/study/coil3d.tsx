"use client";
// Electricity Lab, study of parts: the coil's three models in 3D — a solenoid with its turns, the lab coil (bobbin,
// layered winding, laminated iron core that slides out) and a small ferrite inductor — with, while the circuit is on,
// electrons going round the winding, the magnetic field it makes and the spark when the current is cut.

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { S } from "../strings";
import { labelTexture } from "../view3d/textures";
import { Electrons, useCircuitOn } from "./charges3d";
import { type CoilState, inductorCode } from "./coil";
import { CoilField, Spark } from "./field3d";
import { helixGeometry, helixPoints, ringProfile } from "./geometry";
import { Block, type Look, Mat, Piece, Rings, TIN, Turned, Wire, useStudyView } from "./pieces";
import { rlStore } from "./rl";

type V3 = [number, number, number];
const P = () => S.study.coil.pieces;
const drift = rlStore.drift;

const COPPER: Look = { color: "#c87533", metal: 0.55, rough: 0.35 };
const ENAMEL: Look = { color: "#7a2e12", rough: 0.4 };
const IRON: Look = { color: "#8d939b", metal: 0.5, rough: 0.45 };
const IRON_2: Look = { color: "#767c85", metal: 0.5, rough: 0.5 };
const FORMER: Look = { color: "#dfe6ee", rough: 0.3, opacity: 0.55 };
const BOBBIN: Look = { color: "#3a3f4b", rough: 0.55 };
const FERRITE: Look = { color: "#3a3d42", rough: 0.75 };
const SLEEVE: Look = { color: "#2e7d4f", rough: 0.5 };

/** the solenoid's sizes in the scene, from its length and radius in cm */
function solenoidSize(st: CoilState) {
  const lv = 3 + st.len * 0.3;
  const rho = 0.5 + st.rad * 0.45;
  return { lv, rho, yc: rho + 3.4 };
}

/** where the camera looks and how much it must take in, for a model and a view */
export function coilFrame(st: CoilState, view: string): { center: V3; radius: number } {
  const out = view === "exploded";
  switch (st.model) {
    case "solenoid": {
      const { lv, rho, yc } = solenoidSize(st);
      if (!out) return { center: [0, (yc + rho) / 2, 0], radius: Math.max(lv / 2 + 2.6, (yc + rho) / 2 + 1.2) };
      // pulled apart: the tube goes out to the left, the iron core (if any) to the right
      const left = -1.5 * lv - 2.8;
      const right = st.core === "iron" ? 1.5 * lv + 4.2 : lv / 2 + 0.6;
      return { center: [(left + right) / 2, yc * 0.55, 0], radius: (right - left) / 2 + 1.2 };
    }
    case "lab":
      return out ? { center: [3, 4.6, 0], radius: 10 } : { center: [0, 3.6, 0], radius: 6.6 };
    case "ferrite":
      return out ? { center: [1.4, 3.6, 0], radius: 6.4 } : { center: [0, 3.2, 0], radius: 4.6 };
  }
}

export function Coil3D({ st }: { st: CoilState }) {
  switch (st.model) {
    case "solenoid":
      return <Solenoid st={st} />;
    case "lab":
      return <LabCoil st={st} />;
    case "ferrite":
      return <Ferrite st={st} />;
  }
}

/** a flat text printed on a casing */
function Print({
  text,
  position,
  rotation,
  size,
  color = "#ffffff",
}: {
  text: string;
  position: V3;
  rotation?: V3;
  size: [number, number];
  color?: string;
}) {
  const tex = useMemo(() => labelTexture(text, color, 800, 512, 192), [text, color]);
  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} depthWrite={false} />
    </mesh>
  );
}

/** layers of a winding from rIn to rOut: copper turns, each with its thin enamel (insulating varnish) */
function windingLayers(rIn: number, rOut: number, y0: number, y1: number) {
  const copper: [number, number, number, number][] = [];
  const enamel: [number, number, number, number][] = [];
  const t = 0.11;
  const e = 0.025;
  for (let r = rIn; r + t + e <= rOut + 1e-6; r += t + e) {
    copper.push([r, r + t, y0, y1]);
    enamel.push([r + t, r + t + e, y0, y1]);
  }
  return { copper, enamel };
}

// ---- the solenoid ---------------------------------------------------------------------------------------------------
function Solenoid({ st }: { st: CoilState }) {
  const view = useStudyView();
  const { lv, rho, yc } = solenoidSize(st);
  const turns = Math.min(50, Math.max(6, Math.round(st.n / 20)));
  const wr = Math.min(0.11, (lv / turns) * 0.32);
  const iron = st.core === "iron";
  const x0 = -lv / 2;
  const x1 = lv / 2;
  // the winding starts and ends at the bottom of a turn (θ = π/2)
  const th0 = Math.PI / 2;
  // the leads, and the current's way: in by lead A, round the turns, out by lead B
  const { leadA, leadB, path } = useMemo(() => {
    const a: V3[] = [
      [x0 - 0.35, 0.2, 0],
      [x0 - 0.35, yc - rho - 0.8, 0],
      [x0, yc - rho, 0],
    ];
    const b: V3[] = [
      [x1, yc - rho, 0],
      [x1 + 0.35, yc - rho - 0.8, 0],
      [x1 + 0.35, 0.2, 0],
    ];
    const h = helixPoints(x0, x1, rho, turns, th0, 16).map(([x, y, z]) => [x, y + yc, z] as V3);
    return { leadA: a, leadB: b, path: [...a, ...h, ...b] };
  }, [x0, x1, rho, turns, yc, th0]);
  return (
    <group>
      <Piece offset={[-(lv + 2.4), 0, 0]} shell label={{ text: P().former, at: [x0 - 0.2, yc + rho * 0.4, -rho * 0.6], to: [-1.6, 2.2, -0.4] }}>
        <Turned axis="x" profile={ringProfile(rho - wr - 0.16, rho - wr - 0.03, x0 - 0.35, x1 + 0.35)} look={FORMER} position={[0, yc, 0]} />
      </Piece>
      <Piece
        label={[
          { text: P().wire, at: [x1 * 0.3, yc + rho * 0.7, -rho * 0.7], to: [1.2, 2.2, -0.4] },
          { text: P().lead, at: [x0 - 0.35, 1.4, 0], to: [-2, -0.2, 0.6] },
        ]}
      >
        <mesh geometry={helixGeometry(x0, x1, rho, turns, th0, wr, view === "cut")} position={[0, yc, 0]} castShadow>
          <Mat {...COPPER} />
        </mesh>
        <Wire points={leadA} look={COPPER} r={wr} />
        <Wire points={leadB} look={COPPER} r={wr} />
        <Electrons points={path} side="-" drift={drift} spacing={0.5} size={0.34} />
        <Spark at={leadA[0]} />
      </Piece>
      {iron && (
        <Piece offset={[lv + 3, 0, 0]} label={{ text: P().core, at: [x1 + 1.2, yc, 0], to: [1.6, 1.6, 0.6] }}>
          <Turned axis="x" profile={ringProfile(0, rho - wr - 0.2, x0 - 1.2, x1 + 1.2)} look={IRON} position={[0, yc, 0]} />
        </Piece>
      )}
      <Piece hidden={["exploded"]}>
        <CoilField center={[0, yc, 0]} half={lv / 2} rIn={rho - wr - 0.2} rOut={rho + 0.2} lines={iron ? 3 : 2} />
      </Piece>
    </group>
  );
}

// ---- the lab coil ----------------------------------------------------------------------------------------------------
const LAB = { half: 2.5, rIn: 1.0, rOut: 2.2, flange: 5.4, ft: 0.35, yc: 3.6, coreW: 1.1, coreL: 9 };

/** the iron core slides out when taken out of the coil */
function Sliding({ out, children }: { out: number; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    const g = ref.current;
    if (g) g.position.x += (out - g.position.x) * (1 - Math.exp(-Math.min(dt, 0.1) * 5));
  });
  return <group ref={ref}>{children}</group>;
}

function LabCoil({ st }: { st: CoilState }) {
  const view = useStudyView();
  const on = useCircuitOn();
  const cut = view === "cut";
  const { half, rIn, rOut, flange, ft, yc, coreW, coreL } = LAB;
  const w = useMemo(() => windingLayers(rIn, rOut, -half, half), [rIn, rOut, half]);
  const top = yc + flange / 2;
  const plates = 7;
  const pt = coreW / plates;
  const stub = (x: number, s: number): V3[] => [
    [x, top + 0.6, 0],
    [x, top + 2.2, 0],
    [x + s * 2.4, top + 2.2, 0],
  ];
  return (
    <group>
      {/* the bobbin: a tube and two square cheeks */}
      <Piece shell label={{ text: P().bobbin, at: [-half - ft, yc + flange * 0.36, flange * 0.3], to: [-2.4, 1.6, 0.6] }}>
        <Turned axis="x" profile={ringProfile(rIn - 0.15, rIn, -half - ft, half + ft)} look={BOBBIN} position={[0, yc, 0]} />
        {[-half, half + ft].map((x) => (
          <Block key={x} size={[flange, ft, flange]} rotation={[0, 0, Math.PI / 2]} look={BOBBIN} position={[x, yc, 0]} />
        ))}
      </Piece>
      <Piece
        offset={[0, 3.6, 0]}
        shell
        label={[
          { text: P().winding, at: [-half * 0.3, yc + rOut * 0.7, -rOut * 0.7], to: [-0.6, 2.6, -0.6] },
          { text: P().enamel, at: [half * 0.3, yc + 1.6, 0.02], to: [2.8, 0.6, 2.2], views: ["cut"] },
        ]}
      >
        <Rings axis="x" rings={w.copper} look={COPPER} position={[0, yc, 0]} />
        <Rings axis="x" rings={w.enamel} look={ENAMEL} position={[0, yc, 0]} />
      </Piece>
      {/* terminals on the cheeks; the wires to the circuit while it is on */}
      <Piece label={{ text: P().terminal, at: [half + ft / 2, top + 0.4, 0.3], to: [2.4, 0.6, 1.2] }}>
        {[
          [-half - ft / 2, "#e5484d", -1],
          [half + ft / 2, "#2b2d31", 1],
        ].map(([x, color, s]) => (
          <group key={String(x)}>
            <Turned profile={ringProfile(0, 0.3, top, top + 0.6)} look={{ color: String(color), rough: 0.45 }} position={[Number(x), 0, 0]} whole />
            {on && <Wire points={stub(Number(x), Number(s))} look={{ color: String(color), rough: 0.5 }} r={0.1} />}
            <Electrons points={stub(Number(x), Number(s))} side={Number(s) < 0 ? "+" : "-"} drift={drift} />
          </group>
        ))}
        <Spark at={stub(-half - ft / 2, -1)[2]} />
      </Piece>
      {/* the laminated core: thin iron plates side by side */}
      <Sliding out={st.labCore ? 0 : coreL * 0.85}>
        <Piece offset={[coreL * 0.9, 0, 0]} label={{ text: P().lamination, at: [coreL / 2, yc + coreW / 2, 0], to: [1.4, 1.4, 0.6] }}>
          {Array.from({ length: plates }, (_, k) => {
            const z = -coreW / 2 + pt * (k + 0.5);
            const halfCut = cut && z > 0;
            const hgt = halfCut ? coreW / 2 : coreW;
            return (
              <mesh key={k} position={[0, halfCut ? yc - coreW / 4 : yc, z]} castShadow>
                <boxGeometry args={[coreL, hgt, pt * 0.9]} />
                <Mat {...(k % 2 ? IRON : IRON_2)} />
              </mesh>
            );
          })}
        </Piece>
      </Sliding>
      <Piece hidden={["exploded"]}>
        <CoilField center={[0, yc, 0]} half={half} rIn={rIn - 0.25} rOut={flange / 2} lines={st.labCore ? 3 : 2} />
      </Piece>
    </group>
  );
}

// ---- the ferrite inductor --------------------------------------------------------------------------------------------
function Ferrite({ st }: { st: CoilState }) {
  const view = useStudyView();
  const y0 = 3.2;
  const w = useMemo(() => windingLayers(0.72, 1.5, y0 + 0.32, y0 + 2.48), []);
  const lead = (x: number): V3[] => [
    [x, y0 + 0.3, 0],
    [x, 0.1, 0],
  ];
  const printAt = 0.6;
  return (
    <group>
      <Piece offset={[0, 3.6, 0]} shell label={{ text: P().sleeve, at: [-1.2, y0 + 2.4, 1.2], to: [-2.2, 1.4, 0.4] }}>
        <Turned profile={ringProfile(1.62, 1.7, y0 - 0.05, y0 + 2.85)} look={SLEEVE} />
        {view === "outside" && (
          <Print
            text={inductorCode(st.ferL)}
            position={[1.72 * Math.sin(printAt), y0 + 1.4, 1.72 * Math.cos(printAt)]}
            rotation={[0, printAt, 0]}
            size={[1.4, 0.55]}
          />
        )}
      </Piece>
      <Piece
        label={{
          text: P().ferrite,
          at: [-1.6, y0 + 2.8, 0],
          to: [-2.4, 1.2, -0.4],
        }}
      >
        <Turned
          profile={[
            [0, y0],
            [1.6, y0],
            [1.6, y0 + 0.3],
            [0.7, y0 + 0.3],
            [0.7, y0 + 2.5],
            [1.6, y0 + 2.5],
            [1.6, y0 + 2.8],
            [0, y0 + 2.8],
          ]}
          look={FERRITE}
        />
      </Piece>
      <Piece
        offset={[3.4, 0, 0]}
        label={[
          { text: P().winding, at: [1.1, y0 + 1.4, 0], to: [2.4, 0.8, 1.2] },
          { text: P().enamel, at: [0.9, y0 + 1.0, 0.02], to: [2.6, -0.6, 1.6], views: ["cut"] },
        ]}
      >
        <Rings rings={w.copper} look={COPPER} />
        <Rings rings={w.enamel} look={ENAMEL} />
      </Piece>
      <Piece offset={[0, -1.4, 0]} label={{ text: P().lead, at: [-0.5, 1.4, 0], to: [-1.8, 0, 0.6] }}>
        {[-0.5, 0.5].map((x) => (
          <group key={x}>
            <Wire points={lead(x)} look={TIN} />
            <Electrons points={lead(x)} side={x < 0 ? "+" : "-"} drift={drift} />
          </group>
        ))}
        <Spark at={[-0.5, 0.1, 0]} />
      </Piece>
      <Piece hidden={["exploded"]}>
        <CoilField center={[0, y0 + 1.4, 0]} axis="y" half={1.1} rIn={0.6} rOut={1.7} lines={2} />
      </Piece>
    </group>
  );
}
