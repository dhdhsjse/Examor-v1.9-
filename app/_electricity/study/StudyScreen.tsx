"use client";
// Electricity Lab, study of parts: the screen. The part floats in the middle; over it, which part, the way it is shown
// (outside, cut open, exploded, X-ray) and, at the bottom, its model and values; on the side, a short summary of the part;
// on the left, while it is on, the circuit the part works in.

import { ChevronLeft, Info, RotateCw, Zap } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { SymbolBody } from "../schematic/symbols";
import { S } from "../strings";
import { Button, IconButton, Popup, Segmented, Slider } from "../ui/kit";
import {
  CAP_MODELS,
  type CapModel,
  type CapState,
  DIELECTRICS,
  EPS_R,
  PLANE_D,
  PLANE_S,
  capDefaults,
  capOf,
  cOptions,
  fmtC,
  ratedOf,
  uOptions,
} from "./capacitor";
import { CircuitCard } from "./CircuitCard";
import {
  COIL_MODELS,
  type CoilModel,
  type CoilState,
  type Core,
  LAB_L,
  LAB_R,
  FERRITE_L,
  MU_R,
  SOL_LEN,
  SOL_N,
  SOL_RAD,
  coilDefaults,
  fmtL,
  inductanceOf,
  wireROf,
} from "./coil";
import { type KPos, fmtSI, rcStore } from "./rc";
import { RlCard } from "./RlCard";
import { type KRl, rlStore } from "./rl";
import { DcCard, type DcPart } from "./DcCard";
import {
  type DiodeState,
  I_WORK,
  type LampState,
  type ResState,
  dcFlow,
  diodeDefaults,
  lampDefaults,
  resDefaults,
  solveDiode,
  solveLamp,
  solveResistor,
} from "./dc";
import { DiodeDock, DiodeInfo, LampDock, LampInfo, ResDock, ResInfo } from "./dcPanels";
import { ExportMenu } from "./ExportMenu";
import { Field, InfoPanel, bidi } from "./panel";
import { type CellState, type MotorState, type SoundState, CELL_EMF, cellDefaults, motorDefaults, motorStore, solveCell, soundDefaults } from "./p5";
import { CellCard, MotorCard, SoundCard } from "./p5Cards";
import { type BreakerState, type FuseState, type SwitchState, breakerDefaults, fuseDefaults, protStore, solveSwitch, switchDefaults } from "./p6";
import { BreakerCard, FuseCard, SwitchCard } from "./p6Cards";
import { BreakerDock, BreakerInfo, FuseDock, FuseInfo, SwitchDock, SwitchInfo } from "./p6Panels";
import { CellDock, CellInfo, MotorDock, MotorInfo, SoundDock, SoundInfo } from "./p5Panels";
import { STUDY_VIEWS, type StudyView } from "./pieces";

const Study3D = dynamic(() => import("./Study3D"), { ssr: false });

export type StudyPart = "capacitor" | "coil" | DcPart | "cell" | "motor" | "speaker" | "fuse" | "breaker" | "switches";
export const STUDY_PARTS: StudyPart[] = ["capacitor", "coil", "resistor", "lamp", "diode", "cell", "motor", "speaker", "fuse", "breaker", "switches"];

/** where each part keeps its state in StudyState */
const STATE_OF = {
  capacitor: "cap",
  coil: "coil",
  resistor: "res",
  lamp: "lamp",
  diode: "diode",
  cell: "cell",
  motor: "motor",
  speaker: "sound",
  fuse: "fuse",
  breaker: "breaker",
  switches: "sw",
} as const;

export interface StudyState {
  part: StudyPart;
  view: StudyView;
  cap: CapState;
  coil: CoilState;
  res: ResState;
  lamp: LampState;
  diode: DiodeState;
  cell: CellState;
  motor: MotorState;
  sound: SoundState;
  fuse: FuseState;
  breaker: BreakerState;
  sw: SwitchState;
  /** the loudspeaker's (or the sound source's) tone is played */
  hear: boolean;
  info: boolean;
  viewKey: number;
  /** the capacitor in its circuit: shown or not, the switch, E (V) and R (Ω) */
  circuit: boolean;
  k: KPos;
  e: number;
  r: number;
  /** the coil's circuit: the switch, E (V) and R (Ω) */
  rlK: KRl;
  rlE: number;
  rlR: number;
}

