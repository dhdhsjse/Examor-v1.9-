"use client";
// Electricity Lab, study of parts: the circuit of the resistor, the lamp or the diode — a generator E straight across the
// part (with a protective resistor R for the diode), the current moving round the schematic, the readings, and the part's
// characteristic I(U) with the point where it works now.

import { Flame, Lightbulb, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { S } from "../strings";
import { Button, Caption, Group, Popup, Row, Slider, Value } from "../ui/kit";
import {
  DIODE_E,
  DIODE_R,
  type DiodeState,
  I_MAX,
  LAMP_E,
  type LampState,
  RES_E,
  type ResState,
  diodeCurrent,
  fmtOhm,
  solveDiode,
  solveLamp,
  solveResistor,
} from "./dc";
import { fmtSI } from "./rc";

export type DcPart = "resistor" | "lamp" | "diode";

export function DcCard({
  part,
  res,
  lamp,
  diode,
  setRes,
  setLamp,
  setDiode,
}: {
  part: DcPart;
  res: ResState;
  lamp: LampState;
  diode: DiodeState;
  setRes: (p: Partial<ResState>) => void;
  setLamp: (p: Partial<LampState>) => void;
  setDiode: (p: Partial<DiodeState>) => void;
}) {
  const T = S.study.dc;
  const C = S.study.circuit;
  let body: ReactNode = null;
  if (part === "resistor") {
    const s = solveResistor(res);
    body = (
      <>
        <Schematic part="resistor" flow={s.i / (6 / res.ohms)} />
        <Slider label={T.emf} value={res.e} {...RES_E} shown={`${res.e} V`} onChange={(v) => setRes({ e: v })} width={260} testid="dc-e" />
        {s.heat > 1 && <Banner icon={<Flame size={14} />} testid="dc-hot" text={`${T.tooHot} (${fmtSI(s.p, "W", 2)})`} />}
        <Readings
          rows={[
            ["U", fmtSI(s.u, "V")],
            ["I", fmtSI(s.i, "A")],
            ["P = U·I", fmtSI(s.p, "W")],
            ["R = U/I", fmtOhm(res.ohms)],
          ]}
        />
        <Curve u={s.u} i={s.i} uMax={RES_E.max} iMax={RES_E.max / res.ohms} f={(u) => u / res.ohms} uMin={0} />
      </>
    );
  } else if (part === "lamp") {
    const s = solveLamp(lamp.rating, lamp.burnt ? 0 : lamp.e);
    const rated = s.rated;
    body = (
      <>
        <Schematic part="lamp" flow={lamp.burnt ? 0 : s.i / rated.i} />
        <Slider label={T.emf} value={lamp.e} {...LAMP_E} shown={`${lamp.e} V`} onChange={(v) => setLamp({ e: v })} width={260} testid="dc-e" />
        {lamp.burnt && (
          <Banner icon={<Lightbulb size={14} />} testid="dc-burnt" text={T.burnt}>
            <Button small variant="filled" onClick={() => setLamp({ burnt: false, e: Math.min(lamp.e, rated.u) })} testid="dc-replace">
              {T.replace}
            </Button>
          </Banner>
        )}
        <Readings
          rows={[
            ["U", fmtSI(lamp.e, "V")],
            ["I", fmtSI(lamp.burnt ? 0 : s.i, "A")],
            ["P = U·I", fmtSI(lamp.burnt ? 0 : s.p, "W")],
            ["R = U/I", lamp.burnt || s.i < 1e-9 ? `${fmtOhm(s.r0)} (${T.filament} 20 °C)` : fmtOhm(s.r)],
            [T.filament, lamp.burnt ? "—" : `${Math.round(s.t)} K`],
          ]}
        />
        <Curve
          u={lamp.e}
          i={lamp.burnt ? 0 : s.i}
          uMax={LAMP_E.max}
          iMax={solveLamp(lamp.rating, LAMP_E.max).i}
          f={(u) => solveLamp(lamp.rating, u).i}
          uMin={0}
          mark={{ u: rated.u, label: `${rated.u} V` }}
        />
      </>
    );
  } else {
    const s = solveDiode(diode);
    const iTop = diode.model === "led" ? 0.04 : 0.06;
    body = (
      <>
        <Schematic part="diode" flow={s.i / 0.02} />
        <div className="flex items-end justify-between gap-3 px-1">
          <Slider label={T.emf} value={diode.e} {...DIODE_E} shown={`${diode.e} V`} onChange={(v) => setDiode({ e: v })} width={150} testid="dc-e" />
          <div className="flex flex-col gap-0.5 text-[12px]">
            <span className="text-(--e-ink-2)">{T.seriesR}</span>
            <Popup
              label={T.seriesR}
              small
              value={diode.r}
              onChange={(v) => setDiode({ r: v })}
              options={DIODE_R.map((x) => ({ value: x, label: fmtOhm(x) }))}
            />
          </div>
        </div>
        {diode.burnt ? (
          <Banner icon={<TriangleAlert size={14} />} testid="dc-burnt" text={T.destroyed}>
            <Button small variant="filled" onClick={() => setDiode({ burnt: false, e: Math.min(diode.e, 3) })} testid="dc-replace">
              {T.replace}
            </Button>
          </Banner>
        ) : (
          <div
            className={`rounded-xl px-3 py-2 text-[12px] font-medium ${s.on ? "bg-(--e-green-soft) text-(--e-green-ink)" : "bg-(--e-field) text-(--e-ink-2)"}`}
            data-testid="dc-state"
          >
            {diode.e < 0 ? T.blocked : s.on ? T.conducts : T.below}
          </div>
        )}
        <Readings
          rows={[
            ["U", fmtSI(s.u, "V")],
            ["I", fmtSI(s.i, "A")],
            ["P = U·I", fmtSI(s.p, "W")],
            [`${T.threshold} Us`, `${s.vf} V`],
            ["I max", fmtSI(I_MAX[diode.model], "A", 2)],
          ]}
        />
        <Curve u={s.u} i={s.i} uMin={-2} uMax={s.vf + 0.6} iMax={iTop} f={(u) => diodeCurrent(diode, u)} mark={{ u: s.vf, label: "Us" }} />
      </>
    );
  }
  return (
    <div
      className="e-glass pointer-events-auto absolute bottom-4 left-4 top-[68px] z-20 flex w-[300px] flex-col gap-3 overflow-y-auto rounded-[22px] p-3"
      data-testid="study-circuit"
    >
      <span className="ps-1 text-[15px] font-semibold">{C.title}</span>
      {body}
    </div>
  );
}

function Banner({ icon, text, testid, children }: { icon: ReactNode; text: string; testid: string; children?: ReactNode }) {
  return (
    <div className="flex items-center gap-2 rounded-xl bg-(--e-red-soft) px-3 py-2 text-[12px] font-medium text-(--e-red-ink)" data-testid={testid}>
      <span className="shrink-0">{icon}</span>
      <span className="min-w-0 flex-1">{text}</span>
      {children}
    </div>
  );
}

function Readings({ rows }: { rows: [string, string][] }) {
  return (
    <Group testid="dc-readings">
      {rows.map(([label, value]) => (
        <Row key={label} label={<span dir="ltr">{label}</span>}>
          <Value>{value}</Value>
        </Row>
      ))}
    </Group>
  );
}

// ---- the schematic ------------------------------------------------------------------------------------------------
const LINE = { stroke: "currentColor", strokeWidth: 1.8, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

/** E on the left, the part on the right (with R on top for the diode); the current's dashes run round while it flows */
function Schematic({ part, flow }: { part: DcPart; flow: number }) {
  const moving = Math.abs(flow) > 0.003;
  // a faster current, faster dashes (CSS animation: one dash period per `dur` seconds)
  const dur = moving ? Math.max(0.25, 1.6 / Math.min(2, Math.abs(flow))) : 0;
  return (
    <svg
      viewBox="0 0 256 112"
      className="w-full rounded-xl bg-(--e-panel) text-(--e-ink) shadow-(--e-card-shadow)"
      aria-hidden
      data-testid="dc-schematic"
    >
      <path d="M40 20 V44 M40 66 V96 H216 V72 M216 40 V20 H40" {...LINE} />
      <path d="M26 44 H54 M32 52 H48" {...LINE} strokeWidth={2.4} />
      <path d="M40 52 V66" {...LINE} />
      {part === "resistor" && <rect x={206} y={40} width={20} height={32} rx={2} {...LINE} fill="var(--e-panel)" />}
      {part === "lamp" && (
        <g>
          <circle cx={216} cy={56} r={14} {...LINE} fill="var(--e-panel)" />
          <path d="M206 46 L226 66 M226 46 L206 66" {...LINE} />
        </g>
      )}
      {part === "diode" && (
        <g>
          <rect x={112} y={12} width={36} height={16} rx={2} {...LINE} fill="var(--e-panel)" />
          <path d="M204 46 H228 L216 64 Z" {...LINE} fill="currentColor" />
          <path d="M204 66 H228 M216 40 V46 M216 66 V72" {...LINE} />
        </g>
      )}
      {moving && (
        <path
          d="M40 44 V20 H216 V40 M216 72 V96 H40 V66"
          stroke="var(--e-accent)"
          strokeWidth={2.6}
          fill="none"
          strokeDasharray="3 9"
          strokeLinecap="round"
          className="e-dash"
          style={{ animationDuration: `${dur}s`, animationDirection: flow < 0 ? "reverse" : "normal" }}
          opacity={0.4 + 0.6 * Math.min(1, Math.abs(flow))}
        />
      )}
      <g fontSize={11} fontWeight={600} fill="currentColor" stroke="none">
        <text x={60} y={60}>
          E
        </text>
        {part === "diode" && (
          <text x={124} y={44}>
            R
          </text>
        )}
      </g>
    </svg>
  );
}

// ---- the characteristic I(U) --------------------------------------------------------------------------------------
const W = 276;
const H = 170;
const PAD = { l: 34, r: 10, t: 10, b: 24 };

function Curve({
  u,
  i,
  uMin,
  uMax,
  iMax,
  f,
  mark,
}: {
  u: number;
  i: number;
  uMin: number;
  uMax: number;
  iMax: number;
  f: (u: number) => number;
  mark?: { u: number; label: string };
}) {
  const T = S.study.dc;
  const x = (v: number) => PAD.l + ((v - uMin) / (uMax - uMin)) * (W - PAD.l - PAD.r);
  const y = (a: number) => H - PAD.b - (Math.max(-0.08 * iMax, Math.min(iMax * 1.05, a)) / iMax) * (H - PAD.t - PAD.b);
  const n = 90;
  const d = Array.from({ length: n + 1 }, (_, k) => {
    const v = uMin + ((uMax - uMin) * k) / n;
    return `${k ? "L" : "M"}${x(v).toFixed(1)} ${y(f(v)).toFixed(1)}`;
  }).join(" ");
  const inside = u >= uMin - 1e-9 && u <= uMax + 1e-9;
  const unit = iMax < 0.5 ? "mA" : "A";
  const k = unit === "mA" ? 1000 : 1;
  return (
    <div className="flex flex-col gap-1.5">
      <Caption>{T.characteristic}</Caption>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-xl bg-(--e-sheet) text-[#1d1d1f]" data-testid="dc-curve" data-graph="">
        <g stroke="#d2d2d7" strokeWidth={1}>
          <path d={`M${PAD.l} ${PAD.t} V${H - PAD.b} H${W - PAD.r}`} fill="none" />
          {uMin < 0 && <path d={`M${x(0)} ${PAD.t} V${H - PAD.b}`} />}
          {mark && <path d={`M${x(mark.u)} ${PAD.t} V${H - PAD.b}`} strokeDasharray="3 4" />}
        </g>
        <path d={d} stroke="#0071e3" strokeWidth={2} fill="none" strokeLinejoin="round" />
        {inside && (
          <g data-testid="dc-point">
            <path d={`M${x(u)} ${H - PAD.b} V${y(i)} H${PAD.l}`} stroke="#ff9500" strokeWidth={1} strokeDasharray="2 3" fill="none" />
            <circle cx={x(u)} cy={y(i)} r={4.5} fill="#ff9500" stroke="#ffffff" strokeWidth={1.5} />
          </g>
        )}
        <g fontSize={9} fill="#6e6e73">
          <text x={PAD.l + 4} y={PAD.t + 8} fill="#0071e3" fontWeight={600}>
            I ({unit})
          </text>
          <text x={PAD.l - 4} y={PAD.t + 4} textAnchor="end">
            {+(iMax * k).toPrecision(2)}
          </text>
          <text x={PAD.l - 4} y={H - PAD.b + 3} textAnchor="end">
            0
          </text>
          <text x={x(uMin)} y={H - 8} textAnchor="middle">
            {uMin}
          </text>
          <text x={W - PAD.r} y={H - 8} textAnchor="end">
            {+uMax.toPrecision(3)} V
          </text>
          {uMin < 0 && (
            <text x={x(0)} y={H - 8} textAnchor="middle">
              0
            </text>
          )}
          {mark && (
            <text x={x(mark.u) + 3} y={PAD.t + 20} fill="#1d1d1f" fontWeight={600}>
              {mark.label}
            </text>
          )}
          <text x={W - PAD.r} y={H - PAD.b - 4} textAnchor="end" fill="#1d1d1f" fontWeight={600}>
            U (V)
          </text>
        </g>
      </svg>
    </div>
  );
}
