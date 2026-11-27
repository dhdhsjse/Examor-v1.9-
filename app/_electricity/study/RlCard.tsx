"use client";
// Electricity Lab, study of parts: the circuit the studied coil sits in — its schematic with the current moving (and the
// spark when it is broken), the switch K, E and R, the readings, and the curves i(t) and u(t) with τ marked.

import { RotateCcw, Zap } from "lucide-react";
import { useSyncExternalStore } from "react";
import { S } from "../strings";
import { Caption, Group, IconButton, Popup, Row, Segmented, Slider, Value } from "../ui/kit";
import { RC_E, fmtSI } from "./rc";
import { K_RL, type KRl, RL_R, type RlSnap, rlStore } from "./rl";

export function RlCard({ k, e, r, set }: { k: KRl; e: number; r: number; set: (v: Partial<{ rlK: KRl; rlE: number; rlR: number }>) => void }) {
  const T = S.study.rl;
  const C = S.study.circuit;
  const snap = useSyncExternalStore(rlStore.subscribe, rlStore.get, rlStore.get);
  return (
    <div
      className="e-glass pointer-events-auto absolute bottom-4 left-4 top-[68px] z-20 flex w-[300px] flex-col gap-3 overflow-y-auto rounded-[22px] p-3"
      data-testid="study-circuit"
    >
      <div className="flex items-center justify-between ps-1">
        <span className="text-[15px] font-semibold">{C.title}</span>
        <IconButton title={T.reset} onClick={() => rlStore.reset()} size={7} testid="rl-reset">
          <RotateCcw size={15} />
        </IconButton>
      </div>

      <Schematic snap={snap} />

      <div className="flex flex-col gap-1.5">
        <Caption>{C.switchK}</Caption>
        <Segmented
          label={C.switchK}
          stretch
          value={k}
          onChange={(v) => set({ rlK: v })}
          options={K_RL.map((p) => ({ value: p, label: T[p], testid: `rl-${p}` }))}
        />
      </div>

      <div className="flex items-end justify-between gap-3 px-1">
        <Slider label={T.emf} value={e} {...RC_E} shown={`${e} V`} onChange={(v) => set({ rlE: v })} width={150} testid="rl-e" />
        <div className="flex flex-col gap-0.5 text-[12px]">
          <span className="text-(--e-ink-2)">{T.resistor}</span>
          <Popup
            label={T.resistor}
            small
            value={r}
            onChange={(v) => set({ rlR: v })}
            options={RL_R.map((x) => ({ value: x, label: fmtSI(x, "Ω") }))}
          />
        </div>
      </div>

      {snap.spark > 0 && (
        <div
          className="flex items-start gap-2 rounded-xl bg-(--e-orange-soft) px-3 py-2 text-[12px] font-medium text-(--e-orange-ink)"
          data-testid="rl-spark"
        >
          <Zap size={14} className="mt-px shrink-0" />
          <span>
            {T.spark} · <span dir="ltr">u ≈ {fmtSI(snap.peak, "V", 2)}</span>
          </span>
        </div>
      )}

      <Group testid="rl-readings">
        <Row label={<span dir="ltr">τ = L / (R + r)</span>}>
          <Value testid="rl-tau">{fmtSI(snap.tau, "s")}</Value>
        </Row>
        <Row label="t">
          <Value testid="rl-t">{fmtSI(snap.t, "s")}</Value>
        </Row>
        <Row label="i">
          <Value testid="rl-i">{fmtSI(snap.i, "A")}</Value>
        </Row>
        <Row
          label={
            <>
              {T.uCoil} <span dir="ltr">u = r·i + L·di/dt</span>
            </>
          }
        >
          <Value testid="rl-u">{fmtSI(snap.u, "V")}</Value>
        </Row>
        <Row label={<span dir="ltr">E/(R + r)</span>}>
          <Value>{fmtSI(snap.e / (snap.r + snap.rw), "A")}</Value>
        </Row>
        <Row
          label={
            <>
              {C.energy} <span dir="ltr">½·L·i²</span>
            </>
          }
        >
          <Value>{fmtSI(0.5 * snap.l * snap.i * snap.i, "J")}</Value>
        </Row>
      </Group>

      <div className="flex flex-col gap-1.5">
        <Caption>{C.graph}</Caption>
        <Curves snap={snap} />
      </div>
    </div>
  );
}