export const studyDefaults = (): StudyState => ({
  part: "capacitor",
  view: "outside",
  cap: capDefaults(),
  coil: coilDefaults(),
  res: resDefaults(),
  lamp: lampDefaults(),
  diode: diodeDefaults(),
  cell: cellDefaults(),
  motor: motorDefaults(),
  sound: soundDefaults(),
  fuse: fuseDefaults(),
  breaker: breakerDefaults(),
  sw: switchDefaults(),
  hear: false,
  info: true,
  viewKey: 0,
  circuit: false,
  k: "open",
  e: 6,
  r: 1e3,
  rlK: "open",
  rlE: 6,
  rlR: 10,
});

/** the parts that can be studied, as the bench names them: the study they open */
export const STUDIED: Record<string, (st: StudyState, props: Record<string, unknown>) => StudyState> = {
  capacitor: (st, p) => withElectrolytic(st, Number(p.farads)),
  bbCapacitor: (st, p) => withElectrolytic(st, Number(p.farads)),
  inductor: (st, p) => withLabCoil(st, Number(p.henry), Number(p.r)),
  resistor: (st, p) => ({ ...st, part: "resistor", res: { ...st.res, model: "carbon", ohms: Number(p.ohms) || st.res.ohms } }),
  resistorModule: (st, p) => ({ ...st, part: "resistor", res: { ...st.res, model: "wirewound", ohms: Number(p.ohms) || st.res.ohms } }),
  lamp: (st, p) => withLamp({ ...st, part: "lamp" }, { model: "bulb", rating: String(p.rating ?? st.lamp.rating), burnt: false }),
  diode: (st) => withDiode({ ...st, part: "diode" }, { model: "diode", kind: "silicon", burnt: false }),
  bbDiode: (st) => withDiode({ ...st, part: "diode" }, { model: "diode", kind: "silicon", burnt: false }),
  led: (st, p) => withDiode({ ...st, part: "diode" }, { model: "led", color: String(p.color ?? "red"), burnt: false }),
  ledModule: (st, p) => withDiode({ ...st, part: "diode" }, { model: "led", color: String(p.color ?? "red"), burnt: false }),
  cell: (st) => ({ ...st, part: "cell", cell: { ...st.cell, model: "zinc" } }),
  battery: (st) => ({ ...st, part: "cell", cell: { ...st.cell, model: "flat" } }),
  battery9: (st) => ({ ...st, part: "cell", cell: { ...st.cell, model: "flat" } }),
  motor: (st) => ({ ...st, part: "motor", motor: { ...st.motor, model: "toy" } }),
  speaker: (st) => ({ ...st, part: "speaker", sound: { ...st.sound, model: "speaker" } }),
  microphone: (st) => ({ ...st, part: "speaker", sound: { ...st.sound, model: "mic" } }),
  fuse: (st) => ({ ...st, part: "fuse", fuse: { ...st.fuse, model: "glass" } }),
  breaker: (st) => ({ ...st, part: "breaker", breaker: { ...st.breaker, model: "mcb" } }),
  switch: (st) => ({ ...st, part: "switches", sw: { ...st.sw, model: "knife" } }),
  button: (st) => ({ ...st, part: "switches", sw: { ...st.sw, model: "push", closed: false } }),
  bbButton: (st) => ({ ...st, part: "switches", sw: { ...st.sw, model: "push", closed: false } }),
  twoway: (st) => ({ ...st, part: "switches", sw: { ...st.sw, model: "twoway" } }),
};

/** a change to the lamp: too high a voltage for its rating burns it out */
function withLamp(st: StudyState, p: Partial<LampState>): StudyState {
  const lamp = { ...st.lamp, ...p };
  return { ...st, lamp: { ...lamp, burnt: lamp.burnt || (st.circuit && solveLamp(lamp.rating, lamp.e).burns) } };
}

/** a change to the diode: too strong a current destroys it */
function withDiode(st: StudyState, p: Partial<DiodeState>): StudyState {
  const diode = { ...st.diode, ...p };
  return { ...st, diode: { ...diode, burnt: diode.burnt || (st.circuit && solveDiode(diode).burns) } };
}

