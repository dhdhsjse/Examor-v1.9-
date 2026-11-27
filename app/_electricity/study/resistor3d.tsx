"use client";
// Electricity Lab, study of parts: the resistor in 3D — carbon film and metal film (a ceramic rod coated with a thin
// film cut in a spiral, metal caps, paint and colour bands) and wirewound (a resistance wire wound on a ceramic tube,
// in cement). While the circuit is on, electrons go along the film's spiral, and it glows when it gets too hot.

import { useMemo } from "react";
import { S } from "../strings";
import { labelTexture } from "../view3d/textures";
import { Electrons } from "./charges3d";
import { type ResState, dcFlow, fmtOhm, resistorBands, solveResistor, RES_POWER } from "./dc";
import { type Profile, helixGeometry, helixPoints, ringProfile } from "./geometry";
import { type Look, Mat, Piece, TIN, Turned, Wire, useStudyView } from "./pieces";

type V3 = [number, number, number];
const P = () => S.study.resistor.pieces;
const YC = 3.4;

const CERAMIC: Look = { color: "#f2efe8", rough: 0.7 };
const CAP: Look = { color: "#c9ccd1", metal: 0.6, rough: 0.3 };
const PAINT: Record<"carbon" | "metal", Look> = { carbon: { color: "#d9c7a0", rough: 0.55 }, metal: { color: "#6fa8dc", rough: 0.45 } };
const CEMENT: Look = { color: "#3f7d4f", rough: 0.8 };
const FILM: Record<"carbon" | "metal", string> = { carbon: "#2f2f31", metal: "#b9a26a" };
const NICHROME: Look = { color: "#9aa0a6", metal: 0.6, rough: 0.35 };

/** sizes of each model along x: body half-length, radii */
const SIZE = {
  carbon: { half: 3.2, rOut: 1.18, rMid: 1.02, rod: 0.78, film: 2.0, turns: 6 },
  metal: { half: 3.2, rOut: 1.18, rMid: 1.02, rod: 0.78, film: 2.0, turns: 11 },
  wirewound: { half: 4.2, rOut: 1.7, rMid: 1.7, rod: 1.2, film: 3.3, turns: 16 },
};

export function resistorFrame(st: ResState, view: string): { center: V3; radius: number } {
  const k = st.model === "wirewound" ? 1.25 : 1;
  return view === "exploded" ? { center: [0, 3.4, 0], radius: 7.6 * k } : { center: [0, 2.3, 0], radius: 5.6 * k };
}

/** the paint (or cement) around the body: thick at the caps, thinner in the middle, closed at both ends round the leads */
function coatingProfile(half: number, rOut: number, rMid: number, rIn: number, rInMid: number): Profile {
  const e = half - 1.0;
  const m = half - 1.3;
  return [
    [0.12, -half - 0.1],
    [rOut, -half - 0.1],
    [rOut, -e],
    [rMid, -m],
    [rMid, m],
    [rOut, e],
    [rOut, half + 0.1],
    [0.12, half + 0.1],
    [0.12, half - 0.05],
    [rIn, half - 0.05],
    [rIn, e],
    [rInMid, m],
    [rInMid, -m],
    [rIn, -e],
    [rIn, -half + 0.05],
    [0.12, -half + 0.05],
    [0.12, -half - 0.1],
  ];
}

function Print({ text, position, size }: { text: string; position: V3; size: [number, number] }) {
  const tex = useMemo(() => labelTexture(text, "#f2f2f2", 800, 512, 160), [text]);
  return (
    <mesh position={position}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} depthWrite={false} />
    </mesh>
  );
}

