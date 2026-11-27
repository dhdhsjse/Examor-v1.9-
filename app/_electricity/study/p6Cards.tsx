"use client";
// Electricity Lab, study of parts: the circuit cards of the fuse (the current through it, its wire's temperature, when it
// melts, the time–current characteristic), the breakers (the MCB's thermal and magnetic trips and its trip curve; the
// residual-current device's leak and test button) and the switches (a lamp circuit, or a staircase with two two-way
// switches).

import { Flame, Lightbulb, RotateCcw, ShieldAlert } from "lucide-react";
import { useSyncExternalStore, type ReactNode } from "react";
import { S } from "../strings";
import { Button, Caption, Group, Popup, Row, Segmented, Slider, Value } from "../ui/kit";
import { bidi } from "./panel";
import { type BreakerState, FUSE, FUSE_RATINGS, type FuseState, MCB, MCB_RATINGS, RCD, type SwitchState, protStore, solveSwitch, timeTo } from "./p6";
import { fmtSI } from "./rc";

const CARD = "e-glass pointer-events-auto absolute bottom-4 left-4 top-[68px] z-20 flex w-[300px] flex-col gap-3 overflow-y-auto rounded-[22px] p-3";
const LINE = { stroke: "currentColor", strokeWidth: 1.8, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

function Card({ children }: { children: ReactNode }) {
  return (
    <div className={CARD} data-testid="study-circuit">
      <span className="ps-1 text-[15px] font-semibold">{S.study.circuit.title}</span>
      {children}
    </div>
  );
}

function Banner({ text, testid, children, tone = "red" }: { text: string; testid: string; children?: ReactNode; tone?: "red" | "green" }) {
  return (
    <div
      className={`flex items-center gap-2 rounded-xl px-3 py-2 text-[12px] font-medium ${tone === "red" ? "bg-(--e-red-soft) text-(--e-red-ink)" : "bg-(--e-green-soft) text-(--e-green-ink)"}`}
      data-testid={testid}
    >
      {tone === "red" ? <Flame size={14} className="shrink-0" /> : <Lightbulb size={14} className="shrink-0" />}
      <span className="min-w-0 flex-1">{text}</span>
      {children}
    </div>
  );
}

function Readings({ rows, testid = "p6-readings" }: { rows: [string, string][]; testid?: string }) {
  return (
    <Group testid={testid}>
      {rows.map(([label, value]) => (
        <Row key={label} label={<span dir="ltr">{bidi(label)}</span>}>
          <Value>{bidi(value)}</Value>
        </Row>
      ))}
    </Group>
  );
}

const fmtTime = (t: number) => (t === Infinity ? S.study.p6.never : t <= 0.02 ? S.study.p6.atOnce : fmtSI(t, "s", 2));

// ---- a time–current characteristic, log–log: I/In from 1 to 20, t from 1 ms to 1000 s -------------------------------
const W = 276;
const H = 170;
const PAD = { l: 38, r: 10, t: 10, b: 24 };
const lx = (k: number) => PAD.l + (Math.log10(Math.max(1, k)) / Math.log10(20)) * (W - PAD.l - PAD.r);
const ly = (t: number) => PAD.t + (1 - (Math.log10(Math.min(1000, Math.max(0.001, t))) + 3) / 6) * (H - PAD.t - PAD.b);

function TripCurve({ curve, k, t, testid }: { curve: [number, number][]; k: number; t: number; testid: string }) {
  const d = curve.map(([kk, tt], n) => `${n ? "L" : "M"}${lx(kk).toFixed(1)} ${ly(tt).toFixed(1)}`).join(" ");
  const showPoint = k >= 1 && t < Infinity;
  return (
    <div className="flex flex-col gap-1.5">
      <Caption>{S.study.p6.curve}</Caption>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-xl bg-(--e-sheet) text-[#1d1d1f]" data-testid={testid} data-graph="">
        <g stroke="#ececf0" strokeWidth={1}>
          {[0.001, 0.01, 0.1, 1, 10, 100, 1000].map((v) => (
            <path key={v} d={`M${PAD.l} ${ly(v)} H${W - PAD.r}`} />
          ))}
          {[1, 2, 5, 10, 20].map((v) => (
            <path key={v} d={`M${lx(v)} ${PAD.t} V${H - PAD.b}`} />
          ))}
        </g>
        <path d={d} stroke="#0071e3" strokeWidth={2} fill="none" strokeLinejoin="round" />
        {showPoint && <circle cx={lx(k)} cy={ly(t)} r={4.5} fill="#ff9500" stroke="#ffffff" strokeWidth={1.5} data-testid="p6-point" />}
        <g fontSize={9} fill="#6e6e73">
          {[0.001, 1, 1000].map((v) => (
            <text key={v} x={PAD.l - 4} y={ly(v) + 3} textAnchor="end">
              {v >= 1 ? `${v} s` : "1 ms"}
            </text>
          ))}
          {[1, 2, 5, 10, 20].map((v) => (
            <text key={v} x={lx(v)} y={H - 8} textAnchor="middle">
              {v}
            </text>
          ))}
          <text x={W - PAD.r} y={H - PAD.b - 4} textAnchor="end" fill="#1d1d1f" fontWeight={600}>
            I / In
          </text>
        </g>
      </svg>
    </div>
  );
}

// ---- the fuse ----------------------------------------------------------------------------------------------------------
export function FuseCard({ fuse, set }: { fuse: FuseState; set: (p: Partial<FuseState>) => void }) {
  const T = S.study.p6;
  const snap = useSyncExternalStore(protStore.subscribe, protStore.get, protStore.get);
  const i = fuse.k * fuse.rating;
  const tau = FUSE.tau[fuse.model];
  const tBlow = timeTo(i, fuse.rating, FUSE.limit, FUSE.melt, tau);
  const curve: [number, number][] = Array.from({ length: 60 }, (_, n) => {
    const k = FUSE.limit * 1.002 + ((20 - FUSE.limit) * n) / 59;
    return [k, timeTo(k * fuse.rating, fuse.rating, FUSE.limit, FUSE.melt, tau)];
  });
  return (
    <Card>
      <div className="flex items-end justify-between gap-3 px-1">
        <div className="flex flex-col gap-0.5 text-[12px]">
          <span className="text-(--e-ink-2)">{S.study.fuse.rating}</span>
          <Popup
            label={S.study.fuse.rating}
            small
            value={fuse.rating}
            onChange={(v) => set({ rating: v })}
            options={FUSE_RATINGS[fuse.model].map((r) => ({ value: r, label: `${r} A` }))}
          />
        </div>
        <Segmented
          label={T.on}
          value={fuse.on ? "on" : "off"}
          onChange={(v) => set({ on: v === "on" })}
          options={[
            { value: "off", label: T.off, testid: "p6-off" },
            { value: "on", label: T.on, testid: "p6-on" },
          ]}
        />
      </div>
      <Slider
        label={T.current}
        value={fuse.k}
        min={0}
        max={10}
        step={0.1}
        shown={`${fmtSI(i, "A", 3)} · ${fuse.k.toFixed(1)} In`}
        onChange={(v) => set({ k: v })}
        width={260}
        testid="p6-k"
      />
      {snap.open && (
        <Banner text={T.blown} testid="p6-blown">
          <Button small variant="filled" onClick={() => protStore.reset()} testid="p6-replace">
            {T.replace}
          </Button>
        </Banner>
      )}
      <Readings
        rows={[
          ["I", fmtSI(snap.i, "A")],
          ["In", `${fuse.rating} A`],
          [T.temp, `${Math.round(snap.temp)} °C`],
          [T.melt, `${FUSE.melt} °C`],
          [T.blowIn, fmtTime(tBlow)],
        ]}
      />
      <TripCurve curve={curve} k={fuse.k} t={tBlow} testid="p6-curve" />
    </Card>
  );
}

// ---- the breakers ------------------------------------------------------------------------------------------------------
export function BreakerCard({ br, set }: { br: BreakerState; set: (p: Partial<BreakerState>) => void }) {
  const T = S.study.p6;
  const snap = useSyncExternalStore(protStore.subscribe, protStore.get, protStore.get);
  const mcb = br.model === "mcb";
  const tripped = snap.open;
  const why = { "": "", melt: "", thermal: T.tripThermal, magnetic: T.tripMagnetic, leak: T.tripLeak, test: T.tripTest }[snap.why];
  const i = br.k * br.rating;
  const tTrip = br.k >= MCB.magnetic ? 0 : timeTo(i, br.rating, MCB.limit, MCB.bend, MCB.tau);
  const curve: [number, number][] = [
    ...Array.from({ length: 50 }, (_, n) => {
      const k = MCB.limit * 1.002 + ((MCB.magnetic - MCB.limit * 1.002) * n) / 49;
      return [k, timeTo(k * br.rating, br.rating, MCB.limit, MCB.bend, MCB.tau)] as [number, number];
    }),
    [MCB.magnetic, 0.01],
    [20, 0.005],
  ];
  return (
    <Card>
      <div className="flex items-end justify-between gap-3 px-1">
        {mcb ? (
          <div className="flex flex-col gap-0.5 text-[12px]">
            <span className="text-(--e-ink-2)">{S.study.breaker.rating}</span>
            <Popup
              label={S.study.breaker.rating}
              small
              value={br.rating}
              onChange={(v) => set({ rating: v })}
              options={MCB_RATINGS.map((r) => ({ value: r, label: `${r} A` }))}
            />
          </div>
        ) : (
          <Button small variant="gray" icon={<ShieldAlert size={14} />} onClick={() => protStore.trip("test")} testid="p6-test">
            {T.test}
          </Button>
        )}
        <Segmented
          label={T.on}
          value={br.on ? "on" : "off"}
          onChange={(v) => set({ on: v === "on" })}
          options={[
            { value: "off", label: T.off, testid: "p6-off" },
            { value: "on", label: T.on, testid: "p6-on" },
          ]}
        />
      </div>
      {mcb ? (
        <div className="flex items-end justify-between gap-3 px-1">
          <Slider
            label={T.current}
            value={br.k}
            min={0}
            max={15}
            step={0.05}
            shown={`${fmtSI(i, "A", 3)} · ${br.k.toFixed(2)} In`}
            onChange={(v) => set({ k: v })}
            width={170}
            testid="p6-k"
          />
          <div className="flex flex-col gap-0.5 text-[12px]">
            <span className="text-(--e-ink-2)">{T.speed}</span>
            <Segmented
              label={T.speed}
              size="sm"
              value={br.fast ? "10" : "1"}
              onChange={(v) => set({ fast: v === "10" })}
              options={[
                { value: "1", label: "×1" },
                { value: "10", label: "×10", testid: "p6-fast" },
              ]}
            />
          </div>
        </div>
      ) : (
        <Slider
          label={T.leak}
          value={br.leak}
          min={0}
          max={0.06}
          step={0.001}
          shown={fmtSI(br.leak, "A", 2)}
          onChange={(v) => set({ leak: v })}
          width={260}
          testid="p6-leak"
        />
      )}
      {tripped && (
        <Banner text={why} testid="p6-tripped">
          <Button
            small
            variant="filled"
            icon={<RotateCcw size={13} />}
            onClick={() => {
              protStore.reset(true);
              set({ on: true });
            }}
            testid="p6-reset"
          >
            {T.reset}
          </Button>
        </Banner>
      )}
      {mcb ? (
        <>
          <Readings
            rows={[
              ["I", fmtSI(snap.i, "A")],
              ["In", `${br.rating} A`],
              [`${T.temp} (${S.study.breaker.pieces.bimetal.split(":")[0]})`, `${Math.round(snap.temp)} °C`],
              [T.tripIn, fmtTime(tTrip)],
            ]}
          />
          <TripCurve curve={curve} k={br.k} t={tTrip} testid="p6-curve" />
        </>
      ) : (
        <Readings
          rows={[
            [T.iPhase, fmtSI(tripped || !br.on ? 0 : RCD.load, "A")],
            [T.iNeutral, fmtSI(tripped || !br.on ? 0 : RCD.load - br.leak, "A")],
            [T.diff, fmtSI(tripped || !br.on ? 0 : br.leak, "A")],
            ["IΔn", fmtSI(RCD.idn, "A")],
          ]}
        />
      )}
    </Card>
  );
}

// ---- the switches ------------------------------------------------------------------------------------------------------
export function SwitchCard({ sw, set }: { sw: SwitchState; set: (p: Partial<SwitchState>) => void }) {
  const T = S.study.p6;
  const s = solveSwitch(sw);
  const pos = (v: boolean) => (v ? "2" : "1");
  return (
    <Card>
      <Schematic sw={sw} lit={s.lit} />
      {sw.model === "knife" && (
        <Segmented
          label={S.study.switches.name}
          stretch
          value={sw.closed ? "closed" : "open"}
          onChange={(v) => set({ closed: v === "closed" })}
          options={[
            { value: "open", label: T.open, testid: "sw-open" },
            { value: "closed", label: T.closed, testid: "sw-closed" },
          ]}
        />
      )}
      {sw.model === "push" && (
        <button
          type="button"
          className={`h-9 rounded-full text-[13px] font-medium transition-colors ${sw.closed ? "bg-(--e-accent) text-(--e-on-accent)" : "bg-(--e-field) text-(--e-ink) hover:bg-(--e-field-hover)"}`}
          onPointerDown={() => set({ closed: true })}
          onPointerUp={() => set({ closed: false })}
          onPointerLeave={() => sw.closed && set({ closed: false })}
          data-testid="sw-press"
        >
          {T.press}
        </button>
      )}
      {sw.model === "twoway" && (
        <div className="flex flex-col gap-2">
          {[
            [S.study.switches.name, sw.closed, (v: boolean) => set({ closed: v }), "sw-a"],
            [T.other, sw.other, (v: boolean) => set({ other: v }), "sw-b"],
          ].map(([label, v, f, id]) => (
            <div key={String(id)} className="flex items-center justify-between gap-2 px-1 text-[12px]">
              <span className="text-(--e-ink-2)">{String(label)}</span>
              <Segmented
                label={String(label)}
                size="sm"
                value={pos(Boolean(v))}
                onChange={(p) => (f as (b: boolean) => void)(p === "2")}
                options={[
                  { value: "1", label: "1", testid: `${id}-1` },
                  { value: "2", label: "2", testid: `${id}-2` },
                ]}
              />
            </div>
          ))}
        </div>
      )}
      <Banner text={s.lit ? T.lampOn : T.lampOff} testid="sw-lamp" tone={s.lit ? "green" : "red"} />
      <Readings
        testid="sw-readings"
        rows={[
          ["I", fmtSI(s.i, "A")],
          [T.uSwitch, fmtSI(s.u, "V")],
          ["P", fmtSI(s.p, "W")],
        ]}
      />
    </Card>
  );
}

/** the lamp circuit: E, the switch (or two two-way switches with their two wires) and the lamp, lit or not */
function Schematic({ sw, lit }: { sw: SwitchState; lit: boolean }) {
  const lamp = (
    <g>
      {lit && <circle cx={216} cy={56} r={20} fill="#ffd60a" opacity={0.35} />}
      <circle cx={216} cy={56} r={13} {...LINE} fill={lit ? "#fff3b0" : "var(--e-panel)"} />
      <path d="M207 47 L225 65 M225 47 L207 65" {...LINE} />
    </g>
  );
  const dash = lit && (
    <path
      d={sw.model === "twoway" ? "M40 44 V20 H96 L128 20 H176 V20 H216 V43 M216 69 V96 H40 V66" : "M40 44 V20 H216 V43 M216 69 V96 H40 V66"}
      stroke="var(--e-accent)"
      strokeWidth={2.6}
      fill="none"
      strokeDasharray="3 9"
      strokeLinecap="round"
      className="e-dash"
    />
  );
  return (
    <svg
      viewBox="0 0 256 112"
      className="w-full rounded-xl bg-(--e-panel) text-(--e-ink) shadow-(--e-card-shadow)"
      aria-hidden
      data-testid="sw-schematic"
    >
      <path d="M40 20 V44 M40 66 V96 H216 V69 M216 43 V20" {...LINE} />
      <path d="M26 44 H54 M32 52 H48" {...LINE} strokeWidth={2.4} />
      <path d="M40 52 V66" {...LINE} />
      {sw.model === "twoway" ? (
        <g>
          {/* switch A: common on the left, 1 up, 2 down; the two wires to switch B */}
          <path d="M40 20 H84 M100 12 H160 M100 30 H160 M176 20 H216" {...LINE} />
          <circle cx={84} cy={20} r={2.4} fill="currentColor" />
          <circle cx={100} cy={12} r={2.2} fill="currentColor" />
          <circle cx={100} cy={30} r={2.2} fill="currentColor" />
          <circle cx={160} cy={12} r={2.2} fill="currentColor" />
          <circle cx={160} cy={30} r={2.2} fill="currentColor" />
          <circle cx={176} cy={20} r={2.4} fill="currentColor" />
          <path d={`M84 20 L100 ${sw.closed ? 30 : 12}`} {...LINE} strokeWidth={2.2} />
          <path d={`M176 20 L160 ${sw.other ? 30 : 12}`} {...LINE} strokeWidth={2.2} />
        </g>
      ) : (
        <g>
          <path d="M40 20 H110 M140 20 H216" {...LINE} />
          <circle cx={110} cy={20} r={2.4} fill="currentColor" />
          <circle cx={140} cy={20} r={2.4} fill="currentColor" />
          <path d={sw.closed ? "M110 20 L140 20" : "M110 20 L136 6"} {...LINE} strokeWidth={2.2} />
        </g>
      )}
      {lamp}
      {dash}
      <g fontSize={11} fontWeight={600} fill="currentColor" stroke="none">
        <text x={60} y={60}>
          E
        </text>
      </g>
    </svg>
  );
}
