"use client";
// Electricity Lab, study of parts: the diode in 3D — a PN junction made large (holes in P, free electrons in N, the
// depletion zone with its fixed ions, narrower forward and wider in reverse; forward, the carriers meet and recombine),
// a silicon diode (1N4007) and a 5 mm LED (epoxy lens, reflector cup, chip, gold bond wire). The LED shines in its colour.

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { LED_COLORS } from "../catalog/parts";
import { S } from "../strings";
import { glowTexture } from "../view3d/textures";
import { Electrons, useCircuitOn } from "./charges3d";
import { type DiodeState, I_WORK, dcFlow, depletion, solveDiode } from "./dc";
import { type Profile, ringProfile } from "./geometry";
import { Block, type Look, Piece, TIN, Turned, Wire } from "./pieces";

type V3 = [number, number, number];
const P = () => S.study.diode.pieces;

export function diodeFrame(st: DiodeState, view: string): { center: V3; radius: number } {
  const out = view === "exploded";
  if (st.model === "junction") return out ? { center: [0, 2.8, 0], radius: 6.6 } : { center: [0, 2.8, 0], radius: 5.4 };
  if (st.model === "diode") return out ? { center: [0, 3.2, 0], radius: 6.8 } : { center: [0, 2.3, 0], radius: 5.2 };
  return out ? { center: [0, 6, 0], radius: 7.2 } : { center: [0, 4.6, 0], radius: 5.4 };
}

export function Diode3D({ st }: { st: DiodeState }) {
  if (st.model === "junction") return <Junction st={st} />;
  if (st.model === "diode") return <Rectifier />;
  return <Led st={st} />;
}

// ---- the PN junction, made large ---------------------------------------------------------------------------------------
const textures = new Map<string, THREE.Texture>();
/** a hole (a red ring with a +), a free electron (a blue dot with a −), a fixed ion (a square with its sign) */
function carrierTexture(kind: "hole" | "electron" | "ion+" | "ion-") {
  let t = textures.get(kind);
  if (t) return t;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const red = "#ff3b30";
  const blue = "#0a84ff";
  if (kind === "hole") {
    g.strokeStyle = red;
    g.lineWidth = 7;
    g.beginPath();
    g.arc(32, 32, 25, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = red;
    g.fillRect(20, 29, 24, 6);
    g.fillRect(29, 20, 6, 24);
  } else if (kind === "electron") {
    g.fillStyle = blue;
    g.beginPath();
    g.arc(32, 32, 28, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#ffffff";
    g.fillRect(18, 29, 28, 6);
  } else {
    g.fillStyle = kind === "ion+" ? "#ff9f0a" : "#5e5ce6";
    g.fillRect(8, 8, 48, 48);
    g.fillStyle = "#ffffff";
    g.fillRect(18, 29, 28, 6);
    if (kind === "ion+") g.fillRect(29, 18, 6, 28);
  }
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  textures.set(kind, t);
  return t;
}

const J = { half: 3, side: 2.4, yc: 3.2, w0: 1.4 };
const P_LOOK: Look = { color: "#ff9a9a", rough: 0.4, opacity: 0.32 };
const N_LOOK: Look = { color: "#8fb8ff", rough: 0.4, opacity: 0.32 };
const CONTACT: Look = { color: "#c9ccd1", metal: 0.6, rough: 0.3 };

/** a cloud of carriers in one region: they wander a little, drift towards the junction while current flows forward (and
 * vanish there, meeting the others), and keep out of the depletion zone */
function Carriers({ kind, width, flow, count = 70 }: { kind: "hole" | "electron"; width: number; flow: number; count?: number }) {
  const { half, side, yc } = J;
  const sign = kind === "hole" ? -1 : 1;
  const geo = useMemo(() => {
    // scattered places to start from (the same every time: a small seeded generator)
    let seed = sign > 0 ? 7 : 3;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const a = new Float32Array(count * 3);
    for (let k = 0; k < count; k++) {
      a[3 * k] = sign * (0.2 + rnd() * (half - 0.25));
      a[3 * k + 1] = yc + (rnd() - 0.5) * side * 0.9;
      a[3 * k + 2] = (rnd() - 0.5) * side * 0.9;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(a, 3));
    return g;
  }, [count, sign, half, side, yc]);
  const fov = 30;
  const px = 0.32 / Math.tan(THREE.MathUtils.degToRad(fov / 2));
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.1);
    const pos = geo.getAttribute("position") as THREE.BufferAttribute;
    const pts = pos.array as Float32Array;
    const edge = width / 2;
    const v = Math.max(0, flow) * 2.2;
    for (let k = 0; k < count; k++) {
      let x = pts[3 * k];
      // towards the junction (holes go +x, electrons −x) while current flows, and a little thermal wandering
      x += -sign * v * d + (Math.random() - 0.5) * 0.25 * d;
      let y = pts[3 * k + 1] + (Math.random() - 0.5) * 0.25 * d;
      let z = pts[3 * k + 2] + (Math.random() - 0.5) * 0.25 * d;
      if (sign * x < edge) {
        // reached the depletion zone: forward, it meets a carrier of the other kind (recombines) and a new one comes in
        // from the contact; otherwise it is pushed back out
        x = v > 0.01 ? sign * (half - Math.random() * 0.3) : sign * (edge + Math.random() * 0.25);
      }
      if (sign * x > half - 0.05) x = sign * (half - 0.05);
      y = Math.min(yc + side * 0.45, Math.max(yc - side * 0.45, y));
      z = Math.min(side * 0.45, Math.max(-side * 0.45, z));
      pts[3 * k] = x;
      pts[3 * k + 1] = y;
      pts[3 * k + 2] = z;
    }
    pos.needsUpdate = true;
    geo.computeBoundingSphere();
  });
  return (
    <points geometry={geo}>
      <pointsMaterial map={carrierTexture(kind)} size={px} sizeAttenuation transparent alphaTest={0.3} depthWrite={false} />
    </points>
  );
}

