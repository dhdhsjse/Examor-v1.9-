"use client";
// Electricity Lab, study of parts: the circuit cards of the cell (a load on it: U = E − r·I and its characteristic U(I)),
// the DC motor (switch, voltage, load, holding the shaft; speed and current as it starts) and the loudspeaker or the
// microphone (the signal or the sound, the readings, the two signals over two periods, and the tone played if asked).

import { Flame, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { S } from "../strings";
import { Button, Caption, Group, Popup, Row, Segmented, Slider, Value } from "../ui/kit";
import { fmtOhm } from "./dc";
import { bidi } from "./panel";
import {
  CELL_LOADS,
  type CellState,
  MIC_P,
  MOTOR,
  MOTOR_LOADS,
  type MotorLoad,
  type MotorState,
  SOUND_FREQS,
  SPEAKER_U,
  type SoundState,
  motorStore,
  solveCell,
  solveMic,
  solveSpeaker,
} from "./p5";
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

function Banner({ icon, text, testid, tone = "red" }: { icon: ReactNode; text: string; testid: string; tone?: "red" | "orange" }) {
  return (
    <div
      className={`flex items-start gap-2 rounded-xl px-3 py-2 text-[12px] font-medium ${tone === "red" ? "bg-(--e-red-soft) text-(--e-red-ink)" : "bg-(--e-orange-soft) text-(--e-orange-ink)"}`}
      data-testid={testid}
    >
      <span className="mt-px shrink-0">{icon}</span>
      <span>{text}</span>
    </div>
  );
}

function Readings({ rows, testid = "p5-readings" }: { rows: [string, string][]; testid?: string }) {
  return (
    <Group testid={testid}>
      {rows.map(([label, value]) => (
        <Row key={label} label={<span dir="ltr">{bidi(label)}</span>}>
          <Value>{value}</Value>
        </Row>
      ))}
    </Group>
  );
}

const W = 276;
const H = 160;
const PAD = { l: 34, r: 10, t: 10, b: 24 };

// ---- the cell ----------------------------------------------------------------------------------------------------------
export function CellCard({ cell, set }: { cell: CellState; set: (p: Partial<CellState>) => void }) {
  const T = S.study.p5;
  const s = solveCell(cell);
  const flow = s.i / (s.e / (s.r + 2));
  const loadLabel = (r: number) => (r === Infinity ? T.open : r === 0 ? T.short : fmtOhm(r));
  // U(I): from (0, E) to (E/r, 0)
  const x = (i: number) => PAD.l + (i / s.icc) * (W - PAD.l - PAD.r);
  const y = (u: number) => H - PAD.b - (u / (s.e * 1.1)) * (H - PAD.t - PAD.b);
  return (
    <Card>
      <svg
        viewBox="0 0 256 112"
        className="w-full rounded-xl bg-(--e-panel) text-(--e-ink) shadow-(--e-card-shadow)"
        aria-hidden
        data-testid="p5-schematic"
      >
        <rect x={14} y={30} width={56} height={52} rx={6} stroke="currentColor" strokeWidth={1} strokeDasharray="3 3" fill="none" opacity={0.5} />
        <path d="M40 20 V44 M40 66 V96 H216 V72 M216 40 V20 H40" {...LINE} />
        <path d="M26 44 H54 M32 52 H48" {...LINE} strokeWidth={2.4} />
        <path d="M40 52 V66" {...LINE} />
        {cell.load === 0 ? (
          <path d="M216 40 V72" {...LINE} />
        ) : cell.load === Infinity ? (
          <path d="M216 40 L224 58 M216 72 V66" {...LINE} />
        ) : (
          <rect x={206} y={40} width={20} height={32} rx={2} {...LINE} fill="var(--e-panel)" />
        )}
        {s.i > 1e-6 && (
          <path
            d="M40 44 V20 H216 V40 M216 72 V96 H40 V66"
            stroke="var(--e-accent)"
            strokeWidth={2.6}
            fill="none"
            strokeDasharray="3 9"
            strokeLinecap="round"
            className="e-dash"
            style={{ animationDuration: `${Math.max(0.25, 1.6 / Math.min(2.5, flow))}s` }}
          />
        )}
        <g fontSize={11} fontWeight={600} fill="currentColor" stroke="none">
          <text x={52} y={62}>
            E, r
          </text>
          <text x={232} y={60}>
            R
          </text>
        </g>
      </svg>
      <div className="flex flex-col gap-0.5 px-1 text-[12px]">
        <span className="text-(--e-ink-2)">{T.load}</span>
        <Popup
          label={T.load}
          small
          value={cell.load}
          onChange={(v) => set({ load: v })}
          options={CELL_LOADS.map((r) => ({ value: r, label: loadLabel(r) }))}
        />
      </div>
      {s.short && <Banner icon={<Flame size={14} />} text={T.shortWarn} testid="p5-short" />}
      <Readings
        rows={[
          ["E", fmtSI(s.e, "V")],
          ["r", fmtOhm(s.r)],
          ["I = E / (R + r)", fmtSI(s.i, "A")],
          ["U = E − r·I", fmtSI(s.u, "V")],
          [`${T.given} U·I`, fmtSI(s.pLoad, "W")],
          [`${T.lost} r·I²`, fmtSI(s.pLost, "W")],
          [`${T.efficiency} U/E`, `${Math.round(s.eff * 100)} %`],
        ]}
      />
      <div className="flex flex-col gap-1.5">
        <Caption>{T.uOfI}</Caption>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-xl bg-(--e-sheet) text-[#1d1d1f]" data-testid="p5-uofi" data-graph="">
          <path d={`M${PAD.l} ${PAD.t} V${H - PAD.b} H${W - PAD.r}`} stroke="#d2d2d7" fill="none" />
          <path d={`M${x(0)} ${y(s.e)} L${x(s.icc)} ${y(0)}`} stroke="#0071e3" strokeWidth={2} />
          <path d={`M${x(s.i)} ${H - PAD.b} V${y(s.u)} H${PAD.l}`} stroke="#ff9500" strokeDasharray="2 3" fill="none" />
          <circle cx={x(s.i)} cy={y(s.u)} r={4.5} fill="#ff9500" stroke="#ffffff" strokeWidth={1.5} />
          <g fontSize={9} fill="#6e6e73">
            <text x={PAD.l - 4} y={y(s.e) + 3} textAnchor="end">
              E
            </text>
            <text x={PAD.l + 4} y={PAD.t + 8} fill="#0071e3" fontWeight={600}>
              U (V)
            </text>
            <text x={W - PAD.r} y={H - PAD.b - 4} textAnchor="end" fill="#1d1d1f" fontWeight={600}>
              I (A)
            </text>
            <text x={x(s.icc)} y={H - 8} textAnchor="end">
              {fmtSI(s.icc, "A", 2)}
            </text>
            <text x={PAD.l} y={H - 8}>
              0
            </text>
          </g>
        </svg>
      </div>
    </Card>
  );
}

// ---- the DC motor ------------------------------------------------------------------------------------------------------
export function MotorCard({ motor, set }: { motor: MotorState; set: (p: Partial<MotorState>) => void }) {
  const T = S.study.p5;
  const snap = useSyncExternalStore(motorStore.subscribe, motorStore.get, motorStore.get);
  const m = MOTOR[motor.model];
  const u = motor.on ? motor.u : 0;
  const emf = m.k * snap.w;
  const pEl = u * snap.i;
  const pMech = emf * snap.i;
  const rpm = (snap.w * 60) / (2 * Math.PI);
  // the last three seconds of speed and current
  const t1 = snap.t;
  const t0 = Math.max(0, t1 - 3);
  const pts = snap.hist.filter((p) => p.t >= t0);
  const wMax = m.uMax / m.k;
  const iMax = m.uMax / m.r;
  const x = (t: number) => PAD.l + ((t - t0) / Math.max(0.001, t1 - t0 || 3)) * (W - PAD.l - PAD.r);
  const yw = (w: number) => 78 - (w / wMax) * 66;
  const yi = (i: number) => 148 - (Math.max(0, i) / iMax) * 56;
  const line = (f: (p: (typeof pts)[number]) => number) => pts.map((p, n) => `${n ? "L" : "M"}${x(p.t).toFixed(1)} ${f(p).toFixed(1)}`).join(" ");
  return (
    <Card>
      <Segmented
        label={T.switchOn}
        stretch
        value={motor.on ? "on" : "off"}
        onChange={(v) => set({ on: v === "on" })}
        options={[
          { value: "off", label: T.switchOff, testid: "motor-off" },
          { value: "on", label: T.switchOn, testid: "motor-on" },
        ]}
      />
      <div className="flex items-end justify-between gap-3 px-1">
        <Slider
          label={T.voltage}
          value={motor.u}
          min={0}
          max={m.uMax}
          step={0.5}
          shown={`${motor.u} V`}
          onChange={(v) => set({ u: v })}
          width={150}
          testid="motor-u"
        />
        <div className="flex flex-col gap-0.5 text-[12px]">
          <span className="text-(--e-ink-2)">{T.loadTorque}</span>
          <Popup
            label={T.loadTorque}
            small
            value={motor.load}
            onChange={(v: MotorLoad) => set({ load: v })}
            options={MOTOR_LOADS.map((l) => ({ value: l, label: T.loads[l] }))}
          />
        </div>
      </div>
      <Button
        variant={motor.hold ? "destructive" : "gray"}
        small
        onClick={() => set({ hold: !motor.hold })}
        testid="motor-hold"
        className={motor.hold ? "bg-(--e-red-soft)" : ""}
      >
        {T.hold}
      </Button>
      {motor.hold && motor.on && <Banner icon={<Flame size={14} />} text={T.holdWarn} testid="motor-blocked" />}
      <Readings
        testid="motor-readings"
        rows={[
          ["U", fmtSI(u, "V")],
          ["I", fmtSI(snap.i, "A")],
          [T.speed, bidi(`${Math.round(rpm)} ${T.rpm}`)],
          [T.backEmf, fmtSI(emf, "V")],
          [`P = U·I`, fmtSI(pEl, "W")],
          [T.pMech, fmtSI(pMech, "W")],
          [T.pJoule, fmtSI(m.r * snap.i * snap.i, "W")],
        ]}
      />
      <div className="flex flex-col gap-1.5">
        <Caption>{T.startCurves}</Caption>
        <svg viewBox={`0 0 ${W} 172`} className="w-full rounded-xl bg-(--e-sheet) text-[#1d1d1f]" data-testid="motor-graph" data-graph="">
          <path d={`M${PAD.l} 10 V78 H${W - PAD.r} M${PAD.l} 90 V148 H${W - PAD.r}`} stroke="#d2d2d7" fill="none" />
          <path d={line((p) => yw(p.w))} stroke="#0071e3" strokeWidth={2} fill="none" />
          <path d={line((p) => yi(p.i))} stroke="#ff9500" strokeWidth={2} fill="none" />
          <g fontSize={9} fill="#6e6e73">
            <text x={PAD.l + 4} y={18} fill="#0071e3" fontWeight={600}>
              ω
            </text>
            <text x={PAD.l + 4} y={98} fill="#ff9500" fontWeight={600}>
              I
            </text>
            <text x={PAD.l - 4} y={93} textAnchor="end">
              {fmtSI(iMax, "A", 2)}
            </text>
            <text x={W - PAD.r} y={166} textAnchor="end">
              t (s)
            </text>
          </g>
        </svg>
      </div>
    </Card>
  );
}

// ---- the loudspeaker and the microphone ------------------------------------------------------------------------------
/** plays a tone at f while asked (Web Audio); stops when the card goes or the button is pressed again */
function useTone(on: boolean, f: number, level: number) {
  const ctx = useRef<AudioContext | null>(null);
  const osc = useRef<{ o: OscillatorNode; g: GainNode } | null>(null);
  useEffect(() => {
    if (!on) return;
    const c = (ctx.current ??= new AudioContext());
    void c.resume();
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = "sine";
    o.frequency.value = f;
    g.gain.value = 0;
    g.gain.linearRampToValueAtTime(level, c.currentTime + 0.05);
    o.connect(g).connect(c.destination);
    o.start();
    osc.current = { o, g };
    return () => {
      g.gain.linearRampToValueAtTime(0, c.currentTime + 0.05);
      o.stop(c.currentTime + 0.06);
      osc.current = null;
    };
  }, [on, f, level]);
  useEffect(() => () => void ctx.current?.close(), []);
}

export function SoundCard({
  sound,
  hear,
  set,
  setHear,
}: {
  sound: SoundState;
  hear: boolean;
  set: (p: Partial<SoundState>) => void;
  setHear: (v: boolean) => void;
}) {
  const T = S.study.p5;
  const speaker = sound.model === "speaker";
  const sp = solveSpeaker(sound);
  const mic = solveMic(sound);
  const level = speaker ? 0.04 + (sound.u / SPEAKER_U.max) * 0.16 : 0.04 + (MIC_P.indexOf(sound.p) / (MIC_P.length - 1)) * 0.16;
  useTone(hear, sound.f, level);
  const period = 1 / sound.f;
  // two periods of the two signals, each drawn to its own height; the second one lags behind by `lag`
  const lag = speaker ? sp.phase : mic.phase - Math.PI / 2;
  const x = (k: number) => PAD.l + k * (W - PAD.l - PAD.r);
  const n = 100;
  const wave = (y0: number, a: number, ph: number) =>
    Array.from(
      { length: n + 1 },
      (_, k) => `${k ? "L" : "M"}${x(k / n).toFixed(1)} ${(y0 - a * Math.sin((k / n) * 4 * Math.PI - ph)).toFixed(1)}`,
    ).join(" ");
  return (
    <Card>
      <div className="flex items-end justify-between gap-3 px-1">
        <div className="flex flex-col gap-0.5 text-[12px]">
          <span className="text-(--e-ink-2)">{T.freq}</span>
          <Popup
            label={T.freq}
            small
            value={sound.f}
            onChange={(v) => set({ f: v })}
            options={SOUND_FREQS.map((f) => ({ value: f, label: `${f} Hz` }))}
          />
        </div>
        {speaker ? (
          <Slider label={T.amp} value={sound.u} {...SPEAKER_U} shown={`${sound.u} V`} onChange={(v) => set({ u: v })} width={140} testid="sound-u" />
        ) : (
          <div className="flex flex-col gap-0.5 text-[12px]">
            <span className="text-(--e-ink-2)">{T.loudness}</span>
            <Popup
              label={T.loudness}
              small
              value={sound.p}
              onChange={(v) => set({ p: v })}
              options={MIC_P.map((p, k) => ({ value: p, label: bidi(`${T.loudNames[k]} · ${p} Pa`) }))}
            />
          </div>
        )}
      </div>
      <Button
        variant={hear ? "tinted" : "gray"}
        small
        icon={hear ? <Volume2 size={14} /> : <VolumeX size={14} />}
        onClick={() => setHear(!hear)}
        testid="sound-hear"
      >
        {T.hear}
      </Button>
      <Readings
        testid="sound-readings"
        rows={
          speaker
            ? [
                ["f", `${sound.f} Hz`],
                [T.period, fmtSI(period, "s")],
                ["I = U / R", fmtSI(sp.i, "A")],
                [T.force, fmtSI(sp.force, "N")],
                [`${T.move} (${T.cone})`, fmtSI(sp.x, "m")],
                ["P", fmtSI(sp.p, "W")],
              ]
            : [
                ["f", `${sound.f} Hz`],
                [T.pressure, `${sound.p} Pa`],
                [T.move, fmtSI(mic.x, "m")],
                [T.output, fmtSI(mic.e, "V")],
                [T.sensitivity, `${(mic.e / sound.p / 1e-3).toFixed(1)} mV/Pa`],
              ]
        }
      />
      <div className="flex flex-col gap-1.5">
        <Caption>{T.signals}</Caption>
        <svg viewBox={`0 0 ${W} 150`} className="w-full rounded-xl bg-(--e-sheet) text-[#1d1d1f]" data-testid="sound-graph" data-graph="">
          <path d={`M${PAD.l} 10 V140 M${PAD.l} 42 H${W - PAD.r} M${PAD.l} 108 H${W - PAD.r}`} stroke="#d2d2d7" fill="none" />
          <path d={wave(42, 26, 0)} stroke="#0071e3" strokeWidth={2} fill="none" />
          <path d={wave(108, 26, lag)} stroke="#ff9500" strokeWidth={2} fill="none" />
          <g fontSize={9} fill="#6e6e73">
            <text x={PAD.l + 4} y={14} fill="#0071e3" fontWeight={600}>
              {speaker ? "u (V)" : "p (Pa)"}
            </text>
            <text x={PAD.l + 4} y={80} fill="#ff9500" fontWeight={600}>
              {speaker ? `x (${T.cone})` : "u (mV)"}
            </text>
            <text x={W - PAD.r} y={146} textAnchor="end">
              {fmtSI(2 * period, "s")}
            </text>
          </g>
        </svg>
      </div>
    </Card>
  );
}