const nearest = (opts: number[], v: number, fallback: number) =>
  Number.isFinite(v) && v > 0 ? opts.reduce((a, b) => (Math.abs(Math.log(b / v)) < Math.abs(Math.log(a / v)) ? b : a)) : fallback;

/** the lab coil with the values nearest to a bench inductor's */
function withLabCoil(st: StudyState, henry: number, ohms: number): StudyState {
  return {
    ...st,
    part: "coil",
    coil: { ...st.coil, model: "lab", labCore: true, labL: nearest(LAB_L, henry, st.coil.labL), labR: nearest(LAB_R, ohms, st.coil.labR) },
  };
}

/** the electrolytic model with the value nearest to a bench capacitor's */
function withElectrolytic(st: StudyState, farads: number): StudyState {
  const opts = cOptions("electrolytic");
  const c = nearest(opts, farads, st.cap.c.electrolytic);
  return { ...st, part: "capacitor", cap: { ...st.cap, model: "electrolytic", c: { ...st.cap.c, electrolytic: c } } };
}

export function StudyScreen({
  st,
  set,
  onClose,
  quality,
}: {
  st: StudyState;
  set: (f: (s: StudyState) => StudyState) => void;
  onClose: () => void;
  quality: "high" | "low";
}) {
  const T = S.study;
  const setCap = (f: (c: CapState) => CapState) => set((s) => ({ ...s, cap: f(s.cap) }));
  const setCoil = (f: (c: CoilState) => CoilState) => set((s) => ({ ...s, coil: f(s.coil) }));
  const c = capOf(st.cap);
  const model = st.cap.model;
  const { circuit, k, e, r, part, rlK, rlE, rlR } = st;
  const isCap = part === "capacitor";
  // the picture's name and id for the exam library: the part, its model, how it is shown
  const model5 = (st[STATE_OF[part]] as { model: string }).model;
  const modelName = (T[part].models as Record<string, string>)[model5] ?? model5;
  const exportTitle = `${T.title} · ${T[part].name} · ${modelName} · ${T.views[st.view]}`;
  const [notice, setNotice] = useState<{ text: string; n: number } | null>(null);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 2600);
    return () => clearTimeout(t);
  }, [notice]);
  const isDc = part === "resistor" || part === "lamp" || part === "diode";
  // the share of a usual current flowing now, for the speed of the electrons
  const share =
    part === "resistor"
      ? solveResistor(st.res).i / (6 / st.res.ohms)
      : part === "lamp"
        ? st.lamp.burnt
          ? 0
          : solveLamp(st.lamp.rating, st.lamp.e).i / solveLamp(st.lamp.rating, st.lamp.e).rated.i
        : part === "cell"
          ? solveCell(st.cell).i / (CELL_EMF[st.cell.model].e / (CELL_EMF[st.cell.model].r + 2))
          : part === "switches"
            ? solveSwitch(st.sw).i / 0.3
            : solveDiode(st.diode).i / I_WORK[st.diode.model];
  const flowing = isDc || part === "cell" || part === "switches";
  const fuseSt = st.fuse;
  const breakerSt = st.breaker;
  const motorSt = st.motor;
  const l = inductanceOf(st.coil);
  const rw = wireROf(st.coil);
  const coilModel = st.coil.model;
  // the circuits' clocks: one step a frame while the part's circuit is shown
  useEffect(() => {
    if (!circuit || part !== "capacitor") return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      rcStore.advance((now - last) / 1000, k, e, r, c, model, now);
      last = now;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [circuit, part, k, e, r, c, model]);
  useEffect(() => {
    if (!circuit || part !== "coil") return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      rlStore.advance((now - last) / 1000, rlK, rlE, rlR, rw, l, coilModel, now);
      last = now;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [circuit, part, rlK, rlE, rlR, rw, l, coilModel]);
  useEffect(() => {
    if (!circuit || !flowing) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      dcFlow.advance((now - last) / 1000, share);
      last = now;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [circuit, flowing, share]);
  // the motor turns while its circuit is shown
  useEffect(() => {
    if (!circuit || part !== "motor") return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      motorStore.advance((now - last) / 1000, motorSt, now);
      last = now;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [circuit, part, motorSt]);
  // fuses and breakers heat, melt and trip while their circuit is shown
  useEffect(() => {
    if (!circuit || (part !== "fuse" && part !== "breaker")) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      protStore.advance((now - last) / 1000, part, fuseSt, breakerSt, now);
      last = now;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [circuit, part, fuseSt, breakerSt]);
  return (
    <div className="flex min-h-0 flex-1" data-testid="study">
      <div className="relative min-w-0 flex-1">
        {notice && (
          <div
            className="pointer-events-none absolute left-1/2 top-16 z-30 -translate-x-1/2 whitespace-nowrap rounded-full bg-(--e-pop) px-4 py-2 text-[13px] font-medium text-(--e-on-pop) shadow-(--e-shadow) backdrop-blur-xl"
            data-testid="study-notice"
          >
            {notice.text}
          </div>
        )}
        <Study3D
          part={part}
          cap={st.cap}
          coil={st.coil}
          res={st.res}
          lamp={st.lamp}
          diode={st.diode}
          cell={st.cell}
          motor={st.motor}
          sound={st.sound}
          fuse={st.fuse}
          breaker={st.breaker}
          sw={st.sw}
          onToggle={() => set((s) => ({ ...s, sw: { ...s.sw, closed: !s.sw.closed } }))}
          view={st.view}
          quality={quality}
          viewKey={st.viewKey}
          circuit={circuit}
          inset={circuit ? 316 : 0}
        />
        {circuit && isCap && <CircuitCard k={k} e={e} r={r} rated={ratedOf(st.cap)} set={(v) => set((s) => ({ ...s, ...v }))} />}
        {circuit && part === "coil" && <RlCard k={rlK} e={rlE} r={rlR} set={(v) => set((s) => ({ ...s, ...v }))} />}
        {circuit && isDc && (
          <DcCard
            part={part}
            res={st.res}
            lamp={st.lamp}
            diode={st.diode}
            setRes={(p) => set((s) => ({ ...s, res: { ...s.res, ...p } }))}
            setLamp={(p) => set((s) => withLamp(s, p))}
            setDiode={(p) => set((s) => withDiode(s, p))}
          />
        )}
        {circuit && part === "fuse" && <FuseCard fuse={st.fuse} set={(p) => set((s) => ({ ...s, fuse: { ...s.fuse, ...p } }))} />}
        {circuit && part === "breaker" && <BreakerCard br={st.breaker} set={(p) => set((s) => ({ ...s, breaker: { ...s.breaker, ...p } }))} />}
        {circuit && part === "switches" && <SwitchCard sw={st.sw} set={(p) => set((s) => ({ ...s, sw: { ...s.sw, ...p } }))} />}
        {circuit && part === "cell" && <CellCard cell={st.cell} set={(p) => set((s) => ({ ...s, cell: { ...s.cell, ...p } }))} />}
        {circuit && part === "motor" && <MotorCard motor={st.motor} set={(p) => set((s) => ({ ...s, motor: { ...s.motor, ...p } }))} />}
        {circuit && part === "speaker" && (
          <SoundCard
            sound={st.sound}
            hear={st.hear}
            set={(p) => set((s) => ({ ...s, sound: { ...s.sound, ...p } }))}
            setHear={(v) => set((s) => ({ ...s, hear: v }))}
          />
        )}

        <div className="pointer-events-none absolute inset-x-4 top-4 z-20 grid grid-cols-[1fr_auto_1fr] items-start gap-3">
          <div
            className="e-glass pointer-events-auto flex items-center gap-1.5 justify-self-start rounded-full py-1 pe-1.5 ps-1"
            data-testid="study-part"
          >
            <IconButton title={S.focus.unfocus} onClick={onClose} testid="study-close">
              <ChevronLeft size={18} />
            </IconButton>
            <Popup
              label={T.part}
              value={part}
              onChange={(v) => set((s) => ({ ...s, part: v, view: "outside" }))}
              options={STUDY_PARTS.map((p) => ({ value: p, label: T[p].name }))}
            />
          </div>
          <div className="e-glass pointer-events-auto rounded-full p-1">
            <Segmented
              label={T.view}
              value={st.view}
              onChange={(v) => set((s) => ({ ...s, view: v }))}
              options={STUDY_VIEWS.map((v) => ({ value: v, label: T.views[v], testid: `study-view-${v}` }))}
            />
          </div>
          <div className="e-glass pointer-events-auto flex items-center gap-0.5 justify-self-end rounded-full p-1">
            <Button
              small
              variant={circuit ? "tinted" : "plain"}
              icon={<Zap size={14} />}
              onClick={() => set((s) => ({ ...s, circuit: !s.circuit }))}
              testid="study-circuit-toggle"
            >
              {T.circuit.show}
            </Button>
            <ExportMenu
              id={`${part}-${model5}-${st.view}`}
              title={exportTitle}
              onNotice={(text) => setNotice((o) => ({ text, n: (o?.n ?? 0) + 1 }))}
            />
            <IconButton title={T.resetView} onClick={() => set((s) => ({ ...s, viewKey: s.viewKey + 1 }))}>
              <RotateCw size={16} />
            </IconButton>
            <IconButton title={T.summary} active={st.info} onClick={() => set((s) => ({ ...s, info: !s.info }))} testid="study-info-toggle">
              <Info size={17} />
            </IconButton>
          </div>
        </div>

        <div className={`pointer-events-none absolute inset-x-4 bottom-4 z-20 flex justify-center ${circuit ? "ps-[316px]" : ""}`}>
          {part === "capacitor" && <CapDock cap={st.cap} setCap={setCap} />}
          {part === "coil" && <CoilDock coil={st.coil} setCoil={setCoil} />}
          {part === "resistor" && <ResDock res={st.res} setRes={(p) => set((s) => ({ ...s, res: { ...s.res, ...p } }))} />}
          {part === "lamp" && <LampDock lamp={st.lamp} setLamp={(p) => set((s) => withLamp(s, p))} />}
          {part === "diode" && <DiodeDock diode={st.diode} setDiode={(p) => set((s) => withDiode(s, p))} />}
          {part === "fuse" && (
            <FuseDock
              model={st.fuse.model}
              set={(m) => set((s) => ({ ...s, fuse: { ...s.fuse, model: m, rating: m === "glass" ? 1 : m === "ceramic" ? 5 : 10 } }))}
            />
          )}
          {part === "breaker" && (
            <BreakerDock model={st.breaker.model} set={(m) => set((s) => ({ ...s, breaker: { ...s.breaker, model: m, on: true } }))} />
          )}
          {part === "switches" && <SwitchDock model={st.sw.model} set={(m) => set((s) => ({ ...s, sw: { ...s.sw, model: m, closed: false } }))} />}
          {part === "cell" && <CellDock model={st.cell.model} set={(m) => set((s) => ({ ...s, cell: { ...s.cell, model: m } }))} />}
          {part === "motor" && (
            <MotorDock
              model={st.motor.model}
              set={(m) => set((s) => ({ ...s, motor: { ...s.motor, model: m, u: Math.min(s.motor.u, m === "toy" ? 3 : 6) } }))}
            />
          )}
          {part === "speaker" && <SoundDock model={st.sound.model} set={(m) => set((s) => ({ ...s, sound: { ...s.sound, model: m } }))} />}
        </div>
      </div>
      {st.info && part === "capacitor" && <CapInfo model={st.cap.model} />}
      {st.info && part === "coil" && <CoilInfo model={st.coil.model} />}
      {st.info && part === "resistor" && <ResInfo model={st.res.model} />}
      {st.info && part === "lamp" && <LampInfo model={st.lamp.model} />}
      {st.info && part === "diode" && <DiodeInfo model={st.diode.model} />}
      {st.info && part === "fuse" && <FuseInfo model={st.fuse.model} />}
      {st.info && part === "breaker" && <BreakerInfo model={st.breaker.model} />}
      {st.info && part === "switches" && <SwitchInfo model={st.sw.model} />}
      {st.info && part === "cell" && <CellInfo model={st.cell.model} />}
      {st.info && part === "motor" && <MotorInfo model={st.motor.model} />}
      {st.info && part === "speaker" && <SoundInfo model={st.sound.model} />}
    </div>
  );
}

// ---- the capacitor's model and values ----------------------------------------------------------------------------------
function CapDock({ cap, setCap }: { cap: CapState; setCap: (f: (c: CapState) => CapState) => void }) {
  const T = S.study;
  const m = cap.model;
  return (
    <div
      className="e-glass pointer-events-auto flex max-w-full flex-col items-center gap-2.5 rounded-[22px] px-3 pb-3 pt-2.5"
      data-testid="study-dock"
    >
      <Segmented
        label={T.model}
        value={m}
        onChange={(v: CapModel) => setCap((c) => ({ ...c, model: v }))}
        options={CAP_MODELS.map((v) => ({ value: v, label: T.capacitor.models[v], testid: `study-model-${v}` }))}
      />
      <div className="flex flex-wrap items-end justify-center gap-x-5 gap-y-2 px-1">
        {m === "plane" ? (
          <>
            <Slider
              label={T.area}
              value={cap.s}
              {...PLANE_S}
              shown={`${cap.s} cm²`}
              onChange={(v) => setCap((c) => ({ ...c, s: v }))}
              testid="study-s"
            />
            <Slider
              label={T.gap}
              value={cap.d}
              {...PLANE_D}
              shown={`${cap.d.toFixed(1)} mm`}
              onChange={(v) => setCap((c) => ({ ...c, d: v }))}
              testid="study-d"
            />
            <Field label={T.insulator}>
              <Popup
                label={T.insulator}
                small
                value={cap.dielectric}
                onChange={(v) => setCap((c) => ({ ...c, dielectric: v }))}
                options={DIELECTRICS.map((d) => ({ value: d, label: bidi(`${T.dielectrics[d]} · εr ${EPS_R[d]}`) }))}
              />
            </Field>
            <Field label="C">
              <span
                className="flex h-6 items-center rounded-[7px] bg-(--e-accent-soft) px-2.5 text-[12px] font-semibold tabular-nums text-(--e-accent-ink)"
                data-testid="study-c"
              >
                {fmtC(capOf(cap))}
              </span>
            </Field>
          </>
        ) : (
          <>
            <Field label={T.value}>
              <Popup
                label={T.value}
                small
                value={cap.c[m]}
                onChange={(v) => setCap((c) => ({ ...c, c: { ...c.c, [m]: v } }))}
                options={cOptions(m).map((x) => ({ value: x, label: fmtC(x) }))}
              />
            </Field>
            <Field label={T.rated}>
              <Popup
                label={T.rated}
                small
                value={cap.u[m]}
                onChange={(v) => setCap((c) => ({ ...c, u: { ...c.u, [m]: v } }))}
                options={uOptions(m).map((x) => ({ value: x, label: `${x} V` }))}
              />
            </Field>
          </>
        )}
      </div>
    </div>
  );
}

// ---- the coil's model and values ---------------------------------------------------------------------------------------
function CoilDock({ coil, setCoil }: { coil: CoilState; setCoil: (f: (c: CoilState) => CoilState) => void }) {
  const T = S.study;
  const C = T.coil;
  const m = coil.model;
  return (
    <div
      className="e-glass pointer-events-auto flex max-w-full flex-col items-center gap-2.5 rounded-[22px] px-3 pb-3 pt-2.5"
      data-testid="study-dock"
    >
      <Segmented
        label={T.model}
        value={m}
        onChange={(v: CoilModel) => setCoil((c) => ({ ...c, model: v }))}
        options={COIL_MODELS.map((v) => ({ value: v, label: C.models[v], testid: `study-model-${v}` }))}
      />
      <div className="flex flex-wrap items-end justify-center gap-x-5 gap-y-2 px-1">
        {m === "solenoid" && (
          <>
            <Slider
              label={C.turns}
              value={coil.n}
              {...SOL_N}
              shown={`${coil.n}`}
              onChange={(v) => setCoil((c) => ({ ...c, n: v }))}
              width={130}
              testid="study-n"
            />
            <Slider
              label={C.length}
              value={coil.len}
              {...SOL_LEN}
              shown={`${coil.len} cm`}
              onChange={(v) => setCoil((c) => ({ ...c, len: v }))}
              width={120}
              testid="study-len"
            />
            <Slider
              label={C.radius}
              value={coil.rad}
              {...SOL_RAD}
              shown={`${coil.rad} cm`}
              onChange={(v) => setCoil((c) => ({ ...c, rad: v }))}
              width={110}
              testid="study-rad"
            />
            <Field label={C.core}>
              <Popup
                label={C.core}
                small
                value={coil.core}
                onChange={(v: Core) => setCoil((c) => ({ ...c, core: v }))}
                options={(["air", "iron"] as Core[]).map((x) => ({ value: x, label: bidi(`${C.cores[x]} · μr ${MU_R[x]}`) }))}
              />
            </Field>
          </>
        )}
        {m === "lab" && (
          <>
            <Field label={`${T.value} (${C.coreIn})`}>
              <Popup
                label={T.value}
                small
                value={coil.labL}
                onChange={(v) => setCoil((c) => ({ ...c, labL: v }))}
                options={LAB_L.map((x) => ({ value: x, label: fmtL(x) }))}
              />
            </Field>
            <Field label={C.wireR}>
              <Popup
                label={C.wireR}
                small
                value={coil.labR}
                onChange={(v) => setCoil((c) => ({ ...c, labR: v }))}
                options={LAB_R.map((x) => ({ value: x, label: `${x} Ω` }))}
              />
            </Field>
            <Field label={C.core}>
              <Segmented
                label={C.core}
                size="sm"
                value={coil.labCore ? "in" : "out"}
                onChange={(v) => setCoil((c) => ({ ...c, labCore: v === "in" }))}
                options={[
                  { value: "in", label: C.coreIn, testid: "study-core-in" },
                  { value: "out", label: C.coreOut, testid: "study-core-out" },
                ]}
              />
            </Field>
          </>
        )}
        {m === "ferrite" && (
          <Field label={T.value}>
            <Popup
              label={T.value}
              small
              value={coil.ferL}
              onChange={(v) => setCoil((c) => ({ ...c, ferL: v }))}
              options={FERRITE_L.map((x) => ({ value: x, label: fmtL(x) }))}
            />
          </Field>
        )}
        <Field label="L · r">
          <span
            className="flex h-6 items-center rounded-[7px] bg-(--e-accent-soft) px-2.5 text-[12px] font-semibold tabular-nums text-(--e-accent-ink)"
            data-testid="study-l"
          >
            {fmtL(inductanceOf(coil))} · {fmtSI(wireROf(coil), "Ω", 2)}
          </span>
        </Field>
      </div>
    </div>
  );
}

// ---- the summary --------------------------------------------------------------------------------------------------
const CAP_FORMULAS = ["q = C · u", "C = ε₀ · εr · S / d", "E = ½ · C · u²", "τ = R · C", "uC = E · (1 − e^(−t/τ))", "uC = E · e^(−t/τ)"];
const COIL_FORMULAS = [
  "u = r · i + L · di/dt",
  "L = μ₀ · μr · N² · S / ℓ",
  "E = ½ · L · i²",
  "τ = L / R",
  "i = E/R · (1 − e^(−t/τ))",
  "i = I₀ · e^(−t/τ)",
];

function CapInfo({ model }: { model: CapModel }) {
  const C = S.study.capacitor;
  return (
    <InfoPanel
      name={C.name}
      what={C.what}
      symbols={
        <>
          <svg viewBox="-34 -22 68 44" className="h-11 w-[68px]" aria-hidden>
            <SymbolBody kind="capacitor" />
          </svg>
          {model === "electrolytic" && (
            <svg viewBox="-34 -22 68 44" className="h-11 w-[68px]" aria-hidden>
              <path d="M-30 0 H-4 M4 0 H30 M-4 -14 V14" stroke="currentColor" strokeWidth={2.2} fill="none" strokeLinecap="round" />
              <path d="M9 -14 Q3 0 9 14" stroke="currentColor" strokeWidth={2.2} fill="none" strokeLinecap="round" />
              <path d="M-16 -16 h7 M-12.5 -19.5 v7" stroke="currentColor" strokeWidth={1.6} fill="none" strokeLinecap="round" />
            </svg>
          )}
        </>
      }
      formulas={CAP_FORMULAS}
      unit={C.unit}
      uses={C.uses}
      modelName={C.models[model]}
      modelText={C.modelText[model]}
    />
  );
}

function CoilInfo({ model }: { model: CoilModel }) {
  const C = S.study.coil;
  return (
    <InfoPanel
      name={C.name}
      what={C.what}
      symbols={
        <svg viewBox="-34 -22 68 44" className="h-11 w-[68px]" aria-hidden>
          <SymbolBody kind="coil" />
        </svg>
      }
      formulas={COIL_FORMULAS}
      unit={C.unit}
      uses={C.uses}
      modelName={C.models[model]}
      modelText={C.modelText[model]}
    />
  );
}