/** the fixed ions of the depletion zone: − on the P side, + on the N side */
function Ions({ width }: { width: number }) {
  const { yc, side } = J;
  const rows = [-0.3, 0, 0.3];
  return (
    <group>
      {(["ion-", "ion+"] as const).map((kind) =>
        rows.flatMap((ry) =>
          rows.map((rz) => (
            <sprite
              key={`${kind}${ry}${rz}`}
              position={[(kind === "ion-" ? -1 : 1) * width * 0.25, yc + ry * side, rz * side]}
              scale={[0.26, 0.26, 1]}
            >
              <spriteMaterial map={carrierTexture(kind)} transparent depthWrite={false} />
            </sprite>
          )),
        ),
      )}
    </group>
  );
}

/** recombination: small flashes on the junction while current flows */
function Flashes({ flow, color = "#fff3b0" }: { flow: number; color?: string }) {
  const group = useRef<THREE.Group>(null);
  useFrame(() => {
    const g = group.current;
    if (!g) return;
    g.children.forEach((s) => {
      const m = (s as THREE.Sprite).material as THREE.SpriteMaterial;
      if (Math.random() < 0.18) {
        s.position.set((Math.random() - 0.5) * 0.2, J.yc + (Math.random() - 0.5) * J.side * 0.8, (Math.random() - 0.5) * J.side * 0.8);
        m.opacity = Math.min(1, flow) * (0.5 + Math.random() * 0.5);
      } else m.opacity *= 0.8;
    });
  });
  if (flow <= 0.01) return null;
  return (
    <group ref={group}>
      {Array.from({ length: 10 }, (_, k) => (
        <sprite key={k} scale={[0.6, 0.6, 1]}>
          <spriteMaterial map={glowTexture()} color={color} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
      ))}
    </group>
  );
}

