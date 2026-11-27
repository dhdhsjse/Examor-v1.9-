"use client";
// Electricity Lab: schematic symbols (IEC style, as in Algerian textbooks), drawn at the origin before rotation.
// Terminal places and swaps are in symbolDefs.ts; quarter turns follow the bench (rotXZ with y as z).

import type { Rot } from "../core/doc";
import { SYMBOLS, SYMBOL_ORDER, type SymbolKind } from "./symbolDefs";

export { symbolTerminal } from "./symbolDefs";
export const SYMBOL_KINDS = SYMBOL_ORDER.map((kind) => ({ kind, label: SYMBOLS[kind].label }));

const STROKE = { stroke: "currentColor", strokeWidth: 2, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

/** The symbol's drawing at the origin, unrotated. `closed`: a switch or breaker closed, a two-way switch on its terminal 2. */
/** `rot`: the symbol's quarter turns — letters inside it are turned back so they always read upright */
export function SymbolBody({ kind, closed, rot = 0 }: { kind: SymbolKind; closed?: boolean; rot?: Rot }) {
  const upright = `rotate(${90 * rot})`;
  switch (kind) {
    case "battery":
      // long thin plate = +, short thick plate = − (the + terminal is on the right)
      return (
        <g>
          <path d="M-30 0 H-5 M5 0 H30" {...STROKE} />
          <path d="M-5 -8 V8" {...STROKE} strokeWidth={4} />
          <path d="M5 -15 V15" {...STROKE} />
          <path d="M14 -17 h6 M17 -20 v6" {...STROKE} strokeWidth={1.5} />
        </g>
      );
    case "lamp":
      return (
        <g>
          <path d="M-30 0 H-12 M12 0 H30" {...STROKE} />
          <circle r={12} {...STROKE} />
          <path d="M-8.5 -8.5 L8.5 8.5 M-8.5 8.5 L8.5 -8.5" {...STROKE} />
        </g>
      );
    case "switch":
      return (
        <g>
          <path d="M-30 0 H-14 M14 0 H30" {...STROKE} />
          <circle cx={-14} r={2.2} fill="currentColor" />
          <circle cx={14} r={2.2} fill="currentColor" />
          {closed ? <path d="M-14 0 H14" {...STROKE} /> : <path d="M-14 0 L12 -13" {...STROKE} />}
        </g>
      );
    case "twoway":
      return (
        <g>
          <path d="M-30 0 H-12 M12 -10 H30 M12 10 H30" {...STROKE} />
          <circle cx={-12} r={2.2} fill="currentColor" />
          <circle cx={12} cy={-10} r={2.2} fill="currentColor" />
          <circle cx={12} cy={10} r={2.2} fill="currentColor" />
          {closed ? <path d="M-12 0 L12 10" {...STROKE} /> : <path d="M-12 0 L12 -10" {...STROKE} />}
        </g>
      );
    case "resistor":
      return (
        <g>
          <path d="M-30 0 H-16 M16 0 H30" {...STROKE} />
          <rect x={-16} y={-7} width={32} height={14} {...STROKE} />
        </g>
      );
    case "led":
      return (
        <g>
          <path d="M-30 0 H-9 M9 0 H30" {...STROKE} />
          <path d="M-9 -10 L9 0 L-9 10 Z" {...STROKE} />
          <path d="M9 -10 V10" {...STROKE} />
          <path d="M0 -12 l7 -8 M3 -20 h4 v4 M7 -10 l7 -8 M10 -18 h4 v4" {...STROKE} strokeWidth={1.5} />
        </g>
      );
    case "motor":
      return (
        <g>
          <path d="M-30 0 H-13 M13 0 H30" {...STROKE} />
          <circle r={13} {...STROKE} />
          <text transform={upright} textAnchor="middle" dominantBaseline="central" fontSize={14} fontWeight={800} fill="currentColor" style={{ userSelect: "none" }}>
            M
          </text>
        </g>
      );
    case "fuse":
      return (
        <g>
          <path d="M-30 0 H30" {...STROKE} />
          <rect x={-16} y={-7} width={32} height={14} {...STROKE} />
        </g>
      );
    case "breaker":
      return (
        <g>
          <path d="M-30 0 H-14 M14 0 H30" {...STROKE} />
          <circle cx={14} r={2.2} fill="currentColor" />
          {closed ? <path d="M-14 0 H14" {...STROKE} /> : <path d="M-14 0 L12 -13" {...STROKE} />}
          <rect x={-18} y={-4} width={8} height={8} {...STROKE} strokeWidth={1.5} />
        </g>
      );
    case "rheostat":
      return (
        <g>
          <path d="M-30 0 H-16 M16 0 H30" {...STROKE} />
          <rect x={-16} y={-7} width={32} height={14} {...STROKE} />
          <path d="M0 -20 V-9" {...STROKE} />
          <path d="M-4 -14 L0 -8 L4 -14" {...STROKE} />
        </g>
      );
    case "ammeter":
    case "voltmeter":
    case "ohmmeter":
      return (
        <g>
          <path d="M-30 0 H-13 M13 0 H30" {...STROKE} />
          <circle r={13} {...STROKE} />
          <text transform={upright} textAnchor="middle" dominantBaseline="central" fontSize={14} fontWeight={800} fill="currentColor" style={{ userSelect: "none" }}>
            {kind === "ammeter" ? "A" : kind === "voltmeter" ? "V" : "Ω"}
          </text>
          <text x={17} y={-8} fontSize={10} fontWeight={800} fill="currentColor" style={{ userSelect: "none" }}>
            {kind === "ohmmeter" ? "" : "+"}
          </text>
        </g>
      );
    case "coil":
      return (
        <g>
          <path d="M-30 0 H-16 M16 0 H30" {...STROKE} />
          <path d="M-16 0 a4 5 0 0 1 8 0 a4 5 0 0 1 8 0 a4 5 0 0 1 8 0 a4 5 0 0 1 8 0" {...STROKE} />
        </g>
      );
    case "speaker":
      return (
        <g>
          <path d="M-30 0 H-6 M6 0 H30" {...STROKE} />
          <rect x={-6} y={-14} width={12} height={9} {...STROKE} />
          <path d="M-6 -14 L-12 -22 H12 L6 -14" {...STROKE} />
          <path d="M-6 0 V-5 M6 0 V-5" {...STROKE} />
        </g>
      );
    case "capacitor":
      return (
        <g>
          <path d="M-30 0 H-4 M4 0 H30" {...STROKE} />
          <path d="M-4 -12 V12 M4 -12 V12" {...STROKE} strokeWidth={2.6} />
        </g>
      );
    case "acsource":
      return (
        <g>
          <path d="M-30 0 H-13 M13 0 H30" {...STROKE} />
          <circle r={13} {...STROKE} />
          <path d="M-8 0 C-5 -7 -2 -7 0 0 C2 7 5 7 8 0" {...STROKE} />
        </g>
      );
    case "microphone":
      // a circle with a bar along its side
      return (
        <g>
          <path d="M-30 0 H-12 M12 0 H30" {...STROKE} />
          <circle r={12} {...STROKE} />
          <path d="M-12 -13 V13" {...STROKE} strokeWidth={3} />
        </g>
      );
    case "diode":
      return (
        <g>
          <path d="M-30 0 H-9 M9 0 H30" {...STROKE} />
          <path d="M-9 -10 L9 0 L-9 10 Z" {...STROKE} />
          <path d="M9 -10 V10" {...STROKE} />
        </g>
      );
    case "button":
      // a push button: open until pressed
      return (
        <g>
          <path d="M-30 0 H-14 M14 0 H30" {...STROKE} />
          <circle cx={-14} r={2.2} fill="currentColor" />
          <circle cx={14} r={2.2} fill="currentColor" />
          <path d={closed ? "M-14 -3 H14 M0 -3 V-12 M-6 -12 H6" : "M-14 -9 H14 M0 -9 V-18 M-6 -18 H6"} {...STROKE} />
        </g>
      );
    case "buzzer":
      return (
        <g>
          <path d="M-30 0 H-10 V4 M30 0 H10 V4" {...STROKE} />
          <path d="M-14 4 A14 14 0 0 1 14 4 Z" {...STROKE} />
        </g>
      );
    case "sample":
      return (
        <g>
          <path d="M-30 0 H-14 M14 0 H30" {...STROKE} />
          <circle cx={-14} r={2.6} {...STROKE} strokeWidth={1.5} />
          <circle cx={14} r={2.6} {...STROKE} strokeWidth={1.5} />
          <rect x={-10} y={-5} width={20} height={10} {...STROKE} strokeWidth={1.5} strokeDasharray="3 2" />
        </g>
      );
  }
}

/** A symbol placed and turned, with its label beside it. */
export function PlacedSymbol({
  kind,
  x,
  y,
  rot,
  label,
  closed,
  color = "#2b2d31",
}: {
  kind: SymbolKind;
  x: number;
  y: number;
  rot: Rot;
  label?: string;
  closed?: boolean;
  color?: string;
}) {
  const vertical = rot % 2 === 1;
  return (
    <g style={{ color }}>
      <g transform={`translate(${x} ${y}) rotate(${-90 * rot})`}>
        <SymbolBody kind={kind} closed={closed} rot={rot} />
      </g>
      {label && (
        <text
          x={vertical ? x + 22 : x}
          y={vertical ? y + 4 : y - 22}
          textAnchor={vertical ? "start" : "middle"}
          fontSize={12}
          fontWeight={700}
          fill={color}
          style={{ userSelect: "none" }}
        >
          {label}
        </text>
      )}
    </g>
  );
}
