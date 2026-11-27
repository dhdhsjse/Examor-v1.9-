"use client";
// Electricity Lab, study of parts: the circuit the studied capacitor sits in — its schematic with the current moving,
// the switch K (charge / open / discharge), E and R, the readings, and the curves uC(t) and i(t) with τ marked.

import { RotateCcw, TriangleAlert } from "lucide-react";
import { useSyncExternalStore } from "react";
import { S } from "../strings";
import { Caption, Group, IconButton, Popup, Row, Segmented, Slider, Value } from "../ui/kit";
import { K_POS, type KPos, RC_E, RC_R, type RcSnap, fmtSI, rcStore } from "./rc";

export function CircuitCard({
  k,
  e,
  r,
  rated,
  set,
}: {
  k: KPos;
  e: number;
  r: number;
  /** the capacitor's rated voltage (none for the plane model) */
  rated: number | null;
  set: (v: Partial<{ k: KPos; e: number; r: number }>) => void;
}) {
  const T = S.study.circuit;
  const snap = useSyncExternalStore(rcStore.subscribe, rcStore.get, rcStore.get);
  return (
    <div
      className="e-glass pointer-events-auto absolute bottom-4 left-4 top-[68px] z-20 flex w-[300px] flex-col gap-3 overflow-y-auto rounded-[22px] p-3"
      data-testid="study-circuit"
    >
      <div className="flex items-center justify-between ps-1">
        <span className="text-[15px] font-semibold">{T.title}</span>
        <IconButton title={T.empty} onClick={() => rcStore.reset()} size={7} testid="rc-empty">
          <RotateCcw size={15} />
        </IconButton>
      </div>

      <Schematic snap={snap} />

      <div className="flex flex-col gap-1.5">
        <Caption>{T.switchK}</Caption>
        <Segmented
          label={T.switchK}
          stretch
          value={k}
          onChange={(v) => set({ k: v })}
          options={K_POS.map((p) => ({ value: p, label: T[p], testid: `rc-${p}` }))}
        />
      </div>

      <div className="flex items-end justify-between gap-3 px-1">
        <Slider label={T.emf} value={e} {...RC_E} shown={`${e} V`} onChange={(v) => set({ e: v })} width={150} testid="rc-e" />
        <div className="flex flex-col gap-0.5 text-[12px]">
          <span className="text-(--e-ink-2)">{T.resistor}</span>
          <Popup label={T.resistor} small value={r} onChange={(v) => set({ r: v })} options={RC_R.map((x) => ({ value: x, label: fmtSI(x, "Ω") }))} />
        </div>
      </div>

      {rated !== null && e > rated && (
        <div
          className="flex items-center gap-2 rounded-xl bg-(--e-red-soft) px-3 py-2 text-[12px] font-medium text-(--e-red-ink)"
          data-testid="rc-rated"
        >
          <TriangleAlert size={14} className="shrink-0" />
          {T.aboveRated} ({rated} V)
        </div>
      )}

      <Group testid="rc-readings">
        <Row label="τ = R·C">
          <Value testid="rc-tau">{fmtSI(snap.tau, "s")}</Value>
        </Row>
        <Row label="t">
          <Value testid="rc-t">{fmtSI(snap.t, "s")}</Value>
        </Row>
        <Row
          label={
            <span dir="ltr">
              u<sub>C</sub>
            </span>
          }
        >
          <Value testid="rc-u">{fmtSI(snap.u, "V")}</Value>
        </Row>
        <Row label="i">
          <Value testid="rc-i">{fmtSI(snap.i, "A")}</Value>
        </Row>
        <Row label="q = C·u">
          <Value>{fmtSI(snap.q, "C")}</Value>
        </Row>
        <Row
          label={
            <>
              {T.energy} <span dir="ltr">½·C·u²</span>
            </>
          }
        >
          <Value>{fmtSI(0.5 * snap.c * snap.u * snap.u, "J")}</Value>
        </Row>
      </Group>

      <div className="flex flex-col gap-1.5">
        <Caption>{T.graph}</Caption>
        <Curves snap={snap} />
      </div>
    </div>
  );
}