function Junction({ st }: { st: DiodeState }) {
  const on = useCircuitOn();
  const s = solveDiode(st);
  const u = on ? s.u : 0;
  const w = J.w0 * depletion(u);
  const flow = on ? s.i / I_WORK.junction : 0;
  const { half, side, yc } = J;
  const lead = (sd: number): V3[] => [
    [sd * (half + 0.3), yc, 0],
    [sd * (half + 1.3), yc, 0],
    [sd * (half + 1.6), yc - 0.4, 0],
    [sd * (half + 1.6), 0.2, 0],
  ];
  return (
    <group>
      <Piece
        offset={[-1.6, 0, 0]}
        label={{ text: P().p, at: [-half * 0.6, yc + side / 2, -side * 0.3], to: [-1.2, 1.6, -0.4], views: ["outside", "cut", "exploded", "xray"] }}
      >
        <mesh position={[-half / 2, yc, 0]}>
          <boxGeometry args={[half, side, side]} />
          <meshStandardMaterial color={P_LOOK.color} transparent opacity={P_LOOK.opacity} depthWrite={false} roughness={0.4} />
        </mesh>
        <Carriers kind="hole" width={w} flow={flow} />
      </Piece>
      <Piece
        offset={[1.6, 0, 0]}
        label={{ text: P().n, at: [half * 0.6, yc + side / 2, -side * 0.3], to: [1.2, 1.6, -0.4], views: ["outside", "cut", "exploded", "xray"] }}
      >
        <mesh position={[half / 2, yc, 0]}>
          <boxGeometry args={[half, side, side]} />
          <meshStandardMaterial color={N_LOOK.color} transparent opacity={N_LOOK.opacity} depthWrite={false} roughness={0.4} />
        </mesh>
        <Carriers kind="electron" width={w} flow={flow} />
      </Piece>
      <Piece
        hidden={["exploded"]}
        label={{ text: P().zone, at: [0, yc - side / 2, side / 2], to: [0.6, -1.4, 1.2], views: ["outside", "cut", "xray"] }}
      >
        <mesh position={[0, yc, 0]}>
          <boxGeometry args={[w, side * 1.01, side * 1.01]} />
          <meshBasicMaterial color="#8e8e93" transparent opacity={0.22} depthWrite={false} />
        </mesh>
        <Ions width={w} />
        <Flashes flow={flow} />
      </Piece>
      {[-1, 1].map((sd) => (
        <Piece
          key={sd}
          offset={[sd * 3, 0, 0]}
          label={
            sd < 0
              ? [
                  { text: P().contact, at: [-half - 0.15, yc + side * 0.4, side * 0.4], to: [-1.2, 1.2, 0.6] },
                  { text: P().anode, at: [-half - 1.6, 1.2, 0], to: [-1.4, -0.4, 0.6] },
                ]
              : { text: P().cathode, at: [half + 1.6, 1.2, 0], to: [1.4, -0.4, 0.6] }
          }
        >
          <mesh position={[sd * (half + 0.15), yc, 0]} castShadow>
            <boxGeometry args={[0.3, side + 0.2, side + 0.2]} />
            <meshStandardMaterial color={CONTACT.color} metalness={0.6} roughness={0.3} />
          </mesh>
          <Wire points={lead(sd)} look={TIN} />
          <Electrons points={sd < 0 ? [...lead(-1)].reverse() : lead(1)} side={sd < 0 ? "+" : "-"} drift={dcFlow.drift} />
        </Piece>
      ))}
    </group>
  );
}

// ---- the silicon diode (1N4007) ----------------------------------------------------------------------------------------
const EPOXY: Look = { color: "#2b2d31", rough: 0.45 };
const SILVER: Look = { color: "#d7dbe0", rough: 0.4, metal: 0.3 };
const SLUG: Look = { color: "#c9ccd1", metal: 0.6, rough: 0.3 };

function Rectifier() {
  const yc = 3.4;
  const half = 2.6;
  const pos: V3 = [0, yc, 0];
  const lead = (sd: number): V3[] => [
    [sd * 1.6, yc, 0],
    [sd * (half + 1.2), yc, 0],
    [sd * (half + 1.5), yc - 0.4, 0],
    [sd * (half + 1.5), 0.2, 0],
  ];
  const path = [...[...lead(-1)].reverse(), ...lead(1)];
  return (
    <group>
      <Piece
        offset={[0, 3, 0]}
        shell
        label={[
          { text: P().body, at: [-1.4, yc + 1.0, -0.6], to: [-1.6, 1.8, -0.4] },
          { text: P().band, at: [1.9, yc + 1.0, -0.6], to: [1.4, 1.8, -0.4] },
        ]}
      >
        <Turned axis="x" profile={ringProfile(0.12, 1.3, -half, half)} look={EPOXY} position={pos} />
        <Turned axis="x" profile={ringProfile(1.29, 1.33, 1.5, 2.1)} look={SILVER} position={pos} />
      </Piece>
      <Piece label={{ text: P().chip, at: [0, yc + 0.5, 0.2], to: [0.8, 2.6, 1.2] }}>
        <Turned axis="x" profile={ringProfile(0, 0.5, -0.16, 0)} look={{ color: "#ff9a9a", rough: 0.4 }} position={pos} />
        <Turned axis="x" profile={ringProfile(0, 0.5, 0, 0.16)} look={{ color: "#8fb8ff", rough: 0.4 }} position={pos} />
      </Piece>
      {[-1, 1].map((sd) => (
        <Piece
          key={sd}
          offset={[sd * 1.8, 0, 0]}
          label={
            sd < 0
              ? [
                  { text: P().slug, at: [-1.0, yc + 0.55, 0.2], to: [-1.0, -2.2, 1.2] },
                  { text: P().anode, at: [-half - 1.5, 1.2, 0], to: [-1.4, -0.4, 0.6] },
                ]
              : { text: P().cathode, at: [half + 1.5, 1.2, 0], to: [1.4, -0.4, 0.6] }
          }
        >
          <Turned axis="x" profile={sd < 0 ? ringProfile(0, 0.55, -1.6, -0.16) : ringProfile(0, 0.55, 0.16, 1.6)} look={SLUG} position={pos} />
          <Wire points={lead(sd)} look={TIN} />
        </Piece>
      ))}
      <Electrons points={path} side="-" drift={dcFlow.drift} />
    </group>
  );
}

