"use client";
// Electricity Lab, study of parts: the capacitor's four models in 3D, each made of its real pieces (plates, insulator,
// foils, casing, leads…), so they can be cut open, pulled apart and seen through.

import { useMemo } from "react";
import { S } from "../strings";
import { labelTexture } from "../view3d/textures";
import { type CapState, EPS_R, ceramicCode, electrolyticSize, filmCode } from "./capacitor";
import { type Profile, arcGeometry, ringProfile, rounded } from "./geometry";
import { Electrons, FieldLines, PlateCharges, useCircuitOn } from "./charges3d";
import { ALU, Block, type Look, Mat, Piece, RUBBER, Rings, TIN, Turned, Wire, useStudyView } from "./pieces";

type V3 = [number, number, number];
const P = () => S.study.capacitor.pieces;

/** where the camera looks and how much it must take in, for a model and a view */
export function capFrame(st: CapState, view: string): { center: V3; radius: number } {
  const out = view === "exploded";
  switch (st.model) {
    case "plane":
      return out ? { center: [0, 5, 0], radius: 10.5 } : { center: [0, 4.8, 0], radius: 8 };
    case "ceramic":
      return out ? { center: [0, 4.8, 0], radius: 8.5 } : { center: [0, 4.6, 0], radius: 6.4 };
    case "electrolytic": {
      const { r, h } = electrolyticSize(st.c.electrolytic, st.u.electrolytic);
      return out
        ? { center: [r * 0.6, (5.6 + h + h + 1.2) / 2 - 0.6, 0], radius: 5.2 + h * 0.9 + r * 0.6 }
        : { center: [0, (5.6 + h) / 2, 0], radius: 3.2 + (5.6 + h) / 2 };
    }
    case "film":
      return out ? { center: [0, 4.8, 0], radius: 8.6 } : { center: [0, 3.8, 0], radius: 5.8 };
  }
}