// ---- the schematic ------------------------------------------------------------------------------------------------
const LINE = { stroke: "currentColor", strokeWidth: 1.8, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
/** the loop the current goes round, in the direction of the current while charging / discharging */
const LOOP: Record<"charge" | "discharge", string> = {
  charge: "M24 52 V22 H86 L118 22 H232 V58 M232 72 V112 H24 V78",
  discharge: "M232 58 V22 H118 L86 44 V112 H232 V72",
};

function Schematic({ snap }: { snap: RcSnap }) {
  const lever = snap.k === "charge" ? "L88 22" : snap.k === "discharge" ? "L88 42" : "L93 10";
  const moving = snap.k !== "open" && snap.flow > 0.003;
  // the current's direction: along the loop while charging; the discharge loop is drawn the way the current goes
  const offset = -rcStore.drift() * 26;
  return (
    <svg
      viewBox="0 0 256 128"
      className="w-full rounded-xl bg-(--e-panel) text-(--e-ink) shadow-(--e-card-shadow)"
      aria-hidden
      data-testid="rc-schematic"
    >
      {/* generator: long plate (+) on top */}
      <path d="M24 22 V52 M24 78 V112 H232 V72 M232 58 V22 H118" {...LINE} />
      <path d="M10 52 H38 M16 60 H32" {...LINE} strokeWidth={2.4} />
      <path d="M24 60 V78" {...LINE} />
      <path d="M24 22 H84" {...LINE} />
      {/* K: pivot on the right, 1 to the generator, 2 down to the bottom wire */}
      <circle cx={118} cy={22} r={2.6} fill="currentColor" />
      <circle cx={86} cy={22} r={2.2} fill="currentColor" />
      <circle cx={86} cy={44} r={2.2} fill="currentColor" />
      <path d="M86 44 V112" {...LINE} />
      <path d={`M118 22 ${lever}`} {...LINE} strokeWidth={2.2} />
      {/* R */}
      <rect x={150} y={14} width={40} height={16} rx={2} {...LINE} fill="var(--e-panel)" />
      {/* C */}
      <path d="M218 58 H246 M218 72 H246" {...LINE} strokeWidth={2.6} />
      {moving && (
        <path
          d={LOOP[snap.k === "charge" ? "charge" : "discharge"]}
          stroke="var(--e-accent)"
          strokeWidth={2.6}
          fill="none"
          strokeDasharray="3 9"
          strokeLinecap="round"
          strokeDashoffset={snap.k === "charge" ? offset : -offset}
          opacity={0.35 + 0.65 * snap.flow}
        />
      )}
      <g fontSize={11} fontWeight={600} fill="currentColor" stroke="none">
        <text x={42} y={70}>
          E
        </text>
        <text x={164} y={44}>
          R
        </text>
        <text x={204} y={69}>
          C
        </text>
        <text x={112} y={44}>
          K
        </text>
        <text x={74} y={18} fontSize={9}>
          1
        </text>
        <text x={74} y={50} fontSize={9}>
          2
        </text>
        <text x={226} y={54} fontSize={10} fill="#ff3b30">
          +
        </text>
      </g>
    </svg>
  );
}

// ---- the curves ---------------------------------------------------------------------------------------------------
const W = 276;
const PAD = { l: 34, r: 8 };

/** the time unit that keeps the axis between 1 and 1000 */
function timeUnit(x: number): [number, string] {
  for (const [k, u] of [
    [1, "s"],
    [1e-3, "ms"],
    [1e-6, "µs"],
    [1e-9, "ns"],
  ] as [number, string][])
    if (x >= k) return [k, u];
  return [1e-12, "ps"];
}

function Curves({ snap }: { snap: RcSnap }) {
  const { hist, tau, seg, e, r } = snap;
  const span = Math.max(snap.t, seg.k !== "open" ? seg.t0 + 5 * tau : 0, 5 * tau);
  const [tk, tu] = timeUnit(span);
  const uMax = Math.max(e, ...hist.map((p) => p.u)) * 1.12 || 1;
  const iMax = Math.max(e / r, ...hist.map((p) => Math.abs(p.i))) * 1.1 || 1;
  const x = (t: number) => PAD.l + (t / span) * (W - PAD.l - PAD.r);
  // uC: 0 at the bottom of its box (top 8 → 92); i: 0 in the middle of its box (112 → 172)
  const yu = (u: number) => 92 - (u / uMax) * 84;
  const yi = (i: number) => 142 - (i / iMax) * 28;
  const line = (f: (p: (typeof hist)[number]) => number) => hist.map((p, n) => `${n ? "L" : "M"}${x(p.t).toFixed(1)} ${f(p).toFixed(1)}`).join(" ");
  // τ on the curve that started when the switch was last moved: u has gone 63 % of the way
  const end = seg.k === "charge" ? e : 0;
  const tTau = seg.t0 + tau;
  const uTau = end + (seg.u0 - end) / Math.E;
  const showTau = seg.k !== "open" && Math.abs(seg.u0 - end) > 1e-6 && tTau <= span;
  const fmtT = (t: number) => `${+(t / tk).toPrecision(3)}`;
  return (
    <svg viewBox={`0 0 ${W} 186`} className="w-full rounded-xl bg-(--e-sheet) text-[#1d1d1f]" data-testid="rc-graph" data-graph="">
      <g stroke="#d2d2d7" strokeWidth={1}>
        <path d={`M${PAD.l} 8 V92 H${W - PAD.r}`} fill="none" />
        <path d={`M${PAD.l} 112 V172 M${PAD.l} 142 H${W - PAD.r}`} fill="none" />
        <path d={`M${PAD.l} ${yu(e)} H${W - PAD.r}`} strokeDasharray="3 4" />
      </g>
      {showTau && (
        <g stroke="#8e8e93" strokeWidth={1} strokeDasharray="2 3">
          <path d={`M${x(tTau)} 92 V${yu(uTau)} H${PAD.l}`} fill="none" />
        </g>
      )}
      <path d={line((p) => yu(p.u))} stroke="#0071e3" strokeWidth={2} fill="none" strokeLinejoin="round" />
      <path d={line((p) => yi(p.i))} stroke="#ff9500" strokeWidth={2} fill="none" strokeLinejoin="round" />
      <g fontSize={9} fill="#6e6e73">
        <text x={PAD.l - 4} y={yu(e) + 3} textAnchor="end">
          E
        </text>
        <text x={PAD.l - 4} y={95} textAnchor="end">
          0
        </text>
        <text x={PAD.l + 4} y={16} fill="#0071e3" fontWeight={600}>
          uC (V)
        </text>
        <text x={PAD.l + 4} y={121} fill="#ff9500" fontWeight={600}>
          i
        </text>
        <text x={PAD.l - 4} y={145} textAnchor="end">
          0
        </text>
        <text x={PAD.l} y={184}>
          0
        </text>
        <text x={W - PAD.r} y={184} textAnchor="end">
          {fmtT(span)} {tu}
        </text>
        <text x={(PAD.l + W - PAD.r) / 2} y={184} textAnchor="middle">
          t ({tu})
        </text>
        {showTau && (
          <text x={x(tTau)} y={104} textAnchor="middle" fill="#1d1d1f" fontWeight={600} data-testid="rc-tau-mark">
            τ
          </text>
        )}
      </g>
    </svg>
  );
}