// ---- the LED -----------------------------------------------------------------------------------------------------------
const GOLD: Look = { color: "#e0b84c", metal: 0.7, rough: 0.3 };
const FRAME: Look = { color: "#c9ccd1", metal: 0.55, rough: 0.35 };

/** the epoxy lens: a rim, a cylinder and a dome */
function lensProfile(): Profile {
  const n = 12;
  const dome: [number, number][] = Array.from({ length: n + 1 }, (_, k) => [
    2.5 * Math.cos((k / n) * (Math.PI / 2)),
    6.6 + 2.5 * Math.sin((k / n) * (Math.PI / 2)),
  ]);
  return [[0, 3.4], [2.9, 3.4], [2.9, 3.9], [2.5, 3.9], ...dome];
}

function Led({ st }: { st: DiodeState }) {
  const on = useCircuitOn();
  const s = solveDiode(st);
  const c = LED_COLORS[st.color] ?? LED_COLORS.red;
  const bright = st.burnt || !on ? 0 : Math.min(1.5, Math.max(0, s.i) / 0.02);
  const domeGlow = (): [string, number] => (bright > 0.01 ? [c.glow, bright * 0.9] : ["#000000", 0]);
  const chipAt: V3 = [0.55, 6.2, 0];
  const anodeLead: V3[] = [
    [-0.7, 0, 0],
    [-0.7, 3.6, 0],
  ];
  const cathodeLead: V3[] = [
    [0.7, 3.6, 0],
    [0.7, 1.0, 0],
  ];
  const bond: V3[] = [
    [0.55, 6.32, 0],
    [0.2, 6.95, 0],
    [-0.4, 6.85, 0],
    [-0.7, 5.6, 0],
  ];
  // the current's way: up the anode, across the bond wire, through the chip, down the cathode
  const path: V3[] = [...anodeLead, [-0.7, 5.6, 0], ...[...bond].reverse().slice(1), chipAt, [0.7, 5.9, 0], ...cathodeLead];
  return (
    <group>
      <Piece offset={[0, 4.2, 0]} shell label={{ text: P().lens, at: [-1.8, 7.8, 0.6], to: [-1.6, 1.2, 0.4] }}>
        <Turned profile={lensProfile()} look={{ color: c.color, rough: 0.08, opacity: 0.42, emit: domeGlow }} segments={64} />
      </Piece>
      <Piece
        label={[
          { text: P().ledChip, at: chipAt, to: [2.6, 1.0, 0.8] },
          { text: P().cup, at: [1.1, 6.2, 0.3], to: [2.6, -0.4, 0.8] },
          { text: P().bond, at: [0.0, 6.92, 0], to: [-1.6, 1.4, 0.6] },
        ]}
      >
        {/* the cathode's frame, with the reflector cup on top, and the anode's post */}
        <Block size={[0.9, 2.4, 0.45]} look={FRAME} position={[0.7, 3.5, 0]} whole />
        <Turned
          profile={[
            [0, 5.85],
            [0.62, 5.85],
            [0.62, 6.35],
            [0.52, 6.35],
            [0.3, 6.05],
            [0, 6.05],
          ]}
          look={FRAME}
          position={[0.55, 0, 0]}
          whole
        />
        <Block size={[0.5, 2.0, 0.45]} look={FRAME} position={[-0.7, 3.6, 0]} whole />
        <mesh position={chipAt}>
          <boxGeometry args={[0.3, 0.22, 0.3]} />
          <meshStandardMaterial
            color={st.burnt ? "#3a3a3c" : "#d8d8dc"}
            emissive={bright > 0.01 ? c.glow : "#000000"}
            emissiveIntensity={0.4 + bright * 2.4}
          />
        </mesh>
        <Wire points={bond} look={GOLD} r={0.025} />
        <Electrons points={path} side="-" drift={dcFlow.drift} spacing={0.35} size={0.24} />
        {bright > 0.01 && (
          <group position={chipAt}>
            <pointLight color={c.glow} intensity={bright * 30} distance={25} decay={1.6} />
            <sprite scale={[2 + bright * 5, 2 + bright * 5, 1]}>
              <spriteMaterial
                map={glowTexture()}
                color={c.glow}
                transparent
                opacity={Math.min(1, bright)}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </sprite>
          </group>
        )}
      </Piece>
      <Piece
        label={[
          { text: P().anodeLong, at: [-0.7, 1.4, 0], to: [-1.8, -0.2, 0.6] },
          { text: P().cathodeShort, at: [0.7, 1.8, 0], to: [1.8, -0.4, 0.6] },
        ]}
      >
        <Wire points={anodeLead} look={TIN} r={0.09} />
        <Wire points={cathodeLead} look={TIN} r={0.09} />
      </Piece>
    </group>
  );
}