export function Capacitor3D({ st }: { st: CapState }) {
  switch (st.model) {
    case "plane":
      return <Plane st={st} />;
    case "ceramic":
      return <Ceramic st={st} />;
    case "electrolytic":
      return <Electrolytic st={st} />;
    case "film":
      return <Film st={st} />;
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

// ---- the plane capacitor (school model) ---------------------------------------------------------------------------
const DIELECTRIC_LOOK: Record<string, Look> = {
  paper: { color: "#efe3c4", rough: 0.95 },
  plastic: { color: "#8cc8e6", rough: 0.35, opacity: 0.82 },
  glass: { color: "#cfe8ea", rough: 0.06, opacity: 0.42 },
};
const STAND: Look = { color: "#3a3f4b", rough: 0.5 };
const BASE: Look = { color: "#dfe3ea", rough: 0.55 };

function Plane({ st }: { st: CapState }) {
  const a = Math.sqrt(st.s) * 0.45;
  const t = 0.22;
  const g = 0.5 + st.d * 0.42;
  const standH = 2.4;
  const baseH = 0.5;
  const y0 = baseH + standH;
  const yc = y0 + a / 2;
  const top = y0 + a;
  const xa = -(g / 2 + t / 2);
  const xb = g / 2 + t / 2;
  const baseW = g + 2 * t + 5;
  const baseD = Math.max(3, a * 0.55);
  const slab = st.dielectric !== "air";
  const on = useCircuitOn();
  return (
    <group>
      <Piece offset={[0, -1.4, 0]} label={{ text: P().base, at: [baseW * 0.32, baseH, baseD / 2], to: [2.4, -1.4, 1.6] }}>
        <Block size={[baseW, baseH, baseD]} look={BASE} />
      </Piece>
      {[xa, xb].map((x, i) => (
        <group key={i}>
          <Piece
            offset={[i ? 3.2 : -3.2, 0, 0]}
            label={i ? undefined : { text: P().stand, at: [x, baseH + standH * 0.45, 0.28], to: [-3, -0.4, 1.6] }}
          >
            <Turned profile={ringProfile(0, 0.28, baseH, y0 + 0.2)} look={STAND} position={[x, 0, 0]} />
          </Piece>
          <Piece
            offset={[i ? 3.2 : -3.2, 1.3, 0]}
            shell
            label={i ? undefined : { text: P().plate, at: [x, yc + a * 0.3, a / 2], to: [-3.4, 1.6, 1] }}
          >
            <Block size={[t, a, a]} look={{ ...ALU, charge: i ? "-" : "+" }} position={[x, y0, 0]} whole />
            <PlateCharges x={i ? x - t / 2 : x + t / 2} towards={i ? -1 : 1} yc={yc} a={a} sign={i ? "-" : "+"} />
          </Piece>
          <Piece offset={[i ? 3.2 : -3.2, 2.4, 0]} label={i ? { text: P().terminal, at: [x, top + 0.7, 0], to: [2.6, 1.3, 0] } : undefined}>
            <Turned
              profile={ringProfile(0, 0.34, top, top + 0.75)}
              look={{ color: i ? "#2b2d31" : "#e5484d", rough: 0.45 }}
              position={[x, 0, 0]}
              whole
            />
            {/* the wires to the circuit, while it is on */}
            {on && (
              <Wire
                points={[
                  [x, top + 0.75, 0],
                  [x, top + 2.4, 0],
                  [x + (i ? 2.6 : -2.6), top + 2.4, 0],
                ]}
                look={{ color: i ? "#2b2d31" : "#e5484d", rough: 0.5 }}
                r={0.1}
              />
            )}
            <Electrons
              points={[
                [x, top, 0],
                [x, top + 2.4, 0],
                [x + (i ? 2.6 : -2.6), top + 2.4, 0],
              ]}
              side={i ? "-" : "+"}
            />
          </Piece>
        </group>
      ))}
      <Piece hidden={["exploded"]}>
        <FieldLines x0={xa + t / 2} x1={xb - t / 2} yc={yc} a={a} />
      </Piece>
      {slab && (
        <Piece
          offset={[0, a * 0.32 + 1.4, 0]}
          shell
          label={{ text: `${P().dielectric} · εr = ${EPS_R[st.dielectric]}`, at: [0, yc + a * 0.2, a * 0.46], to: [3.4, 0.9, 1.8] }}
        >
          <Block size={[g * 0.96, a * 0.94, a * 0.94]} look={DIELECTRIC_LOOK[st.dielectric]} position={[0, y0 + a * 0.03, 0]} />
        </Piece>
      )}
    </group>
  );
}

// ---- the ceramic disc ---------------------------------------------------------------------------------------------
const COATING: Look = { color: "#d8873a", rough: 0.55 };
const SILVER: Look = { color: "#eceef1", metal: 0.55, rough: 0.25 };
const CERAMIC: Look = { color: "#efe8da", rough: 0.75 };

/** half of the rounded coating around the disc (front: y > 0 once turned to face the camera), hollow inside */
function coatingProfile(rIn: number, rc: number, half: number, cavity: number, front: boolean): Profile {
  const k = Math.min(0.32, half * 0.6);
  if (front) return [[0, cavity], [rIn, cavity], [rIn, 0], [rc, 0], ...rounded([rc, 0], [rc, half], [0, half], k), [0, half]];
  return [[0, -half], ...rounded([0, -half], [rc, -half], [rc, 0], k), [rc, 0], [rIn, 0], [rIn, -cavity], [0, -cavity]];
}

function Ceramic({ st }: { st: CapState }) {
  const view = useStudyView();
  const c = st.c.ceramic;
  const R = Math.min(2.8, Math.max(1.5, 2.0 + 0.25 * Math.log10(c / 1e-9))) + (st.u.ceramic >= 500 ? 0.3 : 0);
  const rc = R + 0.3;
  const half = 0.7;
  const yc = 7.4;
  const pos: V3 = [0, yc, 0];
  const lead = (x: number, z: number): V3[] => [
    [x, yc - R * 0.5, z],
    [x, yc - rc - 0.25, z],
    [x * 1.5, yc - rc - 1.1, z * 0.3],
    [x * 1.5, 0.1, z * 0.3],
  ];
  return (
    <group>
      <Piece offset={[0, 0, 5]} shell label={{ text: P().coating, at: [-rc * 0.62, yc + rc * 0.62, half * 0.8], to: [-2.6, 1.8, 0.6] }}>
        <Turned axis="z" profile={coatingProfile(R + 0.02, rc, half, 0.42, true)} look={COATING} position={pos} />
        {view === "outside" && (
          <>
            <Print text={ceramicCode(c)} position={[0, yc + 0.25, half + 0.01]} size={[1.7, 0.64]} color="#4a2a10" />
            <Print text={`${st.u.ceramic}V`} position={[0, yc - 0.45, half + 0.01]} size={[1.3, 0.48]} color="#4a2a10" />
          </>
        )}
      </Piece>
      <Piece offset={[0, 0, -5]} shell>
        <Turned axis="z" profile={coatingProfile(R + 0.02, rc, half, 0.42, false)} look={COATING} position={pos} />
      </Piece>
      <Piece
        offset={[0, 0, 2.5]}
        label={[
          { text: P().silver, at: [R * 0.55, yc, 0.375], to: [3.2, 1.7, 1.6] },
          { text: P().lead, at: [-1.35, 2.2, 0.13], to: [-2.4, 0, 0.6] },
        ]}
      >
        <Turned axis="z" profile={ringProfile(0, R - 0.25, 0.33, 0.41)} look={{ ...SILVER, charge: "+" }} position={pos} />
        <Wire points={lead(-0.9, 0.44)} />
        <Electrons points={lead(-0.9, 0.44)} side="+" />
      </Piece>
      <Piece offset={[0, 0, 0]} label={{ text: P().ceramic, at: [R * 0.82, yc, 0], to: [3.4, 0.5, 2.4] }}>
        <Turned axis="z" profile={ringProfile(0, R, -0.33, 0.33)} look={CERAMIC} position={pos} />
      </Piece>
      <Piece offset={[0, 0, -2.5]}>
        <Turned axis="z" profile={ringProfile(0, R - 0.25, -0.41, -0.33)} look={{ ...SILVER, charge: "-" }} position={pos} />
        <Wire points={lead(0.9, -0.44)} />
        <Electrons points={lead(0.9, -0.44)} side="-" />
      </Piece>
    </group>
  );
}

// ---- the electrolytic (aluminium) capacitor -----------------------------------------------------------------------
const SLEEVE: Look = { color: "#2f5fb8", rough: 0.45 };
const STRIPE: Look = { color: "#d3d9e2", rough: 0.5 };
const ANODE: Look = { color: "#e6e9ed", metal: 0.5, rough: 0.3 };
const OXIDE: Look = { color: "#6f84b8", rough: 0.4 };
const PAPER: Look = { color: "#d9c39a", rough: 0.9 };
const CATHODE: Look = { color: "#bcc2ca", metal: 0.45, rough: 0.38 };
const STRIPE_AT = -0.45;

function Electrolytic({ st }: { st: CapState }) {
  const view = useStudyView();
  const c = st.c.electrolytic;
  const u = st.u.electrolytic;
  const { r, h } = electrolyticSize(c, u);
  const y0 = 5.6;
  const rc = r - 0.005;
  const lx = Math.min(0.8, r * 0.45);
  // the roll: anode + oxide, paper, cathode, paper, turn after turn
  const roll = useMemo(() => {
    const layers: Record<"anode" | "oxide" | "paper" | "cathode", [number, number, number, number][]> = {
      anode: [],
      oxide: [],
      paper: [],
      cathode: [],
    };
    const seq: [keyof typeof layers, number][] = [
      ["anode", 0.05],
      ["oxide", 0.018],
      ["paper", 0.06],
      ["cathode", 0.04],
      ["paper", 0.06],
    ];
    const ya = 0.95;
    const yb = h - 0.3;
    let at = 0.3;
    while (at + 0.228 <= rc - 0.14)
      for (const [k, t] of seq) {
        const tall = k === "paper" ? 0.06 : 0;
        layers[k].push([at, at + t, ya - tall, yb + tall]);
        at += t;
      }
    return layers;
  }, [h, rc]);
  const sheetH = h - 1.6;
  const signs = [0.3, 0.5, 0.7];
  const printAt = 0.6;
  const pr = r + 0.09;
  return (
    <group position={[0, y0, 0]}>
      <Piece
        offset={[-(2 * r + 2.3), 0, 0]}
        shell
        label={[
          { text: P().sleeve, at: [-r * 0.72, h * 0.78, r * 0.72], to: [-2.8, 1.4, 0.6] },
          { text: P().stripe, at: [pr * Math.sin(STRIPE_AT), h * 0.3, pr * Math.cos(STRIPE_AT)], to: [-2.6, -1.4, 1] },
        ]}
      >
        <Turned
          profile={[
            [r, 0.05],
            [r + 0.07, 0.05],
            [r + 0.07, h],
            [r - 0.12, h],
            [r - 0.12, h - 0.06],
            [r, h - 0.06],
            [r, 0.05],
          ]}
          look={SLEEVE}
        />
        <mesh geometry={arcGeometry(ringProfile(r + 0.07, r + 0.085, 0.3, h - 0.12), STRIPE_AT - 0.38, 0.76)}>
          <Mat {...STRIPE} />
        </mesh>
        {signs.map((k) => (
          // the − signs printed on the stripe
          <mesh key={k} position={[pr * Math.sin(STRIPE_AT), h * k, pr * Math.cos(STRIPE_AT)]} rotation={[0, STRIPE_AT, 0]}>
            <boxGeometry args={[r * 0.32, 0.1, 0.02]} />
            <Mat color="#2f5fb8" rough={0.45} />
          </mesh>
        ))}
        {view !== "cut" && view !== "xray" && (
          <>
            <Print
              text={c >= 1e-3 ? `${+(c * 1e6).toPrecision(4)}µF` : `${+(c * 1e6).toPrecision(3)}µF`}
              position={[pr * Math.sin(printAt), h * 0.62, pr * Math.cos(printAt)]}
              rotation={[0, printAt, 0]}
              size={[1.6, 0.6]}
            />
            <Print
              text={`${u}V`}
              position={[pr * Math.sin(printAt), h * 0.47, pr * Math.cos(printAt)]}
              rotation={[0, printAt, 0]}
              size={[1.2, 0.45]}
            />
          </>
        )}
      </Piece>
      <Piece
        offset={[0, h + 1.2, 0]}
        shell
        label={[
          { text: P().can, at: [rc - 0.03, h * 0.82, 0], to: [2.6, 1.2, 0.6] },
          { text: P().vent, at: [-rc * 0.35, h, -rc * 0.2], to: [-1.6, 2, -0.6] },
        ]}
      >
        <Turned
          profile={[
            [rc - 0.06, 0.3],
            [rc, 0.3],
            [rc, h - 0.02],
            [0, h - 0.02],
            [0, h - 0.09],
            [rc - 0.06, h - 0.09],
            [rc - 0.06, 0.3],
          ]}
          look={ALU}
        />
        {[0, Math.PI / 2].map((a) => (
          <mesh key={a} position={[0, h - 0.015, 0]} rotation={[0, a + Math.PI / 4, 0]}>
            <boxGeometry args={[rc * 1.3, 0.02, 0.07]} />
            <meshStandardMaterial color="#8d939b" metalness={0.6} roughness={0.5} />
          </mesh>
        ))}
      </Piece>
      <Piece offset={[0, 0, 0]} label={{ text: P().roll, at: [rc * 0.5, h * 0.5, 0], to: [3.4, 0.2, 2] }}>
        <Rings rings={roll.anode} look={{ ...ANODE, charge: "+" }} />
        <Rings rings={roll.oxide} look={OXIDE} />
        <Rings rings={roll.paper} look={PAPER} />
        <Rings rings={roll.cathode} look={{ ...CATHODE, charge: "-" }} />
      </Piece>
      <Piece
        offset={[0, -1.7, 0]}
        label={[
          { text: P().seal, at: [rc * 0.55, 0.4, 0], to: [3, -1, 1.6] },
          { text: `${P().lead} +`, at: [lx, -y0 * 0.55, 0], to: [2, -0.4, 0.4] },
          { text: `${P().lead} −`, at: [-lx, -y0 * 0.45, 0], to: [-2.2, -0.4, 0.4] },
        ]}
      >
        <Turned profile={ringProfile(0, rc - 0.06, 0.05, 0.75)} look={RUBBER} />
        {[lx, -lx].map((x) => (
          <group key={x}>
            <Block size={[0.3, 0.95, 0.05]} look={ALU} position={[x, 0.2, 0]} whole />
            <Wire
              points={[
                [x, 0.5, 0],
                [x, x > 0 ? -y0 + 0.05 : -y0 + 0.9, 0],
              ]}
              look={TIN}
            />
            <Electrons
              points={[
                [x, 1.1, 0],
                [x, x > 0 ? -y0 + 0.05 : -y0 + 0.9, 0],
              ]}
              side={x > 0 ? "+" : "-"}
            />
          </group>
        ))}
      </Piece>
      {/* the roll's layers, unrolled beside it (exploded view only) */}
      <Piece
        offset={[2 * r + 2.6, 0, 0]}
        hidden={["outside", "cut", "xray"]}
        label={[
          { text: P().anode, at: [-1.3, 1.1 + sheetH, 0.75], to: [-1.4, 1.2, 0.6], views: ["exploded"] },
          { text: P().oxide, at: [1.1, 1.1 + sheetH * 0.82, 0.79], to: [2, 1.4, 0.8], views: ["exploded"] },
          { text: P().paper, at: [1.6, 1.35 + sheetH * 0.6, 0.25], to: [2.2, 0.4, 0.6], views: ["exploded"] },
          { text: P().cathode, at: [2.15, 1.6 + sheetH * 0.4, -0.25], to: [2.2, -0.6, 0.6], views: ["exploded"] },
        ]}
      >
        {(
          [
            [{ ...ANODE, charge: "+" }, 0.75, 0],
            [PAPER, 0.25, 1],
            [{ ...CATHODE, charge: "-" }, -0.25, 2],
            [PAPER, -0.75, 3],
          ] as [Look, number, number][]
        ).map(([look, z, i]) => (
          <Block key={i} size={[2.6, sheetH, 0.03]} look={look} position={[i * 0.55, 1.1 + i * 0.25, z]} whole />
        ))}
        <Block size={[2.5, sheetH - 0.1, 0.012]} look={OXIDE} position={[0, 1.15, 0.77]} whole />
      </Piece>
    </group>
  );
}

// ---- the film capacitor -------------------------------------------------------------------------------------------
const BOX: Look = { color: "#e2b33c", rough: 0.5 };
const FILM: Look = { color: "#f3d68c", rough: 0.35, opacity: 0.92 };
const METAL: Look = { color: "#cfd4db", metal: 0.5, rough: 0.3 };
const CONTACT: Look = { color: "#b3b7bd", metal: 0.4, rough: 0.6 };

/** a box with its centre at `at` */
function Slab({ size, at, look }: { size: V3; at: V3; look: Look }) {
  return (
    <mesh position={at} castShadow receiveShadow>
      <boxGeometry args={size} />
      <Mat {...look} />
    </mesh>
  );
}

function Film({ st }: { st: CapState }) {
  const view = useStudyView();
  const cut = view === "cut";
  const c = st.c.film;
  const u = st.u.film;
  const k = Math.min(1, Math.max(0, Math.log10(c / 1e-9) / 3)) + 0.12 * Math.log10(u / 63);
  const w = 3.4 + 2 * k;
  const h = 2.4 + 1.2 * k;
  const d = 1.4 + 1.0 * k;
  const y0 = 4.2;
  const wall = 0.14;
  const wi = w - 2 * wall - 0.2;
  const hi = h - 2 * wall - 0.25;
  const di = d - 2 * wall - 0.1;
  const yi = y0 + wall + 0.12 + hi / 2;
  const n = 10 + Math.round(6 * k);
  const pitch = di / n;
  const wl = wi - 0.44 - 0.25;
  const ex = wi / 2 - 0.11;
  const lx = w / 2 - 0.6;
  const layers = Array.from({ length: n }, (_, i) => {
    const z = -di / 2 + pitch * (i + 0.5);
    const side = i % 2 ? 1 : -1;
    const x0 = side * 0.125 - wl / 2;
    const x1 = side * 0.125 + wl / 2;
    // cut open: the layers in front lose their right half
    const xb = cut && z > 0 ? Math.min(x1, 0) : x1;
    return { z, x0, x1: xb, side, i };
  });
  return (
    <group>
      <Piece offset={[0, h + 1.7, 0]} shell label={{ text: P().box, at: [w * 0.3, y0 + h, -d * 0.3], to: [2.4, 1.2, -0.4] }}>
        <Block size={[w, h, d]} look={BOX} wall={wall} position={[0, y0, 0]} />
        {view === "outside" && (
          <>
            <Print text={filmCode(c)} position={[0, y0 + h * 0.62, d / 2 + 0.01]} size={[1.9, 0.7]} color="#3a2a10" />
            <Print text={`J${u}`} position={[0, y0 + h * 0.36, d / 2 + 0.01]} size={[1.4, 0.52]} color="#3a2a10" />
          </>
        )}
      </Piece>
      {layers.map((l) => (
        <Piece
          key={l.i}
          offset={[0, 0, (l.i - (n - 1) / 2) * 0.34]}
          label={
            l.i === n - 1
              ? [
                  { text: P().film, at: [-0.05, yi + hi * 0.2, l.z - pitch * 0.12], to: [2.8, 1.5, 1.2] },
                  { text: P().metal, at: [-0.05, yi - hi * 0.25, l.z + pitch * 0.32], to: [2.8, -0.8, 1.4] },
                ]
              : undefined
          }
        >
          <Slab size={[l.x1 - l.x0, hi, pitch * 0.66]} at={[(l.x0 + l.x1) / 2, yi, l.z - pitch * 0.12]} look={FILM} />
          <Slab
            size={[l.x1 - l.x0 - 0.1, hi - 0.08, pitch * 0.22]}
            at={[(l.x0 + l.x1) / 2 - 0.05 * l.side, yi, l.z + pitch * 0.32]}
            look={{ ...METAL, charge: l.side < 0 ? "+" : "-" }}
          />
        </Piece>
      ))}
      {[-1, 1].map((s) => {
        const half = cut && s > 0;
        return (
          <Piece
            key={s}
            offset={[s * 2, 0, 0]}
            label={
              s < 0
                ? [
                    { text: P().contact, at: [-ex - 0.11, yi + hi * 0.3, di * 0.3], to: [-2.2, 1, 1] },
                    { text: P().lead, at: [-lx, 1.6, 0], to: [-1.8, -0.4, 0.6] },
                  ]
                : undefined
            }
          >
            <Slab size={[0.22, hi, half ? di / 2 : di]} at={[s * ex, yi, half ? -di / 4 : 0]} look={CONTACT} />
            <Wire
              points={[
                [s * ex, yi - hi / 2 + 0.1, 0],
                [s * lx, y0 + 0.05, 0],
                [s * lx, 0.1, 0],
              ]}
            />
            <Electrons
              points={[
                [s * ex, yi - hi / 2 + 0.1, 0],
                [s * lx, y0 + 0.05, 0],
                [s * lx, 0.1, 0],
              ]}
              side={s < 0 ? "+" : "-"}
            />
          </Piece>
        );
      })}
    </group>
  );
}