// ---- the schematic ------------------------------------------------------------------------------------------------
const LINE = { stroke: "currentColor", strokeWidth: 1.8, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const LOOP: Record<"rise" | "fall", string> = {
  rise: "M24 52 V22 H86 L118 22 H232 V48 M232 84 V112 H24 V78",
  fall: "M86 44 L118 22 H232 V48 M232 84 V112 H86 V44",
};

function Schematic({ snap }: { snap: RlSnap }) {
  const lever = snap.k === "rise" ? "L88 22" : snap.k === "fall" ? "L88 42" : "L93 10";
  const moving = snap.k !== "open" && snap.fill > 0.003;
  const offset = -rlStore.drift() * 26;
  return (
    <svg
      viewBox="0 0 256 128"
      className="w-full rounded-xl bg-(--e-panel) text-(--e-ink) shadow-(--e-card-shadow)"
      aria-hidden
      data-testid="rl-schematic"
    >
      <path d="M24 22 V52 M24 78 V112 H232 V84 M232 48 V22 H118" {...LINE} />
      <path d="M10 52 H38 M16 60 H32" {...LINE} strokeWidth={2.4} />
      <path d="M24 60 V78" {...LINE} />
      <path d="M24 22 H84" {...LINE} />
      <circle cx={118} cy={22} r={2.6} fill="currentColor" />
      <circle cx={86} cy={22} r={2.2} fill="currentColor" />
      <circle cx={86} cy={44} r={2.2} fill="currentColor" />
      <path d="M86 44 V112" {...LINE} />
      <path d={`M118 22 ${lever}`} {...LINE} strokeWidth={2.2} />
      <rect x={150} y={14} width={40} height={16} rx={2} {...LINE} fill="var(--e-panel)" />
      {/* the coil: four bumps */}
      <path d="M232 48 a6 4.5 0 0 1 0 9 a6 4.5 0 0 1 0 9 a6 4.5 0 0 1 0 9 a6 4.5 0 0 1 0 9" {...LINE} strokeWidth={2.2} />
      {moving && (
        <path
          d={LOOP[snap.k === "rise" ? "rise" : "fall"]}
          stroke="var(--e-accent)"
          strokeWidth={2.6}
          fill="none"
          strokeDasharray="3 9"
          strokeLinecap="round"
          strokeDashoffset={offset}
          opacity={0.35 + 0.65 * snap.fill}
        />
      )}
      {snap.spark > 0 && (
        <g data-testid="rl-spark-mark">
          <circle cx={90} cy={16} r={9} fill="#ffd60a" opacity={0.35} />
          <path d="M84 12 L92 16 L86 19 L95 23" stroke="#ff9f0a" strokeWidth={2} fill="none" strokeLinejoin="round" />
        </g>
      )}
      <g fontSize={11} fontWeight={600} fill="currentColor" stroke="none">
        <text x={42} y={70}>
          E
        </text>
        <text x={164} y={44}>
          R
        </text>
        <text x={204} y={70}>
          L, r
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
      </g>
    </svg>
  );
}

// ---- the curves ---------------------------------------------------------------------------------------------------
const W = 276;
const PAD = { l: 34, r: 8 };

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

function Curves({ snap }: { snap: RlSnap }) {
  const { hist, tau, seg, e, r, rw } = snap;
  const span = Math.max(snap.t, seg.k !== "open" ? seg.t0 + 5 * tau : 0, 5 * tau);
  const [tk, tu] = timeUnit(span);
  const iEnd = e / (r + rw);
  const iMax = Math.max(iEnd, ...hist.map((p) => p.i)) * 1.12 || 1;
  // the coil's voltage: from −E to E; the spike at a break goes off the box (clipped)
  const uMax = e * 1.15 || 1;
  const x = (t: number) => PAD.l + (t / span) * (W - PAD.l - PAD.r);
  const yi = (i: number) => 92 - (i / iMax) * 84;
  const yu = (u: number) => 142 - Math.max(-1.4, Math.min(1.4, u / uMax)) * 28;
  const line = (f: (p: (typeof hist)[number]) => number) => hist.map((p, n) => `${n ? "L" : "M"}${x(p.t).toFixed(1)} ${f(p).toFixed(1)}`).join(" ");
  // τ: the current has gone 63 % of the way since the switch was last moved
  const end = seg.k === "rise" ? iEnd : 0;
  const tTau = seg.t0 + tau;
  const iTau = end + (seg.i0 - end) / Math.E;
  const showTau = seg.k !== "open" && Math.abs(seg.i0 - end) > 1e-12 && tTau <= span;
  return (
    <svg viewBox={`0 0 ${W} 186`} className="w-full rounded-xl bg-(--e-sheet) text-[#1d1d1f]" data-testid="rl-graph" data-graph="">
      <defs>
        <clipPath id="rl-u-box">
          <rect x={PAD.l} y={100} width={W - PAD.l - PAD.r} height={84} />
        </clipPath>
      </defs>
      <g stroke="#d2d2d7" strokeWidth={1}>
        <path d={`M${PAD.l} 8 V92 H${W - PAD.r}`} fill="none" />
        <path d={`M${PAD.l} 112 V172 M${PAD.l} 142 H${W - PAD.r}`} fill="none" />
        <path d={`M${PAD.l} ${yi(iEnd)} H${W - PAD.r}`} strokeDasharray="3 4" />
      </g>
      {showTau && (
        <g stroke="#8e8e93" strokeWidth={1} strokeDasharray="2 3">
          <path d={`M${x(tTau)} 92 V${yi(iTau)} H${PAD.l}`} fill="none" />
        </g>
      )}
      <path d={line((p) => yi(p.i))} stroke="#0071e3" strokeWidth={2} fill="none" strokeLinejoin="round" />
      <path d={line((p) => yu(p.u))} stroke="#ff9500" strokeWidth={2} fill="none" strokeLinejoin="round" clipPath="url(#rl-u-box)" />
      <g fontSize={9} fill="#6e6e73">
        <text x={PAD.l - 4} y={yi(iEnd) + 3} textAnchor="end">
          E/R
        </text>
        <text x={PAD.l - 4} y={95} textAnchor="end">
          0
        </text>
        <text x={PAD.l + 4} y={16} fill="#0071e3" fontWeight={600}>
          i
        </text>
        <text x={PAD.l + 4} y={121} fill="#ff9500" fontWeight={600}>
          u (V)
        </text>
        <text x={PAD.l - 4} y={145} textAnchor="end">
          0
        </text>
        <text x={PAD.l} y={184}>
          0
        </text>
        <text x={W - PAD.r} y={184} textAnchor="end">
          {+(span / tk).toPrecision(3)} {tu}
        </text>
        <text x={(PAD.l + W - PAD.r) / 2} y={184} textAnchor="middle">
          t ({tu})
        </text>
        {showTau && (
          <text x={x(tTau)} y={104} textAnchor="middle" fill="#1d1d1f" fontWeight={600} data-testid="rl-tau-mark">
            τ
          </text>
        )}
      </g>
    </svg>
  );
}