export function Resistor3D({ st }: { st: ResState }) {
  const view = useStudyView();
  const cut = view === "cut";
  const wound = st.model === "wirewound";
  const z = SIZE[st.model];
  const { half, rOut, rMid, rod } = z;
  const s = solveResistor(st);
  // too hot: the film (or the wire) glows red, then orange
  const hot = Math.max(0, Math.min(1.4, (s.heat - 0.6) * 1.2));
  const emit = (): [string, number] => [hot > 0.8 ? "#ff7a1a" : "#ff3b1f", hot];
  const filmR = rod + 0.06;
  const strip = wound ? rod + 0.07 : filmR + 0.02;
  // the current's way: in by the left lead, along the film's spiral (or the wire), out by the right lead
  const { leadA, leadB, path } = useMemo(() => {
    const out = half + 1.1;
    const a: V3[] = [
      [-out - 0.3, 0.2, 0],
      [-out - 0.3, YC - 0.4, 0],
      [-out, YC, 0],
      [-half + 0.2, YC, 0],
    ];
    const b: V3[] = [
      [half - 0.2, YC, 0],
      [out, YC, 0],
      [out + 0.3, YC - 0.4, 0],
      [out + 0.3, 0.2, 0],
    ];
    // electrons follow the film between the groove's turns: half a turn further round than the groove
    const h = helixPoints(-z.film, z.film, strip, z.turns, wound ? Math.PI / 2 : (3 * Math.PI) / 2, 16).map(([x, y, w]) => [x, y + YC, w] as V3);
    return { leadA: a, leadB: b, path: [...a, ...h, ...b] };
  }, [half, strip, z.film, z.turns, wound]);
  const bands = wound ? [] : resistorBands(st.ohms, st.model === "metal" ? 3 : 2);
  const bandX = st.model === "metal" ? [-1.7, -1.15, -0.6, -0.05, 1.5] : [-1.6, -1.0, -0.4, 1.4];
  const pos: V3 = [0, YC, 0];
  return (
    <group>
      <Piece
        offset={[0, 3.4, 0]}
        shell
        label={[
          { text: wound ? P().cement : P().paint, at: [-half * 0.75, YC + rOut * 0.8, -rOut * 0.5], to: [-1.8, 2.2, -0.4] },
          ...(wound ? [] : [{ text: P().bands, at: [bandX[1], YC + rMid * 0.7, -rMid * 0.7] as V3, to: [0.8, 2.4, -0.4] as V3 }]),
        ]}
      >
        <Turned
          axis="x"
          profile={coatingProfile(half, rOut, rMid, wound ? rod + 0.2 : rod + 0.22, wound ? rod + 0.2 : rod + 0.1)}
          look={wound ? CEMENT : PAINT[st.model as "carbon" | "metal"]}
          position={pos}
        />
        {bands.map((b, k) => (
          <Turned
            key={k}
            axis="x"
            profile={ringProfile(rMid - 0.01, rMid + 0.035, bandX[k] - 0.2, bandX[k] + 0.2)}
            look={{ color: b.color, rough: 0.5 }}
            position={pos}
          />
        ))}
        {wound && view === "outside" && (
          <Print text={`${RES_POWER.wirewound}W ${fmtOhm(st.ohms)} J`} position={[0, YC, rOut + 0.02]} size={[4.2, 1.3]} />
        )}
      </Piece>
      {/* the ceramic rod (or tube), and the film with its spiral groove (or the wound wire) */}
      <Piece label={{ text: wound ? P().tube : P().rod, at: [half - 0.6, YC + rod * 0.6, -rod * 0.8], to: [1.4, 2.2, -0.6] }}>
        <Turned axis="x" profile={ringProfile(wound ? rod - 0.35 : 0, rod, -half + 0.3, half - 0.3)} look={CERAMIC} position={pos} />
      </Piece>
      <Piece
        label={
          wound
            ? { text: P().wire, at: [0.4, YC + strip * 0.7, -strip * 0.7], to: [1.2, 2.6, -0.4] }
            : [
                { text: st.model === "metal" ? P().metalFilm : P().carbonFilm, at: [0.9, YC + filmR * 0.7, -filmR * 0.7], to: [1.6, 2.6, -0.6] },
                { text: P().groove, at: [-0.3, YC - filmR * 0.75, filmR * 0.7], to: [1.0, -2.2, 1.2] },
              ]
        }
      >
        {wound ? (
          <mesh geometry={helixGeometry(-z.film, z.film, strip, z.turns, Math.PI / 2, 0.08, cut)} position={pos} castShadow>
            <Mat {...NICHROME} emit={emit} />
          </mesh>
        ) : (
          <>
            <Turned
              axis="x"
              profile={ringProfile(rod, filmR, -z.film - 0.4, z.film + 0.4)}
              look={{ color: FILM[st.model as "carbon" | "metal"], metal: st.model === "metal" ? 0.5 : 0, rough: 0.5, emit }}
              position={pos}
            />
            <mesh geometry={helixGeometry(-z.film, z.film, filmR + 0.005, z.turns, Math.PI / 2, 0.05, cut)} position={pos}>
              <Mat {...CERAMIC} />
            </mesh>
          </>
        )}
        <Electrons points={path} side="-" drift={dcFlow.drift} spacing={0.45} size={0.3} />
      </Piece>
      {[-1, 1].map((sd) => (
        <Piece
          key={sd}
          offset={[sd * 1.8, 0, 0]}
          label={
            sd > 0
              ? [
                  { text: P().cap, at: [half - 0.5, YC + (rod + 0.18) * 0.7, (rod + 0.18) * 0.7], to: [1.2, 1.6, 1.2] },
                  { text: P().lead, at: [half + 1.4, 1.6, 0], to: [1.6, -0.2, 0.6] },
                ]
              : undefined
          }
        >
          <Turned
            axis="x"
            profile={sd < 0 ? ringProfile(rod - 0.02, rod + 0.18, -half, -half + 0.9) : ringProfile(rod - 0.02, rod + 0.18, half - 0.9, half)}
            look={CAP}
            position={pos}
          />
          <Wire points={sd < 0 ? leadA : leadB} look={TIN} />
        </Piece>
      ))}
    </group>
  );
}
