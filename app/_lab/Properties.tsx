"use client";

import { ChartLine, ChevronLeft, ChevronRight, Copy, Eye, EyeOff, Gauge, Group as GroupIcon, Link2, Package, Plus, Table, Trash2, Ungroup, Unlink, X } from "lucide-react";
import { Fragment, useState, type ReactNode } from "react";
import { ROADS, brakingTheory, carOf, setCar, setCurve, type RoadKind } from "./edit";
import { balloonState, craneOf, craneState, ellipseState, keplerState, orbitPeriod, parachuteState, rampOf, rampState, rampTheory, setAngles, setBalloon, setCrane, setEllipse, setKepler, setParachute, setRamp } from "./edit";
import { framesState, gravitationState, moonState, setFrames, setGravitation, setMoon, type GravitationPlanet } from "./edit";
import { circleOf, collisionTheory, hangingOf, pucksOf, pullOf, setCircle, setHanging, setPucks, setSlide, setSpringBlock, slideOf, slideState, slideTheory, springOf, springState, type Study } from "./edit";
import { archimedesOf, archimedesState, ballVolume, inclinePulleyOf, inclinePulleyState, setArchimedes, setInclinePulley } from "./edit";
import { SIDEREAL_DAY, circularSpeed, geoAltitude, setTablePulley, tablePulleyOf, tablePulleyState, groundLevel, groundOf, launchFrom, launchPinned, pendulumOf, setOrigin, pendulumState, satelliteOf, setFallGround, setLaunch, setPendulum, setSatellite, studyOf, type LaunchFrom } from "./edit";
import { CURVE_SPAN, rad } from "./geom";
import { G_CONST } from "./scenes";
import { limitSpeed } from "./exporter";
import { hostOf, mountPulley, nearestHost } from "./pulleys";
import { BF, LIVE_PROPS, axesFrame, axesOf, quantity, type Quantity, pendulumAngle, summitOf, targetOutcome, wallOutcome, type Sim, type TargetOutcome, type WallOutcome } from "./engine";
import { useLab } from "./i18n";
import { endName, isSurface, jointsOf, unlinkSurface } from "./links";
import { parseVecId, removeVec, vecId, vecNow, type VecSel } from "./vectors";
import { FORCE_OVERLAYS, uid } from "./presets";
import { SCENES, VECTOR_DEFAULTS } from "./scenes";
import { fmt, vectorScales, vectorStyle } from "./SceneSvg";
import { Btn, Check, Field, Group, Line, Num, Pane, Row, Section, Segmented, Select, Seg, Switch, Text, Toggle } from "./ui";
import type { Body, BodyShape, Curve, CurveShape, Element, Experiment, OverlayKey, Target, VectorKind, Wall, WindowType } from "./types";

export interface PanelApi {
  /** a value that may change while the experiment runs (recorded at the current time) */
  live: (target: string, prop: string, value: number) => void;
  /** the setup itself (back to the start when a run is under way) */
  setup: (fn: (e: Experiment) => Experiment) => void;
  /** display only: never touches the run */
  display: (fn: (e: Experiment) => Experiment) => void;
  /** the same experiment with the view fitted to the whole setup (beside the box over the scene) */
  fitted?: (e: Experiment) => Experiment;
  /** the value of a live property at the current time */
  cur: (target: string, prop: string, base: number) => number;
  remove: (id: string) => void;
  openWindow: (type: WindowType, body?: string) => void;
  running: boolean;
  /** the run (its record) and the frame shown: what the panel reads its results and scales from */
  sim: Sim | null;
  frame: number;
  /** the elements selected on the scene */
  selection?: string[];
  /** selects these on the scene (an object's vector picked from its list opens its own panel) */
  select?: (ids: string[]) => void;
  /** several elements selected: what can be done with them together */
  multi?: { count: number; grouped: boolean; group: () => void; ungroup: () => void; duplicate: () => void; savePiece: () => void; remove: () => void; link?: () => void };
}

const VECTOR_NAMES: Record<VectorKind, string> = {
  weight: "Weight",
  reaction: "Reaction",
  friction: "Friction",
  tension: "Tension",
  drag: "Air / fluid resistance",
  buoyancy: "Archimedes' thrust",
  applied: "Applied force",
  gravity: "Gravitation",
  velocity: "Velocity",
  acceleration: "Acceleration",
};
const VECTOR_UNIT = (k: VectorKind) => (k === "velocity" ? "m/s" : k === "acceleration" ? "m/s²" : "N");
const sig = (v: number) => (Math.abs(v) < 1e-9 ? "0" : String(+v.toPrecision(4)));

/** How a kind of vector is drawn: on this object or not, its components, its colour and letter (for every vector of the
 *  kind), the values written by the arrows, the scale. */
function VectorDisplay({ exp, api, body, kind, S }: { exp: Experiment; api: PanelApi; body: Body; kind: VectorKind; S: NumRow }) {
  const { t } = useLab();
  const st = vectorStyle(exp, kind);
  const setStyle = (patch: Partial<typeof st>) => api.display((e) => ({ ...e, display: { ...e.display, vectors: { ...e.display.vectors, [kind]: { ...vectorStyle(e, kind), ...patch } } } }));
  const setShow = (key: OverlayKey, on: boolean) => api.display((e) => mapEl<Body>(e, body.id, (x) => ({ ...x, show: { ...x.show, [key]: on } })));
  const scaleKey = kind === "velocity" ? "velocity" : kind === "acceleration" ? "acceleration" : "force";
  const sc = exp.display.scale;
  return (
    <Section title={t("Display")}>
      <Toggle checked={!!body.show[kind as OverlayKey]} onChange={(v) => setShow(kind as OverlayKey, v)} label={t("Shown on the scene")} />
      <Toggle checked={!!body.show.components} onChange={(v) => setShow("components", v)} label={t("Components on the axes")} />
      <Row label={t("Colour")}>
        <input type="color" value={st.color} onChange={(e) => setStyle({ color: e.target.value })} aria-label={t("Colour")} className="h-7 w-12 cursor-pointer rounded-md border border-line bg-transparent p-0.5" />
      </Row>
      <Row label={t("Letter")}>
        <Text value={st.label} onChange={(v) => setStyle({ label: v || VECTOR_DEFAULTS[kind].label })} />
      </Row>
      <Toggle checked={!st.hidden} onChange={(v) => setStyle({ hidden: !v })} label={t("Letter written")} />
      <Toggle checked={!!exp.display.vecLook?.values} onChange={(v) => api.display((e) => ({ ...e, display: { ...e.display, vecLook: { ...e.display.vecLook, values: v } } }))} label={t("Values written")} />
      <Toggle checked={sc.auto} onChange={(v) => api.display((e) => ({ ...e, display: { ...e.display, scale: { ...e.display.scale, auto: v } } }))} label={t("Automatic scale")} />
      {!sc.auto && S("1 cm ↔", sc[scaleKey], (v) => api.display((e) => ({ ...e, display: { ...e.display, scale: { ...e.display.scale, [scaleKey]: v } } })), { unit: VECTOR_UNIT(kind), step: 0.1, min: 1e-6 })}
    </Section>
  );
}

/** How the friction on an object is given: by the μ of the surface it is on (f = μ·N), or as a force f in newtons, as the
 *  exercises give it (f against the motion, the same whatever N; it holds while what pulls it along is at most f). */
function FrictionGiven({ b, exp, setB, disabled }: { b: Body; exp: Experiment; setB: (fn: (x: Body) => Body) => void; disabled?: boolean }) {
  const { t } = useLab();
  // switched to a force: the friction it has now on a surface of μ = 0.2, in round newtons
  const start = +(0.2 * b.mass * exp.g).toPrecision(2);
  return (
    <Row label={t("Friction given by")}>
      <Seg
        value={b.frictionN !== undefined ? "N" : "mu"}
        options={[
          { value: "mu", label: t("μ of the surface") },
          { value: "N", label: t("a force f (N)") },
        ]}
        onChange={(v) => !disabled && setB((x) => ({ ...x, frictionN: v === "N" ? (x.frictionN ?? start) : undefined }))}
      />
    </Row>
  );
}

/** The fields that set a vector's value, where the program has some: m and g for the weight, μ and μs (or f in N) for the
 *  friction, k and l₀ for a spring's tension, F and its direction for an applied force, v₀ for the velocity… (the reaction, a
 *  rope's tension and the acceleration follow from the others: none) */
function vectorValueRows({ exp, api, body, kind, srcId, S, L }: { exp: Experiment; api: PanelApi; body: Body; kind: VectorKind; srcId?: string; S: NumRow; L: LiveRow }): ReactNode[] {
  const src = srcId ? exp.elements.find((e) => e.id === srcId) : undefined;
  const value: ReactNode[] = [];
  const setB = (fn: (x: Body) => Body) => api.setup((e) => mapEl<Body>(e, body.id, fn));
  if (kind === "weight") {
    value.push(L(body.id, "body", "mass", body.mass, { unit: "kg", step: 0.1, min: 1e-6 }, "Mass m"));
    value.push(L("exp", "exp", "g", exp.g, { unit: "m/s²", step: 0.1, min: 0 }, "Gravity g"));
  } else if (kind === "gravity" && src?.kind === "planet") {
    value.push(L(src.id, "planet", "M", src.M, { unit: "kg", step: 1e23 }, "Mass M"));
    value.push(L(body.id, "body", "mass", body.mass, { unit: "kg", step: 0.1, min: 1e-6 }, "Mass m"));
  } else if (kind === "friction" && src && (src.kind === "floor" || src.kind === "incline" || src.kind === "curve")) {
    value.push(<FrictionGiven key="given" b={body} exp={exp} setB={setB} disabled={api.running} />);
    if (body.frictionN !== undefined) value.push(L(body.id, "body", "frictionN", body.frictionN, { unit: "N", step: 0.1, min: 0 }, "Friction f"));
    else {
      value.push(L(src.id, src.kind, "mu", src.mu, { step: 0.05, min: 0 }, "Friction μ (sliding)"));
      value.push(L(src.id, src.kind, "muS", src.muS, { step: 0.05, min: 0 }, "Friction μs (at rest)"));
    }
  } else if (kind === "tension" && src?.kind === "spring") {
    value.push(L(src.id, "spring", "k", src.k, { unit: "N/m", step: 1, min: 0 }, "Stiffness k"));
    value.push(S("Natural length l₀", src.l0, (v) => api.setup((e) => mapEl<Extract<Element, { kind: "spring" }>>(e, src.id, (x) => ({ ...x, l0: v }))), { unit: "m", step: 0.01, min: 0 }));
  } else if (kind === "drag" && srcId === "air") {
    value.push(L("exp", "exp", "airK", exp.air.k, { step: 0.01, min: 0 }, "Coefficient k"));
  } else if (kind === "drag" && src?.kind === "tank") {
    value.push(L(src.id, "tank", "k", src.k, { unit: "N·s/m", step: 0.1, min: 0 }, "Fluid friction k"));
  } else if (kind === "buoyancy" && src?.kind === "tank") {
    value.push(L(src.id, "tank", "rho", src.rho, { unit: "kg/m³", step: 50, min: 1 }, "Liquid density ρ"));
    value.push(S("Density of the object", body.density, (v) => setB((x) => ({ ...x, density: v })), { unit: "kg/m³", step: 50, min: 1 }));
  } else if (kind === "applied" && src?.kind === "force") {
    value.push(L(src.id, "force", "F", src.F, { unit: "N", step: 0.1 }, "Value"));
    value.push(L(src.id, "force", "angle", src.angle, { unit: "°", step: 5 }, "Direction"));
  } else if (kind === "velocity") {
    value.push(S("Initial speed v₀", body.v0, (v) => setB((x) => ({ ...x, v0: v })), { unit: "m/s", step: 0.1, min: 0 }));
    value.push(S("Direction of v₀", body.v0Angle, (v) => setB((x) => ({ ...x, v0Angle: v })), { unit: "°", step: 5 }));
  }
  return value;
}

/** The panel of a vector picked on the scene: what it is now (size, direction, components on the axes), what sets its value
 *  (fields that change it, where the program has one), and how it is drawn. */
function VectorSettings({ exp, api, sel, S, L }: { exp: Experiment; api: PanelApi; sel: VecSel; S: NumRow; L: LiveRow }) {
  const { t } = useLab();
  const now = api.sim ? vecNow(exp, api.sim, api.frame, sel) : null;
  if (!now) return null;
  const { body, kind } = now;
  const st = vectorStyle(exp, kind);
  const unit = VECTOR_UNIT(kind);
  const size = Math.hypot(now.x, now.y);
  const ax = axesFrame(exp);
  const letter = `${st.label}${sel.n > 1 || sel.n === 0 ? sel.n : ""}`;
  const value = vectorValueRows({ exp, api, body, kind, srcId: now.src, S, L });
  return (
    <>
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <div className="flex min-w-0 items-center gap-2 text-[15px] font-semibold tracking-[-0.01em] text-ink">
          {api.select && (
            <button type="button" onClick={() => api.select!([body.id])} title={`${t("Back to the object")} (${body.label})`} aria-label={`${t("Back to the object")} (${body.label})`} className="-ms-1 grid h-7 w-7 shrink-0 place-items-center rounded-md text-muted hover:bg-hover hover:text-ink">
              <ChevronLeft size={16} className="rtl:-scale-x-100" />
            </button>
          )}
          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: st.color }} />
          <span className="truncate">
            {t(VECTOR_NAMES[kind])} <span className="font-serif italic">{letter}</span> · ({body.label})
          </span>
        </div>
        <button type="button" onClick={() => api.display((e) => removeVec(e, now))} title={t("Hide")} aria-label={t("Hide")} className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-muted hover:bg-hover hover:text-ink">
          <EyeOff size={15} />
        </button>
      </div>
      <Section title={t("Now")}>
        {now.acts ? (
          <>
            <Row label={t("Size")}>
              <span className="text-xs tabular-nums text-ink">{`${sig(size)} ${unit}`}</span>
            </Row>
            {size > 1e-9 && (
              <Row label={t("Direction")}>
                <span className="text-xs tabular-nums text-ink">{`${sig((Math.atan2(now.y, now.x) * 180) / Math.PI)}°`}</span>
              </Row>
            )}
            <Row label={t("Along x")}>
              <span className="text-xs tabular-nums text-ink">{`${sig(now.x * ax.i.x + now.y * ax.i.y)} ${unit}`}</span>
            </Row>
            <Row label={t("Along y")}>
              <span className="text-xs tabular-nums text-ink">{`${sig(now.x * ax.j.x + now.y * ax.j.y)} ${unit}`}</span>
            </Row>
          </>
        ) : (
          <p className="text-[11px] leading-snug text-muted">{t("It does not act at this moment.")}</p>
        )}
      </Section>
      {value.length > 0 && (
        <Section title={t("Value")}>
          {value.map((row, i) => (
            <Fragment key={i}>{row}</Fragment>
          ))}
        </Section>
      )}
      <VectorDisplay exp={exp} api={api} body={body} kind={kind} S={S} />
    </>
  );
}

const SUBS = "₀₁₂₃₄₅₆₇₈₉";
const sub = (n: number) => String(n).replace(/\d/g, (c) => SUBS[+c]);

/** The vectors of an object, as they are at the moment shown: every force acting on it (T₁, T₂… for two ropes, the applied
 *  forces even when they do not act now), its velocity and its acceleration, with their size and direction. Each one is edited
 *  here: drawn or not (the eye), and a click unfolds what sets its value (m and g for P, μ or f for the friction, F and its
 *  direction for an applied force, v₀…), with its own panel one click away. Applied forces are added and deleted here too. */
function ObjectVectors({ exp, api, b, S, L }: { exp: Experiment; api: PanelApi; b: Body; S: NumRow; L: LiveRow }) {
  const { t } = useLab();
  const [open, setOpen] = useState<string | null>(null);
  const sim = api.sim;
  const bi = sim ? sim.bodyIndex(b.id) : -1;
  if (!sim || bi < 0) return null;
  const k = Math.max(0, Math.min(sim.n - 1, api.frame));
  const forces = sim.forcesAt(k)[bi] ?? [];
  const count = new Map<string, number>();
  for (const f of forces) count.set(f.kind, (count.get(f.kind) ?? 0) + 1);
  const nth = new Map<string, number>();
  type Item = { id: string; panel: string; kind: VectorKind; letter: string; x: number; y: number; unit: string; src?: string; idle?: boolean };
  const items: Item[] = forces.map((f) => {
    const n = (nth.get(f.kind) ?? 0) + 1;
    nth.set(f.kind, n);
    const kind = f.kind as VectorKind;
    const id = vecId(b.id, kind, n);
    // an applied force: its own letter (F, F′…), its panel the force's
    const el = kind === "applied" && f.src ? exp.elements.find((e) => e.id === f.src) : undefined;
    const letter = el?.kind === "force" ? el.label : `${vectorStyle(exp, kind).label}${(count.get(f.kind) ?? 0) > 1 ? sub(n) : ""}`;
    return { id, panel: el ? el.id : id, kind, letter, x: f.x, y: f.y, unit: "N", src: f.src };
  });
  // the applied forces that do not act at this moment (a push later or over): listed too, to be edited
  for (const f of exp.elements)
    if (f.kind === "force" && f.body === b.id && !forces.some((x) => x.src === f.id))
      items.push({ id: `idle:${f.id}`, panel: f.id, kind: "applied", letter: f.label, x: f.F * Math.cos((f.angle * Math.PI) / 180), y: f.F * Math.sin((f.angle * Math.PI) / 180), unit: "N", src: f.id, idle: true });
  for (const kind of ["velocity", "acceleration"] as const) {
    const id = vecId(b.id, kind, 1);
    items.push({ id, panel: id, kind, letter: vectorStyle(exp, kind).label, x: sim.get(k, bi, kind === "velocity" ? BF.vx : BF.ax), y: sim.get(k, bi, kind === "velocity" ? BF.vy : BF.ay), unit: kind === "velocity" ? "m/s" : "m/s²" });
  }
  const shown = (kind: VectorKind) => !!b.show[kind as OverlayKey];
  const setShow = (kind: VectorKind, v: boolean) => api.display((e) => mapEl<Body>(e, b.id, (x) => ({ ...x, show: { ...x.show, [kind]: v } })));
  const addForce = () => {
    const id = uid("F");
    const taken = new Set(exp.elements.filter((e) => e.kind === "force" && e.body === b.id).map((e) => (e as { label: string }).label));
    const label = ["F", "F′", "F″", "F₁", "F₂", "F₃"].find((l) => !taken.has(l)) ?? `F${taken.size + 1}`;
    const F = Math.round(b.mass * exp.g * 10) / 10 || 1;
    api.setup((e) => ({ ...e, elements: [...e.elements, { id, kind: "force", body: b.id, label, F, angle: 0 }] }));
    if (!shown("applied")) setShow("applied", true);
    setOpen(`idle:${id}`);
  };
  return (
    <Section title={t("Its vectors")}>
      {!b.fixed && <p className="pb-1 text-[11px] leading-snug text-muted">{api.running ? t("At the moment shown. Click one to edit it.") : t("At the start. Click one to edit it.")}</p>}
      <ul className="-mx-1 flex flex-col" data-testid="object-vectors">
        {items.map((v) => {
          const size = Math.hypot(v.x, v.y);
          const st = vectorStyle(exp, v.kind);
          const on = shown(v.kind);
          const isOpen = open === v.id || (v.src !== undefined && open === `idle:${v.src}`);
          const name = t(VECTOR_NAMES[v.kind]);
          const rows = isOpen ? vectorValueRows({ exp, api, body: b, kind: v.kind, srcId: v.src, S, L }) : [];
          return (
            <li key={v.id} className={isOpen ? "my-0.5 rounded-lg bg-hover" : ""} data-vec={v.kind}>
              <div className="flex items-center">
                <button
                  type="button"
                  onClick={() => setOpen(isOpen ? null : v.id)}
                  aria-expanded={isOpen}
                  title={on ? name : `${name} · ${t("not drawn on the scene")}`}
                  className={`group flex min-w-0 flex-1 items-center gap-2 rounded-md px-1 py-1 text-start transition-colors hover:bg-hover ${on ? "" : "opacity-55"}`}
                >
                  <ChevronRight size={13} className={`shrink-0 text-faint transition-transform group-hover:text-ink ${isOpen ? "rotate-90" : "rtl:-scale-x-100"}`} />
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: st.color }} />
                  <span className="w-7 shrink-0 font-serif text-[13px] italic text-ink" dir="ltr">
                    {v.letter}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-xs text-ink">{name}</span>
                  <span className="shrink-0 text-xs tabular-nums text-muted" dir="ltr">
                    {v.idle ? t("not now") : `${sig(size)} ${v.unit}${size > 1e-9 ? ` · ${sig((Math.atan2(v.y, v.x) * 180) / Math.PI)}°` : ""}`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setShow(v.kind, !on)}
                  title={on ? t("Hide on the scene") : t("Show on the scene")}
                  aria-label={`${name}: ${on ? t("Hide on the scene") : t("Show on the scene")}`}
                  aria-pressed={on}
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-muted hover:bg-hover hover:text-ink"
                >
                  {on ? <Eye size={14} /> : <EyeOff size={14} />}
                </button>
              </div>
              {isOpen && (
                <div className="px-1 pb-1.5" data-testid="vector-edit">
                  {rows.length ? (
                    rows.map((row, i) => <Fragment key={i}>{row}</Fragment>)
                  ) : (
                    <p className="px-2 py-1 text-[11px] leading-snug text-muted">{t(v.kind === "acceleration" ? "It follows from the forces: ΣF = m·a." : "It follows from the other forces and the motion.")}</p>
                  )}
                  <div className="flex flex-wrap gap-1.5 px-1 pt-1">
                    {api.select && (
                      <Btn onClick={() => api.select!([v.panel])}>
                        {t("All its settings")}
                        <ChevronRight size={13} className="rtl:-scale-x-100" />
                      </Btn>
                    )}
                    {v.kind === "applied" && v.src && (
                      <Btn danger onClick={() => api.remove(v.src!)} disabled={api.running}>
                        <Trash2 size={13} />
                        {t("Delete")}
                      </Btn>
                    )}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {!b.fixed && (
        <div className="pt-1.5">
          <Btn onClick={addForce} disabled={api.running}>
            <Plus size={14} />
            {t("Add a force")}
          </Btn>
        </div>
      )}
      {b.fixed && <p className="pt-1 text-[11px] leading-snug text-muted">{t("Fixed in place: it does not move.")}</p>}
    </Section>
  );
}

/** The name shown for a surface (in the list of what it is linked to). */
function surfaceName(e: Element): string {
  switch (e.kind) {
    case "floor":
      return e.bench ? "Lab bench" : e.ground || e.length > 3 ? "Ground" : "Flat surface";
    case "incline":
      return "Incline";
    case "curve":
      return CURVE_NAMES[e.shape];
    case "wall":
      return e.look === "rock" ? "Cliff" : e.look === "building" || (e.thick ?? 0) >= 1 ? "Building" : (e.thick ?? 0) > 0 ? "Brick wall" : "Wall";
    default:
      return "";
  }
}

/** The surfaces a surface is linked to (its ends meet theirs and they move together), each with Unlink. */
function LinksSection({ exp, sel, api }: { exp: Experiment; sel: Element; api: PanelApi }) {
  const { t } = useLab();
  const joints = jointsOf(exp).filter((j) => j.a === sel.id || j.b === sel.id);
  const byId = new Map(exp.elements.map((e) => [e.id, e] as const));
  const linked = joints.filter((j) => j.linked);
  const touching = joints.filter((j) => !j.linked);
  // nothing linked or touching: no section (linking is done on the scene, by dragging an end onto another)
  if (joints.length === 0) return null;
  return (
    <Section title={t("Linked surfaces")}>
        <>
          {[...linked, ...touching].map((j, k) => {
            const mine = j.a === sel.id ? j.ai : j.bi;
            const other = byId.get(j.a === sel.id ? j.b : j.a)!;
            const otherEnd = j.a === sel.id ? j.bi : j.ai;
            return (
              <div key={k} className="flex items-center justify-between gap-2 text-[12px] text-ink">
                <span className="leading-snug">
                  {t("Its {mine} → {other} ({end})", { mine: t(endName(sel, mine)), other: t(surfaceName(other)), end: t(endName(other, otherEnd)) })}
                  {!j.linked && <span className="text-faint"> · {t("touching, not linked")}</span>}
                </span>
              </div>
            );
          })}
          {linked.length > 0 && (
            <Btn onClick={() => api.setup((e) => unlinkSurface(e, sel.id))} disabled={api.running}>
              <Unlink size={14} />
              {t("Unlink this surface")}
            </Btn>
          )}
        </>
    </Section>
  );
}

const CURVE_NAMES: Record<CurveShape, string> = { circle: "Circle", semicircle: "Semicircle", quarter: "Quarter circle" };

/** A small picture of a curved track for the panel's buttons: its arc, hatched on the solid side. */
function CurveIcon({ shape, turn, inside }: { shape: CurveShape; turn: number; inside: boolean }) {
  const span = CURVE_SPAN[shape];
  const a0 = span === 360 ? 0 : turn;
  const c = { x: 10, y: 10 };
  const r = shape === "quarter" ? 11 : 7;
  // a quarter is drawn about the corner opposite its arc so it fills the button
  const q = shape === "quarter" ? { x: c.x - 5.5 * Math.cos(((a0 + 45) * Math.PI) / 180), y: c.y + 5.5 * Math.sin(((a0 + 45) * Math.PI) / 180) } : c;
  const pt = (a: number, rr = r) => ({ x: q.x + rr * Math.cos((a * Math.PI) / 180), y: q.y - rr * Math.sin((a * Math.PI) / 180) });
  const n = 24;
  const arc = Array.from({ length: n + 1 }, (_, i) => pt(a0 + (span * i) / n));
  const ticks: string[] = [];
  for (let i = 1; i < 8; i++) {
    const a = a0 + (span * (i - 0.5)) / 7;
    const p0 = pt(a);
    const p1 = pt(a + (inside ? 12 : -12), r + (inside ? 3 : -3));
    ticks.push(`M${p0.x.toFixed(1)},${p0.y.toFixed(1)} L${p1.x.toFixed(1)},${p1.y.toFixed(1)}`);
  }
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" className="shrink-0">
      <path d={"M" + arc.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" L")} fill="none" stroke="currentColor" strokeWidth={1.5} />
      <path d={ticks.join(" ")} stroke="currentColor" strokeWidth={0.8} opacity={0.8} />
    </svg>
  );
}

/** a formula or a number kept left to right inside a sentence (Arabic) */
const ltr = (s: string) => `\u2066${s}\u2069`;

type NumRow = (label: string, value: number, set: (v: number) => void, props?: { unit?: string; step?: number; min?: number; max?: number }) => ReactNode;
type LiveRow = (target: string, kind: string, prop: string, base: number, props: { unit?: string; step?: number; min?: number; max?: number }, label: string) => ReactNode;

/** The panel of a curved track: shape, the side the objects move on, how it is turned, radius, friction, and what the lessons
 *  say about it (the speed needed for a loop, where an object leaves a dome, the reaction on a curve). */
function CurveSettings({ c, exp, head, S, L, set }: { c: Curve; exp: Experiment; head: (title: string) => ReactNode; S: NumRow; L: LiveRow; set: (patch: Partial<Curve>) => void }) {
  const { t } = useLab();
  const turns =
    c.shape === "semicircle"
      ? [
          { value: "180", title: "Lower half" },
          { value: "0", title: "Upper half" },
          { value: "90", title: "Left half" },
          { value: "270", title: "Right half" },
        ]
      : [
          { value: "180", title: "Lower left" },
          { value: "270", title: "Lower right" },
          { value: "0", title: "Upper right" },
          { value: "90", title: "Upper left" },
        ];
  const n = (v: number) => fmt(v, 3);
  const g = exp.g;
  // does the arc pass through its lowest point / its top (an angle, degrees)?
  const has = (deg: number) => c.shape === "circle" || (((deg - c.turn) % 360) + 360) % 360 <= CURVE_SPAN[c.shape] + 1e-9;
  return (
    <>
      {head(t(CURVE_NAMES[c.shape]))}
      <Section title={t("Shape")}>
        <Row label={t("Shape")}>
          <Seg
            value={c.shape}
            options={(["circle", "semicircle", "quarter"] as const).map((k) => ({ value: k, title: t(CURVE_NAMES[k]), label: <CurveIcon shape={k} turn={k === c.shape ? c.turn : 180} inside={c.inside} /> }))}
            onChange={(v) => set({ shape: v })}
          />
        </Row>
        <Row label={t("The object moves")}>
          <Seg
            value={c.inside ? "in" : "out"}
            options={[
              { value: "in", label: t("inside") },
              { value: "out", label: t("outside") },
            ]}
            onChange={(v) => set({ inside: v === "in" })}
          />
        </Row>
        {c.shape !== "circle" && (
          <Row label={t("Position")}>
            <Seg value={String(c.turn)} options={turns.map((o) => ({ value: o.value, title: t(o.title), label: <CurveIcon shape={c.shape} turn={+o.value} inside={c.inside} /> }))} onChange={(v) => set({ turn: +v })} />
          </Row>
        )}
      </Section>
      <Section title={t("Size")}>
        {S("Radius r", c.r, (v) => set({ r: v }), { unit: "m", step: 0.05, min: 0.005 })}
        {S("Diameter", +(2 * c.r).toPrecision(6), (v) => set({ r: v / 2 }), { unit: "m", step: 0.1, min: 0.01 })}
        <Row label={t("Arc length")}>
          <span className="text-xs tabular-nums text-ink">
            {n(c.r * ((CURVE_SPAN[c.shape] * Math.PI) / 180))} m
          </span>
        </Row>
      </Section>
      <Section title={t("Surface")}>
        {L(c.id, "curve", "mu", c.mu, { step: 0.05, min: 0 }, "Friction μ (sliding)")}
        {L(c.id, "curve", "muS", c.muS, { step: 0.05, min: 0 }, "Friction μs (at rest)")}
      </Section>
      <Section title={t("In the lesson")}>
        <p className="text-[11px] leading-snug text-muted">
          {c.inside ? t("At an angle θ from the lowest point of the circle: {f}.", { f: ltr("R = m·(g·cos θ + v²/r)") }) : t("At an angle θ from the top of the circle: {f}.", { f: ltr("R = m·(g·cos θ − v²/r)") })}
        </p>
        {c.shape === "circle" && c.inside && (
          <p className="text-[11px] leading-snug text-muted">{t("To go round the loop it needs {f} at the bottom: {v} m/s here.", { f: ltr("v ≥ √(5·g·r)"), v: ltr(n(Math.sqrt(5 * g * c.r))) })}</p>
        )}
        {!c.inside && has(90) && (
          <p className="text-[11px] leading-snug text-muted">{t("Let go from rest at the top, it leaves the surface where {f}: {h} m above the centre.", { f: ltr("cos θ = 2/3"), h: ltr(n((2 / 3) * c.r)) })}</p>
        )}
        {c.inside && c.shape !== "circle" && has(270) && (
          <p className="text-[11px] leading-snug text-muted">{t("Without friction, let go from rest at the rim: {f} at the bottom = {v} m/s.", { f: ltr("v = √(2·g·r)"), v: ltr(n(Math.sqrt(2 * g * c.r))) })}</p>
        )}
      </Section>
    </>
  );
}

const mapEl = <T extends Element>(e: Experiment, id: string, fn: (x: T) => T): Experiment => ({ ...e, elements: e.elements.map((x) => (x.id === id ? fn(x as T) : x)) });

const FORCE_NAMES: Record<string, string> = {
  weight: "Weight",
  reaction: "Reaction",
  friction: "Friction",
  tension: "Tension",
  drag: "Air / fluid resistance",
  buoyancy: "Archimedes' thrust",
  applied: "Applied forces",
  gravity: "Gravitation",
};

/** `start`: the panel stands at the start side of the scene (the projectile experiment), its Conditions in a box over the scene */
/** `vec`: a vector picked on the scene ("vec:<object>:<kind>:<n>"): its own panel */
export default function Properties({ exp, sel, vec, api, start, boxed }: { exp: Experiment; sel: Element | null; vec?: string | null; api: PanelApi; start?: boolean; boxed?: boolean }) {
  const { t } = useLab();
  const isLive = (kind: string, prop: string) => api.running && (LIVE_PROPS[kind] ?? []).includes(prop);
  const L = (target: string, kind: string, prop: string, base: number, props: { unit?: string; step?: number; min?: number; max?: number }, label: string) => (
    <Row label={t(label)} hint={isLive(kind, prop) ? t("Changing it now is marked on the graphs and the table.") : undefined}>
      <Num value={api.cur(target, prop, base)} onChange={(v) => api.live(target, prop, v)} live={isLive(kind, prop)} {...props} />
    </Row>
  );
  const S = (label: string, value: number, set: (v: number) => void, props: { unit?: string; step?: number; min?: number; max?: number } = {}) => (
    <Row label={t(label)}>
      <Num value={value} onChange={set} {...props} />
    </Row>
  );

  let body: ReactNode;
  const head = (title: string) => (
    <div className="flex items-center justify-between border-b border-line px-4 py-3">
      <div className="text-[15px] font-semibold tracking-[-0.01em] text-ink">{title}</div>
      {sel && (
        <button type="button" onClick={() => api.remove(sel.id)} disabled={api.running} title={t("Delete")} className="grid h-7 w-7 place-items-center rounded-md text-(--lab-red) hover:bg-(--lab-red-soft) disabled:opacity-30">
          <Trash2 size={15} />
        </button>
      )}
    </div>
  );

  if (api.multi && api.multi.count > 1) {
    const m = api.multi;
    body = (
      <>
        <div className="border-b border-line px-4 py-3 text-[15px] font-semibold tracking-[-0.01em] text-ink">{t("{n} elements selected", { n: m.count })}</div>
        <Section title={t("Together")}>
          <div className="grid grid-cols-2 gap-1.5">
            {m.grouped ? (
              <Btn onClick={m.ungroup} disabled={api.running}>
                <Ungroup size={14} />
                {t("Ungroup")}
              </Btn>
            ) : (
              <Btn onClick={m.group} disabled={api.running}>
                <GroupIcon size={14} />
                {t("Group")}
              </Btn>
            )}
            <Btn onClick={m.duplicate} disabled={api.running}>
              <Copy size={14} />
              {t("Duplicate")}
            </Btn>
            <Btn onClick={m.savePiece}>
              <Package size={14} />
              {t("Save as a piece")}
            </Btn>
            <Btn danger onClick={m.remove} disabled={api.running}>
              <Trash2 size={14} />
              {t("Delete")}
            </Btn>
          </div>
          {m.link && (
            <Btn onClick={m.link} disabled={api.running}>
              <Link2 size={14} />
              {t("Link the surfaces")}
            </Btn>
          )}
        </Section>
      </>
    );
  } else if (!sel && parseVecId(vec)) body = <VectorSettings exp={exp} api={api} sel={parseVecId(vec)!} S={S} L={L} />;
  else if (!sel) body = <ExperimentPanel exp={exp} api={api} noConditions={start} />;
  else
    switch (sel.kind) {
      case "body": {
        const b = sel;
        const setB = (fn: (x: Body) => Body, display = false) => (display ? api.display : api.setup)((e) => mapEl<Body>(e, b.id, fn));
        const showKey = (k: OverlayKey, v: boolean) => setB((x) => ({ ...x, show: { ...x.show, [k]: v } }), true);
        const hasTank = exp.elements.some((e) => e.kind === "tank");
        const scene = SCENES[exp.scene];
        const forceKeys = FORCE_OVERLAYS.filter((k) => (k === "weight" ? scene.gravity : k === "gravity" ? exp.scene === "space" : k === "buoyancy" ? hasTank : k === "reaction" || k === "friction" ? exp.scene !== "space" : true));
        const shapes: BodyShape[] = exp.scene === "airtable" ? ["puck"] : ["block", "slider", "ball", "cart", "mass"];
        body = (
          <>
            {head(`${t("Object")} (${b.label})`)}
            <Section title={t("Object")}>
              <Row label={t("Name")}>
                <Text value={b.label} onChange={(v) => setB((x) => ({ ...x, label: v || "S" }), true)} />
              </Row>
              {exp.scene !== "space" && <Toggle checked={!!b.point} onChange={(v) => setB((x) => ({ ...x, point: v || undefined }))} label={t("Point object (no size)")} disabled={api.running} />}
              {shapes.length > 1 && !b.point && (
                <Row label={t("Shape")}>
                  <Select value={b.shape} options={shapes.map((s) => ({ value: s, label: t(s === "slider" ? "Slider block" : s[0].toUpperCase() + s.slice(1)) }))} onChange={(v) => setB((x) => ({ ...x, shape: v }))} />
                </Row>
              )}
              {L(b.id, "body", "mass", b.mass, { unit: "kg", step: 0.05, min: 1e-6 }, "Mass")}
              {!b.point && S("Width", b.w, (v) => setB((x) => ({ ...x, w: v, h: x.shape === "ball" || x.shape === "puck" ? v : x.h })), { unit: "m", step: 0.01, min: 1e-4 })}
              {!b.point && b.shape !== "ball" && b.shape !== "puck" && S("Height", b.h, (v) => setB((x) => ({ ...x, h: v })), { unit: "m", step: 0.01, min: 1e-4 })}
              {hasTank && S("Density", b.density, (v) => setB((x) => ({ ...x, density: v })), { unit: "kg/m³", step: 50, min: 1 })}
              <Toggle checked={b.fixed} onChange={(v) => setB((x) => ({ ...x, fixed: v }))} label={t("Fixed in place")} disabled={api.running} />
              {(b.shape === "cart" || b.shape === "ball") && exp.scene !== "space" && (
                <Toggle checked={!!b.rolling} onChange={(v) => setB((x) => ({ ...x, rolling: v, brakeAt: v ? x.brakeAt : undefined, rollMu: v ? (x.rollMu ?? (exp.scene === "outdoors" ? 0.015 : 0.02)) : x.rollMu }))} label={t("On wheels (rolling friction, not the surface's)")} disabled={api.running} />
              )}
              {b.rolling && (
                <>
                  {S("Rolling friction μr", b.rollMu ?? 0, (v) => setB((x) => ({ ...x, rollMu: v > 0 ? v : 0 })), { unit: "", step: 0.005, min: 0 })}
                  <p className="px-3.5 pb-1.5 text-[11px] leading-snug text-muted">{t("f = μr·N against the motion (0: no friction); it holds while what pulls it along is at most μr·N. Once the brakes lock, the surface's friction μ.")}</p>
                  <Toggle checked={b.brakeAt !== undefined} onChange={(v) => setB((x) => ({ ...x, brakeAt: v ? 1 : undefined }))} label={t("Brakes lock at a chosen time")} disabled={api.running} />
                  {b.brakeAt !== undefined && S("Braking starts at", b.brakeAt, (v) => setB((x) => ({ ...x, brakeAt: v })), { unit: "s", step: 0.1, min: 0 })}
                </>
              )}
              {!b.fixed && exp.scene !== "space" && exp.scene !== "airtable" && (
                <>
                  <FrictionGiven b={b} exp={exp} setB={setB} disabled={api.running} />
                  {b.frictionN !== undefined && L(b.id, "body", "frictionN", b.frictionN, { unit: "N", step: 0.1, min: 0 }, "Friction f")}
                  {b.frictionN !== undefined && <p className="px-3.5 pb-1.5 text-[11px] leading-snug text-muted">{t("f against the motion while it moves on a surface, the same whatever the surface; it holds while what pulls it along is at most f.")}</p>}
                </>
              )}
              {!b.fixed && (
                <>
                  <Toggle checked={b.releaseAt !== undefined} onChange={(v) => setB((x) => ({ ...x, releaseAt: v ? 1 : undefined }))} label={t("Held, then let go at a chosen time")} disabled={api.running} />
                  {b.releaseAt !== undefined && S("Let go at", b.releaseAt, (v) => setB((x) => ({ ...x, releaseAt: Math.max(0, v) })), { unit: "s", step: 0.1, min: 0 })}
                </>
              )}
              {!b.fixed && (exp.air.on || (exp.air.rho ?? 0) > 0) && (
                <Row label={t("Air around it")}>
                  <Select
                    value={b.vacuum ? "vacuum" : b.airK !== undefined ? "own" : "same"}
                    options={[
                      { value: "same", label: t("The experiment's air") },
                      { value: "vacuum", label: t("A vacuum (no air)") },
                      ...(exp.air.on ? [{ value: "own" as const, label: t("Its own coefficient k") }] : []),
                    ]}
                    onChange={(v) => setB((x) => ({ ...x, vacuum: v === "vacuum" ? true : undefined, airK: v === "own" ? (x.airK ?? exp.air.k) : undefined }))}
                    disabled={api.running}
                  />
                </Row>
              )}
              {!b.fixed && !b.vacuum && b.airK !== undefined && exp.air.on && S("Coefficient k", b.airK, (v) => setB((x) => ({ ...x, airK: Math.max(0, v) })), { unit: exp.air.model === "linear" ? "kg/s" : "kg/m", step: 0.001, min: 0 })}
            </Section>
            {!b.fixed && (
              <Section title={t("Starting conditions")}>
                {S("Initial speed v₀", b.v0, (v) => setB((x) => ({ ...x, v0: v })), { unit: "m/s", step: 0.1, min: 0 })}
                {S("Direction of v₀", b.v0Angle, (v) => setB((x) => ({ ...x, v0Angle: v })), { unit: "°", step: 5 })}
              </Section>
            )}
            <ObjectVectors exp={exp} api={api} b={b} S={S} L={L} />
            <Section title={t("Show on the scene")}>
              <div className="text-[11px] text-faint">{t("Forces")}</div>
              {forceKeys.map((k) => (
                <Check key={k} checked={!!b.show[k]} onChange={(v) => showKey(k, v)} label={t(FORCE_NAMES[k])} color={vectorStyle(exp, k as VectorKind).color} />
              ))}
              <div className="mt-1 text-[11px] text-faint">{t("Motion")}</div>
              <Check checked={!!b.show.velocity} onChange={(v) => showKey("velocity", v)} label={t("Velocity")} color={vectorStyle(exp, "velocity").color} />
              <Check checked={!!b.show.acceleration} onChange={(v) => showKey("acceleration", v)} label={t("Acceleration")} color={vectorStyle(exp, "acceleration").color} />
              <Check checked={!!b.show.components} onChange={(v) => showKey("components", v)} label={t("Components on the axes")} />
              <Check checked={!!b.show.trajectory} onChange={(v) => showKey("trajectory", v)} label={t("Trajectory")} />
              <Check checked={!!b.show.chrono} onChange={(v) => showKey("chrono", v)} label={t("Chronophotography")} />
              {b.show.chrono && (
                <Row label={t("Name of the points")}>
                  <Text value={b.chronoName ?? "M"} onChange={(v) => setB((x) => ({ ...x, chronoName: v.trim() || undefined }), true)} />
                </Row>
              )}
              <Check checked={!!b.show.values} onChange={(v) => showKey("values", v)} label={t("Values next to the object")} />
              <Check checked={!!b.show.energy} onChange={(v) => showKey("energy", v)} label={t("Energy bars")} />
            </Section>
            <Section title={t("Data")}>
              <div className="flex flex-wrap gap-1.5">
                <Btn onClick={() => api.openWindow("graph", b.id)}>
                  <ChartLine size={14} />
                  {t("Graph")}
                </Btn>
                <Btn onClick={() => api.openWindow("table", b.id)}>
                  <Table size={14} />
                  {t("Table")}
                </Btn>
                <Btn onClick={() => api.openWindow("energy", b.id)}>
                  <Gauge size={14} />
                  {t("Energy")}
                </Btn>
              </div>
            </Section>
          </>
        );
        break;
      }
      case "floor": {
        const f = sel;
        body = (
          <>
            {head(f.bench ? t("Lab bench") : f.ground || f.length > 3 * (exp.scene === "outdoors" ? 10 : 1) ? t("Ground") : t("Flat surface"))}
            <Section title={t("Surface")}>
              {S("Length", f.length, (v) => api.setup((e) => mapEl(e, f.id, (x) => ({ ...x, length: v }))), { unit: "m", step: 0.1, min: 0.01 })}
              {L(f.id, "floor", "mu", f.mu, { step: 0.05, min: 0 }, "Friction μ (sliding)")}
              {L(f.id, "floor", "muS", f.muS, { step: 0.05, min: 0 }, "Friction μs (at rest)")}
              {exp.scene === "bench" && <Toggle checked={!!f.bench} onChange={(v) => api.display((e) => mapEl(e, f.id, (x) => ({ ...x, bench: v })))} label={t("Drawn as the lab bench")} />}
              {exp.scene === "outdoors" && (
                <Row label={t("Ground")}>
                  <Seg value={f.ground ?? "grass"} options={[{ value: "grass", label: t("Grass") }, { value: "road", label: t("Road") }]} onChange={(v) => api.display((e) => mapEl<typeof f>(e, f.id, (x) => ({ ...x, ground: v })))} />
                </Row>
              )}
            </Section>
          </>
        );
        break;
      }
      case "incline": {
        const f = sel;
        const set = (patch: Partial<typeof f>) => api.setup((e) => mapEl<typeof f>(e, f.id, (x) => ({ ...x, ...patch })));
        body = (
          <>
            {head(t("Incline"))}
            <Section title={t("Incline")}>
              {S("Angle α", f.angle, (v) => set({ angle: v }), { unit: "°", step: 1, min: 1, max: 80 })}
              {S("Base length", f.base, (v) => set({ base: v }), { unit: "m", step: 0.05, min: 0.01 })}
              {S("Slope length L", +(f.base / Math.cos(rad(f.angle))).toPrecision(4), (v) => set({ base: +(v * Math.cos(rad(f.angle))).toPrecision(6) }), { unit: "m", step: 0.05, min: 0.01 })}
              {S("Height h", +(f.base * Math.tan(rad(f.angle))).toPrecision(4), (v) => set({ base: +(v / Math.tan(rad(f.angle))).toPrecision(6) }), { unit: "m", step: 0.05, min: 0.01 })}
              <Row label={t("Rises to the")}>
                <Seg value={f.rising} options={[{ value: "left", label: t("left") }, { value: "right", label: t("right") }]} onChange={(v) => set({ rising: v })} />
              </Row>
              {L(f.id, "incline", "mu", f.mu, { step: 0.05, min: 0 }, "Friction μ (sliding)")}
              {L(f.id, "incline", "muS", f.muS, { step: 0.05, min: 0 }, "Friction μs (at rest)")}
            </Section>
          </>
        );
        break;
      }
      case "curve": {
        const f = sel;
        body = <CurveSettings c={f} exp={exp} head={head} S={S} L={L} set={(patch) => api.setup((e) => setCurve(e, f.id, patch))} />;
        break;
      }
      case "target": {
        const f = sel;
        body = (
          <>
            {head(t("Target"))}
            <Section title={t("Target")}>
              <div className="px-3.5 py-2">
                <Segmented
                  label={t("Target")}
                  value={f.vertical ? "up" : "ground"}
                  options={[
                    { value: "ground", label: t("Lying on the ground") },
                    { value: "up", label: t("Standing up") },
                  ]}
                  onChange={(v) => api.setup((e) => mapEl<Target>(e, f.id, (x) => ({ ...x, vertical: v === "up" ? true : undefined })))}
                />
              </div>
              {S(f.vertical ? "Height" : "Width", f.width, (v) => api.setup((e) => mapEl(e, f.id, (x) => ({ ...x, width: v }))), { unit: "m", step: f.vertical ? 0.05 : 0.5, min: 0.01 })}
              {f.vertical && S("Height of its bottom", f.y, (v) => api.setup((e) => mapEl(e, f.id, (x) => ({ ...x, y: v }))), { unit: "m", step: 0.05 })}
            </Section>
          </>
        );
        break;
      }
      case "wall": {
        const f = sel;
        // what it is: a cliff, a building, a brick wall or a thin wall
        const name = f.look === "rock" ? "Cliff" : f.look === "building" || (f.thick ?? 0) >= 1 ? "Building" : (f.thick ?? 0) > 0 ? "Brick wall" : "Wall";
        body = (
          <>
            {head(t(name))}
            <Section title={t(name)}>
              {S("Height", f.height, (v) => api.setup((e) => mapEl(e, f.id, (x) => ({ ...x, height: v }))), { unit: "m", step: 0.05, min: 0.01 })}
              {S("Thickness", f.thick ?? 0, (v) => api.setup((e) => mapEl(e, f.id, (x) => ({ ...x, thick: v > 0 ? v : undefined }))), { unit: "m", step: 0.05, min: 0 })}
              {!(f.thick ?? 0) && (
                <Row label={t("Hatched side")}>
                  <Seg value={f.side} options={[{ value: "left", label: t("left") }, { value: "right", label: t("right") }]} onChange={(v) => api.display((e) => mapEl(e, f.id, (x) => ({ ...x, side: v })))} />
                </Row>
              )}
            </Section>
          </>
        );
        break;
      }
      case "tank": {
        const f = sel;
        const set = (patch: Partial<typeof f>) => api.setup((e) => mapEl<typeof f>(e, f.id, (x) => ({ ...x, ...patch })));
        body = (
          <>
            {head(t("Liquid tank"))}
            <Section title={t("Liquid")}>
              {S("Width", f.w, (v) => set({ w: v }), { unit: "m", step: 0.05, min: 0.02 })}
              {S("Height", f.h, (v) => set({ h: v }), { unit: "m", step: 0.05, min: 0.02 })}
              {S("Liquid height", f.level, (v) => set({ level: v }), { unit: "m", step: 0.02, min: 0 })}
              {L(f.id, "tank", "rho", f.rho, { unit: "kg/m³", step: 50, min: 1 }, "Liquid density ρ")}
              {L(f.id, "tank", "k", f.k, { unit: "N·s/m", step: 0.1, min: 0 }, "Fluid friction k")}
            </Section>
          </>
        );
        break;
      }
      case "pulley": {
        const pu = sel;
        const held = hostOf(exp, pu);
        // what could hold it where it is (to fix it back after it was fixed in the air)
        const near = held ? held.host : nearestHost(exp, pu, pu.r)?.host;
        const hostName = (k: string) => (k === "floor" ? t("the edge of the table") : k === "incline" ? t("the top of the incline") : k === "wall" ? t("the top of the wall") : t("the support"));
        body = (
          <>
            {head(t("Pulley"))}
            <Section title={t("Pulley")}>
              {S("Radius", pu.r, (v) => api.setup((e) => mapEl(e, pu.id, (x) => ({ ...x, r: v }))), { unit: "m", step: 0.005, min: 0.001 })}
              <Row label={t("Held by")}>{held ? hostName(held.host.kind) : t("nothing: fixed in the air")}</Row>
              <div className="px-3.5 py-2">
                <Segmented
                  label={t("Held by")}
                  value={held ? "host" : "air"}
                  options={[
                    ...(near ? [{ value: "host" as const, label: hostName(near.kind) }] : []),
                    { value: "air" as const, label: t("Fixed in the air") },
                  ]}
                  onChange={(v) => api.setup((e) => mapEl(e, pu.id, (x) => (x.kind !== "pulley" ? x : v === "air" ? { ...x, mount: "air" as const } : mountPulley(e, x, { x: x.x, y: x.y }, 0))))}
                />
              </div>
              <p className="px-3.5 pb-2 text-[11px] leading-snug text-muted">{t("Drop it near the edge of a table, the top of an incline or of a wall, or under a support: it is held there and goes with it. Anywhere else it stays fixed in the air.")}</p>
            </Section>
          </>
        );
        break;
      }
      case "support":
        body = (
          <>
            {head(t("Support"))}
          </>
        );
        break;
      case "planet": {
        const f = sel;
        body = (
          <>
            {head(f.label)}
            <Section title={t("Planet")}>
              <Row label={t("Name")}>
                <Text value={f.label} onChange={(v) => api.display((e) => mapEl(e, f.id, (x) => ({ ...x, label: v })))} />
              </Row>
              {L(f.id, "planet", "M", f.M, { unit: "kg", step: 1e23 }, "Mass M")}
              {S("Radius", f.r / 1000, (v) => api.setup((e) => mapEl(e, f.id, (x) => ({ ...x, r: v * 1000 }))), { unit: "km", step: 100, min: 1 })}
            </Section>
          </>
        );
        break;
      }
      case "rope": {
        const name = (id?: string) => {
          const e = exp.elements.find((x) => x.id === id);
          return !id ? t("free end") : !e ? t("removed element") : e.kind === "body" ? `(${e.label})` : t(e.kind[0].toUpperCase() + e.kind.slice(1));
        };
        body = (
          <>
            {head(t("Rope"))}
            <Section title={t("Rope")}>
              <Row label={t("From")}>{name(sel.a.id)}</Row>
              <Row label={t("To")}>{name(sel.b.id)}</Row>
              <Row label={t("Over a pulley")}>{sel.via ? t("yes") : t("no")}</Row>
            </Section>
          </>
        );
        break;
      }
      case "spring": {
        const f = sel;
        body = (
          <>
            {head(t("Spring"))}
            <Section title={t("Spring")}>
              {L(f.id, "spring", "k", f.k, { unit: "N/m", step: 1, min: 0 }, "Stiffness k")}
              {S("Natural length l₀", f.l0, (v) => api.setup((e) => mapEl(e, f.id, (x) => ({ ...x, l0: v }))), { unit: "m", step: 0.01, min: 0 })}
            </Section>
          </>
        );
        break;
      }
      case "force": {
        const f = sel;
        const bodies = exp.elements.filter((e): e is Body => e.kind === "body");
        body = (
          <>
            {head(t("Applied force"))}
            <Section title={t("Applied force")}>
              <Row label={t("On")}>
                <Select value={f.body} options={bodies.map((b) => ({ value: b.id, label: `(${b.label})` }))} onChange={(v) => api.setup((e) => mapEl(e, f.id, (x) => ({ ...x, body: v })))} />
              </Row>
              {L(f.id, "force", "F", f.F, { unit: "N", step: 0.1 }, "Value")}
              {L(f.id, "force", "angle", f.angle, { unit: "°", step: 5 }, "Direction")}
              <Row label={t("Name")}>
                <Text value={f.label} onChange={(v) => api.display((e) => mapEl<typeof f>(e, f.id, (x) => ({ ...x, label: v || "F" })))} />
              </Row>
              <Toggle checked={f.until !== undefined} onChange={(v) => api.setup((e) => mapEl<typeof f>(e, f.id, (x) => ({ ...x, from: v ? 0 : undefined, until: v ? 0.5 : undefined })))} label={t("Acts for a limited time (a push)")} disabled={api.running} />
              {f.until !== undefined && (
                <>
                  {S("From", f.from ?? 0, (v) => api.setup((e) => mapEl<typeof f>(e, f.id, (x) => ({ ...x, from: v }))), { unit: "s", step: 0.1, min: 0 })}
                  {S("Until", f.until, (v) => api.setup((e) => mapEl<typeof f>(e, f.id, (x) => ({ ...x, until: v }))), { unit: "s", step: 0.1, min: 0 })}
                </>
              )}
            </Section>
            {bodies.find((b) => b.id === f.body) && <VectorDisplay exp={exp} api={api} body={bodies.find((b) => b.id === f.body)!} kind="applied" S={S} />}
          </>
        );
        break;
      }
      case "stopwatch":
        body = (
          <>
            {head(t("Stopwatch"))}
          </>
        );
        break;
      case "dynamometer": {
        const f = sel;
        const links = exp.elements.filter((e) => e.kind === "rope" || e.kind === "spring");
        body = (
          <>
            {head(t("Dynamometer"))}
            <Section title={t("Dynamometer")}>
              <Row label={t("Reads")}>
                <Select value={f.target ?? ""} options={links.map((l, i) => ({ value: l.id, label: `${t(l.kind === "rope" ? "Rope" : "Spring")} ${i + 1}` }))} onChange={(v) => api.display((e) => mapEl<typeof f>(e, f.id, (x) => ({ ...x, target: v })))} />
              </Row>
            </Section>
          </>
        );
        break;
      }
      case "protractor": {
        const f = sel;
        body = (
          <>
            {head(t("Protractor"))}
            <Section title={t("Protractor")}>
              {S("Angle", f.angle, (v) => api.display((e) => mapEl<typeof f>(e, f.id, (x) => ({ ...x, angle: v }))), { unit: "°", step: 1 })}
            </Section>
          </>
        );
        break;
      }
      case "ruler": {
        const f = sel;
        body = (
          <>
            {head(t("Ruler"))}
            <Section title={t("Ruler")}>
              {S("Length", f.length, (v) => api.display((e) => mapEl(e, f.id, (x) => ({ ...x, length: v }))), { unit: "m", step: 0.1, min: 0.01 })}
              {S("Angle", f.angle, (v) => api.display((e) => mapEl(e, f.id, (x) => ({ ...x, angle: v }))), { unit: "°", step: 5 })}
            </Section>
          </>
        );
        break;
      }
    }

  // in the box over the scene: the selected element's settings only
  // a surface: what it is linked to
  if (sel && isSurface(sel) && !api.multi) body = (
    <>
      {body}
      <LinksSection exp={exp} sel={sel} api={api} />
    </>
  );
  // something opened (an object, a vector, a surface, several elements…): a way back to the workbench (in the box over the
  // scene) or to the experiment's own panel (in the side panel), whatever it is
  const opened = !!(sel || parseVecId(vec) || (api.multi && api.multi.count > 1));
  const back = opened && api.select && (
    <div className="lab-toolbar sticky top-0 z-10 px-1.5 py-1">
      <button
        type="button"
        onClick={() => api.select!([])}
        data-testid="back-to-workbench"
        className="flex h-7 items-center gap-0.5 rounded-md pe-2 ps-0.5 text-[13px] font-medium text-accent-strong transition-colors outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent"
      >
        <ChevronLeft size={18} strokeWidth={2.2} className="rtl:-scale-x-100" />
        {boxed ? t(exp.scene === "space" ? "Space" : "Workbench") : t("Back to the experiment")}
      </button>
    </div>
  );
  if (boxed)
    return (
      <div className="flex flex-col">
        {back}
        {body}
      </div>
    );
  return (
    <aside className={`flex w-[300px] shrink-0 flex-col overflow-y-auto ${start ? "border-e" : "border-s"} border-line bg-surface`}>
      {back}
      {body}
    </aside>
  );
}


/** The conditions of the experiment (the thrown object, its launch, gravity, the air, bounces): a study's own; in the
 *  workbench (`bare`, a free experiment) the ones of what is on the scene. */
export function ConditionsPane({ exp, api, open = true, bare }: { exp: Experiment; api: PanelApi; open?: boolean; bare?: boolean }) {
  if (bare && studyOf(exp) === null) return <WorkbenchConditions exp={exp} api={api} />;
  return <StudyConditions exp={exp} api={api} open={open} bare={bare} />;
}

/** The conditions of a free experiment, made from what is on the scene: the experiment's own (g, the air, the bounces) when
 *  something can move, then each moving object (m, v₀), each surface it can slide on (μ, μs), each spring (k, l₀), each
 *  applied force (F, its direction), each liquid (ρ, k), each planet (M). Nothing on the scene: what to do first. Each
 *  element opens its own panel from here. */
function WorkbenchConditions({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const scene = SCENES[exp.scene];
  const liveNote = t("Changing it now is marked on the graphs and the table.");
  const els = exp.elements;
  const movable = els.filter((e): e is Body => e.kind === "body" && !e.fixed);
  const moving = movable.length > 0;
  const surfaces = els.filter((e): e is Extract<Element, { kind: "floor" | "incline" | "curve" }> => e.kind === "floor" || e.kind === "incline" || e.kind === "curve");
  const springs = els.filter((e): e is Extract<Element, { kind: "spring" }> => e.kind === "spring");
  const forces = els.filter((e): e is Extract<Element, { kind: "force" }> => e.kind === "force");
  const tanks = els.filter((e): e is Extract<Element, { kind: "tank" }> => e.kind === "tank");
  const planets = els.filter((e): e is Extract<Element, { kind: "planet" }> => e.kind === "planet");
  // something it can bounce on: a surface, a wall, a board, another object, a planet
  const canBounce = moving && (surfaces.length > 0 || els.some((e) => e.kind === "wall" || (e.kind === "target" && e.vertical)) || movable.length > 1 || planets.length > 0);
  const byId = new Map(els.map((e) => [e.id, e] as const));
  const bodyName = (id: string) => {
    const b = byId.get(id);
    return b?.kind === "body" ? `(${b.label})` : "";
  };

  /** a value: live when it may change during the run (marked on the graphs), else part of the setup */
  const field = (target: string, kind: string, prop: string, base: number, label: string, o: { unit?: string; step?: number; min?: number; max?: number } = {}, note?: string) => {
    const isLive = (LIVE_PROPS[kind] ?? []).includes(prop);
    const now = isLive && api.running;
    const set = (v: number) => (isLive ? api.live(target, prop, v) : api.setup((e) => mapEl(e, target, (x) => ({ ...x, [prop]: v }) as typeof x)));
    return (
      <Line key={`${target}.${prop}`} label={t(label)} note={note} live={now ? liveNote : undefined}>
        <Field label={t(label)} value={isLive ? api.cur(target, prop, base) : base} onChange={set} live={now} disabled={!isLive && api.running} {...o} />
      </Line>
    );
  };
  /** the name of an element, with a way to its own panel */
  const head = (id: string, name: string) => (
    <div className="flex min-h-9 items-center justify-between gap-2 ps-3.5 pe-1.5">
      <span className="truncate text-[12px] font-semibold text-ink">{name}</span>
      {api.select && (
        <button type="button" onClick={() => api.select!([id])} title={t("All its settings")} aria-label={`${name}: ${t("All its settings")}`} className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-muted hover:bg-hover hover:text-ink">
          <ChevronRight size={14} className="rtl:-scale-x-100" />
        </button>
      )}
    </div>
  );
  const caption = (s: string) => <div className="px-1 pt-1 text-[11px] font-semibold text-muted">{t(s)}</div>;
  // the same kind twice: numbered (Flat surface 1, Flat surface 2)
  const numbered = (list: Element[], name: (e: Element) => string) => {
    const all = list.map(name);
    const k = new Map<string, number>();
    return list.map((_e, i) => {
      const n = all[i];
      if (all.filter((x) => x === n).length < 2) return n;
      k.set(n, (k.get(n) ?? 0) + 1);
      return `${n} ${k.get(n)}`;
    });
  };
  const surfaceNames = numbered(surfaces, (e) => t(surfaceName(e)));

  if (!moving && !springs.length && !forces.length && !tanks.length && !planets.length)
    return (
      <p className="px-1 py-2 text-[12px] leading-snug text-muted" data-testid="conditions-empty">
        {t("Put an object on the scene: the conditions of the experiment appear here, with what acts on it.")}
      </p>
    );

  return (
    <div className="flex flex-col gap-2" data-testid="workbench-conditions">
      {moving && (scene.gravity || exp.scene !== "space") && (
        <>
          {caption("The experiment")}
          <Group>
            {scene.gravity && field("exp", "exp", "g", exp.g, "Gravity g", { unit: "m/s²", step: 0.1, min: 0 })}
            {exp.scene !== "space" && (
              <Line label={t("Air resistance")}>
                <Switch label={t("Air resistance")} checked={exp.air.on} onChange={(v) => api.setup((e) => ({ ...e, air: { ...e.air, on: v } }))} disabled={api.running} />
              </Line>
            )}
            {exp.scene !== "space" && exp.air.on && (
              <>
                <div className="px-3.5 py-2">
                  <Segmented
                    label={t("Model")}
                    value={exp.air.model}
                    options={[
                      { value: "linear", label: "f = k·v" },
                      { value: "quadratic", label: "f = k·v²" },
                    ]}
                    onChange={(v) => api.setup((e) => ({ ...e, air: { ...e.air, model: v } }))}
                  />
                </div>
                {field("exp", "exp", "airK", exp.air.k, "Coefficient k", { unit: exp.air.model === "linear" ? "kg/s" : "kg/m", step: 0.005, min: 0 })}
              </>
            )}
            {canBounce && (
              <Line label={t("Bounces")} note={t("otherwise objects stop on impact")}>
                <Switch label={t("Bounces")} checked={exp.bounce.on} onChange={(v) => api.setup((e) => ({ ...e, bounce: { ...e.bounce, on: v } }))} disabled={api.running} />
              </Line>
            )}
            {canBounce && exp.bounce.on && field("exp", "exp", "bounceE", exp.bounce.e, "Restitution e", { step: 0.05, min: 0, max: 1 })}
          </Group>
        </>
      )}

      {moving && caption(movable.length > 1 ? "Objects" : "Object")}
      {movable.map((b) => (
        <Group key={b.id}>
          {head(b.id, `${t("Object")} (${b.label})`)}
          {field(b.id, "body", "mass", b.mass, "Mass m", { unit: "kg", step: 0.05, min: 1e-6 })}
          {field(b.id, "body", "v0", b.v0, "Initial speed v₀", { unit: "m/s", step: 0.1, min: 0 })}
          {b.v0 > 0 && field(b.id, "body", "v0Angle", b.v0Angle, "Direction of v₀", { unit: "°", step: 5 })}
          {b.rolling && field(b.id, "body", "rollMu", b.rollMu ?? 0, "Rolling friction μr", { step: 0.005, min: 0 })}
          {b.frictionN !== undefined && field(b.id, "body", "frictionN", b.frictionN, "Friction f", { unit: "N", step: 0.1, min: 0 })}
        </Group>
      ))}

      {moving && surfaces.length > 0 && caption(surfaces.length > 1 ? "Surfaces" : "Surface")}
      {moving &&
        surfaces.map((s, i) => (
          <Group key={s.id}>
            {head(s.id, surfaceNames[i])}
            {s.kind === "incline" && field(s.id, "incline", "angle", s.angle, "Angle α", { unit: "°", step: 1, min: 1, max: 80 })}
            {field(s.id, s.kind, "mu", s.mu, "Friction μ (sliding)", { step: 0.05, min: 0 }, s.mu === 0 ? t("0: no friction") : undefined)}
            {s.mu > 0 && field(s.id, s.kind, "muS", s.muS, "Friction μs (at rest)", { step: 0.05, min: 0 })}
          </Group>
        ))}

      {springs.length > 0 && caption(springs.length > 1 ? "Springs" : "Spring")}
      {springs.map((sp, i) => (
        <Group key={sp.id}>
          {head(sp.id, `${t("Spring")}${springs.length > 1 ? ` ${i + 1}` : ""}`)}
          {field(sp.id, "spring", "k", sp.k, "Stiffness k", { unit: "N/m", step: 1, min: 0 })}
          {field(sp.id, "spring", "l0", sp.l0, "Natural length l₀", { unit: "m", step: 0.01, min: 0 })}
        </Group>
      ))}

      {forces.length > 0 && caption(forces.length > 1 ? "Applied forces" : "Applied force")}
      {forces.map((f) => (
        <Group key={f.id}>
          {head(f.id, `${f.label} ${bodyName(f.body)}`)}
          {field(f.id, "force", "F", f.F, "Value", { unit: "N", step: 0.1 })}
          {field(f.id, "force", "angle", f.angle, "Direction", { unit: "°", step: 5 })}
        </Group>
      ))}

      {tanks.length > 0 && caption(tanks.length > 1 ? "Liquids" : "Liquid")}
      {tanks.map((tk, i) => (
        <Group key={tk.id}>
          {head(tk.id, `${t("Liquid")}${tanks.length > 1 ? ` ${i + 1}` : ""}`)}
          {field(tk.id, "tank", "rho", tk.rho, "Liquid density ρ", { unit: "kg/m³", step: 50, min: 1 })}
          {field(tk.id, "tank", "k", tk.k, "Fluid friction k", { unit: "N·s/m", step: 0.1, min: 0 })}
        </Group>
      ))}

      {planets.length > 0 && caption(planets.length > 1 ? "Planets" : "Planet")}
      {planets.map((pl) => (
        <Group key={pl.id}>
          {head(pl.id, pl.label)}
          {field(pl.id, "planet", "M", pl.M, "Mass M", { unit: "kg", step: 1e23 })}
          {field(pl.id, "planet", "r", pl.r, "Radius R", { unit: "m", step: 1e5, min: 1 })}
        </Group>
      ))}
    </div>
  );
}

/** A study's conditions (the thrown object, its launch, gravity, the air, bounces, or the study's own setup).
 *  In the side panel, or in a box of its own over the scene (the projectile experiment). */
function StudyConditions({ exp, api, open = true, bare }: { exp: Experiment; api: PanelApi; open?: boolean; bare?: boolean }) {
  const { t } = useLab();
  const scene = SCENES[exp.scene];
  const isLive = (prop: string) => api.running && LIVE_PROPS.exp.includes(prop);
  const liveNote = t("Changing it now is marked on the graphs and the table.");
  // the object that is thrown: the only one that can move (the projectile)
  const movable = exp.elements.filter((e): e is Body => e.kind === "body" && !e.fixed);
  const fall = studyOf(exp) === "fall";
  const pend = studyOf(exp) === "pendulum";
  const sat = studyOf(exp) === "satellite";
  const tp = studyOf(exp) === "table-pulley";
  const ip = studyOf(exp) === "incline-pulley";
  const arch = studyOf(exp) === "archimedes";
  const uni = studyOf(exp) === "uniform-road";
  const brk = studyOf(exp) === "braking";
  // the studies of 4AM, 1AS and 2AS: each its own conditions, no air, no bounces (the collision has its own)
  const other = OTHER_SETUPS[studyOf(exp) ?? ""];
  // (the ball in a liquid and the car have their own conditions)
  const thrown = movable.length === 1 && scene.gravity && !arch && !uni && !brk && !other ? movable[0] : null;
  const setThrown = (fn: (b: Body) => Body) => thrown && api.setup((e) => mapEl<Body>(e, thrown.id, fn));
  const body = (
    <>
      {sat && <SatelliteSetup exp={exp} api={api} />}
      {tp && <TablePulleySetup exp={exp} api={api} />}
      {ip && <InclinePulleySetup exp={exp} api={api} />}
      {arch && <ArchimedesSetup exp={exp} api={api} />}
      {uni && <UniformSetup exp={exp} api={api} />}
      {brk && <BrakingSetup exp={exp} api={api} />}
      {other?.({ exp, api })}
      {thrown && (
        <Group>
          <Line label={t("Point object")} note={t("no size: only its mass counts")}>
            <Switch label={t("Point object")} checked={!!thrown.point} onChange={(v) => setThrown((x) => ({ ...x, point: v || undefined }))} disabled={api.running} />
          </Line>
          <Line label={t("Mass m")}>
            <Field label={t("Mass m")} value={api.cur(thrown.id, "mass", thrown.mass)} onChange={(v) => api.live(thrown.id, "mass", v)} live={api.running} unit="kg" step={0.05} min={1e-6} />
          </Line>
          <Line label={t("Weight P = m·g")} note={pend ? (exp.air.on ? t("with the tension of the rope and the air resistance") : t("with the tension of the rope")) : exp.air.on ? t("and the air resistance") : t("the only force during the flight")}>
            <span className="text-[13px] tabular-nums text-ink">{+(api.cur(thrown.id, "mass", thrown.mass) * api.cur("exp", "g", exp.g)).toPrecision(4)} N</span>
          </Line>
        </Group>
      )}
      {thrown && fall && (
        <Group>
          <Line label={t("Initial speed v₀")} note={t("0: the ball is let go")}>
            <Field label={t("Initial speed v₀")} value={thrown.v0} onChange={(v) => setThrown((x) => ({ ...x, v0: v }))} unit="m/s" step={0.5} min={0} />
          </Line>
          {thrown.v0 > 0 && (
            <div className="px-3.5 py-2">
              <Segmented
                label={t("Thrown")}
                value={thrown.v0Angle > 0 ? "up" : "down"}
                options={[
                  { value: "down", label: t("downwards") },
                  { value: "up", label: t("upwards") },
                ]}
                onChange={(v) => setThrown((x) => ({ ...x, v0Angle: v === "up" ? 90 : -90 }))}
              />
            </div>
          )}
        </Group>
      )}
      {thrown && pend && <PendulumSetup exp={exp} api={api} />}
      {thrown && !fall && !pend && (
        <Group>
          <Line label={t("Initial speed v₀")}>
            <Field label={t("Initial speed v₀")} value={thrown.v0} onChange={(v) => setThrown((x) => ({ ...x, v0: v }))} unit="m/s" step={0.5} min={0} />
          </Line>
          <Line label={t("Launch angle α")} note={t("from the horizontal")}>
            <Field label={t("Launch angle α")} value={thrown.v0Angle} onChange={(v) => setThrown((x) => ({ ...x, v0Angle: v }))} unit="°" step={1} min={-180} max={180} />
          </Line>
        </Group>
      )}
      {thrown && studyOf(exp) === "projectile" && <LaunchHeight exp={exp} api={api} />}
      {thrown && fall && <FallGround exp={exp} api={api} />}
      {thrown && fall && (
        <Group>
          <Line label={t("Archimedes' thrust of the air")} note={t("often small beside the weight")}>
            <Switch label={t("Archimedes' thrust of the air")} checked={(exp.air.rho ?? 0) > 0} onChange={(v) => api.setup((e) => ({ ...e, air: { ...e.air, rho: v ? 1.29 : undefined } }))} disabled={api.running} />
          </Line>
          {(exp.air.rho ?? 0) > 0 && (
            <>
              <Line label={t("Air density ρ")}>
                <Field label={t("Air density ρ")} value={exp.air.rho ?? 0} onChange={(v) => api.setup((e) => ({ ...e, air: { ...e.air, rho: v } }))} unit="kg/m³" step={0.01} min={0} />
              </Line>
              <Line label={t("Density of the ball ρs")}>
                <Field label={t("Density of the ball ρs")} value={thrown.density} onChange={(v) => setThrown((x) => ({ ...x, density: Math.max(1, v) }))} unit="kg/m³" step={100} min={1} />
              </Line>
              <Line label={`${t("Archimedes' thrust")} Π`} note="Π = ρ·V·g, V = m / ρs">
                <span className="text-[13px] tabular-nums text-ink">{+(((exp.air.rho ?? 0) * thrown.mass * exp.g) / thrown.density).toPrecision(4)} N</span>
              </Line>
            </>
          )}
        </Group>
      )}
      {!sat && !uni && !(other && !scene.gravity) && <Group>
        {scene.gravity && (
          <Line label={t("Gravity g")} live={isLive("g") ? liveNote : undefined}>
            <Field label={t("Gravity g")} value={api.cur("exp", "g", exp.g)} onChange={(v) => api.live("exp", "g", v)} live={isLive("g")} unit="m/s²" step={0.1} min={0} />
          </Line>
        )}
        {!tp && !ip && !arch && !brk && !other && <Line label={t("Air resistance")}>
          <Switch label={t("Air resistance")} checked={exp.air.on} onChange={(v) => api.setup((e) => ({ ...e, air: { ...e.air, on: v } }))} disabled={api.running} />
        </Line>}
        {!tp && !ip && !arch && !brk && !other && exp.air.on && (
          <>
            <div className="px-3.5 py-2">
              <Segmented
                label={t("Model")}
                value={exp.air.model}
                options={[
                  { value: "linear", label: "f = k·v" },
                  { value: "quadratic", label: "f = k·v²" },
                ]}
                onChange={(v) => api.setup((e) => ({ ...e, air: { ...e.air, model: v } }))}
              />
            </div>
            <Line label={t("Coefficient k")} live={isLive("airK") ? liveNote : undefined}>
              <Field label={t("Coefficient k")} value={api.cur("exp", "airK", exp.air.k)} onChange={(v) => api.live("exp", "airK", v)} live={isLive("airK")} unit={exp.air.model === "linear" ? "kg/s" : "kg/m"} step={0.005} min={0} />
            </Line>
          </>
        )}
      </Group>}
      {!fall && !pend && !sat && !tp && !ip && !arch && !uni && !brk && !other && <Group>
        <Line label={t("Bounces")} note={t("otherwise objects stop on impact")}>
          <Switch label={t("Bounces")} checked={exp.bounce.on} onChange={(v) => api.setup((e) => ({ ...e, bounce: { ...e.bounce, on: v } }))} disabled={api.running} />
        </Line>
        {exp.bounce.on && (
          <Line label={t("Restitution e")} live={isLive("bounceE") ? liveNote : undefined}>
            <Field label={t("Restitution e")} value={api.cur("exp", "bounceE", exp.bounce.e)} onChange={(v) => api.live("exp", "bounceE", v)} live={isLive("bounceE")} step={0.05} min={0} max={1} />
          </Line>
        )}
      </Group>}
    </>
  );
  // in a tab of the box over the scene: the fields alone; else a pane that opens and closes
  return bare ? <div className="flex flex-col gap-3">{body}</div> : <Pane title={t("Conditions")} open={open}>{body}</Pane>;
}

// ---------- objects and surfaces in the way of the projectile ----------

/** A wall 1 m thick or more is a building (its top is a roof the ball can land on) */
const isBuilding = (w: Wall) => (w.thick ?? 0) >= 1;

/** The names of the walls and buildings: "Wall", "Building", numbered when there are several of a kind */
function obstacleNames(exp: Experiment, t: (s: string) => string): Map<string, string> {
  const walls = exp.elements.filter((e): e is Wall => e.kind === "wall" && !e.launch);
  const out = new Map<string, string>();
  // the support of the launch (a ball thrown backwards can land on it)
  for (const e of exp.elements) if ((e.kind === "wall" || e.kind === "floor") && e.launch) out.set(e.id, t(e.kind === "wall" ? "the cliff" : "the table"));
  for (const kind of [false, true]) {
    const list = walls.filter((w) => isBuilding(w) === kind);
    list.forEach((w, k) => out.set(w.id, `${t(kind ? "Building" : "Wall")}${list.length > 1 ? ` ${k + 1}` : ""}`));
  }
  const targets = exp.elements.filter((e): e is Target => e.kind === "target");
  targets.forEach((g, k) => out.set(g.id, `${t("Target")}${targets.length > 1 ? ` ${k + 1}` : ""}`));
  return out;
}

/** Where the ball lands with respect to a target, in a sentence, and the number that says it */
function targetSay(o: TargetOutcome, n: (x: number) => string, t: (s: string) => string, vertical = false): { text: string; value: string; tone: "over" | "hits" | "onTop" | "short" | "none" } {
  const m = (x: number) => `\u2066${n(x)} m\u2069`;
  if (vertical)
    switch (o.kind) {
      case "in":
        return { text: t(o.off >= 0 ? "Hits the target {d} m above its centre" : "Hits the target {d} m under its centre").replace("{d} m", m(Math.abs(o.off))), value: t("in it"), tone: "over" };
      case "low":
        return { text: t("Passes {d} m under the target").replace("{d} m", m(o.d)), value: `−${n(o.d)} m`, tone: "short" };
      case "high":
        return { text: t("Passes {d} m over the target").replace("{d} m", m(o.d)), value: `+${n(o.d)} m`, tone: "short" };
      case "short":
        return { text: t("Does not reach the target: lands {d} m before it").replace("{d} m", m(o.d)), value: `−${n(o.d)} m`, tone: "short" };
      default:
        return { text: "", value: "", tone: "none" };
    }
  switch (o.kind) {
    case "in":
      return { text: t("Lands in the target, {d} m from its centre").replace("{d} m", m(Math.abs(o.off))), value: t("in it"), tone: "over" };
    case "short":
      return { text: t("Lands {d} m short of the target").replace("{d} m", m(o.d)), value: `−${n(o.d)} m`, tone: "short" };
    case "long":
      return { text: t("Lands {d} m past the target").replace("{d} m", m(o.d)), value: `+${n(o.d)} m`, tone: "short" };
    case "elsewhere":
      return { text: t("Does not come down on the ground"), value: "—", tone: "hits" };
    default:
      return { text: "", value: "", tone: "none" };
  }
}

/** What the flight does with it, in a sentence, and the number that says it */
function outcomeSay(o: WallOutcome, n: (x: number) => string, t: (s: string) => string): { text: string; value: string; tone: "over" | "hits" | "onTop" | "short" | "none" } {
  // a number with its unit kept left to right inside an Arabic sentence
  const m = (x: number) => `⁦${n(x)} m⁩`;
  switch (o.kind) {
    case "over":
      return o.gap >= 0
        ? { text: t("Goes over it, {d} m above its top").replace("{d} m", m(o.gap)), value: `+${n(o.gap)} m`, tone: "over" }
        : { text: t("Goes over it"), value: `${n(o.gap)} m`, tone: "over" };
    case "hits":
      return { text: t("Hits it at the height {y} m, {d} m under its top").replace("{y} m", m(o.y)).replace("{d} m", m(o.under)), value: `y = ${n(o.y)} m`, tone: "hits" };
    case "onTop":
      return { text: t("Lands on its top at x = {x} m").replace("x = {x} m", `⁦x = ${n(o.x)} m⁩`), value: `x = ${n(o.x)} m`, tone: "onTop" };
    case "short":
      return { text: t("Does not reach it: lands {d} m before it").replace("{d} m", m(o.short)), value: `−${n(o.short)} m`, tone: "short" };
    default:
      return { text: "", value: "", tone: "none" };
  }
}

/** Walls and buildings put in the way of the projectile (real examples: does the ball go over the wall, hit it, land on
 *  the roof?). In the box over the scene, under the conditions. */
export function ObstaclesPane({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const walls = exp.elements.filter((e): e is Wall => e.kind === "wall" && !e.launch);
  const targets = exp.elements.filter((e): e is Target => e.kind === "target");
  // the ground they stand on, h under O when the ball is thrown from a table or a cliff
  const gy = groundLevel(exp);
  const names = obstacleNames(exp, t);
  const movable = exp.elements.filter((e): e is Body => e.kind === "body" && !e.fixed);
  const thrown = movable.length === 1 ? movable[0] : null;
  const sim = api.sim;
  const bi = sim && thrown ? sim.bodyIndex(thrown.id) : -1;
  const forward = !thrown || Math.cos((thrown.v0Angle * Math.PI) / 180) >= 0;
  const dec = exp.display.decimals;
  const n = (x: number) => fmt(x, dec).replace("-", "−");
  const half = (x: number) => Math.round(x * 2) / 2;
  // a new one goes in the way of the flight as it is now: a wall about half way, a building near the landing point
  const add = (building: boolean) => {
    const S = sim && bi >= 0 ? summitOf(sim, bi) : null;
    const reach = sim && bi >= 0 && sim.impact && sim.impact.body === bi ? Math.abs(sim.impact.x - sim.get(0, bi, BF.x)) : 0;
    const R = Math.max(4, reach || 20);
    const H = Math.max(1, S ? S.y - sim!.get(0, bi, BF.y) : 5);
    const thick = building ? Math.max(2, half(R * 0.4)) : 0.4;
    const dist = Math.max(1, half(R * (building ? 0.7 : 0.55)));
    const height = Math.max(0.5, half(-gy + H * (building ? 0.35 : 0.6)));
    const w: Wall = { id: uid("w"), kind: "wall", x: forward ? dist : -dist - thick, y: gy, height, side: forward ? "right" : "left", thick, ...(building ? { look: "building" as const } : {}) };
    // the view takes it in at once
    api.setup((e) => (api.fitted ?? ((x: Experiment) => x))({ ...e, elements: [...e.elements, w] }));
  };
  // a target a little past the landing point: the throw has to be changed to land in it
  const addTarget = () => {
    const reach = sim && bi >= 0 && sim.impact && sim.impact.body === bi ? Math.abs(sim.impact.x - sim.get(0, bi, BF.x)) : 0;
    const R = Math.max(4, reach || 20);
    const width = Math.max(1, half(R * 0.12));
    const centre = half(R * 1.15);
    const g: Target = { id: uid("t"), kind: "target", x: forward ? centre - width / 2 : -centre - width / 2, y: gy, width };
    api.setup((e) => (api.fitted ?? ((x: Experiment) => x))({ ...e, elements: [...e.elements, g] }));
  };
  const tDist = (g: Target) => (g.vertical ? (forward ? g.x : -g.x) : forward ? g.x : -(g.x + g.width));
  const setT = (id: string, fn: (g: Target) => Target) => api.setup((e) => ({ ...e, elements: e.elements.map((x) => (x.id === id && x.kind === "target" ? fn(x) : x)) }));
  // its distance from O: to the face the ball comes to
  const distOf = (w: Wall) => (forward ? w.x : -(w.x + (w.thick ?? 0)));
  const set = (id: string, fn: (w: Wall) => Wall) => api.setup((e) => ({ ...e, elements: e.elements.map((x) => (x.id === id && x.kind === "wall" ? fn(x) : x)) }));
  const tone = {
    over: "text-(--lab-green)",
    hits: "text-(--lab-red)",
    onTop: "text-(--lab-blue)",
    short: "text-(--lab-orange)",
    none: "text-muted",
  };
  return (
    <Pane title={t("Objects and surfaces")} open={false}>
      {walls.map((w) => {
        const building = isBuilding(w);
        const say = sim && bi >= 0 ? outcomeSay(wallOutcome(sim, bi, w), n, t) : null;
        return (
          <Group key={w.id}>
            <div className="flex min-h-10 items-center justify-between gap-2 ps-3.5 pe-1.5">
              <span className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                <span aria-hidden className="h-3 w-3 rounded-[3px] bg-[#c0643f] ring-1 ring-black/10" />
                {names.get(w.id)}
              </span>
              <button type="button" title={t("Delete")} aria-label={`${t("Delete")} ${names.get(w.id)}`} onClick={() => api.remove(w.id)} className="grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-hover hover:text-(--lab-red)">
                <Trash2 size={14} />
              </button>
            </div>
            <Line label={t("Distance from O")} note={t("to the face the ball comes to")}>
              <Field label={`${names.get(w.id)}: ${t("Distance from O")}`} value={distOf(w)} onChange={(v) => set(w.id, (x) => ({ ...x, x: forward ? v : -v - (x.thick ?? 0) }))} unit="m" step={0.5} />
            </Line>
            <Line label={t("Height")}>
              <Field label={`${names.get(w.id)}: ${t("Height")}`} value={w.height} onChange={(v) => set(w.id, (x) => ({ ...x, height: v }))} unit="m" step={0.5} min={0.05} />
            </Line>
            <Line label={building ? t("Width") : t("Thickness")} note={building ? t("its roof: the ball can land on it") : t("1 m or more: a building")}>
              <Field
                label={`${names.get(w.id)}: ${building ? t("Width") : t("Thickness")}`}
                value={w.thick ?? 0}
                onChange={(v) => set(w.id, (x) => ({ ...x, thick: v > 0 ? v : undefined, x: forward ? x.x : x.x + (x.thick ?? 0) - v }))}
                unit="m"
                step={building ? 0.5 : 0.1}
                min={0}
              />
            </Line>
            {say && say.text && <p className={`px-3.5 py-2.5 text-[12px] font-medium leading-snug ${tone[say.tone]}`}>{say.text}</p>}
          </Group>
        );
      })}
      {targets.map((g) => {
        const say = sim && bi >= 0 ? targetSay(targetOutcome(sim, bi, g), n, t, g.vertical) : null;
        return (
          <Group key={g.id}>
            <div className="flex min-h-10 items-center justify-between gap-2 ps-3.5 pe-1.5">
              <span className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                <span aria-hidden className="h-3 w-3 rounded-full bg-[repeating-linear-gradient(90deg,#dc2626_0_3px,#fff_3px_6px)] ring-1 ring-[#dc2626]" />
                {names.get(g.id)}
              </span>
              <button type="button" title={t("Delete")} aria-label={`${t("Delete")} ${names.get(g.id)}`} onClick={() => api.remove(g.id)} className="grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-hover hover:text-(--lab-red)">
                <Trash2 size={14} />
              </button>
            </div>
            <div className="px-3.5 py-2">
              <Segmented
                label={`${names.get(g.id)}`}
                value={g.vertical ? "up" : "ground"}
                options={[
                  { value: "ground", label: t("Lying on the ground") },
                  { value: "up", label: t("Standing up") },
                ]}
                onChange={(v) => setT(g.id, (x) => ({ ...x, vertical: v === "up" ? true : undefined, y: v === "up" ? x.y : gy }))}
              />
            </div>
            <Line label={t("Distance from O")} note={g.vertical ? undefined : t("to its near end")}>
              <Field label={`${names.get(g.id)}: ${t("Distance from O")}`} value={tDist(g)} onChange={(v) => setT(g.id, (x) => ({ ...x, x: x.vertical ? (forward ? v : -v) : forward ? v : -v - x.width }))} unit="m" step={0.5} />
            </Line>
            {g.vertical ? (
              <>
                <Line label={t("Height of its bottom")} note={t("above the ground")}>
                  <Field label={`${names.get(g.id)}: ${t("Height of its bottom")}`} value={g.y - gy} onChange={(v) => setT(g.id, (x) => ({ ...x, y: gy + v }))} unit="m" step={0.5} min={0} />
                </Line>
                <Line label={t("Height")}>
                  <Field label={`${names.get(g.id)}: ${t("Height")}`} value={g.width} onChange={(v) => setT(g.id, (x) => ({ ...x, width: v }))} unit="m" step={0.5} min={0.1} />
                </Line>
              </>
            ) : (
              <Line label={t("Width")}>
                <Field label={`${names.get(g.id)}: ${t("Width")}`} value={g.width} onChange={(v) => setT(g.id, (x) => ({ ...x, width: v, x: forward ? x.x : x.x + x.width - v }))} unit="m" step={0.5} min={0.1} />
              </Line>
            )}
            {say && say.text && <p className={`px-3.5 py-2.5 text-[12px] font-medium leading-snug ${tone[say.tone]}`}>{say.text}</p>}
          </Group>
        );
      })}
      <div className="grid grid-cols-3 gap-2">
        <button type="button" onClick={() => add(false)} className="flex h-9 items-center justify-center gap-1.5 rounded-xl bg-subtle text-[13px] font-medium text-ink transition-colors hover:bg-hover">
          <Plus size={14} />
          {t("Wall")}
        </button>
        <button type="button" onClick={() => add(true)} className="flex h-9 items-center justify-center gap-1.5 rounded-xl bg-subtle text-[13px] font-medium text-ink transition-colors hover:bg-hover">
          <Plus size={14} />
          {t("Building")}
        </button>
        <button type="button" onClick={addTarget} className="flex h-9 items-center justify-center gap-1.5 rounded-xl bg-subtle text-[13px] font-medium text-ink transition-colors hover:bg-hover">
          <Plus size={14} />
          {t("Target")}
        </button>
      </div>
    </Pane>
  );
}

/** The block and the hanging mass: their masses, the table's friction, where the block starts (d from the pulley) and how high
 *  the hanging mass is (h above the floor) */
function TablePulleySetup({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const s = tablePulleyOf(exp);
  const st = tablePulleyState(exp);
  if (!s || !st) return null;
  const setEl = (id: string, patch: Record<string, number>) => api.setup((e) => ({ ...e, elements: e.elements.map((x) => (x.id === id ? ({ ...x, ...patch } as typeof x) : x)) }));
  const cm = (x: number) => +(x * 100).toPrecision(4);
  return (
    <>
      <Group>
        <Line label={t("Mass of the block m")}>
          <Field label={t("Mass of the block m")} value={api.cur(s.block.id, "mass", s.block.mass)} onChange={(v) => api.live(s.block.id, "mass", v)} live={api.running} unit="kg" step={0.05} min={0.001} />
        </Line>
        <Line label={t("Hanging mass m′")}>
          <Field label={t("Hanging mass m′")} value={api.cur(s.hanging.id, "mass", s.hanging.mass)} onChange={(v) => api.live(s.hanging.id, "mass", v)} live={api.running} unit="kg" step={0.01} min={0.001} />
        </Line>
        <Line label={t("Weight of the hanging mass")} note="m′·g">
          <span className="text-[13px] tabular-nums text-ink">{+(api.cur(s.hanging.id, "mass", s.hanging.mass) * exp.g).toPrecision(4)} N</span>
        </Line>
      </Group>
      <Group>
        <Line label={t("Friction μ (sliding)")} note={t("of the table")}>
          <Field label={t("Friction μ (sliding)")} value={api.cur(s.table.id, "mu", s.table.mu)} onChange={(v) => api.live(s.table.id, "mu", v)} live={api.running} step={0.05} min={0} />
        </Line>
        <Line label={t("Friction μs (at rest)")} note={t("it starts only if m′·g > μs·m·g")}>
          <Field label={t("Friction μs (at rest)")} value={s.table.muS} onChange={(v) => setEl(s.table.id, { muS: v })} step={0.05} min={0} />
        </Line>
      </Group>
      <Group>
        <Line label={t("Distance to the pulley d")} note={t("from the front of the block")}>
          <Field label={t("Distance to the pulley d")} value={cm(st.d)} onChange={(v) => api.setup((e) => setTablePulley(e, v / 100))} unit="cm" step={5} min={1} />
        </Line>
        {st.h !== null && (
          <Line label={t("Height h")} note={t("of the hanging mass above the floor")}>
            <Field label={t("Height h")} value={cm(st.h)} onChange={(v) => api.setup((e) => setTablePulley(e, undefined, v / 100))} unit="cm" step={5} min={0.5} />
          </Line>
        )}
      </Group>
    </>
  );
}

/** The incline, the pulley and the hanging mass: the masses, the angle α and the friction of the incline, where the block starts
 *  (d from the top) and how high the hanging mass is (h above the floor) */
function InclinePulleySetup({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const s = inclinePulleyOf(exp);
  const st = inclinePulleyState(exp);
  if (!s || !st) return null;
  const set = (p: Parameters<typeof setInclinePulley>[1]) => api.setup((e) => (api.fitted ?? ((x: Experiment) => x))(setInclinePulley(e, p)));
  const setEl = (id: string, patch: Record<string, number>) => api.setup((e) => ({ ...e, elements: e.elements.map((x) => (x.id === id ? ({ ...x, ...patch } as typeof x) : x)) }));
  const cm = (x: number) => +(x * 100).toPrecision(4);
  const m = api.cur(s.block.id, "mass", s.block.mass);
  const g = api.cur("exp", "g", exp.g);
  return (
    <>
      <Group>
        <Line label={t("Mass of the block m")}>
          <Field label={t("Mass of the block m")} value={m} onChange={(v) => api.live(s.block.id, "mass", v)} live={api.running} unit="kg" step={0.05} min={0.001} />
        </Line>
        <Line label={t("Hanging mass m′")}>
          <Field label={t("Hanging mass m′")} value={api.cur(s.hanging.id, "mass", s.hanging.mass)} onChange={(v) => api.live(s.hanging.id, "mass", v)} live={api.running} unit="kg" step={0.01} min={0.001} />
        </Line>
        <Line label={t("Weight of the hanging mass")} note="m′·g">
          <span className="text-[13px] tabular-nums text-ink">{+(api.cur(s.hanging.id, "mass", s.hanging.mass) * g).toPrecision(4)} N</span>
        </Line>
        <Line label={t("Weight along the incline")} note="m·g·sin α">
          <span className="text-[13px] tabular-nums text-ink">{+(m * g * Math.sin(rad(st.angle))).toPrecision(4)} N</span>
        </Line>
      </Group>
      <Group>
        <Line label={t("Angle of the incline α")} note={t("from the horizontal")}>
          <Field label={t("Angle of the incline α")} value={st.angle} onChange={(v) => set({ angle: v })} unit="°" step={1} min={5} max={60} />
        </Line>
        <Line label={t("Friction μ (sliding)")} note={t("of the incline")}>
          <Field label={t("Friction μ (sliding)")} value={api.cur(s.incline.id, "mu", s.incline.mu)} onChange={(v) => api.live(s.incline.id, "mu", v)} live={api.running} step={0.05} min={0} />
        </Line>
        <Line label={t("Friction μs (at rest)")} note={t("it starts only if |m′·g − m·g·sin α| > μs·m·g·cos α")}>
          <Field label={t("Friction μs (at rest)")} value={s.incline.muS} onChange={(v) => setEl(s.incline.id, { muS: v })} step={0.05} min={0} />
        </Line>
      </Group>
      <Group>
        <Line label={t("Distance to the top d")} note={t("from the front of the block")}>
          <Field label={t("Distance to the top d")} value={cm(st.d)} onChange={(v) => set({ d: v / 100 })} unit="cm" step={5} min={1} max={cm(st.L - s.block.w)} />
        </Line>
        {st.h !== null && (
          <Line label={t("Height h")} note={t("of the hanging mass above the floor")}>
            <Field label={t("Height h")} value={cm(st.h)} onChange={(v) => set({ h: v / 100 })} unit="cm" step={5} min={0.5} />
          </Line>
        )}
      </Group>
    </>
  );
}

/** km/h from m/s, as the road signs give it */
const kmh = (v: number) => +(v * 3.6).toPrecision(4);
/** M₀, M₁… the names of the images */
const imageName = (k: number) => `M${String(k).replace(/\d/g, (d) => SUBS[+d])}`;

/** The car at constant speed: its speed and the interval τ between the images (so the distance between two of them) */
function UniformSetup({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const s = carOf(exp);
  if (!s) return null;
  const set = (p: Parameters<typeof setCar>[1]) => api.setup((e) => (api.fitted ?? ((x: Experiment) => x))(setCar(e, p)));
  const tau = exp.display.tau;
  return (
    <Group>
      <Line label={t("Speed v")} note={`= ${kmh(s.car.v0)} km/h`}>
        <Field label={t("Speed v")} value={s.car.v0} onChange={(v) => set({ v0: v })} unit="m/s" step={1} min={0.1} />
      </Line>
      <Line label={t("Interval τ")} note={t("between two images")}>
        <Field label={t("Interval τ")} value={tau} onChange={(v) => api.display((e) => ({ ...e, display: { ...e.display, tau: v } }))} unit="s" step={0.1} min={0.05} />
      </Line>
      <Line label={t("Distance between two images")} note="d = v·τ">
        <span className="text-[13px] tabular-nums text-ink">{+(s.car.v0 * tau).toPrecision(4)} m</span>
      </Line>
    </Group>
  );
}

/** What the car at constant speed did: the distances between its images (equal), the speed v = d / t over the whole run */
function UniformResults({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const sim = api.sim;
  const s = carOf(exp);
  if (!sim || !s) return null;
  const bi = sim.bodyIndex(s.car.id);
  if (bi < 0) return null;
  const n = (x: number) => fmt(x, exp.display.decimals).replace("-", "−");
  const x0 = sim.get(0, bi, BF.x);
  const xAt = (k: number) => sim.get(Math.min(sim.n - 1, k), bi, BF.x) - x0;
  const vAt = (k: number) => Math.hypot(sim.get(k, bi, BF.vx), sim.get(k, bi, BF.vy));
  const i = Math.max(0, Math.min(api.frame, sim.n - 1));
  const tau = exp.display.tau;
  const step = Math.max(1, Math.round(tau / sim.dt));
  const count = Math.min(6, Math.floor((sim.n - 1) / step));
  const gaps = Array.from({ length: count }, (_, k) => xAt((k + 1) * step) - xAt(k * step));
  const even = gaps.length > 1 && gaps.every((d) => Math.abs(d - gaps[0]) < 1e-6 * (1 + Math.abs(gaps[0])));
  const T = (sim.n - 1) * sim.dt;
  const d = xAt(sim.n - 1);
  const rows: { group: string; label: string; value: string; note?: string }[] = [];
  rows.push({ group: "start", label: t("Speed v"), value: `${n(s.car.v0)} m/s`, note: `= ${kmh(s.car.v0)} km/h` });
  rows.push({ group: "now", label: "t", value: `${n(i * sim.dt)} s` });
  rows.push({ group: "now", label: "x", value: `${n(xAt(i))} m` });
  rows.push({ group: "now", label: "v", value: `${n(vAt(i))} m/s` });
  gaps.forEach((g, k) => rows.push({ group: "images", label: `${imageName(k)}${imageName(k + 1)}`, value: `${n(g)} m`, note: k === 0 ? `${t("in")} τ = ${n(tau)} s · ${t("theory")}: v·τ = ${n(s.car.v0 * tau)} m` : undefined }));
  rows.push({ group: "whole", label: t("Distance covered") + " d", value: `${n(d)} m` });
  rows.push({ group: "whole", label: t("Time") + " t", value: `${n(T)} s` });
  rows.push({ group: "whole", label: t("Speed v = d / t"), value: `${n(T > 0 ? d / T : 0)} m/s`, note: `= ${kmh(T > 0 ? d / T : 0)} km/h` });
  rows.push({ group: "whole", label: t("Nature of the motion"), value: even ? t("uniform") : t("not uniform"), note: even ? t("equal distances in equal times, in a straight line") : undefined });
  const groups: [string, string][] = [
    ["start", t("Start")],
    ["now", t("At the moment shown")],
    ["images", t("Equal times τ")],
    ["whole", t("Over the whole run")],
  ];
  return <StudyResults rows={rows} groups={groups} graphs={t("Graphs x, v, a, Ec against t")} onGraphs={() => api.openWindow("motion", s.car.id)} />;
}

/** The braking car: its speed (km/h), the driver's reaction time, its mass and the road (dry, wet, icy: μ) */
function BrakingSetup({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const s = carOf(exp);
  if (!s || s.car.brakeAt === undefined) return null;
  const set = (p: Parameters<typeof setCar>[1]) => api.setup((e) => (api.fitted ?? ((x: Experiment) => x))(setCar(e, p)));
  const road = ((Object.keys(ROADS) as RoadKind[]).find((k) => Math.abs(ROADS[k] - s.road.mu) < 1e-9) ?? "other") as RoadKind | "other";
  return (
    <>
      <Group>
        <Line label={t("Initial speed v₀")} note={`= ${+s.car.v0.toPrecision(4)} m/s`}>
          <Field label={t("Initial speed v₀")} value={kmh(s.car.v0)} onChange={(v) => set({ v0: v / 3.6 })} unit="km/h" step={10} min={0} />
        </Line>
        <Line label={subText(t("Reaction time t_R"))} note={t("the driver sees the danger, then brakes")}>
          <Field label={t("Reaction time t_R")} value={s.car.brakeAt} onChange={(v) => set({ tR: v })} unit="s" step={0.1} min={0} />
        </Line>
        <Line label={t("Mass of the car m")} note={t("it does not change the distances")}>
          <Field label={t("Mass of the car m")} value={s.car.mass} onChange={(v) => set({ mass: v })} unit="kg" step={100} min={1} />
        </Line>
      </Group>
      <Group>
        <div className="flex flex-col gap-1.5 px-3.5 py-2.5">
          <span className="text-[13px] tracking-[-0.01em] text-ink">{t("Road")}</span>
          <Segmented
            label={t("Road")}
            value={road}
            options={[
              { value: "dry", label: t("Dry") },
              { value: "wet", label: t("Wet") },
              { value: "icy", label: t("Icy") },
            ]}
            onChange={(v) => v !== "other" && set({ mu: ROADS[v] })}
          />
        </div>
        <Line label={t("Friction μ (sliding)")} note={t("of the tyres on the road, the wheels locked")}>
          <Field label={t("Friction μ (sliding)")} value={s.road.mu} onChange={(v) => set({ mu: v })} step={0.05} min={0.01} />
        </Line>
      </Group>
    </>
  );
}

/** What the braking car did: the reaction distance, the braking distance and the stopping distance against the lesson */
function BrakingResults({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const sim = api.sim;
  const s = carOf(exp);
  const th = brakingTheory(exp);
  if (!sim || !s || !th) return null;
  const bi = sim.bodyIndex(s.car.id);
  if (bi < 0) return null;
  const n = (x: number) => fmt(x, exp.display.decimals).replace("-", "−");
  const x0 = sim.get(0, bi, BF.x);
  const xAt = (k: number) => sim.get(k, bi, BF.x) - x0;
  const vAt = (k: number) => Math.hypot(sim.get(k, bi, BF.vx), sim.get(k, bi, BF.vy));
  const kB = Math.min(sim.n - 1, sim.frameIndex(th.tR));
  let kS = -1;
  for (let k = kB + 1; k < sim.n; k++)
    if (vAt(k) < 1e-6) {
      kS = k;
      break;
    }
  const i = Math.max(0, Math.min(api.frame, sim.n - 1));
  const rows: { group: string; label: string; value: string; note?: string }[] = [];
  rows.push({ group: "start", label: t("Initial speed v₀"), value: `${n(th.v0)} m/s`, note: `= ${kmh(th.v0)} km/h` });
  rows.push({ group: "start", label: t("Reaction time t_R"), value: `${n(th.tR)} s` });
  rows.push({ group: "start", label: t("Road") + " μ", value: n(th.mu) });
  rows.push({ group: "now", label: "t", value: `${n(i * sim.dt)} s` });
  rows.push({ group: "now", label: "x", value: `${n(xAt(i))} m` });
  rows.push({ group: "now", label: "v", value: `${n(vAt(i))} m/s`, note: `= ${kmh(vAt(i))} km/h` });
  if (kB > 0 && kB < sim.n) rows.push({ group: "reaction", label: t("Reaction distance d_R"), value: `${n(xAt(kB))} m`, note: `${t("theory")}: v₀·t_R = ${n(th.dR)} m` });
  if (kS > 0) {
    const kMid = Math.floor((kB + kS) / 2);
    rows.push({ group: "braking", label: t("Deceleration"), value: `${n(Math.hypot(sim.get(kMid, bi, BF.ax), sim.get(kMid, bi, BF.ay)))} m/s²`, note: `${t("theory")}: μ·g = ${n(th.a)} m/s²` });
    rows.push({ group: "braking", label: t("Braking time"), value: `${n((kS - kB) * sim.dt)} s`, note: `${t("theory")}: v₀ / (μ·g) = ${n(th.tStop - th.tR)} s` });
    rows.push({ group: "braking", label: t("Braking distance d_F"), value: `${n(xAt(kS) - xAt(kB))} m`, note: `${t("theory")}: v₀² / (2μ·g) = ${n(th.dF)} m` });
    rows.push({ group: "stop", label: t("Stopping distance d_A"), value: `${n(xAt(kS))} m`, note: `${t("theory")}: d_R + d_F = ${n(th.dA)} m` });
    rows.push({ group: "stop", label: t("The car stops at"), value: `${n(kS * sim.dt)} s`, note: `${t("theory")}: t_R + v₀ / (μ·g) = ${n(th.tStop)} s` });
  }
  const groups: [string, string][] = [
    ["start", t("Start")],
    ["now", t("At the moment shown")],
    ["reaction", t("During the reaction time")],
    ["braking", t("While braking")],
    ["stop", t("Stopping")],
  ];
  return <StudyResults rows={rows} groups={groups} graphs={t("Graphs x, v, a, Ec against t")} onGraphs={() => api.openWindow("motion", s.car.id)} />;
}

// ---------- the studies of 4AM, 1AS and 2AS ----------

type Row = { group: string; label: string; value: string; note?: string };
const num = (exp: Experiment) => (x: number) => fmt(x, exp.display.decimals).replace("-", "−");
/** the forces of a body at a frame, by kind (summed) */
function forcesOf(sim: Sim, i: number, bi: number): Map<string, { x: number; y: number }> {
  const out = new Map<string, { x: number; y: number }>();
  for (const f of sim.forcesAt(i)[bi] ?? []) {
    const o = out.get(f.kind) ?? { x: 0, y: 0 };
    out.set(f.kind, { x: o.x + f.x, y: o.y + f.y });
  }
  return out;
}
const size = (f: { x: number; y: number } | undefined) => (f ? Math.hypot(f.x, f.y) : 0);
const fitOf = (api: PanelApi) => api.fitted ?? ((x: Experiment) => x);

/** 4AM: the mass hanging from the spring — its mass, the spring (k, l₀); put at rest where T = P */
function HangingSetup({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const s = hangingOf(exp);
  if (!s) return null;
  const set = (p: Parameters<typeof setHanging>[1]) => api.setup((e) => fitOf(api)(setHanging(e, p)));
  const m = api.cur(s.mass.id, "mass", s.mass.mass);
  const k = api.cur(s.spring.id, "k", s.spring.k);
  const g = api.cur("exp", "g", exp.g);
  const cm = (x: number) => +(x * 100).toPrecision(4);
  return (
    <>
      <Group>
        <Line label={t("Mass m")} note={api.running ? t("changed now: the spring finds a new length") : undefined}>
          <Field label={t("Mass m")} value={m} onChange={(v) => (api.running ? api.live(s.mass.id, "mass", v) : set({ mass: v }))} live={api.running} unit="kg" step={0.05} min={0.001} />
        </Line>
        <Line label={t("Weight P = m·g")}>
          <span className="text-[13px] tabular-nums text-ink">{+(m * g).toPrecision(4)} N</span>
        </Line>
      </Group>
      <Group>
        <Line label={t("Stiffness k")}>
          <Field label={t("Stiffness k")} value={k} onChange={(v) => (api.running ? api.live(s.spring.id, "k", v) : set({ k: v }))} live={api.running} unit="N/m" step={1} min={0.1} />
        </Line>
        <Line label={t("Natural length l₀")}>
          <Field label={t("Natural length l₀")} value={cm(s.spring.l0)} onChange={(v) => set({ l0: v / 100 })} unit="cm" step={1} min={2} />
        </Line>
        <Line label={t("Length at rest l")} note="l = l₀ + m·g / k">
          <span className="text-[13px] tabular-nums text-ink">{cm(s.spring.l0 + (m * g) / k)} cm</span>
        </Line>
      </Group>
    </>
  );
}

/** 4AM: what the two forces on the mass are: the same line, the same value, opposite directions; the length of the spring */
function HangingResults({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const sim = api.sim;
  const s = hangingOf(exp);
  if (!sim || !s) return null;
  const bi = sim.bodyIndex(s.mass.id);
  if (bi < 0) return null;
  const n = num(exp);
  const i = Math.max(0, Math.min(api.frame, sim.n - 1));
  const ep = sim.epochAt(i);
  const m = ep.bodies[bi]?.mass ?? s.mass.mass;
  const k = ep.springs.find((x) => x.id === s.spring.id)?.k ?? s.spring.k;
  const g = ep.g;
  const fs = forcesOf(sim, i, bi);
  const T = fs.get("tension");
  const P = m * g;
  const l = s.support.y - sim.get(i, bi, BF.y);
  const v = Math.hypot(sim.get(i, bi, BF.vx), sim.get(i, bi, BF.vy));
  const a = Math.hypot(sim.get(i, bi, BF.ax), sim.get(i, bi, BF.ay));
  const rest = v < 1e-6 && a < 1e-6;
  const cm = (x: number) => `${n(x * 100)} cm`;
  const rows: Row[] = [];
  rows.push({ group: "now", label: "t", value: `${n(i * sim.dt)} s` });
  rows.push({ group: "now", label: t("Equilibrium"), value: rest ? t("yes") : t("no"), note: rest ? t("at rest: the forces cancel") : t("it moves: the forces do not cancel") });
  rows.push({ group: "forces", label: t("Weight P = m·g"), value: `${n(P)} N`, note: t("vertical, downwards") });
  rows.push({ group: "forces", label: t("Tension T"), value: `${n(size(T))} N`, note: t("of the spring, vertical, upwards") });
  rows.push({ group: "forces", label: t("Same line of action"), value: T && Math.abs(T.x) < 1e-9 ? t("yes") : t("no"), note: t("the vertical through the mass") });
  rows.push({ group: "forces", label: t("Same value"), value: Math.abs(size(T) - P) < 1e-6 * (1 + P) ? t("yes") : t("no"), note: `T ${Math.abs(size(T) - P) < 1e-6 * (1 + P) ? "=" : "≠"} P` });
  rows.push({ group: "forces", label: t("Opposite directions"), value: T && T.y > 0 ? t("yes") : t("no") });
  rows.push({ group: "spring", label: t("Length l"), value: cm(l), note: `${t("at rest")}: l₀ + m·g / k = ${cm(s.spring.l0 + P / k)}` });
  rows.push({ group: "spring", label: t("Elongation Δl"), value: cm(l - s.spring.l0), note: `${t("at rest")}: m·g / k = ${cm(P / k)}` });
  rows.push({ group: "spring", label: t("The dynamometer reads"), value: `${n(size(T))} N` });
  const groups: [string, string][] = [
    ["now", t("At the moment shown")],
    ["forces", t("The two forces")],
    ["spring", t("The spring")],
  ];
  return <StudyResults rows={rows} groups={groups} graphs={t("Graphs y, v, a, Ep against t")} onGraphs={() => api.openWindow("motion", s.mass.id)} />;
}

/** 4AM: the block pulled on the table — its mass, the pulling force F (it can change during the run), the friction */
function PullSetup({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const s = pullOf(exp);
  if (!s) return null;
  const setEl = (id: string, patch: Record<string, number>) => api.setup((e) => ({ ...e, elements: e.elements.map((x) => (x.id === id ? ({ ...x, ...patch } as typeof x) : x)) }));
  const m = api.cur(s.block.id, "mass", s.block.mass);
  const g = api.cur("exp", "g", exp.g);
  const muS = api.cur(s.table.id, "muS", s.table.muS);
  return (
    <>
      <Group>
        <Line label={t("Mass m")}>
          <Field label={t("Mass m")} value={m} onChange={(v) => api.live(s.block.id, "mass", v)} live={api.running} unit="kg" step={0.1} min={0.01} />
        </Line>
        <Line label={t("Pulling force F")} note={t("change it during the run")}>
          <Field label={t("Pulling force F")} value={api.cur(s.force.id, "F", s.force.F)} onChange={(v) => api.live(s.force.id, "F", v)} live={api.running} unit="N" step={0.1} min={0} />
        </Line>
      </Group>
      <Group>
        <Line label={t("Friction μs (at rest)")}>
          <Field label={t("Friction μs (at rest)")} value={muS} onChange={(v) => (api.running ? api.live(s.table.id, "muS", v) : setEl(s.table.id, { muS: v }))} live={api.running} step={0.05} min={0} />
        </Line>
        <Line label={t("Friction μ (sliding)")}>
          <Field label={t("Friction μ (sliding)")} value={api.cur(s.table.id, "mu", s.table.mu)} onChange={(v) => api.live(s.table.id, "mu", v)} live={api.running} step={0.05} min={0} />
        </Line>
        <Line label={t("It starts if F >")} note="μs·m·g">
          <span className="text-[13px] tabular-nums text-ink">{+(muS * m * g).toPrecision(4)} N</span>
        </Line>
      </Group>
    </>
  );
}

/** 4AM: what the friction does: it holds the block (f = F) up to μs·m·g, then gives way (f = μ·m·g, a = (F − f) / m) */
function PullResults({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const sim = api.sim;
  const s = pullOf(exp);
  if (!sim || !s) return null;
  const bi = sim.bodyIndex(s.block.id);
  if (bi < 0) return null;
  const n = num(exp);
  const i = Math.max(0, Math.min(api.frame, sim.n - 1));
  const ep = sim.epochAt(i);
  const m = ep.bodies[bi]?.mass ?? s.block.mass;
  const g = ep.g;
  const table = ep.els.get(s.table.id) as Extract<Experiment["elements"][number], { kind: "floor" }> | undefined;
  const mu = table?.mu ?? s.table.mu;
  const muS = table?.muS ?? s.table.muS;
  const fs = forcesOf(sim, i, bi);
  const F = size(fs.get("applied"));
  const f = size(fs.get("friction"));
  const v = Math.hypot(sim.get(i, bi, BF.vx), sim.get(i, bi, BF.vy));
  const moving = v > 1e-6;
  const x0 = sim.get(0, bi, BF.x);
  const rows: Row[] = [];
  const F0 = size(forcesOf(sim, 0, bi).get("applied"));
  rows.push({ group: "start", label: t("Does it move?"), value: F0 > muS * m * g ? t("yes") : t("no"), note: `F = ${n(F0)} N ${F0 > muS * m * g ? ">" : "≤"} μs·m·g = ${n(muS * m * g)} N` });
  rows.push({ group: "now", label: "t", value: `${n(i * sim.dt)} s` });
  rows.push({ group: "now", label: "x", value: `${n(sim.get(i, bi, BF.x) - x0)} m` });
  rows.push({ group: "now", label: "v", value: `${n(v)} m/s` });
  rows.push({ group: "forces", label: t("Pulling force F"), value: `${n(F)} N` });
  rows.push({ group: "forces", label: t("Friction f"), value: `${n(f)} N`, note: moving ? `${t("it slides")}: f = μ·m·g = ${n(mu * m * g)} N` : `${t("at rest")}: f = F ${t("(it holds the block up to μs·m·g)")} = ${n(muS * m * g)} N` });
  rows.push({ group: "forces", label: t("Weight P = m·g"), value: `${n(m * g)} N`, note: `R = ${n(size(fs.get("reaction")))} N` });
  if (moving) rows.push({ group: "forces", label: t("Acceleration") + " a", value: `${n(Math.hypot(sim.get(i, bi, BF.ax), sim.get(i, bi, BF.ay)))} m/s²`, note: `${t("theory")}: (F − μ·m·g) / m = ${n(Math.max(0, (F - mu * m * g) / m))} m/s²` });
  const groups: [string, string][] = [
    ["start", t("Start")],
    ["now", t("At the moment shown")],
    ["forces", t("The forces")],
  ];
  return <StudyResults rows={rows} groups={groups} graphs={t("Graphs x, v, a, Ec against t")} onGraphs={() => api.openWindow("motion", s.block.id)} />;
}

/** 1AS: the two pucks — their masses, their speeds along x, and what the collision does (they bounce, or go on together) */
function CollisionSetup({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const s = pucksOf(exp);
  if (!s) return null;
  const set = (p: Parameters<typeof setPucks>[1]) => api.setup((e) => fitOf(api)(setPucks(e, p)));
  const along = (b: Body) => b.v0 * Math.cos(rad(b.v0Angle));
  const v1 = along(s.a);
  const v2 = along(s.b);
  return (
    <>
      <Group>
        <Line label={`${t("Mass")} m₁`} note="S">
          <Field label={`${t("Mass")} m₁`} value={s.a.mass} onChange={(v) => set({ m1: v })} unit="kg" step={0.05} min={0.001} />
        </Line>
        <Line label={`${t("Speed")} v₁`} note={t("of S along x")}>
          <Field label={`${t("Speed")} v₁`} value={+v1.toPrecision(6)} onChange={(v) => set({ v1: v })} unit="m/s" step={0.1} />
        </Line>
        <Line label={`${t("Mass")} m₂`} note="S′">
          <Field label={`${t("Mass")} m₂`} value={s.b.mass} onChange={(v) => set({ m2: v })} unit="kg" step={0.05} min={0.001} />
        </Line>
        <Line label={`${t("Speed")} v₂`} note={t("of S′ along x (0: at rest)")}>
          <Field label={`${t("Speed")} v₂`} value={+v2.toPrecision(6)} onChange={(v) => set({ v2: v })} unit="m/s" step={0.1} />
        </Line>
      </Group>
      <Group>
        <div className="flex flex-col gap-1.5 px-3.5 py-2.5">
          <span className="text-[13px] tracking-[-0.01em] text-ink">{t("After the collision")}</span>
          <Segmented
            label={t("After the collision")}
            value={exp.bounce.on ? "bounce" : "stick"}
            options={[
              { value: "bounce", label: t("They bounce") },
              { value: "stick", label: t("They stick together") },
            ]}
            onChange={(v) => api.setup((e) => ({ ...e, bounce: { ...e.bounce, on: v === "bounce" } }))}
          />
        </div>
        {exp.bounce.on && (
          <Line label={t("Restitution e")} note={t("1: no energy lost")}>
            <Field label={t("Restitution e")} value={exp.bounce.e} onChange={(v) => api.setup((e) => ({ ...e, bounce: { ...e.bounce, e: v } }))} step={0.1} min={0} max={1} />
          </Line>
        )}
      </Group>
    </>
  );
}

/** 1AS: the collision: the speeds before and after, what each puck's m·v gains (equal and opposite: mutual actions) */
function CollisionResults({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const sim = api.sim;
  const s = pucksOf(exp);
  if (!sim || !s) return null;
  const ia = sim.bodyIndex(s.a.id);
  const ib = sim.bodyIndex(s.b.id);
  if (ia < 0 || ib < 0) return null;
  const n = num(exp);
  const m1 = s.a.mass;
  const m2 = s.b.mass;
  const vx = (k: number, b: number) => sim.get(k, b, BF.vx);
  let kc = -1;
  for (let k = 1; k < sim.n; k++)
    if (Math.abs(vx(k, ia) - vx(0, ia)) > 1e-6 || Math.abs(vx(k, ib) - vx(0, ib)) > 1e-6) {
      kc = k;
      break;
    }
  const i = Math.max(0, Math.min(api.frame, sim.n - 1));
  const last = sim.n - 1;
  const v1 = vx(0, ia);
  const v2 = vx(0, ib);
  const e = exp.bounce.on ? exp.bounce.e : 0;
  const th = collisionTheory(m1, m2, v1, v2, e);
  const ec = (k: number) => 0.5 * m1 * (vx(k, ia) ** 2 + sim.get(k, ia, BF.vy) ** 2) + 0.5 * m2 * (vx(k, ib) ** 2 + sim.get(k, ib, BF.vy) ** 2);
  const rows: Row[] = [];
  rows.push({ group: "now", label: "t", value: `${n(i * sim.dt)} s` });
  rows.push({ group: "now", label: "v₁", value: `${n(vx(i, ia))} m/s` });
  rows.push({ group: "now", label: "v₂", value: `${n(vx(i, ib))} m/s` });
  rows.push({ group: "before", label: "v₁", value: `${n(v1)} m/s` });
  rows.push({ group: "before", label: "v₂", value: `${n(v2)} m/s` });
  rows.push({ group: "before", label: "m₁·v₁ + m₂·v₂", value: `${n(m1 * v1 + m2 * v2)} kg·m/s` });
  rows.push({ group: "before", label: "Ec", value: `${n(ec(0))} J` });
  if (kc < 0) rows.push({ group: "after", label: t("Collision"), value: t("no"), note: t("they do not meet during the run") });
  else {
    rows.push({ group: "after", label: t("Collision at"), value: `${n(kc * sim.dt)} s` });
    rows.push({ group: "after", label: "v₁′", value: `${n(vx(last, ia))} m/s`, note: `${t("theory")}: ${n(th.u1)} m/s` });
    rows.push({ group: "after", label: "v₂′", value: `${n(vx(last, ib))} m/s`, note: `${t("theory")}: ${n(th.u2)} m/s` });
    rows.push({ group: "after", label: "m₁·v₁′ + m₂·v₂′", value: `${n(m1 * vx(last, ia) + m2 * vx(last, ib))} kg·m/s`, note: t("the same as before") });
    rows.push({ group: "after", label: "Ec′", value: `${n(ec(last))} J`, note: e >= 1 ? t("the same as before (elastic)") : `${t("lost")}: ${n(ec(0) - ec(last))} J` });
    const d1 = m1 * (vx(last, ia) - v1);
    const d2 = m2 * (vx(last, ib) - v2);
    rows.push({ group: "mutual", label: "Δ(m₁·v₁)", value: `${n(d1)} kg·m/s`, note: t("given to S by S′") });
    rows.push({ group: "mutual", label: "Δ(m₂·v₂)", value: `${n(d2)} kg·m/s`, note: t("given to S′ by S: equal and opposite") });
  }
  const groups: [string, string][] = [
    ["now", t("At the moment shown")],
    ["before", t("Before the collision")],
    ["after", t("After the collision")],
    ["mutual", t("Mutual actions")],
  ];
  return <StudyResults rows={rows} groups={groups} graphs={t("Graphs x, vₓ, a, Ec against t")} onGraphs={() => api.openWindow("motion", s.a.id)} />;
}

/** 1AS: the puck launched on the air table — its mass, its speed and direction, the interval τ */
function InertiaSetup({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const b = exp.elements.find((e): e is Body => e.kind === "body" && !e.fixed);
  if (!b) return null;
  const set = (patch: Partial<Body>) => api.setup((e) => fitOf(api)(mapEl<Body>(e, b.id, (x) => ({ ...x, ...patch }))));
  const tau = exp.display.tau;
  return (
    <Group>
      <Line label={t("Mass m")}>
        <Field label={t("Mass m")} value={b.mass} onChange={(v) => set({ mass: v })} unit="kg" step={0.05} min={0.001} />
      </Line>
      <Line label={t("Initial speed v₀")}>
        <Field label={t("Initial speed v₀")} value={b.v0} onChange={(v) => set({ v0: Math.max(0, v) })} unit="m/s" step={0.05} min={0} />
      </Line>
      <Line label={t("Direction α")} note={t("from the x axis")}>
        <Field label={t("Direction α")} value={b.v0Angle} onChange={(v) => set({ v0Angle: v })} unit="°" step={5} min={-180} max={180} />
      </Line>
      <Line label={t("Interval τ")} note={t("between two images")}>
        <Field label={t("Interval τ")} value={tau} onChange={(v) => api.display((e) => ({ ...e, display: { ...e.display, tau: v } }))} unit="s" step={0.02} min={0.01} />
      </Line>
      <Line label={t("Distance between two images")} note="d = v·τ">
        <span className="text-[13px] tabular-nums text-ink">{+(b.v0 * tau * 100).toPrecision(4)} cm</span>
      </Line>
    </Group>
  );
}

/** 1AS: the principle of inertia: no force (they cancel), equal distances in equal times in a straight line */
function InertiaResults({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const sim = api.sim;
  const b = exp.elements.find((e): e is Body => e.kind === "body" && !e.fixed);
  if (!sim || !b) return null;
  const bi = sim.bodyIndex(b.id);
  if (bi < 0) return null;
  const n = num(exp);
  const i = Math.max(0, Math.min(api.frame, sim.n - 1));
  const pos = (k: number) => ({ x: sim.get(Math.min(sim.n - 1, k), bi, BF.x), y: sim.get(Math.min(sim.n - 1, k), bi, BF.y) });
  const dist = (k1: number, k2: number) => Math.hypot(pos(k2).x - pos(k1).x, pos(k2).y - pos(k1).y);
  const tau = exp.display.tau;
  const step = Math.max(1, Math.round(tau / sim.dt));
  const count = Math.min(6, Math.floor((sim.n - 1) / step));
  const gaps = Array.from({ length: count }, (_, k) => dist(k * step, (k + 1) * step));
  const even = gaps.length > 1 && gaps.every((d) => Math.abs(d - gaps[0]) < 1e-6 * (1 + gaps[0]));
  const dirAt = (k: number) => (Math.atan2(sim.get(k, bi, BF.vy), sim.get(k, bi, BF.vx)) * 180) / Math.PI;
  const straight = Math.abs(dirAt(0) - dirAt(sim.n - 1)) < 1e-6;
  let sx = 0;
  let sy = 0;
  for (const f of sim.forcesAt(i)[bi] ?? []) {
    sx += f.x;
    sy += f.y;
  }
  const T = (sim.n - 1) * sim.dt;
  const d = dist(0, sim.n - 1);
  const rows: Row[] = [];
  rows.push({ group: "forces", label: t("Sum of the forces ΣF"), value: `${n(Math.hypot(sx, sy))} N`, note: t("the weight and the push of the air cushion cancel") });
  rows.push({ group: "now", label: "t", value: `${n(i * sim.dt)} s` });
  rows.push({ group: "now", label: "v", value: `${n(Math.hypot(sim.get(i, bi, BF.vx), sim.get(i, bi, BF.vy)))} m/s` });
  gaps.forEach((g, k) => rows.push({ group: "images", label: `${imageName(k)}${imageName(k + 1)}`, value: `${n(g * 100)} cm`, note: k === 0 ? `${t("in")} τ = ${n(tau)} s · ${t("theory")}: v₀·τ = ${n(b.v0 * tau * 100)} cm` : undefined }));
  rows.push({ group: "whole", label: t("Direction of the velocity"), value: `${n(dirAt(0))}° → ${n(dirAt(sim.n - 1))}°`, note: straight ? t("it does not turn: a straight line") : undefined });
  rows.push({ group: "whole", label: t("Speed v = d / t"), value: `${n(T > 0 ? d / T : 0)} m/s` });
  rows.push({ group: "whole", label: t("Nature of the motion"), value: even && straight ? t("uniform") : t("not uniform"), note: even && straight ? t("equal distances in equal times, in a straight line") : undefined });
  const groups: [string, string][] = [
    ["forces", t("The forces")],
    ["now", t("At the moment shown")],
    ["images", t("Equal times τ")],
    ["whole", t("Over the whole run")],
  ];
  return <StudyResults rows={rows} groups={groups} graphs={t("Graphs x, y, vx, vy against t")} onGraphs={() => api.openWindow("motion", b.id)} />;
}

/** 1AS: the puck held by a string — its mass, the radius r of the circle, its speed v */
function CircleSetup({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const s = circleOf(exp);
  if (!s) return null;
  const set = (p: Parameters<typeof setCircle>[1]) => api.setup((e) => fitOf(api)(setCircle(e, p)));
  const r = Math.hypot(s.puck.x - s.support.x, s.puck.y - s.support.y);
  return (
    <Group>
      <Line label={t("Mass m")}>
        <Field label={t("Mass m")} value={s.puck.mass} onChange={(v) => set({ mass: v })} unit="kg" step={0.05} min={0.001} />
      </Line>
      <Line label={t("Radius r")} note={t("the length of the string")}>
        <Field label={t("Radius r")} value={+(r * 100).toPrecision(4)} onChange={(v) => set({ r: v / 100 })} unit="cm" step={5} min={2} />
      </Line>
      <Line label={t("Speed v")}>
        <Field label={t("Speed v")} value={s.puck.v0} onChange={(v) => set({ v })} unit="m/s" step={0.1} min={0} />
      </Line>
      <Line label={t("Period T")} note="T = 2π·r / v">
        <span className="text-[13px] tabular-nums text-ink">{s.puck.v0 > 0 ? `${+((2 * Math.PI * r) / s.puck.v0).toPrecision(4)} s` : "—"}</span>
      </Line>
    </Group>
  );
}

/** 1AS: the circular motion: r and v constant, the velocity turning, the period, the tension towards the centre */
function CircleResults({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const sim = api.sim;
  const s = circleOf(exp);
  if (!sim || !s) return null;
  const bi = sim.bodyIndex(s.puck.id);
  if (bi < 0) return null;
  const n = num(exp);
  const i = Math.max(0, Math.min(api.frame, sim.n - 1));
  const rel = (k: number) => ({ x: sim.get(k, bi, BF.x) - s.support.x, y: sim.get(k, bi, BF.y) - s.support.y });
  const sp = (k: number) => Math.hypot(sim.get(k, bi, BF.vx), sim.get(k, bi, BF.vy));
  let rMin = Infinity;
  let rMax = 0;
  let vMin = Infinity;
  let vMax = 0;
  let turn = 0;
  let kT = -1;
  let prev = Math.atan2(rel(0).y, rel(0).x);
  for (let k = 0; k < sim.n; k++) {
    const r = Math.hypot(rel(k).x, rel(k).y);
    rMin = Math.min(rMin, r);
    rMax = Math.max(rMax, r);
    vMin = Math.min(vMin, sp(k));
    vMax = Math.max(vMax, sp(k));
    const ang = Math.atan2(rel(k).y, rel(k).x);
    let d = ang - prev;
    if (d > Math.PI) d -= 2 * Math.PI;
    if (d < -Math.PI) d += 2 * Math.PI;
    turn += d;
    prev = ang;
    if (kT < 0 && Math.abs(turn) >= 2 * Math.PI) kT = k;
  }
  const r = (rMin + rMax) / 2;
  const v = (vMin + vMax) / 2;
  const m = s.puck.mass;
  const T = size(forcesOf(sim, i, bi).get("tension"));
  const Tv = forcesOf(sim, i, bi).get("tension");
  const toCentre = !!Tv && Math.abs(Tv.x * rel(i).y - Tv.y * rel(i).x) < 1e-6 * (1 + T * r) && Tv.x * rel(i).x + Tv.y * rel(i).y < 0;
  const rows: Row[] = [];
  rows.push({ group: "now", label: "t", value: `${n(i * sim.dt)} s` });
  rows.push({ group: "now", label: t("Direction of the velocity"), value: `${n((Math.atan2(sim.get(i, bi, BF.vy), sim.get(i, bi, BF.vx)) * 180) / Math.PI)}°`, note: t("it turns, along the tangent") });
  rows.push({ group: "circle", label: t("Radius r"), value: `${n(r * 100)} cm`, note: rMax - rMin < 1e-6 ? t("the same all along: a circle") : `${n(rMin * 100)} → ${n(rMax * 100)} cm` });
  rows.push({ group: "circle", label: t("Speed v"), value: `${n(v)} m/s`, note: vMax - vMin < 1e-6 ? t("its value does not change: uniform") : `${n(vMin)} → ${n(vMax)} m/s` });
  if (kT > 0) rows.push({ group: "circle", label: t("Period T"), value: `${n(kT * sim.dt)} s`, note: `${t("theory")}: 2π·r / v = ${n((2 * Math.PI * r) / v)} s` });
  rows.push({ group: "force", label: t("Tension T"), value: `${n(T)} N`, note: `${t("theory")}: m·v² / r = ${n((m * v * v) / r)} N` });
  rows.push({ group: "force", label: t("Towards the centre"), value: toCentre ? t("yes") : t("no"), note: t("it turns the velocity, its value stays") });
  rows.push({ group: "force", label: t("Acceleration") + " a", value: `${n(Math.hypot(sim.get(i, bi, BF.ax), sim.get(i, bi, BF.ay)))} m/s²`, note: `${t("theory")}: v² / r = ${n((v * v) / r)} m/s²` });
  const groups: [string, string][] = [
    ["now", t("At the moment shown")],
    ["circle", t("The circle")],
    ["force", t("The string")],
  ];
  return <StudyResults rows={rows} groups={groups} graphs={t("Graphs x, y, v, r against t")} onGraphs={() => api.openWindow("motion", s.puck.id)} />;
}

/** 2AS: the block sliding down the incline — its mass, the angle α, where it starts (d from the foot), the frictions */
function SlideSetup({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const s = slideOf(exp);
  const st = slideState(exp);
  if (!s || !st) return null;
  const set = (p: Parameters<typeof setSlide>[1]) => api.setup((e) => fitOf(api)(setSlide(e, p)));
  const cm = (x: number) => +(x * 100).toPrecision(4);
  return (
    <>
      <Group>
        <Line label={t("Mass m")}>
          <Field label={t("Mass m")} value={s.block.mass} onChange={(v) => set({ mass: v })} unit="kg" step={0.1} min={0.01} />
        </Line>
        <Line label={t("Angle of the incline α")} note={t("from the horizontal")}>
          <Field label={t("Angle of the incline α")} value={st.angle} onChange={(v) => set({ angle: v })} unit="°" step={1} min={5} max={60} />
        </Line>
        <Line label={t("Distance to the foot d")} note={t("along the incline, from the block's centre")}>
          <Field label={t("Distance to the foot d")} value={cm(st.d)} onChange={(v) => set({ d: v / 100 })} unit="cm" step={5} min={5} max={cm(st.L)} />
        </Line>
        <Line label={t("Height h")} note="h = d·sin α">
          <span className="text-[13px] tabular-nums text-ink">{cm(st.h)} cm</span>
        </Line>
      </Group>
      <Group>
        <Line label={t("Friction μ (sliding)")} note={t("of the incline")}>
          <Field label={t("Friction μ (sliding)")} value={s.incline.mu} onChange={(v) => set({ mu: v })} step={0.05} min={0} />
        </Line>
        <Line label={t("Friction μs (at rest)")} note={t("it slides only if tan α > μs")}>
          <Field label={t("Friction μs (at rest)")} value={s.incline.muS} onChange={(v) => set({ muS: v })} step={0.05} min={0} />
        </Line>
        <Line label={t("Friction μ′ of the bench")} note={t("after the foot")}>
          <Field label={t("Friction μ′ of the bench")} value={s.bench.mu} onChange={(v) => set({ mu2: v })} step={0.05} min={0} />
        </Line>
      </Group>
    </>
  );
}

/** 2AS: the energies: Ep turned into Ec on the incline, the work of the friction (Em lost), then stopped on the bench */
function SlideResults({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const sim = api.sim;
  const s = slideOf(exp);
  const st = slideState(exp);
  const th = slideTheory(exp);
  if (!sim || !s || !st || !th) return null;
  const bi = sim.bodyIndex(s.block.id);
  if (bi < 0) return null;
  const n = num(exp);
  const fr = axesFrame(exp);
  const q = (k: number, w: Quantity) => quantity(sim, exp, fr, k, bi, w);
  const i = Math.max(0, Math.min(api.frame, sim.n - 1));
  const g = exp.g;
  const m = s.block.mass;
  const al = rad(st.angle);
  // the last moment on the incline (its contact), and the stop on the bench
  const onIncline = (k: number) => sim.surfaceOf(k, bi)?.id === s.incline.id;
  let k1 = -1;
  for (let k = 1; k < sim.n; k++)
    if (onIncline(k - 1) && !onIncline(k)) {
      k1 = k - 1;
      break;
    }
  let kS = -1;
  if (k1 > 0)
    for (let k = k1 + 1; k < sim.n; k++)
      if (q(k, "v") < 1e-6) {
        kS = k;
        break;
      }
  const rows: Row[] = [];
  rows.push({ group: "start", label: t("Does it slide?"), value: th.slides ? t("yes") : t("no"), note: `tan α = ${n(Math.tan(al))} ${Math.tan(al) > s.incline.muS ? ">" : "≤"} μs = ${n(s.incline.muS)}` });
  rows.push({ group: "start", label: "Ep", value: `${n(q(0, "Ep"))} J`, note: t("Ep = 0 on the bench") });
  rows.push({ group: "now", label: "t", value: `${n(i * sim.dt)} s` });
  rows.push({ group: "now", label: "Ec", value: `${n(q(i, "Ec"))} J` });
  rows.push({ group: "now", label: "Ep", value: `${n(q(i, "Ep"))} J` });
  rows.push({ group: "now", label: "Em = Ec + Ep", value: `${n(q(i, "Em"))} J` });
  if (k1 > 0) {
    const vB = q(k1, "v");
    const lostEp = q(0, "Ep") - q(k1, "Ep");
    const W = q(k1, "Em") - q(0, "Em");
    rows.push({ group: "incline", label: t("Speed at the foot") + " v_B", value: `${n(vB)} m/s`, note: `${t("theory")}: √(2g·d·(sin α − μ·cos α)) = ${n(th.vB)} m/s` });
    rows.push({ group: "incline", label: t("Ep lost"), value: `${n(lostEp)} J`, note: `${t("theory")}: m·g·h = ${n(m * g * st.h)} J` });
    rows.push({ group: "incline", label: t("Ec gained"), value: `${n(q(k1, "Ec") - q(0, "Ec"))} J`, note: `${t("theory")}: m·g·h + W(f) = ${n(0.5 * m * th.vB * th.vB)} J` });
    rows.push({ group: "incline", label: t("Work of the friction W(f)"), value: `${n(W)} J`, note: `${t("theory")}: −μ·m·g·cos α·d = ${n(-s.incline.mu * m * g * Math.cos(al) * st.d)} J · ΔEm = W(f)` });
  }
  if (kS > 0) {
    rows.push({ group: "bench", label: t("Distance on the bench"), value: `${n(sim.get(kS, bi, BF.x) - sim.get(k1 + 1, bi, BF.x))} m`, note: `${t("theory")}: v_B² / (2μ′·g) = ${n(th.d2)} m` });
    rows.push({ group: "bench", label: t("It stops at"), value: `${n(kS * sim.dt)} s` });
    rows.push({ group: "bench", label: t("Em lost in all"), value: `${n(q(0, "Em") - q(kS, "Em"))} J`, note: t("all the energy it had: turned into heat by the friction") });
  }
  const groups: [string, string][] = [
    ["start", t("Start")],
    ["now", t("At the moment shown")],
    ["incline", t("Down the incline")],
    ["bench", t("On the bench")],
  ];
  return <StudyResults rows={rows} groups={groups} graphs={t("Graphs v, Ec, Ep, Em against t")} onGraphs={() => api.openWindow("motion", s.block.id)} />;
}

/** 2AS: the horizontal spring — the block's mass, the stiffness k, how far it is pulled (x₀), the friction of the table */
function SpringSetup({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const s = springOf(exp);
  const st = springState(exp);
  if (!s || !st) return null;
  const set = (p: Parameters<typeof setSpringBlock>[1]) => api.setup((e) => fitOf(api)(setSpringBlock(e, p)));
  const T0 = 2 * Math.PI * Math.sqrt(s.block.mass / s.spring.k);
  return (
    <>
      <Group>
        <Line label={t("Mass m")}>
          <Field label={t("Mass m")} value={s.block.mass} onChange={(v) => set({ mass: v })} unit="kg" step={0.05} min={0.001} />
        </Line>
        <Line label={t("Stiffness k")}>
          <Field label={t("Stiffness k")} value={s.spring.k} onChange={(v) => set({ k: v })} unit="N/m" step={1} min={0.1} />
        </Line>
        <Line label={t("Pulled by x₀")} note={t("from the rest position, then let go")}>
          <Field label={t("Pulled by x₀")} value={+(st.x0 * 100).toPrecision(4)} onChange={(v) => set({ x0: v / 100 })} unit="cm" step={1} />
        </Line>
        <Line label={t("Friction μ (sliding)")} note={t("0: no friction")}>
          <Field label={t("Friction μ (sliding)")} value={s.table.mu} onChange={(v) => set({ mu: v })} step={0.01} min={0} />
        </Line>
      </Group>
      <Group>
        <Line label={t("Natural period T₀")} note="T₀ = 2π·√(m / k)">
          <span className="text-[13px] tabular-nums text-ink">{+T0.toPrecision(4)} s</span>
        </Line>
        <Line label="Em" note="½·k·x₀²">
          <span className="text-[13px] tabular-nums text-ink">{+(0.5 * s.spring.k * st.x0 * st.x0).toPrecision(4)} J</span>
        </Line>
      </Group>
    </>
  );
}

/** 2AS: the exchange of Ec and the elastic Ep, Em kept (no friction); the period, the amplitude, the largest speed */
function SpringResults({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const sim = api.sim;
  const s = springOf(exp);
  const st = springState(exp);
  if (!sim || !s || !st) return null;
  const bi = sim.bodyIndex(s.block.id);
  if (bi < 0) return null;
  const n = num(exp);
  const fr = axesFrame(exp);
  const q = (k: number, w: Quantity) => quantity(sim, exp, fr, k, bi, w);
  const i = Math.max(0, Math.min(api.frame, sim.n - 1));
  const m = s.block.mass;
  const k0 = s.spring.k;
  const x0 = st.x0;
  // the moments it goes through O the same way as at the first time: the period between them
  const ups: number[] = [];
  let xMax = 0;
  let vMax = 0;
  let emMin = Infinity;
  let emMax = -Infinity;
  for (let k = 1; k < sim.n; k++) {
    const a = q(k - 1, "x");
    const b = q(k, "x");
    if (a * b <= 0 && a !== b && Math.sign(b - a) === -Math.sign(x0 || 1)) ups.push(k - 1 + a / (a - b));
    xMax = Math.max(xMax, Math.abs(b));
    vMax = Math.max(vMax, q(k, "v"));
    emMin = Math.min(emMin, q(k, "Em"));
    emMax = Math.max(emMax, q(k, "Em"));
  }
  const T0 = 2 * Math.PI * Math.sqrt(m / k0);
  const rows: Row[] = [];
  rows.push({ group: "now", label: "t", value: `${n(i * sim.dt)} s` });
  rows.push({ group: "now", label: "x", value: `${n(q(i, "x") * 100)} cm` });
  rows.push({ group: "now", label: "Ec", value: `${n(q(i, "Ec"))} J` });
  rows.push({ group: "now", label: "Ep", value: `${n(q(i, "Ep"))} J`, note: "½·k·x²" });
  rows.push({ group: "now", label: "Em = Ec + Ep", value: `${n(q(i, "Em"))} J` });
  if (ups.length >= 2) rows.push({ group: "osc", label: t("Period T"), value: `${n(((ups[ups.length - 1] - ups[0]) / (ups.length - 1)) * sim.dt)} s`, note: `${t("theory")}: T₀ = 2π·√(m / k) = ${n(T0)} s` });
  rows.push({ group: "osc", label: t("Amplitude Xm"), value: `${n(xMax * 100)} cm`, note: `${t("theory")}: |x₀| = ${n(Math.abs(x0) * 100)} cm` });
  rows.push({ group: "osc", label: t("Largest speed"), value: `${n(vMax)} m/s`, note: `${t("theory")}: |x₀|·√(k / m) = ${n(Math.abs(x0) * Math.sqrt(k0 / m))} m/s` });
  rows.push({ group: "energy", label: t("Em at the start"), value: `${n(q(0, "Em"))} J`, note: `½·k·x₀² = ${n(0.5 * k0 * x0 * x0)} J` });
  rows.push({ group: "energy", label: t("Em at the end"), value: `${n(q(sim.n - 1, "Em"))} J` });
  const kept = emMax - emMin < 1e-3 * (1e-12 + Math.abs(emMax));
  rows.push({ group: "energy", label: t("Em kept"), value: kept ? t("yes") : t("no"), note: kept ? t("Ec and Ep exchange, their sum stays") : t("the friction turns part of it into heat") });
  const groups: [string, string][] = [
    ["now", t("At the moment shown")],
    ["osc", t("The oscillations")],
    ["energy", t("The energy")],
  ];
  return <StudyResults rows={rows} groups={groups} graphs={t("Graphs x, Ec, Ep, Em against t")} onGraphs={() => api.openWindow("motion", s.block.id)} />;
}

// ---------- the experiments drawn from the exams ----------

const km = (x: number) => +(x / 1000).toPrecision(5);
const moving = (exp: Experiment) => exp.elements.filter((e): e is Body => e.kind === "body" && !e.fixed);
const planetIn = (exp: Experiment) => exp.elements.find((e): e is Extract<Element, { kind: "planet" }> => e.kind === "planet") ?? null;
/** the time a body takes to turn once around O (its angle unwrapped), or −1 */
function turnTime(sim: Sim, bi: number, o: { x: number; y: number }): number {
  let prev = Math.atan2(sim.get(0, bi, BF.y) - o.y, sim.get(0, bi, BF.x) - o.x);
  let turn = 0;
  for (let k = 1; k < sim.n; k++) {
    const a = Math.atan2(sim.get(k, bi, BF.y) - o.y, sim.get(k, bi, BF.x) - o.x);
    let d = a - prev;
    if (d > Math.PI) d -= 2 * Math.PI;
    if (d < -Math.PI) d += 2 * Math.PI;
    const before = turn;
    turn += d;
    prev = a;
    if (Math.abs(turn) >= 2 * Math.PI) return (k - 1 + (2 * Math.PI - Math.abs(before)) / Math.abs(d)) * sim.dt;
  }
  return -1;
}
const sci = (x: number) => {
  if (!Number.isFinite(x) || x === 0) return "0";
  const e = Math.floor(Math.log10(Math.abs(x)));
  return `${(x / 10 ** e).toFixed(3)}×10${String(e).replace("-", "⁻").replace(/\d/g, (d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[+d])}`;
};

/** a time written in the unit that suits it: min, h, or days (a planet's year) */
const span = (sec: number, n: (x: number) => string = (x) => String(+x.toPrecision(4))) => (sec < 2 * 3600 ? `${n(sec / 60)} min` : sec < 72 * 3600 ? `${n(sec / 3600)} h` : `${n(sec / 86400)} d`);
/** the central bodies offered: the Earth and Mars with their satellites, the Sun with its planets, Saturn with its moons */
const centralOptions = (t: (s: string) => string) => [
  { value: "earth" as const, label: t("Earth") },
  { value: "mars" as const, label: t("Mars") },
  { value: "sun" as const, label: t("Sun") },
  { value: "saturn" as const, label: t("Saturn") },
];

/** Kepler: the planet, the altitude of each satellite (a circular orbit each) */
function KeplerSetup({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const st = keplerState(exp);
  const pl = planetIn(exp);
  if (!st || !pl) return null;
  const set = (p: Parameters<typeof setKepler>[1]) => api.setup((e) => fitOf(api)(setKepler(e, p)));
  const sats = moving(exp);
  return (
    <>
      <Group>
        <div className="flex flex-col gap-1.5 px-3.5 py-2.5">
          <span className="text-[13px] tracking-[-0.01em] text-ink">{t("Planet")}</span>
          <Segmented
            label={t("Planet")}
            value={st.planet}
            options={centralOptions(t)}
            onChange={(v) => set({ planet: v })}
          />
        </div>
        <Line label={t("Mass of the planet M")} note={`R = ${km(pl.r)} km`}>
          <span className="text-[13px] tabular-nums text-ink">{sci(pl.M)} kg</span>
        </Line>
      </Group>
      <Group>
        {sats.map((b, k) => (
          <Line key={b.id} label={`${b.label} · ${t("altitude h")}`} note={`T = ${span(orbitPeriod(pl.M, pl.r + st.heights[k]))}`}>
            <Field label={`${b.label} · ${t("altitude h")}`} value={km(st.heights[k])} onChange={(v) => set({ heights: st.heights.map((h, j) => (j === k ? v * 1000 : h)) })} unit="km" step={100} min={50} />
          </Line>
        ))}
      </Group>
    </>
  );
}

/** Kepler: each satellite's period measured, T²/r³ the same for all of them, the planet's mass from it */
function KeplerResults({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const sim = api.sim;
  const pl = planetIn(exp);
  if (!sim || !pl) return null;
  const n = num(exp);
  const GM = G_CONST * pl.M;
  const rows: Row[] = [];
  const ks: number[] = [];
  for (const b of moving(exp)) {
    const bi = sim.bodyIndex(b.id);
    if (bi < 0) continue;
    const r = Math.hypot(b.x - pl.x, b.y - pl.y);
    const T = turnTime(sim, bi, pl);
    const v = Math.hypot(sim.get(0, bi, BF.vx), sim.get(0, bi, BF.vy));
    rows.push({ group: "sats", label: `${b.label}: r`, value: `${n(km(r))} km`, note: `v = ${n(v / 1000)} km/s · √(G·M / r) = ${n(Math.sqrt(GM / r) / 1000)} km/s` });
    if (T > 0) {
      const k = (T * T) / (r * r * r);
      ks.push(k);
      rows.push({ group: "sats", label: `${b.label}: T`, value: span(T, n), note: `T²/r³ = ${sci(k)} s²/m³` });
    } else rows.push({ group: "sats", label: `${b.label}: T`, value: "—", note: t("one turn is longer than the run") });
  }
  if (ks.length) {
    const mean = ks.reduce((a, b) => a + b, 0) / ks.length;
    const spread = Math.max(...ks) / Math.min(...ks) - 1;
    rows.push({ group: "law", label: t("T²/r³ (the same for all)"), value: `${sci(mean)} s²/m³`, note: `${t("theory")}: 4π² / (G·M) = ${sci((4 * Math.PI * Math.PI) / GM)} · ${t("spread")} ${n(spread * 100)} %` });
    rows.push({ group: "law", label: t("Mass of the planet M"), value: `${sci((4 * Math.PI * Math.PI) / (G_CONST * mean))} kg`, note: `M = 4π² / (G·T²/r³) · ${t("real")}: ${sci(pl.M)} kg` });
  }
  const groups: [string, string][] = [
    ["sats", t("The satellites")],
    ["law", t("Kepler's third law")],
  ];
  const first = moving(exp)[0];
  return <StudyResults rows={rows} groups={groups} graphs={t("Graphs x, y, v, r against t")} onGraphs={() => first && api.openWindow("motion", first.id)} />;
}

/** The ellipse: the altitudes of its perigee and apogee (the speed at the perigee follows), the satellite's mass */
function EllipseSetup({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const st = ellipseState(exp);
  const b = moving(exp)[0];
  if (!st || !b) return null;
  const set = (p: Parameters<typeof setEllipse>[1]) => api.setup((e) => fitOf(api)(setEllipse(e, p)));
  return (
    <>
      <Group>
        <div className="flex flex-col gap-1.5 px-3.5 py-2.5">
          <span className="text-[13px] tracking-[-0.01em] text-ink">{t("Central body")}</span>
          <Segmented label={t("Central body")} value={st.planet} options={centralOptions(t)} onChange={(v) => set({ planet: v })} />
        </div>
      </Group>
      <Group>
        <Line label={t("Mass m")}>
          <Field label={t("Mass m")} value={b.mass} onChange={(v) => set({ mass: v })} unit="kg" step={10} min={1} />
        </Line>
        <Line label={t("Perigee altitude")} note={t("nearest to the Earth")}>
          <Field label={t("Perigee altitude")} value={km(st.hP)} onChange={(v) => set({ hP: v * 1000 })} unit="km" step={100} min={100} />
        </Line>
        <Line label={t("Apogee altitude")} note={t("farthest from the Earth")}>
          <Field label={t("Apogee altitude")} value={km(st.hA)} onChange={(v) => set({ hA: v * 1000 })} unit="km" step={500} min={100} />
        </Line>
      </Group>
      <Group>
        <Line label={t("Speed at the perigee")} note="v_P">
          <span className="text-[13px] tabular-nums text-ink">{+(st.vP / 1000).toPrecision(4)} km/s</span>
        </Line>
        <Line label={t("Half major axis a")} note="a = (r_P + r_A) / 2">
          <span className="text-[13px] tabular-nums text-ink">{km(st.a)} km</span>
        </Line>
        <Line label={t("Period T")} note="2π·√(a³ / (G·M))">
          <span className="text-[13px] tabular-nums text-ink">{+(st.T / 60).toPrecision(4)} min</span>
        </Line>
      </Group>
    </>
  );
}

/** the area swept by the radius from O between two frames (a fan of small triangles) */
function sweptArea(sim: Sim, bi: number, o: { x: number; y: number }, k1: number, k2: number): number {
  let A = 0;
  for (let k = Math.max(0, k1); k < Math.min(sim.n - 1, k2); k++) {
    const x1 = sim.get(k, bi, BF.x) - o.x;
    const y1 = sim.get(k, bi, BF.y) - o.y;
    const x2 = sim.get(k + 1, bi, BF.x) - o.x;
    const y2 = sim.get(k + 1, bi, BF.y) - o.y;
    A += Math.abs(x1 * y2 - x2 * y1) / 2;
  }
  return A;
}
/** where a body is nearest to O and farthest from it during the run */
export function apsides(sim: Sim, bi: number, o: { x: number; y: number }): { kP: number; kA: number } {
  let kP = 0;
  let kA = 0;
  let rMin = Infinity;
  let rMax = -Infinity;
  for (let k = 0; k < sim.n; k++) {
    const r = Math.hypot(sim.get(k, bi, BF.x) - o.x, sim.get(k, bi, BF.y) - o.y);
    if (r < rMin) {
      rMin = r;
      kP = k;
    }
    if (r > rMax) {
      rMax = r;
      kA = k;
    }
  }
  return { kP, kA };
}

/** Kepler's laws on the ellipse: perigee and apogee, faster near the Earth (r·v the same), equal areas in equal times, T²/a³ */
function EllipseResults({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const sim = api.sim;
  const pl = planetIn(exp);
  const b = moving(exp)[0];
  if (!sim || !pl || !b) return null;
  const bi = sim.bodyIndex(b.id);
  if (bi < 0) return null;
  const n = num(exp);
  const GM = G_CONST * pl.M;
  const r = (k: number) => Math.hypot(sim.get(k, bi, BF.x) - pl.x, sim.get(k, bi, BF.y) - pl.y);
  const v = (k: number) => Math.hypot(sim.get(k, bi, BF.vx), sim.get(k, bi, BF.vy));
  const { kP, kA } = apsides(sim, bi, pl);
  const rP = r(kP);
  const rA = r(kA);
  const a = (rP + rA) / 2;
  const T = turnTime(sim, bi, pl);
  const step = Math.max(1, Math.round(exp.display.tau / sim.dt));
  // from the perigee and from the apogee, during the same time τ
  const A1 = sweptArea(sim, bi, pl, kP, kP + step);
  const A2 = sweptArea(sim, bi, pl, kA, kA + step);
  const i = Math.max(0, Math.min(api.frame, sim.n - 1));
  const rows: Row[] = [];
  rows.push({ group: "now", label: "t", value: span(i * sim.dt, n) });
  rows.push({ group: "now", label: "r", value: `${n(km(r(i)))} km`, note: `h = ${n(km(r(i) - pl.r))} km` });
  rows.push({ group: "now", label: "v", value: `${n(v(i) / 1000)} km/s` });
  rows.push({ group: "first", label: t("Perigee P") + " r_P", value: `${n(km(rP))} km`, note: `v_P = ${n(v(kP) / 1000)} km/s (${t("the fastest")})` });
  rows.push({ group: "first", label: t("Apogee A") + " r_A", value: `${n(km(rA))} km`, note: `v_A = ${n(v(kA) / 1000)} km/s (${t("the slowest")})` });
  rows.push({ group: "first", label: t("The orbit"), value: t("an ellipse"), note: `${t("O (the Earth) at one of its foci")} · e = ${n((rA - rP) / (rA + rP))}` });
  rows.push({ group: "second", label: "r_P·v_P", value: `${sci(rP * v(kP))} m²/s`, note: `r_A·v_A = ${sci(rA * v(kA))} m²/s` });
  rows.push({ group: "second", label: `${t("Area swept in τ")} ${t("at P")}`, value: `${sci(A1 / 1e6)} km²`, note: `τ = ${span(exp.display.tau, n)}` });
  rows.push({ group: "second", label: `${t("Area swept in τ")} ${t("at A")}`, value: `${sci(A2 / 1e6)} km²`, note: `${t("equal areas in equal times")} (${n(Math.abs(A1 / A2 - 1) * 100)} %)` });
  rows.push({ group: "third", label: t("Half major axis a"), value: `${n(km(a))} km`, note: "a = (r_P + r_A) / 2" });
  if (T > 0) {
    rows.push({ group: "third", label: t("Period T"), value: span(T, n), note: `${t("theory")}: 2π·√(a³ / (G·M)) = ${span(2 * Math.PI * Math.sqrt((a * a * a) / GM), n)}` });
    rows.push({ group: "third", label: "T²/a³", value: `${sci((T * T) / (a * a * a))} s²/m³`, note: `4π² / (G·M) = ${sci((4 * Math.PI * Math.PI) / GM)}` });
  }
  const groups: [string, string][] = [
    ["now", t("At the moment shown")],
    ["first", t("Kepler's first law")],
    ["second", t("Kepler's second law")],
    ["third", t("Kepler's third law")],
  ];
  return <StudyResults rows={rows} groups={groups} graphs={t("Graphs r, v, x, y against t")} onGraphs={() => api.openWindow("motion", b.id)} />;
}

/** The parachutist: the height of the jump, when the parachute opens, its friction k, the mass */
function ParachuteSetup({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const st = parachuteState(exp);
  const b = moving(exp)[0];
  if (!st || !b) return null;
  const set = (p: Parameters<typeof setParachute>[1]) => api.setup((e) => fitOf(api)(setParachute(e, p)));
  const g = exp.g;
  const lin = exp.air.model === "linear";
  return (
    <>
      <Group>
        <Line label={t("Mass m")} note={t("with the equipment")}>
          <Field label={t("Mass m")} value={b.mass} onChange={(v) => set({ mass: v })} unit="kg" step={5} min={1} />
        </Line>
        <Line label={t("Height h")} note={t("of the jump above the ground")}>
          <Field label={t("Height h")} value={st.h} onChange={(v) => set({ h: v })} unit="m" step={50} min={5} />
        </Line>
        <Line label={t("The parachute opens at t₁")} note={`v = g·t₁ = ${+(g * st.t1).toPrecision(3)} m/s`}>
          <Field label={t("The parachute opens at t₁")} value={st.t1} onChange={(v) => set({ t1: v })} unit="s" step={0.5} min={0} />
        </Line>
      </Group>
      <Group>
        <div className="px-3.5 py-2">
          <Segmented
            label={t("Model")}
            value={exp.air.model}
            options={[
              { value: "linear", label: "f = k·v" },
              { value: "quadratic", label: "f = k·v²" },
            ]}
            onChange={(v) => set({ model: v })}
          />
        </div>
        <Line label={t("Friction of the parachute k")}>
          <Field label={t("Friction of the parachute k")} value={st.k} onChange={(v) => set({ k: v })} unit={lin ? "kg/s" : "kg/m"} step={lin ? 10 : 1} min={0.01} />
        </Line>
        <Line label={t("Limit speed") + " v_lim"} note={lin ? "m·g / k" : "√(m·g / k)"}>
          <span className="text-[13px] tabular-nums text-ink">{+(lin ? (b.mass * g) / st.k : Math.sqrt((b.mass * g) / st.k)).toPrecision(4)} m/s</span>
        </Line>
      </Group>
    </>
  );
}

/** The two phases of the jump: the free fall (v = g·t), the parachute (a sharp slowing down, then v_lim), the landing */
function ParachuteResults({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const sim = api.sim;
  const st = parachuteState(exp);
  const b = moving(exp)[0];
  if (!sim || !st || !b) return null;
  const bi = sim.bodyIndex(b.id);
  if (bi < 0) return null;
  const n = num(exp);
  const g = exp.g;
  const m = b.mass;
  const lin = exp.air.model === "linear";
  const sp = (k: number) => Math.hypot(sim.get(k, bi, BF.vx), sim.get(k, bi, BF.vy));
  const y0 = sim.get(0, bi, BF.y);
  const k1 = Math.min(sim.n - 1, sim.frameIndex(st.t1));
  const I = sim.impact && sim.impact.body === bi ? sim.impact : null;
  const opened = !I || I.t > st.t1;
  const v1 = sp(k1);
  const vlim = limitSpeed(exp, b);
  const i = Math.max(0, Math.min(api.frame, sim.n - 1));
  const rows: Row[] = [];
  rows.push({ group: "now", label: "t", value: `${n(i * sim.dt)} s` });
  rows.push({ group: "now", label: "y", value: `${n(sim.get(i, bi, BF.y) - y0)} m` });
  rows.push({ group: "now", label: "v", value: `${n(sp(i))} m/s`, note: `= ${n(sp(i) * 3.6)} km/h` });
  if (opened) {
    rows.push({ group: "free", label: t("Speed when it opens") + " v₁", value: `${n(v1)} m/s`, note: `${t("theory")}: g·t₁ = ${n(g * st.t1)} m/s` });
    rows.push({ group: "free", label: t("Distance fallen"), value: `${n(y0 - sim.get(k1, bi, BF.y))} m`, note: `${t("theory")}: ½·g·t₁² = ${n(0.5 * g * st.t1 * st.t1)} m` });
    const kk = Math.min(sim.n - 1, k1 + 2);
    const aTh = lin ? (st.k * v1) / m - g : (st.k * v1 * v1) / m - g;
    rows.push({ group: "open", label: t("Slowing down when it opens"), value: `${n(sim.get(kk, bi, BF.ay))} m/s²`, note: `${t("theory")}: ${lin ? "k·v₁ / m − g" : "k·v₁² / m − g"} = ${n(aTh)} m/s² (${t("upwards")})` });
    if (vlim !== null) rows.push({ group: "open", label: t("Limit speed") + " v_lim", value: `${n(I ? Math.hypot(I.vx, I.vy) : sp(sim.n - 1))} m/s`, note: `${t("theory")}: ${lin ? "m·g / k" : "√(m·g / k)"} = ${n(vlim)} m/s` });
  } else rows.push({ group: "free", label: t("The parachute opens"), value: t("too late"), note: t("it reaches the ground first") });
  if (I) {
    rows.push({ group: "land", label: t("Lands at"), value: `${n(I.t)} s` });
    rows.push({ group: "land", label: t("Speed at the landing"), value: `${n(Math.hypot(I.vx, I.vy))} m/s`, note: `= ${n(Math.hypot(I.vx, I.vy) * 3.6)} km/h` });
  }
  const groups: [string, string][] = [
    ["now", t("At the moment shown")],
    ["free", t("Free fall")],
    ["open", t("The parachute open")],
    ["land", t("Landing")],
  ];
  return <StudyResults rows={rows} groups={groups} graphs={t("Graphs y, v, a, Ec against t")} onGraphs={() => api.openWindow("motion", b.id)} />;
}

/** The balloon: its mass, its volume, the density of the air, its friction (f = k·v²) */
function BalloonSetup({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const st = balloonState(exp);
  if (!st) return null;
  const set = (p: Parameters<typeof setBalloon>[1]) => api.setup((e) => fitOf(api)(setBalloon(e, p)));
  const g = exp.g;
  const P = st.mass * g;
  const Pi = st.rho * st.V * g;
  return (
    <>
      <Group>
        <Line label={t("Mass m")} note={t("envelope, gas and instruments")}>
          <Field label={t("Mass m")} value={st.mass} onChange={(v) => set({ mass: v })} unit="kg" step={0.1} min={0.01} />
        </Line>
        <Line label={t("Volume V")}>
          <Field label={t("Volume V")} value={+st.V.toPrecision(5)} onChange={(v) => set({ V: v })} unit="m³" step={0.5} min={0.01} />
        </Line>
        <Line label={t("Air density ρ")}>
          <Field label={t("Air density ρ")} value={st.rho} onChange={(v) => set({ rho: v })} unit="kg/m³" step={0.01} min={0} />
        </Line>
        <Line label={t("Coefficient k")} note="f = k·v²">
          <Field label={t("Coefficient k")} value={st.k} onChange={(v) => set({ k: v })} unit="kg/m" step={0.1} min={0} />
        </Line>
      </Group>
      <Group>
        <Line label={t("Weight P = m·g")}>
          <span className="text-[13px] tabular-nums text-ink">{+P.toPrecision(4)} N</span>
        </Line>
        <Line label={`${t("Archimedes' thrust")} Π`} note={`Π = ρ·V·g · ${Pi > P ? `Π > P: ${t("it rises")}` : `Π ≤ P: ${t("it stays down")}`}`}>
          <span className="text-[13px] tabular-nums text-ink">{+Pi.toPrecision(4)} N</span>
        </Line>
      </Group>
    </>
  );
}

/** The balloon going up: a₀ = (Π − P) / m, then v_lim = √((Π − P) / k) */
function BalloonResults({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const sim = api.sim;
  const st = balloonState(exp);
  const b = moving(exp)[0];
  if (!sim || !st || !b) return null;
  const bi = sim.bodyIndex(b.id);
  if (bi < 0) return null;
  const n = num(exp);
  const g = exp.g;
  const P = st.mass * g;
  const Pi = st.rho * st.V * g;
  const y0 = sim.get(0, bi, BF.y);
  const i = Math.max(0, Math.min(api.frame, sim.n - 1));
  const rows: Row[] = [];
  rows.push({ group: "start", label: t("Does it rise?"), value: Pi > P ? t("yes") : t("no"), note: `Π = ${n(Pi)} N ${Pi > P ? ">" : "≤"} P = ${n(P)} N` });
  rows.push({ group: "now", label: "t", value: `${n(i * sim.dt)} s` });
  rows.push({ group: "now", label: t("Height"), value: `${n(sim.get(i, bi, BF.y) - y0)} m` });
  rows.push({ group: "now", label: "v", value: `${n(Math.abs(sim.get(i, bi, BF.vy)))} m/s` });
  if (Pi > P) {
    rows.push({ group: "rise", label: t("Acceleration at the start") + " a_0", value: `${n(sim.get(1, bi, BF.ay))} m/s²`, note: `${t("theory")}: (Π − P) / m = ${n((Pi - P) / st.mass)} m/s²` });
    if (st.k > 0) rows.push({ group: "rise", label: t("Limit speed") + " v_lim", value: `${n(Math.abs(sim.get(sim.n - 1, bi, BF.vy)))} m/s`, note: `${t("theory")}: √((Π − P) / k) = ${n(Math.sqrt((Pi - P) / st.k))} m/s` });
  }
  const groups: [string, string][] = [
    ["start", t("Start")],
    ["now", t("At the moment shown")],
    ["rise", t("Going up")],
  ];
  return <StudyResults rows={rows} groups={groups} graphs={t("Graphs y, v, a, Ec against t")} onGraphs={() => api.openWindow("motion", b.id)} />;
}

/** The crane: the load's mass, how it speeds up (a for t₁), the steady time t₂, the slowing down time t₃ */
function CraneSetup({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const s = craneOf(exp);
  const st = craneState(exp);
  if (!s || !st) return null;
  const set = (p: Parameters<typeof setCrane>[1]) => api.setup((e) => fitOf(api)(setCrane(e, p)));
  const v = st.a * st.t1;
  return (
    <>
      <Group>
        <Line label={t("Mass of the load m")}>
          <Field label={t("Mass of the load m")} value={s.load.mass} onChange={(x) => set({ mass: x })} unit="kg" step={50} min={1} />
        </Line>
        <Line label={t("Acceleration") + " a"} note={t("while it speeds up")}>
          <Field label={t("Acceleration") + " a"} value={+st.a.toPrecision(4)} onChange={(x) => set({ a: x })} unit="m/s²" step={0.1} min={0.01} />
        </Line>
        <Line label={t("Speeding up t₁")}>
          <Field label={t("Speeding up t₁")} value={+st.t1.toPrecision(4)} onChange={(x) => set({ t1: x })} unit="s" step={0.5} min={0.1} />
        </Line>
        <Line label={t("Steady speed t₂")} note={`v = a·t₁ = ${+v.toPrecision(3)} m/s`}>
          <Field label={t("Steady speed t₂")} value={+st.t2.toPrecision(4)} onChange={(x) => set({ t2: x })} unit="s" step={0.5} min={0} />
        </Line>
        <Line label={t("Slowing down t₃")} note={`a′ = v / t₃ = ${+(v / st.t3).toPrecision(3)} m/s²`}>
          <Field label={t("Slowing down t₃")} value={+st.t3.toPrecision(4)} onChange={(x) => set({ t3: x })} unit="s" step={0.5} min={0.1} />
        </Line>
      </Group>
    </>
  );
}

/** The crane: the pull of the cable in each phase against Newton's second law, the height reached */
function CraneResults({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const sim = api.sim;
  const s = craneOf(exp);
  const st = craneState(exp);
  if (!sim || !s || !st) return null;
  const bi = sim.bodyIndex(s.load.id);
  if (bi < 0) return null;
  const n = num(exp);
  const g = exp.g;
  const m = s.load.mass;
  const v = st.a * st.t1;
  const a3 = v / st.t3;
  const ends = [0, st.t1, st.t1 + st.t2, st.t1 + st.t2 + st.t3];
  const y0 = sim.get(0, bi, BF.y);
  const pull = (k: number) => size(forcesOf(sim, k, bi).get("applied"));
  const phases: [string, number, string, number, string][] = [
    [t("Speeding up"), st.a, "m·(g + a)", m * (g + st.a), t("uniformly accelerated")],
    [t("Steady speed"), 0, "m·g", m * g, t("uniform")],
    [t("Slowing down"), -a3, "m·(g − a′)", m * (g - a3), t("uniformly slowed down")],
  ];
  const i = Math.max(0, Math.min(api.frame, sim.n - 1));
  const rows: Row[] = [];
  rows.push({ group: "now", label: "t", value: `${n(i * sim.dt)} s` });
  rows.push({ group: "now", label: t("Height"), value: `${n(sim.get(i, bi, BF.y) - y0)} m` });
  rows.push({ group: "now", label: "v", value: `${n(sim.get(i, bi, BF.vy))} m/s` });
  rows.push({ group: "now", label: t("Tension T"), value: `${n(pull(i))} N` });
  phases.forEach(([name, aTh, f, TTh, nature], p) => {
    if (ends[p + 1] - ends[p] <= 0) return;
    const k = Math.min(sim.n - 1, sim.frameIndex((ends[p] + ends[p + 1]) / 2));
    rows.push({ group: "phases", label: `${name}: a`, value: `${n(sim.get(k, bi, BF.ay))} m/s²`, note: `${t("theory")}: ${n(aTh)} m/s² · ${nature}` });
    rows.push({ group: "phases", label: `${name}: T`, value: `${n(pull(k))} N`, note: `${t("theory")}: ${f} = ${n(TTh)} N` });
  });
  const kEnd = Math.min(sim.n - 1, sim.frameIndex(ends[3]));
  rows.push({ group: "end", label: t("Height reached"), value: `${n(sim.get(kEnd, bi, BF.y) - y0)} m`, note: `${t("theory")}: ½·a·t₁² + v·t₂ + ½·v·t₃ = ${n(0.5 * st.a * st.t1 * st.t1 + v * st.t2 + 0.5 * v * st.t3)} m` });
  const groups: [string, string][] = [
    ["now", t("At the moment shown")],
    ["phases", t("The three phases")],
    ["end", t("At the end")],
  ];
  return <StudyResults rows={rows} groups={groups} graphs={t("Graphs y, v, a, Ec against t")} onGraphs={() => api.openWindow("motion", s.load.id)} />;
}

/** The balls: the same speed v₀, each its angle α */
function AnglesSetup({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const balls = moving(exp);
  if (!balls.length) return null;
  const set = (p: Parameters<typeof setAngles>[1]) => api.setup((e) => fitOf(api)(setAngles(e, p)));
  return (
    <>
      <Group>
        <Line label={t("Initial speed v₀")} note={t("the same for all")}>
          <Field label={t("Initial speed v₀")} value={balls[0].v0} onChange={(v) => set({ v0: v })} unit="m/s" step={1} min={0.1} />
        </Line>
      </Group>
      <Group>
        {balls.map((b, k) => (
          <Line key={b.id} label={`${b.label} · ${t("Launch angle α")}`}>
            <Field label={`${b.label} · ${t("Launch angle α")}`} value={b.v0Angle} onChange={(v) => set({ angles: balls.map((x, j) => (j === k ? v : x.v0Angle)) })} unit="°" step={5} min={1} max={89} />
          </Line>
        ))}
      </Group>
    </>
  );
}

/** The balls: their ranges against v₀²·sin 2α / g, the largest at 45°, the angles adding up to 90° landing together */
function AnglesResults({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const sim = api.sim;
  const balls = moving(exp);
  if (!sim || !balls.length) return null;
  const n = num(exp);
  const g = exp.g;
  const rows: Row[] = [];
  const ranges: { a: number; d: number }[] = [];
  for (const b of balls) {
    const bi = sim.bodyIndex(b.id);
    if (bi < 0) continue;
    const al = rad(b.v0Angle);
    let kL = -1;
    let yMax = 0;
    for (let k = 1; k < sim.n; k++) {
      yMax = Math.max(yMax, sim.get(k, bi, BF.y));
      if (sim.get(k, bi, BF.c) >= 0) {
        kL = k;
        break;
      }
    }
    const d = kL > 0 ? sim.get(kL, bi, BF.x) : NaN;
    if (kL > 0) ranges.push({ a: b.v0Angle, d });
    rows.push({ group: "balls", label: `${b.label} (α = ${+b.v0Angle.toPrecision(4)}°): ${t("range")}`, value: kL > 0 ? `${n(d)} m` : "—", note: `${t("theory")}: v₀²·sin 2α / g = ${n((b.v0 * b.v0 * Math.sin(2 * al)) / g)} m` });
    rows.push({ group: "balls", label: `${b.label}: ${t("summit")} H`, value: `${n(yMax)} m`, note: `${t("theory")}: v₀²·sin²α / (2g) = ${n((b.v0 * b.v0 * Math.sin(al) ** 2) / (2 * g))} m${kL > 0 ? ` · ${t("flight")} ${n(kL * sim.dt)} s` : ""}` });
  }
  if (ranges.length) {
    const best = ranges.reduce((x, y) => (y.d > x.d ? y : x));
    rows.push({ group: "law", label: t("The longest throw"), value: `α = ${+best.a.toPrecision(4)}°`, note: `${n(best.d)} m · ${t("the largest range is at 45°")}: v₀² / g = ${n((balls[0].v0 * balls[0].v0) / g)} m` });
    for (const x of ranges)
      for (const y of ranges)
        if (x.a < y.a && Math.abs(x.a + y.a - 90) < 1e-6) rows.push({ group: "law", label: `${+x.a.toPrecision(4)}° ${t("and")} ${+y.a.toPrecision(4)}°`, value: `${n(x.d)} m · ${n(y.d)} m`, note: t("complementary angles: the same range") });
  }
  const groups: [string, string][] = [
    ["balls", t("The balls")],
    ["law", t("The range and the angle")],
  ];
  return <StudyResults rows={rows} groups={groups} graphs={t("Graphs x, y, vx, vy against t")} onGraphs={() => api.openWindow("motion", balls[0].id)} />;
}

/** The ramp: the object's mass, the angle and length of the ramp, its speed at the foot, the friction */
function RampSetup({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const s = rampOf(exp);
  const st = rampState(exp);
  const th = rampTheory(exp);
  if (!s || !st || !th) return null;
  const set = (p: Parameters<typeof setRamp>[1]) => api.setup((e) => fitOf(api)(setRamp(e, p)));
  return (
    <>
      <Group>
        <Line label={t("Mass m")}>
          <Field label={t("Mass m")} value={s.body.mass} onChange={(v) => set({ mass: v })} unit="kg" step={5} min={0.1} />
        </Line>
        <Line label={t("Speed at the foot v_A")}>
          <Field label={t("Speed at the foot v_A")} value={st.vA} onChange={(v) => set({ vA: v })} unit="m/s" step={0.5} min={0} />
        </Line>
        <Line label={t("Angle of the incline α")}>
          <Field label={t("Angle of the incline α")} value={st.angle} onChange={(v) => set({ angle: v })} unit="°" step={1} min={5} max={60} />
        </Line>
        <Line label={t("Length of the ramp L")}>
          <Field label={t("Length of the ramp L")} value={+st.L.toPrecision(4)} onChange={(v) => set({ L: v })} unit="m" step={0.5} min={0.5} />
        </Line>
        <Line label={t("Friction μ (sliding)")}>
          <Field label={t("Friction μ (sliding)")} value={s.incline.mu} onChange={(v) => set({ mu: v })} step={0.05} min={0} />
        </Line>
      </Group>
      <Group>
        <Line label={t("Speed at the top v_C")} note="√(v_A² − 2g·L·(sin α + μ·cos α))">
          <span className="text-[13px] tabular-nums text-ink">{th.reaches ? `${+th.vC.toPrecision(4)} m/s` : t("it does not reach the top")}</span>
        </Line>
      </Group>
    </>
  );
}

/** The ramp: slowed down up it, the speed at its top C, then the flight: its summit and where it lands */
function RampResults({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const sim = api.sim;
  const s = rampOf(exp);
  const st = rampState(exp);
  const th = rampTheory(exp);
  if (!sim || !s || !st || !th) return null;
  const bi = sim.bodyIndex(s.body.id);
  if (bi < 0) return null;
  const n = num(exp);
  const al = rad(st.angle);
  const on = (k: number) => sim.surfaceOf(k, bi)?.id === s.incline.id;
  let kC = -1;
  for (let k = 1; k < sim.n; k++)
    if (on(k - 1) && !on(k)) {
      kC = k - 1;
      break;
    }
  let kL = -1;
  let yMax = -Infinity;
  if (kC > 0)
    for (let k = kC + 1; k < sim.n; k++) {
      yMax = Math.max(yMax, sim.get(k, bi, BF.y));
      if (sim.get(k, bi, BF.c) >= 0) {
        kL = k;
        break;
      }
    }
  const sp = (k: number) => Math.hypot(sim.get(k, bi, BF.vx), sim.get(k, bi, BF.vy));
  const i = Math.max(0, Math.min(api.frame, sim.n - 1));
  const rows: Row[] = [];
  rows.push({ group: "now", label: "t", value: `${n(i * sim.dt)} s` });
  rows.push({ group: "now", label: "v", value: `${n(sp(i))} m/s` });
  const k1 = Math.min(sim.n - 1, Math.max(1, Math.floor((kC > 0 ? kC : sim.n - 1) / 2)));
  rows.push({ group: "ramp", label: t("Acceleration") + " a", value: `${n(sim.get(k1, bi, BF.ax) * Math.cos(al) + sim.get(k1, bi, BF.ay) * Math.sin(al))} m/s²`, note: `${t("theory")}: −g·(sin α + μ·cos α) = ${n(-th.a)} m/s²` });
  rows.push({ group: "ramp", label: t("Does it reach the top?"), value: th.reaches ? t("yes") : t("no"), note: `v_A² ${th.reaches ? ">" : "≤"} 2g·L·(sin α + μ·cos α)` });
  if (kC > 0) {
    rows.push({ group: "ramp", label: t("Speed at the top v_C"), value: `${n(sp(kC))} m/s`, note: `${t("theory")}: ${n(th.vC)} m/s` });
    rows.push({ group: "flight", label: t("Summit above C"), value: `${n(yMax - st.top.y)} m`, note: `${t("theory")}: v_C²·sin²α / (2g) = ${n(th.hMax)} m` });
    if (kL > 0) {
      rows.push({ group: "flight", label: t("Lands at") + " x", value: `${n(sim.get(kL, bi, BF.x) - st.top.x)} m ${t("from C")}`, note: `${t("theory")}: ${n(th.xLand)} m` });
      rows.push({ group: "flight", label: t("Flight time"), value: `${n((kL - kC) * sim.dt)} s`, note: `${t("theory")}: ${n(th.tFlight)} s` });
    }
  }
  const groups: [string, string][] = [
    ["now", t("At the moment shown")],
    ["ramp", t("Up the ramp")],
    ["flight", t("In the air")],
  ];
  return <StudyResults rows={rows} groups={groups} graphs={t("Graphs x, y, vx, vy against t")} onGraphs={() => api.openWindow("motion", s.body.id)} />;
}


// ---------- Space lessons: the Earth and the Moon, gravitation and altitude, the two frames ----------

/** The Moon: its distance to the Earth's centre, the masses, the moment the Earth's attraction is cut */
function MoonSetup({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const st = moonState(exp);
  if (!st) return null;
  const set = (p: Parameters<typeof setMoon>[1]) => api.setup((e) => fitOf(api)(setMoon(e, p)));
  const T = orbitPeriod(st.planet.M, st.d);
  return (
    <>
      <Group>
        <Line label={t("Distance Earth–Moon d")} note={`T = ${span(T)}`}>
          <Field label={t("Distance Earth–Moon d")} value={km(st.d)} onChange={(v) => set({ d: v * 1000 })} unit="km" step={10000} min={20000} />
        </Line>
        <Line label={t("Mass of the Earth M")}>
          <span className="text-[13px] tabular-nums text-ink">{sci(st.planet.M)} kg</span>
        </Line>
        <Line label={t("Mass of the Moon m")}>
          <span className="text-[13px] tabular-nums text-ink">{sci(st.moon.mass)} kg</span>
        </Line>
      </Group>
      <Group>
        <Line label={t("Cut the Earth's attraction")} note={t("principle of inertia")}>
          <Switch label={t("Cut the Earth's attraction")} checked={st.cut !== null} onChange={(v) => set({ cut: v ? Math.round(T / 4 / 86400) * 86400 : null })} disabled={api.running} />
        </Line>
        {st.cut !== null && (
          <Line label={t("At the moment t₁")}>
            <Field label={t("At the moment t₁")} value={+(st.cut / 86400).toPrecision(4)} onChange={(v) => set({ cut: v * 86400 })} unit={t("d")} step={0.5} min={0} />
          </Line>
        )}
      </Group>
    </>
  );
}

/** The two forces of the Earth–Moon pair (equal, opposite, G·M·m/d²), the Moon's speed and period; after the cut, its
 *  straight line at constant speed */
function MoonResults({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const sim = api.sim;
  const st = moonState(exp);
  if (!sim || !st) return null;
  const bi = sim.bodyIndex(st.moon.id);
  if (bi < 0) return null;
  const n = num(exp);
  const GM = G_CONST * st.planet.M;
  const fr = Math.max(0, Math.min(api.frame, sim.n - 1));
  const F0 = (G_CONST * st.planet.M * st.moon.mass) / (st.d * st.d);
  const f = sim.forcesAt(0)[bi]?.find((x) => x.kind === "gravity");
  const Fm = f ? Math.hypot(f.x, f.y) : 0;
  const rows: Row[] = [];
  rows.push({ group: "law", label: t("Distance d"), value: `${n(km(st.d))} km` });
  rows.push({ group: "law", label: "F_T/L", value: `${sci(Fm)} N`, note: `G·M·m / d² = ${sci(F0)} N` });
  rows.push({ group: "law", label: "F_L/T", value: `${sci(Fm)} N`, note: t("the same size, the opposite direction") });
  rows.push({ group: "law", label: t("Attraction of the Earth at the Moon g"), value: `${sci(GM / (st.d * st.d))} N/kg`, note: `G·M / d²` });
  const v = Math.hypot(sim.get(fr, bi, BF.vx), sim.get(fr, bi, BF.vy));
  rows.push({ group: "motion", label: t("Speed now v"), value: `${n(v / 1000)} km/s`, note: `√(G·M / d) = ${n(Math.sqrt(GM / st.d) / 1000)} km/s` });
  if (st.cut === null) {
    const T = turnTime(sim, bi, st.planet);
    rows.push({ group: "motion", label: t("Period T"), value: T > 0 ? span(T, n) : "—", note: `2π·√(d³ / G·M) = ${span(orbitPeriod(st.planet.M, st.d), n)}` });
  } else {
    const k1 = Math.min(sim.n - 1, Math.ceil(st.cut / sim.dt) + 1);
    if (fr > k1) {
      const a1 = Math.atan2(sim.get(k1, bi, BF.vy), sim.get(k1, bi, BF.vx));
      const a2 = Math.atan2(sim.get(fr, bi, BF.vy), sim.get(fr, bi, BF.vx));
      const v1 = Math.hypot(sim.get(k1, bi, BF.vx), sim.get(k1, bi, BF.vy));
      let turn = ((a2 - a1) * 180) / Math.PI;
      if (turn > 180) turn -= 360;
      if (turn < -180) turn += 360;
      rows.push({ group: "cut", label: t("Force on the Moon"), value: "0 N" });
      rows.push({ group: "cut", label: t("Speed at t₁ and now"), value: `${n(v1 / 1000)} · ${n(v / 1000)} km/s` });
      rows.push({ group: "cut", label: t("Turn of the velocity since t₁"), value: `${n(Math.abs(turn))}°`, note: t("a straight line at constant speed") });
    }
  }
  const groups: [string, string][] = [
    ["law", t("Universal gravitation")],
    ["motion", t("The Moon on its orbit")],
    ["cut", t("Without the attraction")],
  ];
  return <StudyResults rows={rows} groups={groups} graphs={t("Graphs x, y, v, r against t")} onGraphs={() => api.openWindow("motion", st.moon.id)} />;
}

/** Gravitation and altitude: the central body, the mass of the objects, the altitude of each */
function GravitationSetup({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const st = gravitationState(exp);
  const pl = planetIn(exp);
  if (!st || !pl) return null;
  const set = (p: Parameters<typeof setGravitation>[1]) => api.setup((e) => fitOf(api)(setGravitation(e, p)));
  const objs = moving(exp);
  const options: { value: GravitationPlanet; label: string }[] = [
    { value: "earth", label: t("Earth") },
    { value: "moon", label: t("Moon") },
    { value: "mars", label: t("Mars") },
  ];
  return (
    <>
      <Group>
        <div className="flex flex-col gap-1.5 px-3.5 py-2.5">
          <span className="text-[13px] tracking-[-0.01em] text-ink">{t("Central body")}</span>
          <Segmented label={t("Central body")} value={st.planet} options={options} onChange={(v) => set({ planet: v })} />
        </div>
        <Line label={t("Mass of the planet M")} note={`R = ${km(pl.r)} km`}>
          <span className="text-[13px] tabular-nums text-ink">{sci(pl.M)} kg</span>
        </Line>
        <Line label={t("Mass m")} note={t("of each object")}>
          <Field label={t("Mass m")} value={st.mass} onChange={(v) => set({ mass: v })} unit="kg" step={1} min={0.001} />
        </Line>
      </Group>
      <Group>
        {objs.map((b, k) => (
          <Line key={b.id} label={`${b.label} · ${t("altitude h")}`} note={`d = ${+((pl.r + st.heights[k]) / pl.r).toPrecision(3)} R`}>
            <Field label={`${b.label} · ${t("altitude h")}`} value={km(st.heights[k])} onChange={(v) => set({ heights: st.heights.map((h, j) => (j === k ? v * 1000 : h)) })} unit="km" step={500} min={1} />
          </Line>
        ))}
      </Group>
    </>
  );
}

/** The attraction on each object when let go (F measured, g = F/m), F·d² the same for all, g at the surface */
function GravitationResults({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const sim = api.sim;
  const pl = planetIn(exp);
  if (!sim || !pl) return null;
  const n = num(exp);
  const rows: Row[] = [];
  const prods: number[] = [];
  const forces = sim.forcesAt(0);
  let m = 1;
  for (const b of moving(exp)) {
    const bi = sim.bodyIndex(b.id);
    if (bi < 0) continue;
    m = b.mass;
    const d = Math.hypot(b.x - pl.x, b.y - pl.y);
    const f = forces[bi]?.find((x) => x.kind === "gravity");
    const F = f ? Math.hypot(f.x, f.y) : 0;
    prods.push(F * d * d);
    rows.push({ group: "objs", label: `${b.label}: d`, value: `${n(km(d))} km`, note: `d = ${+(d / pl.r).toPrecision(3)} R` });
    rows.push({ group: "objs", label: `${b.label}: F`, value: `${sig(F)} N`, note: `g = F / m = ${sig(F / b.mass)} N/kg` });
  }
  if (prods.length) {
    const mean = prods.reduce((a, b) => a + b, 0) / prods.length;
    rows.push({ group: "law", label: t("F·d² (the same for all)"), value: `${sci(mean)} N·m²`, note: `G·M·m = ${sci(G_CONST * pl.M * m)} N·m²` });
    rows.push({ group: "law", label: t("At the surface g₀"), value: `${sig((G_CONST * pl.M) / (pl.r * pl.r))} N/kg`, note: `g₀ = G·M / R²` });
    rows.push({ group: "law", label: t("At a distance d"), value: "g = g₀·(R / d)²", note: t("twice as far, four times weaker") });
  }
  const groups: [string, string][] = [
    ["objs", t("When they are let go")],
    ["law", t("Universal gravitation")],
  ];
  const first = moving(exp)[0];
  return <StudyResults rows={rows} groups={groups} graphs={t("Graphs x, y, v, r against t")} onGraphs={() => first && api.openWindow("motion", first.id)} />;
}

/** The frame the scene is seen from, and the altitude of each satellite */
function FramesSetup({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const st = framesState(exp);
  const pl = planetIn(exp);
  if (!st || !pl) return null;
  const set = (p: Parameters<typeof setFrames>[1]) => api.setup((e) => fitOf(api)(setFrames(e, p)));
  const sats = moving(exp);
  const frame = exp.display.frame === "earth" ? "earth" : "geo";
  return (
    <>
      <Group>
        <div className="flex flex-col gap-1.5 px-3.5 py-2.5">
          <span className="text-[13px] tracking-[-0.01em] text-ink">{t("Seen from")}</span>
          <Segmented
            label={t("Seen from")}
            value={frame}
            options={[
              { value: "geo", label: t("Geocentric frame") },
              { value: "earth", label: t("Terrestrial frame") },
            ]}
            onChange={(v) => api.display((e) => ({ ...e, display: { ...e.display, frame: v === "earth" ? "earth" : undefined } }))}
          />
        </div>
      </Group>
      <Group>
        {sats.map((b, k) => (
          <Line key={b.id} label={`${b.label} · ${t("altitude h")}`} note={`T = ${span(orbitPeriod(pl.M, pl.r + st.heights[k]))}`}>
            <Field label={`${b.label} · ${t("altitude h")}`} value={km(st.heights[k])} onChange={(v) => set({ heights: st.heights.map((h, j) => (j === k ? v * 1000 : h)) })} unit="km" step={500} min={100} />
          </Line>
        ))}
        <div className="flex px-3.5 py-2">
          <button
            type="button"
            onClick={() => set({ heights: st.heights.map((h, j) => (j === 0 ? geoAltitude(pl) : h)) })}
            className="flex h-8 flex-1 items-center justify-center rounded-lg bg-(--lab-field) text-[12px] font-medium text-ink shadow-[0_0_0_1px_rgba(0,0,0,0.07)] transition-colors hover:bg-hover"
          >
            {`${sats[0]?.label ?? "S"} · ${t("Geostationary orbit")}`}
          </button>
        </div>
      </Group>
    </>
  );
}

/** Each satellite in both frames: its period and speed in the geocentric frame, how it moves in the terrestrial one
 *  (still, with the Earth's turn, against it) */
function FramesResults({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const sim = api.sim;
  const pl = planetIn(exp);
  if (!sim || !pl) return null;
  const n = num(exp);
  const w = (2 * Math.PI) / SIDEREAL_DAY;
  const fr = Math.max(0, Math.min(api.frame, sim.n - 1));
  const rows: Row[] = [];
  for (const b of moving(exp)) {
    const bi = sim.bodyIndex(b.id);
    if (bi < 0) continue;
    const r = Math.hypot(b.x - pl.x, b.y - pl.y);
    const T = orbitPeriod(pl.M, r);
    const x = sim.get(fr, bi, BF.x) - pl.x;
    const y = sim.get(fr, bi, BF.y) - pl.y;
    const vx = sim.get(fr, bi, BF.vx);
    const vy = sim.get(fr, bi, BF.vy);
    const v = Math.hypot(vx, vy);
    // relative to the Earth turning: v′ = v − ω × r
    const v2 = Math.hypot(vx + w * y, vy - w * x);
    const rel = 1 / T - 1 / SIDEREAL_DAY;
    const still = Math.abs(rel) * SIDEREAL_DAY < 0.01;
    rows.push({ group: "geo", label: `${b.label}: T`, value: span(T, n), note: `v = ${n(v / 1000)} km/s · ${t("a circle round O")}` });
    rows.push({
      group: "earth",
      label: `${b.label}`,
      value: still ? t("at rest") : `T′ = ${span(1 / Math.abs(rel), n)}`,
      note: `v′ = ${n(v2 / 1000)} km/s · ${still ? t("always over the same place") : rel > 0 ? t("turns the same way as the Earth") : t("turns the other way")}`,
    });
  }
  rows.push({ group: "earth", label: t("The Earth turns once in"), value: span(SIDEREAL_DAY, n), note: t("a sidereal day") });
  const groups: [string, string][] = [
    ["geo", t("In the geocentric frame")],
    ["earth", t("In the terrestrial frame")],
  ];
  const first = moving(exp)[0];
  return <StudyResults rows={rows} groups={groups} graphs={t("Graphs x, y, v, r against t")} onGraphs={() => first && api.openWindow("motion", first.id)} />;
}

const OTHER_SETUPS: Partial<Record<string, (p: { exp: Experiment; api: PanelApi }) => ReactNode>> = {
  kepler: KeplerSetup,
  planets: KeplerSetup,
  moon: MoonSetup,
  gravitation: GravitationSetup,
  frames: FramesSetup,
  ellipse: EllipseSetup,
  parachute: ParachuteSetup,
  balloon: BalloonSetup,
  crane: CraneSetup,
  angles: AnglesSetup,
  ramp: RampSetup,
  "hanging-equilibrium": HangingSetup,
  "friction-pull": PullSetup,
  "collision-airtable": CollisionSetup,
  "inertia-airtable": InertiaSetup,
  "circular-airtable": CircleSetup,
  "incline-friction": SlideSetup,
  "spring-energy": SpringSetup,
};
const OTHER_RESULTS: Partial<Record<string, (p: { exp: Experiment; api: PanelApi }) => ReactNode>> = {
  kepler: KeplerResults,
  planets: KeplerResults,
  moon: MoonResults,
  gravitation: GravitationResults,
  frames: FramesResults,
  ellipse: EllipseResults,
  parachute: ParachuteResults,
  balloon: BalloonResults,
  crane: CraneResults,
  angles: AnglesResults,
  ramp: RampResults,
  "hanging-equilibrium": HangingResults,
  "friction-pull": PullResults,
  "collision-airtable": CollisionResults,
  "inertia-airtable": InertiaResults,
  "circular-airtable": CircleResults,
  "incline-friction": SlideResults,
  "spring-energy": SpringResults,
};

/** Where O is in each study (written in the Display pane) */
const ORIGIN_NOTE: Partial<Record<Study, string>> = {
  pendulum: "at the rest position",
  satellite: "at the centre of the Earth",
  "table-pulley": "where the block starts",
  "incline-pulley": "where the block starts, x up the incline",
  archimedes: "where the ball is let go",
  "uniform-road": "where the car starts",
  braking: "where the car starts",
  "hanging-equilibrium": "at the mass at rest",
  "friction-pull": "where the block starts",
  "collision-airtable": "where S starts",
  "inertia-airtable": "where the puck starts",
  "circular-airtable": "at the centre of the circle",
  "incline-friction": "at the foot of the incline (Ep = 0 on the bench)",
  "spring-energy": "where the block is at rest (x = 0)",
  kepler: "at the centre of the planet",
  ellipse: "at the centre of the Earth",
  planets: "at the centre of the Sun",
  moon: "at the centre of the Earth",
  gravitation: "at the centre of the planet",
  frames: "at the centre of the Earth",
  parachute: "where it jumps",
  balloon: "where the balloon starts",
  crane: "where the load starts",
  angles: "at the launch point",
  ramp: "at the top C of the ramp",
};

/** The vectors a study can show, with their names */
function studyVectors(exp: Experiment, t: (s: string) => string): [OverlayKey, string][] {
  const st = studyOf(exp);
  const W: [OverlayKey, string] = st === "satellite" ? ["gravity", t("Gravitational force F")] : ["weight", t("Weight P")];
  const V: [OverlayKey, string][] = [
    ["velocity", t("Velocity v")],
    ["acceleration", t("Acceleration a")],
  ];
  const R: [OverlayKey, string] = ["reaction", t("Reaction R")];
  const F: [OverlayKey, string] = ["friction", t("Friction f")];
  const T: [OverlayKey, string] = ["tension", t("Tension T")];
  const K: [OverlayKey, string] = ["tension", t("Spring force T")];
  const air: [OverlayKey, string][] = exp.air.on && st !== "archimedes" ? [["drag", t("Air resistance f")]] : [];
  switch (st) {
    case "table-pulley":
    case "incline-pulley":
      return [W, ...V, R, F, T, ...air];
    case "uniform-road":
    case "braking":
    case "incline-friction":
      return [W, ...V, R, F, ...air];
    case "archimedes":
      return [W, ...V, ["buoyancy", `${t("Archimedes' thrust")} Π`], ["drag", t("Fluid friction f")]];
    case "hanging-equilibrium":
      return [W, ...V, K];
    case "friction-pull":
      return [W, ...V, R, F, ["applied", t("Pulling force F")]];
    case "collision-airtable":
    case "inertia-airtable":
      return V;
    case "circular-airtable":
      return [...V, T];
    case "spring-energy":
      return [W, ...V, R, F, K];
    case "fall":
    case "pendulum":
    case "satellite":
    case "parachute":
      return [W, ...V, ...air, ...(exp.air.rho ? ([["buoyancy", `${t("Archimedes' thrust")} Π`]] as [OverlayKey, string][]) : [])];
    case "kepler":
    case "ellipse":
    case "planets":
    case "moon":
    case "gravitation":
    case "frames":
      return [["gravity", t("Gravitational force F")], ...V];
    case "balloon":
      return [W, ...V, ["buoyancy", `${t("Archimedes' thrust")} Π`], ["drag", t("Air resistance f")]];
    case "crane":
      return [W, ...V, ["applied", t("Tension of the cable T")]];
    case "angles":
      return [W, ...V];
    case "ramp":
      return [W, ...V, R, F];
    default:
      return [W, ...V, ...air, ["components", t("Components on the axes")]];
  }
}

/** "d_R", "t_R", "v_lim" written as a sheet writes them: the index below the letter */
function subText(s: string): ReactNode {
  const parts = s.split(/_([A-Za-z0-9]+)/);
  if (parts.length === 1) return s;
  return parts.map((p, k) => (k % 2 ? <sub key={k} className="text-[0.75em]">{p}</sub> : p));
}

/** A results pane of a study: its rows by group, copied as text, and the button of its graphs window */
function StudyResults({ rows, groups, graphs, onGraphs }: { rows: { group: string; label: string; value: string; note?: string }[]; groups: [string, string][]; graphs: string; onGraphs: () => void }) {
  const { t } = useLab();
  const copy = () => {
    const text = groups
      .filter(([g0]) => rows.some((r) => r.group === g0))
      .map(([g0, name]) => [name, ...rows.filter((r) => r.group === g0).map((r) => `${r.label.replaceAll("_", "")} = ${r.value}${r.note ? `   (${r.note.replaceAll("_", "")})` : ""}`)].join("\n"))
      .join("\n\n");
    void navigator.clipboard?.writeText(text);
  };
  return (
    <Pane title={t("Results")} open={false}>
      {groups.map(([g0, name]) => {
        const list = rows.filter((r) => r.group === g0);
        if (!list.length) return null;
        return (
          <div key={g0} className="flex flex-col gap-1.5">
            <span className="px-1 text-[11px] font-semibold uppercase tracking-wide text-muted">{name}</span>
            <Group>
              {list.map((r) => (
                <Line key={r.label} label={subText(r.label)} note={r.note && subText(r.note)}>
                  <span className="text-[13px] font-medium tabular-nums text-ink">{r.value}</span>
                </Line>
              ))}
            </Group>
          </div>
        );
      })}
      <button type="button" onClick={copy} className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-subtle text-[13px] font-medium text-ink transition-colors hover:bg-hover">
        <Copy size={14} />
        {t("Copy the results")}
      </button>
      <button type="button" onClick={onGraphs} className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-subtle text-[13px] font-medium text-ink transition-colors hover:bg-hover">
        <ChartLine size={14} />
        {graphs}
      </button>
    </Pane>
  );
}

/** What the block on the incline did: which way it goes (or not at all), its acceleration and the tension against Newton's
 *  second law, the moment the hanging mass reaches the floor, then the block slowed down by its weight and the friction */
function InclinePulleyResults({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const sim = api.sim;
  const s = inclinePulleyOf(exp);
  const st = inclinePulleyState(exp);
  if (!sim || !s || !st) return null;
  const bi = sim.bodyIndex(s.block.id);
  const hi = sim.bodyIndex(s.hanging.id);
  const ri = sim.ropeIndex(s.rope.id);
  if (bi < 0 || hi < 0) return null;
  const n = (x: number) => fmt(x, exp.display.decimals).replace("-", "−");
  const g = exp.g;
  const m = s.block.mass;
  const m2 = s.hanging.mass;
  const mu = s.incline.mu;
  const al = rad(st.angle);
  const sin = Math.sin(al);
  const cos = Math.cos(al);
  // the hanging weight against the weight along the incline: the friction at rest holds the difference up to μs·m·g·cos α
  const pull = m2 * g - m * g * sin;
  const hold = s.incline.muS * m * g * cos;
  const dir = pull > hold ? 1 : pull < -hold ? -1 : 0;
  const aTh = dir > 0 ? (m2 * g - m * g * sin - mu * m * g * cos) / (m + m2) : dir < 0 ? -(m * g * sin - m2 * g - mu * m * g * cos) / (m + m2) : 0;
  const TTh = m2 * (g - aTh);
  // along the incline, from the block's start
  const x0 = sim.get(0, bi, BF.x);
  const y0 = sim.get(0, bi, BF.y);
  const along = (i: number) => (sim.get(i, bi, BF.x) - x0) * cos + (sim.get(i, bi, BF.y) - y0) * sin;
  const aAlong = (i: number) => sim.get(i, bi, BF.ax) * cos + sim.get(i, bi, BF.ay) * sin;
  const vAlong = (i: number) => sim.get(i, bi, BF.vx) * cos + sim.get(i, bi, BF.vy) * sin;
  let k1 = -1;
  for (let i = 1; i < sim.n; i++)
    if (sim.get(i, hi, BF.c) >= 0) {
      k1 = i;
      break;
    }
  let kStop = -1;
  for (let i = Math.max(1, k1); i < sim.n; i++)
    if (dir !== 0 && Math.abs(vAlong(i)) < 1e-6) {
      kStop = i;
      break;
    }
  const i = Math.max(0, Math.min(api.frame, sim.n - 1));
  const rows: { group: string; label: string; value: string; note?: string }[] = [];
  rows.push({
    group: "start",
    label: t("Does it move?"),
    value: dir > 0 ? t("up the incline") : dir < 0 ? t("down the incline") : t("no"),
    note: `|m′·g − m·g·sin α| = ${n(Math.abs(pull))} N ${dir !== 0 ? ">" : "≤"} μs·m·g·cos α = ${n(hold)} N`,
  });
  rows.push({ group: "now", label: "t", value: `${n(i * sim.dt)} s` });
  rows.push({ group: "now", label: "x", value: `${n(along(i))} m`, note: t("along the incline") });
  rows.push({ group: "now", label: "v", value: `${n(Math.abs(vAlong(i)))} m/s` });
  if (ri >= 0) rows.push({ group: "now", label: t("Tension") + " T", value: `${n(sim.tension(i, ri))} N` });
  if (dir !== 0) {
    const kEnd = k1 > 0 ? k1 : kStop > 0 ? kStop : sim.n - 1;
    const k = Math.min(sim.n - 1, Math.max(1, Math.floor(kEnd / 2)));
    const formula = dir > 0 ? "(m′·g − m·g·sin α − μ·m·g·cos α) / (m + m′)" : "−(m·g·sin α − m′·g − μ·m·g·cos α) / (m + m′)";
    rows.push({ group: "first", label: t("Acceleration") + " a", value: `${n(aAlong(k))} m/s²`, note: `${t("theory")}: ${formula} = ${n(aTh)} m/s²` });
    if (ri >= 0) rows.push({ group: "first", label: t("Tension") + " T", value: `${n(sim.tension(k, ri))} N`, note: `${t("theory")}: m′·(g − a) = ${n(TTh)} N` });
    if (dir > 0 && k1 > 0 && st.h !== null) {
      const t1 = Math.sqrt((2 * st.h) / aTh);
      const v1 = aTh * t1;
      const dec = g * (sin + mu * cos);
      rows.push({ group: "first", label: t("The hanging mass reaches the floor"), value: `${n(k1 * sim.dt)} s`, note: `${t("theory")}: √(2h / a) = ${n(t1)} s` });
      rows.push({ group: "first", label: t("Speed then"), value: `${n(Math.abs(vAlong(k1)))} m/s`, note: `${t("theory")}: a·t = ${n(v1)} m/s` });
      // the rope slack: the weight along the incline and the friction slow the block down
      const k2 = Math.min(sim.n - 1, k1 + Math.max(2, Math.round(0.03 / sim.dt)));
      if (Math.abs(vAlong(k2)) > 1e-6) rows.push({ group: "second", label: t("Acceleration") + " a₂", value: `${n(aAlong(k2))} m/s²`, note: `${t("theory")}: −g·(sin α + μ·cos α) = ${n(-dec)} m/s²` });
      if (kStop > 0) {
        rows.push({ group: "second", label: t("The block stops at"), value: `${n(kStop * sim.dt)} s`, note: `${t("theory")}: t₁ + v₁ / (g·(sin α + μ·cos α)) = ${n(t1 + v1 / dec)} s` });
        rows.push({ group: "second", label: t("Distance covered"), value: `${n(along(kStop))} m`, note: `${t("theory")}: h + v₁² / (2g·(sin α + μ·cos α)) = ${n(st.h + (v1 * v1) / (2 * dec))} m` });
        const back = Math.tan(al) > s.incline.muS;
        rows.push({ group: "second", label: t("Then it slides back down"), value: back ? t("yes") : t("no"), note: `tan α = ${n(Math.tan(al))} ${back ? ">" : "≤"} μs = ${n(s.incline.muS)}` });
      }
    } else if (dir > 0 && k1 < 0 && kStop > 0) rows.push({ group: "first", label: t("The block reaches the pulley at"), value: `${n(kStop * sim.dt)} s` });
  }
  const groups: [string, string][] = [
    ["start", t("Start")],
    ["now", t("At the moment shown")],
    ["first", t("While the rope is taut")],
    ["second", t("Then the rope is slack")],
  ];
  return <StudyResults rows={rows} groups={groups} graphs={t("Graphs x, v, a, Ec against t")} onGraphs={() => api.openWindow("motion", s.block.id)} />;
}

/** The ball let go in a liquid: its mass and density (so its volume), the liquid (density, friction k, height) and where it is
 *  let go (in the liquid or above it) */
function ArchimedesSetup({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const s = archimedesOf(exp);
  const st = archimedesState(exp);
  if (!s || !st) return null;
  const set = (p: Parameters<typeof setArchimedes>[1]) => api.setup((e) => (api.fitted ?? ((x: Experiment) => x))(setArchimedes(e, p)));
  const cm = (x: number) => +(x * 100).toPrecision(4);
  const g = api.cur("exp", "g", exp.g);
  const V = ballVolume(s.ball);
  const P = s.ball.mass * g;
  const Pi = s.tank.rho * V * g;
  return (
    <>
      <Group>
        <Line label={t("Mass m")}>
          <Field label={t("Mass m")} value={s.ball.mass} onChange={(v) => set({ mass: v })} unit="kg" step={0.005} min={0.0005} />
        </Line>
        <Line label={t("Density of the ball ρs")}>
          <Field label={t("Density of the ball ρs")} value={s.ball.density} onChange={(v) => set({ density: v })} unit="kg/m³" step={100} min={100} />
        </Line>
        <Line label={t("Volume V")} note={`V = m / ρs · ${t("diameter")} ${+(s.ball.w * 100).toPrecision(3)} cm`}>
          <span className="text-[13px] tabular-nums text-ink">{+(V * 1e6).toPrecision(4)} cm³</span>
        </Line>
      </Group>
      <Group>
        <Line label={t("Liquid density ρ")}>
          <Field label={t("Liquid density ρ")} value={s.tank.rho} onChange={(v) => set({ rho: v })} unit="kg/m³" step={50} min={1} />
        </Line>
        <Line label={t("Fluid friction k")} note="f = k·v">
          <Field label={t("Fluid friction k")} value={s.tank.k} onChange={(v) => set({ k: v })} unit="kg/s" step={0.01} min={0} />
        </Line>
        <Line label={t("Liquid height")}>
          <Field label={t("Liquid height")} value={cm(s.tank.level)} onChange={(v) => set({ level: v / 100 })} unit="cm" step={5} min={5} max={100} />
        </Line>
      </Group>
      <Group>
        <Line label={t("Weight P = m·g")}>
          <span className="text-[13px] tabular-nums text-ink">{+P.toPrecision(4)} N</span>
        </Line>
        <Line label={`${t("Archimedes' thrust")} Π`} note={`Π = ρ·V·g · ${Pi < P ? `Π < P: ${t("it sinks")}` : `Π ≥ P: ${t("it does not sink")}`}`}>
          <span className="text-[13px] tabular-nums text-ink">{+Pi.toPrecision(4)} N</span>
        </Line>
      </Group>
      <Group>
        <div className="flex flex-col gap-1.5 px-3.5 py-2.5">
          <span className="text-[13px] tracking-[-0.01em] text-ink">{t("Let go")}</span>
          <Segmented
            label={t("Let go")}
            value={st.inLiquid ? "liquid" : "above"}
            options={[
              { value: "liquid", label: t("In the liquid") },
              { value: "above", label: t("Above the liquid") },
            ]}
            onChange={(v) => set({ start: v })}
          />
        </div>
        {st.inLiquid ? (
          <Line label={t("Start")} note={t("its top at the surface, without speed")}>
            <span className="text-[13px] tabular-nums text-ink">v₀ = 0</span>
          </Line>
        ) : (
          <Line label={t("Height h")} note={t("of the ball above the surface")}>
            <Field label={t("Height h")} value={cm(st.h)} onChange={(v) => set({ h: v / 100 })} unit="cm" step={5} min={0} max={100} />
          </Line>
        )}
      </Group>
    </>
  );
}

/** What the ball did in the liquid: does it sink, entering the liquid, the acceleration at the start, the limit speed and the
 *  characteristic time against m·dv/dt = m·g − ρ·V·g − k·v, the moment it reaches the bottom */
function ArchimedesResults({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const sim = api.sim;
  const s = archimedesOf(exp);
  const st = archimedesState(exp);
  if (!sim || !s || !st) return null;
  const bi = sim.bodyIndex(s.ball.id);
  if (bi < 0) return null;
  const n = (x: number) => fmt(x, exp.display.decimals).replace("-", "−");
  const g = exp.g;
  const m = s.ball.mass;
  const V = ballVolume(s.ball);
  const P = m * g;
  const Pi = s.tank.rho * V * g;
  const k = s.tank.k;
  const vlim = limitSpeed(exp, s.ball);
  const tau = k > 0 ? m / k : null;
  const r = s.ball.w / 2;
  const speed = (i: number) => Math.hypot(sim.get(i, bi, BF.vx), sim.get(i, bi, BF.vy));
  const y0 = sim.get(0, bi, BF.y);
  // entering the liquid (its bottom at the surface), on the bottom of the tank
  let kIn = st.inLiquid ? 0 : -1;
  for (let i = 1; kIn < 0 && i < sim.n; i++) if (sim.get(i, bi, BF.y) - r <= st.surface) kIn = i;
  let kBot = -1;
  for (let i = 1; i < sim.n; i++)
    if (sim.get(i, bi, BF.c) >= 0) {
      kBot = i;
      break;
    }
  const i = Math.max(0, Math.min(api.frame, sim.n - 1));
  const rows: { group: string; label: string; value: string; note?: string }[] = [];
  rows.push({ group: "start", label: t("Does it sink?"), value: Pi < P ? t("yes") : t("no"), note: `P = m·g = ${n(P)} N ${Pi < P ? ">" : "≤"} Π = ρ·V·g = ${n(Pi)} N` });
  rows.push({ group: "now", label: "t", value: `${n(i * sim.dt)} s` });
  rows.push({ group: "now", label: "y", value: `${n(sim.get(i, bi, BF.y) - y0)} m` });
  rows.push({ group: "now", label: "v", value: `${n(speed(i))} m/s`, note: vlim ? `${Math.round((speed(i) / vlim) * 100)} % ${t("of v_lim")}` : undefined });
  rows.push({ group: "now", label: "a", value: `${n(Math.hypot(sim.get(i, bi, BF.ax), sim.get(i, bi, BF.ay)))} m/s²` });
  if (!st.inLiquid && kIn > 0) {
    rows.push({ group: "entry", label: t("Reaches the liquid at"), value: `${n(kIn * sim.dt)} s`, note: `${t("theory")}: √(2h / g) = ${n(Math.sqrt((2 * st.h) / g))} s` });
    rows.push({ group: "entry", label: t("Speed then"), value: `${n(speed(kIn))} m/s`, note: `${t("theory")}: √(2g·h) = ${n(Math.sqrt(2 * g * st.h))} m/s` });
  }
  if (st.inLiquid) rows.push({ group: "liquid", label: t("Acceleration at the start") + " a_0", value: `${n(Math.hypot(sim.get(0, bi, BF.ax), sim.get(0, bi, BF.ay)))} m/s²`, note: `${t("theory")}: g·(1 − ρ / ρs) = ${n(g * (1 - s.tank.rho / s.ball.density))} m/s²` });
  if (vlim !== null) {
    rows.push({ group: "liquid", label: t("Limit speed") + " v_lim", value: `${n(vlim)} m/s`, note: "v_lim = (m − ρ·V)·g / k" });
    if (tau !== null) {
      // measured: the moment v reaches 63 % of v_lim (1 − e⁻¹), let go in the liquid without speed
      let k63 = -1;
      if (st.inLiquid) for (let j = 1; k63 < 0 && j < sim.n; j++) if (speed(j) >= (1 - Math.exp(-1)) * vlim) k63 = j;
      rows.push({ group: "liquid", label: t("Characteristic time") + " τ", value: k63 > 0 ? `${n(k63 * sim.dt)} s` : `${n(tau)} s`, note: k63 > 0 ? `${t("v reaches 63 % of v_lim")} · ${t("theory")}: τ = m / k = ${n(tau)} s` : "τ = m / k" });
    }
    if (kBot > 1) rows.push({ group: "liquid", label: t("Speed before the bottom"), value: `${n(speed(kBot - 1))} m/s`, note: `${Math.round((speed(kBot - 1) / vlim) * 100)} % ${t("of v_lim")}` });
  }
  if (kBot > 0) rows.push({ group: "liquid", label: t("Reaches the bottom at"), value: `${n(kBot * sim.dt)} s` });
  const groups: [string, string][] = [
    ["start", t("Start")],
    ["now", t("At the moment shown")],
    ["entry", t("Entering the liquid")],
    ["liquid", t("In the liquid")],
  ];
  return <StudyResults rows={rows} groups={groups} graphs={t("Graphs y, v, a, Ec against t")} onGraphs={() => api.openWindow("motion", s.ball.id)} />;
}

/** What the block and the hanging mass did: does it move at all, its acceleration and the tension against Newton's second law,
 *  the moment the hanging mass reaches the floor, then the block slowed down by the friction alone */
function TablePulleyResults({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const sim = api.sim;
  const s = tablePulleyOf(exp);
  if (!sim || !s) return null;
  const bi = sim.bodyIndex(s.block.id);
  const hi = sim.bodyIndex(s.hanging.id);
  const ri = sim.ropeIndex(s.rope.id);
  if (bi < 0 || hi < 0) return null;
  const dec = exp.display.decimals;
  const n = (x: number) => fmt(x, dec).replace("-", "−");
  const g = exp.g;
  const m = s.block.mass;
  const m2 = s.hanging.mass;
  const mu = s.table.mu;
  const moves = m2 * g > s.table.muS * m * g;
  const aTh = moves ? (m2 * g - mu * m * g) / (m + m2) : 0;
  const TTh = m2 * (g - aTh);
  const st = tablePulleyState(exp)!;
  const speed = (i: number) => Math.hypot(sim.get(i, bi, BF.vx), sim.get(i, bi, BF.vy));
  // the hanging mass on the floor: the end of the first phase
  let k1 = -1;
  for (let i = 1; i < sim.n; i++)
    if (sim.get(i, hi, BF.c) >= 0) {
      k1 = i;
      break;
    }
  const i = Math.max(0, Math.min(api.frame, sim.n - 1));
  const x0 = sim.get(0, bi, BF.x);
  const rows: { group: string; label: string; value: string; note?: string }[] = [];
  rows.push({ group: "start", label: t("Does it move?"), value: moves ? t("yes") : t("no"), note: `m′·g = ${n(m2 * g)} N ${moves ? ">" : "≤"} μs·m·g = ${n(s.table.muS * m * g)} N` });
  rows.push({ group: "now", label: "t", value: `${n(i * sim.dt)} s` });
  rows.push({ group: "now", label: "x", value: `${n(sim.get(i, bi, BF.x) - x0)} m` });
  rows.push({ group: "now", label: "v", value: `${n(speed(i))} m/s` });
  if (ri >= 0) rows.push({ group: "now", label: t("Tension") + " T", value: `${n(sim.tension(i, ri))} N` });
  if (moves) {
    const k = Math.min(sim.n - 1, Math.max(1, k1 > 0 ? Math.floor(k1 / 2) : 1));
    const aMeas = sim.get(k, bi, BF.ax);
    rows.push({ group: "first", label: t("Acceleration") + " a", value: `${n(aMeas)} m/s²`, note: `${t("theory")}: (m′·g − μ·m·g) / (m + m′) = ${n(aTh)} m/s²` });
    if (ri >= 0) rows.push({ group: "first", label: t("Tension") + " T", value: `${n(sim.tension(k, ri))} N`, note: `${t("theory")}: m′·(g − a) = ${n(TTh)} N < m′·g = ${n(m2 * g)} N` });
    if (k1 > 0 && st.h !== null) {
      const t1 = Math.sqrt((2 * st.h) / aTh);
      rows.push({ group: "first", label: t("The hanging mass reaches the floor"), value: `${n(k1 * sim.dt)} s`, note: `${t("theory")}: √(2h / a) = ${n(t1)} s` });
      rows.push({ group: "first", label: t("Speed then"), value: `${n(speed(k1))} m/s`, note: `${t("theory")}: a·t = ${n(aTh * t1)} m/s` });
      // the second phase: the rope slack, the friction alone slows the block down
      const k2 = Math.min(sim.n - 1, k1 + Math.max(2, Math.round(0.05 / sim.dt)));
      if (speed(k2) > 1e-6) rows.push({ group: "second", label: t("Acceleration") + " a₂", value: `${n(sim.get(k2, bi, BF.ax))} m/s²`, note: `${t("theory")}: −μ·g = ${n(-mu * g)} m/s²` });
      let kStop = -1;
      for (let k3 = k1 + 1; k3 < sim.n; k3++)
        if (speed(k3) < 1e-6) {
          kStop = k3;
          break;
        }
      if (kStop > 0) {
        const v1 = aTh * t1;
        rows.push({ group: "second", label: t("The block stops at"), value: `${n(kStop * sim.dt)} s`, note: `${t("theory")}: t₁ + v₁ / (μ·g) = ${n(t1 + v1 / (mu * g))} s` });
        rows.push({ group: "second", label: t("Distance covered"), value: `${n(sim.get(kStop, bi, BF.x) - x0)} m`, note: `${t("theory")}: h + v₁² / (2μ·g) = ${n(st.h + (v1 * v1) / (2 * mu * g))} m` });
      }
    }
  }
  const groups: [string, string][] = [
    ["start", t("Start")],
    ["now", t("At the moment shown")],
    ["first", t("Pulled by the hanging mass")],
    ["second", t("Then the friction alone")],
  ];
  const copy = () => {
    const text = groups
      .filter(([g0]) => rows.some((r) => r.group === g0))
      .map(([g0, name]) => [name, ...rows.filter((r) => r.group === g0).map((r) => `${r.label} = ${r.value}${r.note ? `   (${r.note})` : ""}`)].join("\n"))
      .join("\n\n");
    void navigator.clipboard?.writeText(text);
  };
  return (
    <Pane title={t("Results")} open={false}>
      {groups.map(([g0, name]) => {
        const list = rows.filter((r) => r.group === g0);
        if (!list.length) return null;
        return (
          <div key={g0} className="flex flex-col gap-1.5">
            <span className="px-1 text-[11px] font-semibold uppercase tracking-wide text-muted">{name}</span>
            <Group>
              {list.map((r) => (
                <Line key={r.label} label={r.label} note={r.note}>
                  <span className="text-[13px] font-medium tabular-nums text-ink">{r.value}</span>
                </Line>
              ))}
            </Group>
          </div>
        );
      })}
      <button type="button" onClick={copy} className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-subtle text-[13px] font-medium text-ink transition-colors hover:bg-hover">
        <Copy size={14} />
        {t("Copy the results")}
      </button>
      <button type="button" onClick={() => api.openWindow("motion", s.block.id)} className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-subtle text-[13px] font-medium text-ink transition-colors hover:bg-hover">
        <ChartLine size={14} />
        {t("Graphs x, v, a, Ec against t")}
      </button>
    </Pane>
  );
}

/** The satellite: its mass, its altitude h and its speed v₀ along the orbit (a circular orbit or the geostationary one in a
 *  click), and the Earth's mass and radius */
function SatelliteSetup({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const s = satelliteOf(exp);
  if (!s) return null;
  const r = Math.hypot(s.body.x, s.body.y);
  const h = r - s.planet.r;
  const vc = circularSpeed(s.planet, r);
  const fit = api.fitted ?? ((x: Experiment) => x);
  const setBody = (fn: (b: Body) => Body) => api.setup((e) => ({ ...e, elements: e.elements.map((x) => (x.id === s.body.id && x.kind === "body" ? fn(x) : x)) }));
  const setPlanet = (patch: { M?: number; r?: number }) => api.setup((e) => ({ ...e, elements: e.elements.map((x) => (x.id === s.planet.id && x.kind === "planet" ? { ...x, ...patch } : x)) }));
  const circular = Math.abs(s.body.v0 - vc) < 1e-6 * vc;
  const hGeo = geoAltitude(s.planet);
  const geo = circular && Math.abs(h - hGeo) < 1;
  const k3 = (x: number) => +x.toPrecision(5);
  return (
    <>
      <Group>
        <Line label={t("Mass m")} note={t("of the satellite")}>
          <Field label={t("Mass m")} value={s.body.mass} onChange={(v) => setBody((b) => ({ ...b, mass: v }))} unit="kg" step={100} min={1} />
        </Line>
        <Line label={t("Altitude h")} note={t("above the ground")}>
          <Field label={t("Altitude h")} value={k3(h / 1000)} onChange={(v) => api.setup((e) => fit(setSatellite(e, v * 1000)))} unit="km" step={100} min={0} />
        </Line>
        <Line label={t("Initial speed v₀")} note={t("along the orbit, across the radius")}>
          <Field label={t("Initial speed v₀")} value={+(s.body.v0 / 1000).toPrecision(4)} onChange={(v) => setBody((b) => ({ ...b, v0: v * 1000 }))} unit="km/s" step={0.1} min={0} />
        </Line>
        <div className="flex flex-col gap-1.5 px-3.5 py-2.5">
          <button type="button" disabled={circular} onClick={() => setBody((b) => ({ ...b, v0: vc }))} className="flex h-8 items-center justify-center rounded-lg bg-(--lab-field) text-[12px] font-medium text-ink shadow-[0_0_0_1px_rgba(0,0,0,0.07)] transition-colors hover:bg-hover disabled:opacity-50">
            {t("Circular orbit")}: v₀ = √(GM/r) = {+(vc / 1000).toPrecision(4)} km/s
          </button>
          <button type="button" disabled={geo} onClick={() => api.setup((e) => fit(setSatellite(e, hGeo, circularSpeed(s.planet, s.planet.r + hGeo))))} className="flex h-8 items-center justify-center rounded-lg bg-(--lab-field) text-[12px] font-medium text-ink shadow-[0_0_0_1px_rgba(0,0,0,0.07)] transition-colors hover:bg-hover disabled:opacity-50">
            {t("Geostationary orbit")}: h = {Math.round(hGeo / 1000).toLocaleString("fr-FR")} km
          </button>
        </div>
      </Group>
      <Group>
        <Line label={t("Mass of the Earth M")}>
          <Field label={t("Mass of the Earth M")} value={k3(s.planet.M / 1e24)} onChange={(v) => setPlanet({ M: v * 1e24 })} unit="×10²⁴ kg" step={0.1} min={0.001} width="w-[120px]" />
        </Line>
        <Line label={t("Radius of the Earth R")}>
          <Field label={t("Radius of the Earth R")} value={k3(s.planet.r / 1000)} onChange={(v) => setPlanet({ r: v * 1000 })} unit="km" step={10} min={1} />
        </Line>
      </Group>
    </>
  );
}

/** What the satellite measured: its orbit (radius, altitudes), its speed and its period against √(GM/r) and 2π√(r³/GM),
 *  Kepler's third law, the force and the acceleration of gravitation, and whether it turns with the Earth */
function SatelliteResults({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const sim = api.sim;
  const s = satelliteOf(exp);
  if (!sim || !s) return null;
  const bi = sim.bodyIndex(s.body.id);
  if (bi < 0) return null;
  const GM = G_CONST * s.planet.M;
  const R = s.planet.r;
  const r0 = Math.hypot(s.body.x, s.body.y);
  const m = s.body.mass;
  const km = (x: number) => `${fmt(x / 1000, 0).replace("-", "−")} km`;
  const kms = (x: number) => `${(+(x / 1000).toPrecision(4)).toString()} km/s`;
  const hours = (x: number) => `${Math.floor(x / 3600)} h ${String(Math.round((x % 3600) / 60)).padStart(2, "0")} min`;
  const sig = (x: number, u: string) => `${(+x.toPrecision(4)).toString()} ${u}`;
  // the run: the radius at its smallest and largest, the mean speed, the time of the first whole turn, a fall on the Earth
  let rMin = Infinity;
  let rMax = 0;
  let vSum = 0;
  let aSum = 0;
  let turned = 0;
  let T: number | null = null;
  let prev = Math.atan2(sim.get(0, bi, BF.y), sim.get(0, bi, BF.x));
  for (let i = 0; i < sim.n; i++) {
    const x = sim.get(i, bi, BF.x);
    const y = sim.get(i, bi, BF.y);
    const rr = Math.hypot(x, y);
    rMin = Math.min(rMin, rr);
    rMax = Math.max(rMax, rr);
    vSum += Math.hypot(sim.get(i, bi, BF.vx), sim.get(i, bi, BF.vy));
    aSum += Math.hypot(sim.get(i, bi, BF.ax), sim.get(i, bi, BF.ay));
    if (i > 0 && T === null) {
      const ph = Math.atan2(y, x);
      let d = ph - prev;
      if (d > Math.PI) d -= 2 * Math.PI;
      if (d < -Math.PI) d += 2 * Math.PI;
      const before = turned;
      turned += d;
      if (Math.abs(turned) >= 2 * Math.PI) T = (i - 1 + (2 * Math.PI - Math.abs(before)) / Math.abs(d)) * sim.dt;
      prev = ph;
    }
  }
  const fell = sim.get(sim.n - 1, bi, BF.stopped) > 0;
  const circular = (rMax - rMin) / r0 < 1e-3;
  const vTh = Math.sqrt(GM / r0);
  const TTh = 2 * Math.PI * Math.sqrt(r0 ** 3 / GM);
  const i = Math.max(0, Math.min(api.frame, sim.n - 1));
  const rows: { group: string; label: string; value: string; note?: string }[] = [];
  rows.push({ group: "orbit", label: t("Altitude h"), value: km(r0 - R) });
  rows.push({ group: "orbit", label: t("Radius r = R + h"), value: km(r0) });
  if (!circular) {
    rows.push({ group: "orbit", label: t("Lowest altitude"), value: km(rMin - R), note: t("the orbit is not a circle") });
    rows.push({ group: "orbit", label: t("Highest altitude"), value: km(rMax - R) });
  }
  if (fell) rows.push({ group: "orbit", label: t("It falls on the Earth"), value: hours((sim.n - 1) * sim.dt) });
  rows.push({ group: "now", label: "t", value: hours(i * sim.dt) });
  rows.push({ group: "now", label: "r", value: km(Math.hypot(sim.get(i, bi, BF.x), sim.get(i, bi, BF.y))) });
  rows.push({ group: "now", label: "v", value: kms(Math.hypot(sim.get(i, bi, BF.vx), sim.get(i, bi, BF.vy))) });
  rows.push({ group: "motion", label: t("Speed") + " v", value: kms(vSum / sim.n), note: circular ? `${t("theory")}: √(G·M / r) = ${kms(vTh)}` : t("mean over the run") });
  rows.push({ group: "motion", label: t("Period measured") + " T", value: T !== null ? hours(T) : "—", note: T === null ? t("run longer to see a whole turn") : undefined });
  rows.push({ group: "motion", label: t("Kepler") + " T", value: hours(TTh), note: "T = 2π·√(r³ / G·M)" });
  rows.push({ group: "motion", label: "T² / r³", value: T !== null ? sig((T * T) / r0 ** 3, "s²/m³") : "—", note: `${t("theory")}: 4π² / G·M = ${sig((4 * Math.PI * Math.PI) / GM, "s²/m³")}` });
  rows.push({ group: "force", label: t("Acceleration") + " a", value: sig(aSum / sim.n, "m/s²"), note: `${t("theory")}: G·M / r² = ${sig(GM / (r0 * r0), "m/s²")}` });
  rows.push({ group: "force", label: t("Gravitational force") + " F", value: sig((m * aSum) / sim.n, "N"), note: `${t("theory")}: G·M·m / r² = ${sig((GM * m) / (r0 * r0), "N")}` });
  const geo = circular && T !== null && Math.abs(T - SIDEREAL_DAY) / SIDEREAL_DAY < 0.005 && s.body.v0Angle > 0;
  rows.push({
    group: "earth",
    label: t("The Earth turns in"),
    value: hours(SIDEREAL_DAY),
    note: geo ? t("same period, same direction: it stays over the same place (the red point)") : t("not the same period: it does not stay over the same place"),
  });
  const groups: [string, string][] = [
    ["orbit", t("Orbit")],
    ["now", t("At the moment shown")],
    ["motion", t("Motion")],
    ["force", t("Gravitation")],
    ["earth", t("Geostationary?")],
  ];
  const copy = () => {
    const text = groups
      .filter(([g0]) => rows.some((r) => r.group === g0))
      .map(([g0, name]) => [name, ...rows.filter((r) => r.group === g0).map((r) => `${r.label} = ${r.value}${r.note ? `   (${r.note})` : ""}`)].join("\n"))
      .join("\n\n");
    void navigator.clipboard?.writeText(text);
  };
  return (
    <Pane title={t("Results")} open={false}>
      {groups.map(([g0, name]) => {
        const list = rows.filter((r) => r.group === g0);
        if (!list.length) return null;
        return (
          <div key={g0} className="flex flex-col gap-1.5">
            <span className="px-1 text-[11px] font-semibold uppercase tracking-wide text-muted">{name}</span>
            <Group>
              {list.map((r) => (
                <Line key={r.label} label={r.label} note={r.note}>
                  <span className="text-[13px] font-medium tabular-nums text-ink">{r.value}</span>
                </Line>
              ))}
            </Group>
          </div>
        );
      })}
      <button type="button" onClick={copy} className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-subtle text-[13px] font-medium text-ink transition-colors hover:bg-hover">
        <Copy size={14} />
        {t("Copy the results")}
      </button>
      <button type="button" onClick={() => api.openWindow("motion", s.body.id)} className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-subtle text-[13px] font-medium text-ink transition-colors hover:bg-hover">
        <ChartLine size={14} />
        {t("Graphs x, y, v, r against t")}
      </button>
    </Pane>
  );
}

/** The pendulum: its length l, the angle θ₀ it is let go from, a push v₀ across the rope (the pivot stays l above O) */
function PendulumSetup({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const st = pendulumState(exp);
  const p = pendulumOf(exp);
  if (!st || !p) return null;
  const set = (l: number, th0: number) => api.setup((e) => (api.fitted ?? ((x: Experiment) => x))(setPendulum(e, l, th0)));
  return (
    <Group>
      <Line label={t("Length l")} note={t("from the pivot to the centre of the ball")}>
        <Field label={t("Length l")} value={+st.l.toPrecision(6)} onChange={(v) => set(v, st.th0)} unit="m" step={0.05} min={0.02} />
      </Line>
      <Line label={t("Angle θ₀")} note={t("from the vertical, when let go")}>
        <Field label={t("Angle θ₀")} value={+st.th0.toPrecision(6)} onChange={(v) => set(st.l, v)} unit="°" step={1} min={-170} max={170} />
      </Line>
      <Line label={t("Initial speed v₀")} note={t("a push across the rope (0: let go)")}>
        <Field label={t("Initial speed v₀")} value={p.body.v0} onChange={(v) => api.setup((e) => ({ ...e, elements: e.elements.map((x) => (x.id === p.body.id && x.kind === "body" ? { ...x, v0: v } : x)) }))} unit="m/s" step={0.1} min={0} />
      </Line>
    </Group>
  );
}

/** What the pendulum measured: its period against T₀ = 2π√(l/g), the speed and the tension at the bottom against the formulas
 *  (without air), and with the air how the swing dies down */
function PendulumResults({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const sim = api.sim;
  const p = pendulumOf(exp);
  const st = pendulumState(exp);
  if (!sim || !p || !st) return null;
  const bi = sim.bodyIndex(p.body.id);
  const ri = sim.ropeIndex(p.rope.id);
  if (bi < 0) return null;
  const dec = exp.display.decimals;
  const n = (x: number) => fmt(x, dec).replace("-", "−");
  const deg = (r: number) => (r * 180) / Math.PI;
  const g = exp.g;
  const l = st.l;
  const m = p.body.mass;
  const v0 = p.body.v0;
  const th0 = (st.th0 * Math.PI) / 180;
  const noAir = !exp.air.on && g > 0;
  const thAt = (i: number) => pendulumAngle(exp, p.body.id, sim.get(i, bi, BF.x), sim.get(i, bi, BF.y));
  // the swings: the moments θ goes through 0 (cut inside the step), the largest angle and speed, the largest tension
  const zeros: number[] = [];
  let thMax = 0;
  let vMax = 0;
  let tMax = 0;
  let prev = thAt(0);
  for (let i = 1; i < sim.n; i++) {
    const th = thAt(i);
    if ((prev > 0 && th <= 0) || (prev < 0 && th >= 0)) zeros.push((i - 1 + prev / (prev - th)) * sim.dt);
    prev = th;
    thMax = Math.max(thMax, Math.abs(th));
    vMax = Math.max(vMax, Math.hypot(sim.get(i, bi, BF.vx), sim.get(i, bi, BF.vy)));
    if (ri >= 0) tMax = Math.max(tMax, sim.tension(i, ri));
  }
  const T = zeros.length >= 3 ? (2 * (zeros[zeros.length - 1] - zeros[0])) / (zeros.length - 1) : null;
  const T0 = 2 * Math.PI * Math.sqrt(l / g);
  const amp = v0 > 0 ? thMax : Math.abs(th0);
  const vBottom = Math.sqrt(v0 * v0 + 2 * g * l * (1 - Math.cos(th0)));
  const i = Math.max(0, Math.min(api.frame, sim.n - 1));
  const rows: { group: string; label: string; value: string; note?: string }[] = [];
  rows.push({ group: "start", label: t("Length l"), value: `${n(l)} m` });
  rows.push({ group: "start", label: t("Angle θ₀"), value: `${n(st.th0)} °` });
  if (v0 > 0) rows.push({ group: "start", label: t("Initial speed v₀"), value: `${n(v0)} m/s` });
  rows.push({ group: "now", label: "t", value: `${n(i * sim.dt)} s` });
  rows.push({ group: "now", label: "θ", value: `${n(deg(thAt(i)))} °` });
  rows.push({ group: "now", label: "v", value: `${n(Math.hypot(sim.get(i, bi, BF.vx), sim.get(i, bi, BF.vy)))} m/s` });
  if (ri >= 0) rows.push({ group: "now", label: t("Tension") + " T", value: `${n(sim.tension(i, ri))} N` });
  rows.push({ group: "period", label: t("Period measured") + " T", value: T !== null ? `${n(T)} s` : "—", note: T === null ? t("run longer to see two swings") : undefined });
  rows.push({ group: "period", label: t("Small angles") + " T₀", value: `${n(T0)} s`, note: "T₀ = 2π·√(l / g)" });
  rows.push({ group: "period", label: t("With the angle"), value: `${n(T0 * (1 + (amp * amp) / 16))} s`, note: `T ≈ T₀·(1 + θₘ²/16), θₘ = ${n(deg(amp))} °` });
  rows.push({ group: "bottom", label: t("Largest speed") + " v_max", value: `${n(vMax)} m/s`, note: noAir ? `${t("theory")}: ${v0 > 0 ? "√(v₀² + 2g·l·(1 − cos θ₀))" : "√(2g·l·(1 − cos θ₀))"} = ${n(vBottom)} m/s` : undefined });
  if (ri >= 0) rows.push({ group: "bottom", label: t("Largest tension") + " T_max", value: `${n(tMax)} N`, note: noAir ? `${t("theory")}: m·(g + v²/l) = ${n(m * (g + (vBottom * vBottom) / l))} N` : undefined });
  if (exp.air.on) {
    let last = 0;
    for (let k = Math.max(0, sim.n - 1 - Math.round((T ?? T0) / sim.dt)); k < sim.n; k++) last = Math.max(last, Math.abs(thAt(k)));
    rows.push({ group: "air", label: t("Amplitude at the start"), value: `${n(deg(amp))} °` });
    rows.push({ group: "air", label: t("Amplitude at the end"), value: `${n(deg(last))} °`, note: `${Math.round((last / Math.max(1e-12, amp)) * 100)} % ${t("of the start")}` });
  }
  const groups: [string, string][] = [
    ["start", t("Start")],
    ["now", t("At the moment shown")],
    ["period", t("Period")],
    ["bottom", t("At the bottom")],
    ["air", t("With the air")],
  ];
  const sym = (label: string) => {
    const k = label.lastIndexOf("_");
    return k < 0 ? label : (
      <>
        {label.slice(0, k)}
        <sub className="text-[0.75em]">{label.slice(k + 1)}</sub>
      </>
    );
  };
  const copy = () => {
    const text = groups
      .filter(([g0]) => rows.some((r) => r.group === g0))
      .map(([g0, name]) => [name, ...rows.filter((r) => r.group === g0).map((r) => `${r.label.replace("_", "")} = ${r.value}${r.note ? `   (${r.note})` : ""}`)].join("\n"))
      .join("\n\n");
    void navigator.clipboard?.writeText(text);
  };
  return (
    <Pane title={t("Results")} open={false}>
      {groups.map(([g0, name]) => {
        const list = rows.filter((r) => r.group === g0);
        if (!list.length) return null;
        return (
          <div key={g0} className="flex flex-col gap-1.5">
            <span className="px-1 text-[11px] font-semibold uppercase tracking-wide text-muted">{name}</span>
            <Group>
              {list.map((r) => (
                <Line key={r.label} label={sym(r.label)} note={r.note}>
                  <span className="text-[13px] font-medium tabular-nums text-ink">{r.value}</span>
                </Line>
              ))}
            </Group>
          </div>
        );
      })}
      <button type="button" onClick={copy} className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-subtle text-[13px] font-medium text-ink transition-colors hover:bg-hover">
        <Copy size={14} />
        {t("Copy the results")}
      </button>
      <button type="button" onClick={() => api.openWindow("motion", p.body.id)} className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-subtle text-[13px] font-medium text-ink transition-colors hover:bg-hover">
        <ChartLine size={14} />
        {t("Graphs θ, Ec, Ep, Em against t")}
      </button>
    </Pane>
  );
}

/** The falling ball: a ground h under O or none (it falls for the whole duration), and the scene that keeps it in its middle */
function FallGround({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const ground = groundOf(exp);
  const h = ground ? -ground.y : 20;
  const set = (on: boolean, hh: number) => api.setup((e) => (api.fitted ?? ((x: Experiment) => x))(setFallGround(e, on, hh)));
  return (
    <Group>
      <Line label={t("Ground")} note={ground ? t("the run stops when the ball reaches it") : t("no ground: the ball falls for the whole duration, kept in the middle of the scene")}>
        <Switch label={t("Ground")} checked={!!ground} onChange={(v) => set(v, h)} disabled={api.running} />
      </Line>
      {ground && (
        <Line label={t("Height h")} note={t("of O above the ground")}>
          <Field label={t("Height h")} value={h} onChange={(v) => set(true, v)} unit="m" step={1} min={0.05} />
        </Line>
      )}
    </Group>
  );
}

/** What a fall measured: the start, the moment shown, the impact on the ground (with the formulas without air), the limit
 *  speed with the air */
function FallResults({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const sim = api.sim;
  const body = exp.elements.find((e): e is Body => e.kind === "body" && !e.fixed);
  if (!sim || !body) return null;
  const bi = sim.bodyIndex(body.id);
  if (bi < 0) return null;
  const dec = exp.display.decimals;
  const n = (x: number) => fmt(x, dec).replace("-", "−");
  const g = exp.g;
  const ground = groundOf(exp);
  const h = ground ? -ground.y : null;
  const I = sim.impact && sim.impact.body === bi ? sim.impact : null;
  const up = body.v0 > 0 && body.v0Angle > 0;
  const v0 = body.v0;
  const vlim = limitSpeed(exp, body);
  const i = Math.max(0, Math.min(api.frame, sim.n - 1));
  const vNow = Math.hypot(sim.get(i, bi, BF.vx), sim.get(i, bi, BF.vy));
  const aNow = Math.hypot(sim.get(i, bi, BF.ax), sim.get(i, bi, BF.ay));
  const noAir = !exp.air.on && g > 0;
  const rows: { group: string; label: string; value: string; note?: string }[] = [];
  rows.push({ group: "start", label: t("Initial speed v₀"), value: `${n(v0)} m/s`, note: v0 > 0 ? (up ? t("upwards") : t("downwards")) : t("let go") });
  if (h !== null) rows.push({ group: "start", label: t("Height h"), value: `${n(h)} m` });
  rows.push({ group: "now", label: "t", value: `${n(i * sim.dt)} s` });
  rows.push({ group: "now", label: "y", value: `${n(sim.get(i, bi, BF.y) - sim.get(0, bi, BF.y))} m` });
  rows.push({ group: "now", label: "v", value: `${n(vNow)} m/s`, note: vlim ? `${Math.round((vNow / vlim) * 100)} % ${t("of v_lim")}` : undefined });
  rows.push({ group: "now", label: "a", value: `${n(aNow)} m/s²` });
  if (I && h !== null) {
    const tTh = ((up ? v0 : -v0) + Math.sqrt(v0 * v0 + 2 * g * h)) / g;
    rows.push({ group: "impact", label: t("Fall time") + " t_I", value: `${n(I.t)} s`, note: noAir ? `${t("theory")}: ${up ? "(v₀ + √(v₀² + 2g·h)) / g" : v0 > 0 ? "(−v₀ + √(v₀² + 2g·h)) / g" : "√(2h / g)"} = ${n(tTh)} s` : undefined });
    rows.push({ group: "impact", label: t("Speed at the impact") + " v_I", value: `${n(Math.hypot(I.vx, I.vy))} m/s`, note: noAir ? `${t("theory")}: ${v0 > 0 ? "√(v₀² + 2g·h)" : "√(2g·h)"} = ${n(Math.sqrt(v0 * v0 + 2 * g * h))} m/s` : undefined });
  }
  if (vlim !== null) {
    const lin = exp.air.model === "linear";
    rows.push({ group: "air", label: t("Limit speed") + " v_lim", value: `${n(vlim)} m/s`, note: lin ? "v_lim = m·g / k" : "v_lim = √(m·g / k)" });
    rows.push({ group: "air", label: t("Characteristic time") + " τ", value: `${n(lin ? body.mass / exp.air.k : vlim / g)} s`, note: lin ? "τ = m / k" : "τ = v_lim / g" });
    let vmax = 0;
    for (let k = 0; k < sim.n; k++) vmax = Math.max(vmax, Math.hypot(sim.get(k, bi, BF.vx), sim.get(k, bi, BF.vy)));
    rows.push({ group: "air", label: t("Largest speed reached"), value: `${n(vmax)} m/s`, note: `${Math.round((vmax / vlim) * 100)} % ${t("of v_lim")}` });
  }
  const groups: [string, string][] = [
    ["start", t("Start")],
    ["now", t("At the moment shown")],
    ["impact", t("Impact on the ground")],
    ["air", t("With the air")],
  ];
  const sym = (label: string) => {
    const k = label.lastIndexOf("_");
    return k < 0 ? label : (
      <>
        {label.slice(0, k)}
        <sub className="text-[0.75em]">{label.slice(k + 1)}</sub>
      </>
    );
  };
  const copy = () => {
    const text = groups
      .filter(([g0]) => rows.some((r) => r.group === g0))
      .map(([g0, name]) => [name, ...rows.filter((r) => r.group === g0).map((r) => `${r.label.replace("_", "")} = ${r.value}${r.note ? `   (${r.note})` : ""}`)].join("\n"))
      .join("\n\n");
    void navigator.clipboard?.writeText(text);
  };
  return (
    <Pane title={t("Results")} open={false}>
      {groups.map(([g0, name]) => {
        const list = rows.filter((r) => r.group === g0);
        if (!list.length) return null;
        return (
          <div key={g0} className="flex flex-col gap-1.5">
            <span className="px-1 text-[11px] font-semibold uppercase tracking-wide text-muted">{name}</span>
            <Group>
              {list.map((r) => (
                <Line key={r.label} label={sym(r.label)} note={r.note}>
                  <span className="text-[13px] font-medium tabular-nums text-ink">{r.value}</span>
                </Line>
              ))}
            </Group>
          </div>
        );
      })}
      <button type="button" onClick={copy} className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-subtle text-[13px] font-medium text-ink transition-colors hover:bg-hover">
        <Copy size={14} />
        {t("Copy the results")}
      </button>
      <button type="button" onClick={() => api.openWindow("motion", body.id)} className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-subtle text-[13px] font-medium text-ink transition-colors hover:bg-hover">
        <ChartLine size={14} />
        {t("Graphs y, v, a, Em against t")}
      </button>
    </Pane>
  );
}

/** Thrown from the ground, a table or a cliff, and the height h of O above the ground (the view follows) */
function LaunchHeight({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const lf = launchFrom(exp);
  const set = (from: LaunchFrom, h: number) => api.setup((e) => (api.fitted ?? ((x: Experiment) => x))(setLaunch(e, from, h)));
  return (
    <Group>
      <div className="flex flex-col gap-1.5 px-3.5 py-2.5">
        <span className="text-[13px] tracking-[-0.01em] text-ink">{t("Launched from")}</span>
        <Segmented
          label={t("Launched from")}
          value={lf.from}
          options={[
            { value: "ground", label: t("The ground") },
            { value: "table", label: t("A table") },
            { value: "cliff", label: t("A cliff") },
            { value: "air", label: t("A helicopter") },
          ]}
          onChange={(v) => v !== lf.from && set(v, v === "table" ? 1 : v === "cliff" ? 20 : v === "air" ? 100 : 0)}
        />
      </div>
      {lf.from !== "ground" && (
        <Line label={t("Height h")} note={t("of O above the ground")}>
          <Field label={t("Height h")} value={lf.h} onChange={(v) => set(lf.from, v)} unit="m" step={lf.from === "table" ? 0.05 : lf.from === "air" ? 10 : 1} min={0.05} />
        </Line>
      )}
    </Group>
  );
}

/** What the run measured, read in the axes (O at the launch point): the launch, the summit S, the impact I.
 *  With no air resistance and the impact at the launch level, the textbook formula is written under each value. */
function ResultsPane({ exp, api }: { exp: Experiment; api: PanelApi }) {
  if (studyOf(exp) === "fall") return <FallResults exp={exp} api={api} />;
  if (studyOf(exp) === "pendulum") return <PendulumResults exp={exp} api={api} />;
  if (studyOf(exp) === "satellite") return <SatelliteResults exp={exp} api={api} />;
  if (studyOf(exp) === "table-pulley") return <TablePulleyResults exp={exp} api={api} />;
  if (studyOf(exp) === "incline-pulley") return <InclinePulleyResults exp={exp} api={api} />;
  if (studyOf(exp) === "archimedes") return <ArchimedesResults exp={exp} api={api} />;
  if (studyOf(exp) === "uniform-road") return <UniformResults exp={exp} api={api} />;
  if (studyOf(exp) === "braking") return <BrakingResults exp={exp} api={api} />;
  const other = OTHER_RESULTS[studyOf(exp) ?? ""];
  if (other) return other({ exp, api });
  return <ProjectileResults exp={exp} api={api} />;
}

function ProjectileResults({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const sim = api.sim;
  const scene = SCENES[exp.scene];
  const movable = exp.elements.filter((e): e is Body => e.kind === "body" && !e.fixed);
  const thrown = movable.length === 1 && scene.gravity && exp.stopOnLanding ? movable[0] : null;
  if (!sim || !thrown) return null;
  const bi = sim.bodyIndex(thrown.id);
  if (bi < 0) return null;
  const dec = exp.display.decimals;
  const n = (x: number) => fmt(x, dec).replace("-", "−");
  const x0 = sim.get(0, bi, BF.x);
  const y0 = sim.get(0, bi, BF.y);
  const vx0 = sim.get(0, bi, BF.vx);
  const vy0 = sim.get(0, bi, BF.vy);
  const S = summitOf(sim, bi);
  const I = sim.impact && sim.impact.body === bi ? sim.impact : null;
  const g = exp.g;
  const v0 = thrown.v0;
  const al = (thrown.v0Angle * Math.PI) / 180;
  const rows: { group: string; label: string; value: string; theory?: string; note?: string }[] = [];
  const names = obstacleNames(exp, t);
  // the textbook formulas hold without air; for the impact, when the ball comes down on the ground (not on a wall, a roof)
  const noAir = !exp.air.on && g > 0;
  const onGround = !!I && I.face !== "side" && !(I.on && names.has(I.on));
  const ideal = noAir && onGround && Math.abs(I!.y - y0) < 1e-6;
  const drop = I ? y0 - I.y : 0;
  const fromHigh = noAir && onGround && drop > 1e-6;
  const tFall = (v0 * Math.sin(al) + Math.sqrt((v0 * Math.sin(al)) ** 2 + 2 * g * drop)) / g;
  rows.push({ group: "launch", label: "v₀ₓ = v₀·cos α", value: `${n(vx0)} m/s` });
  rows.push({ group: "launch", label: "v₀ᵧ = v₀·sin α", value: `${n(vy0)} m/s` });
  if (S) {
    rows.push({ group: "summit", label: t("Time to the summit") + " tₛ", value: `${n(S.t)} s`, theory: noAir ? `v₀·sin α / g = ${n((v0 * Math.sin(al)) / g)} s` : undefined });
    rows.push({ group: "summit", label: t("Height H"), value: `${n(S.y - y0)} m`, theory: noAir ? `v₀²·sin²α / 2g = ${n((v0 * v0 * Math.sin(al) ** 2) / (2 * g))} m` : undefined });
    rows.push({ group: "summit", label: t("Position of the summit") + " xₛ", value: `${n(S.x - x0)} m` });
    rows.push({ group: "summit", label: t("Speed at the summit") + " vₛ", value: `${n(Math.abs(S.vx))} m/s` });
  }
  if (I) {
    const what = I.on ? names.get(I.on) : undefined;
    rows.push({ group: "impact", label: t("Where"), value: what ? (I.face === "side" ? t("against: {n}") : t("on top of: {n}")).replace("{n}", what) : t("on the ground") });
    rows.push({
      group: "impact",
      label: t("Flight time") + " t_I",
      value: `${n(I.t)} s`,
      theory: ideal ? `2v₀·sin α / g = ${n((2 * v0 * Math.sin(al)) / g)} s` : fromHigh ? `(v₀·sin α + √(v₀²·sin²α + 2g·h)) / g = ${n(tFall)} s` : undefined,
    });
    if (Math.abs(I.y - y0) < 1e-6) rows.push({ group: "impact", label: t("Range d = OI"), value: `${n(Math.hypot(I.x - x0, I.y - y0))} m`, theory: ideal ? `v₀²·sin 2α / g = ${n((v0 * v0 * Math.sin(2 * al)) / g)} m` : undefined });
    else {
      rows.push({ group: "impact", label: t("Position") + " x_I", value: `${n(I.x - x0)} m`, theory: fromHigh ? `v₀·cos α · t_I = ${n(v0 * Math.cos(al) * tFall)} m` : undefined });
      rows.push({ group: "impact", label: t("Height") + " y_I", value: `${n(I.y - y0)} m` });
    }
    rows.push({ group: "impact", label: t("Speed at the impact") + " v_I", value: `${n(Math.hypot(I.vx, I.vy))} m/s` });
    rows.push({ group: "impact", label: t("Angle at the impact") + " β", value: `${n((Math.atan2(Math.abs(I.vy), Math.abs(I.vx)) * 180) / Math.PI)} °` });
  }
  for (const w of exp.elements) {
    if (w.kind !== "wall" || w.launch) continue;
    const say = outcomeSay(wallOutcome(sim, bi, w), n, t);
    if (say.text) rows.push({ group: "way", label: names.get(w.id) ?? t("Wall"), value: say.value, note: say.text });
  }
  for (const g of exp.elements) {
    if (g.kind !== "target") continue;
    const say = targetSay(targetOutcome(sim, bi, g), n, t, g.vertical);
    if (say.text) rows.push({ group: "way", label: names.get(g.id) ?? t("Target"), value: say.value, note: say.text });
  }
  const groups: [string, string][] = [
    ["launch", t("Launch")],
    ["summit", t("Summit S")],
    ["impact", t("Impact point I")],
    ["way", t("In its way")],
  ];
  // "t_I" is written t with I below it
  const sym = (label: string) => {
    const k = label.lastIndexOf("_");
    return k < 0 ? label : (
      <>
        {label.slice(0, k)}
        <sub className="text-[0.75em]">{label.slice(k + 1)}</sub>
      </>
    );
  };
  const copy = () => {
    const text = groups
      .filter(([g0]) => rows.some((r) => r.group === g0))
      .map(([g0, name]) => [name, ...rows.filter((r) => r.group === g0).map((r) => `${r.label.replace("_", "")} = ${r.value}${r.theory ? `   (${r.theory})` : r.note ? `   (${r.note})` : ""}`)].join("\n"))
      .join("\n\n");
    // (without the marks that keep numbers left to right on the screen)
    void navigator.clipboard?.writeText(text.replace(/[⁦⁩]/g, ""));
  };
  return (
    <Pane title={t("Results")} open={false}>
      {groups.map(([g0, name]) => {
        const list = rows.filter((r) => r.group === g0);
        if (!list.length) return null;
        return (
          <div key={g0} className="flex flex-col gap-1.5">
            <span className="px-1 text-[11px] font-semibold uppercase tracking-wide text-muted">{name}</span>
            <Group>
              {list.map((r) => (
                <Line key={r.label} label={sym(r.label)} note={r.theory ? `${t("theory")}: ${r.theory}` : r.note}>
                  <span className="text-[13px] font-medium tabular-nums text-ink">{r.value}</span>
                </Line>
              ))}
            </Group>
          </div>
        );
      })}
      <p className="px-1 text-[11px] leading-snug text-muted">{exp.air.on ? t("Measured on the run, with the air resistance.") : t("Measured on the run; the formula gives the same value.")}</p>
      <button type="button" onClick={copy} className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-subtle text-[13px] font-medium text-ink transition-colors hover:bg-hover">
        <Copy size={14} />
        {t("Copy the results")}
      </button>
      <button type="button" onClick={() => api.openWindow("motion", thrown.id)} className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-subtle text-[13px] font-medium text-ink transition-colors hover:bg-hover">
        <ChartLine size={14} />
        {t("Graphs x, y, vₓ, vᵧ against t")}
      </button>
    </Pane>
  );
}

/** A vector's letter with its arrow drawn over it (the combining arrow is missing from most fonts) */
function VecLetter({ text, className = "" }: { text: string; className?: string }) {
  return (
    <span className={`relative inline-block pt-1 font-serif text-[14px] italic leading-none ${className}`}>
      {text}
      <svg viewBox="0 0 10 5" className="absolute start-0 top-[-1px] h-[5px] w-[9px] overflow-visible" aria-hidden>
        <path d="M0.5 2.5H9M6.8 0.6 9 2.5 6.8 4.4" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

/** Add vectors: the objects picked here (at first the ones selected on the scene) and the vectors drawn on them, each
 *  switched on or off for all of them; applied forces are added to them with their size and direction. */
function AddVectorsPane({ exp, api }: { exp: Experiment; api: PanelApi }) {
  const { t } = useLab();
  const bodies = exp.elements.filter((e): e is Body => e.kind === "body");
  const onScene = (api.selection ?? []).filter((id) => bodies.some((b) => b.id === id));
  // a new selection on the scene picks its objects here again
  const key = onScene.join(",");
  const [seen, setSeen] = useState(key);
  const [picked, setPicked] = useState<string[] | null>(null);
  if (seen !== key) {
    setSeen(key);
    setPicked(null);
  }
  if (!bodies.length) return null;
  const ids = (picked ?? (onScene.length ? onScene : [bodies[0].id])).filter((id) => bodies.some((b) => b.id === id));
  const chosen = bodies.filter((b) => ids.includes(b.id));
  const pick = (id: string) => setPicked(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
  const scene = SCENES[exp.scene];
  const hasTank = exp.elements.some((e) => e.kind === "tank");
  const hasLink = exp.elements.some((e) => e.kind === "rope" || e.kind === "spring");
  const kinds: OverlayKey[] = [
    ...FORCE_OVERLAYS.filter(
      (k) =>
        k !== "applied" &&
        (k === "weight" ? scene.gravity : k === "gravity" ? exp.scene === "space" : k === "buoyancy" ? hasTank : k === "reaction" || k === "friction" ? exp.scene !== "space" : k === "tension" ? hasLink : k === "drag" ? exp.air.on || hasTank : true),
    ),
    "velocity",
    "acceleration",
  ];
  const nameOf = (k: OverlayKey) => (k === "velocity" ? "Velocity" : k === "acceleration" ? "Acceleration" : FORCE_NAMES[k]);
  const on = (k: OverlayKey) => chosen.length > 0 && chosen.every((b) => !!b.show[k]);
  const setShow = (k: OverlayKey, v: boolean) => api.display((e) => ({ ...e, elements: e.elements.map((x) => (x.kind === "body" && ids.includes(x.id) ? { ...x, show: { ...x.show, [k]: v } } : x)) }));
  type ForceEl = Extract<Element, { kind: "force" }>;
  const forces = exp.elements.filter((e): e is ForceEl => e.kind === "force" && ids.includes(e.body));
  const setForce = (id: string, patch: Partial<ForceEl>) => api.setup((e) => mapEl<ForceEl>(e, id, (x) => ({ ...x, ...patch })));
  const addForce = () =>
    api.setup((e) => {
      const made: ForceEl[] = chosen.map((b) => {
        const n = e.elements.filter((x) => x.kind === "force" && x.body === b.id).length;
        return { id: uid("F"), kind: "force", body: b.id, label: n ? `F${n + 1}` : "F", F: Math.round(b.mass * e.g * 10) / 10 || 1, angle: 0 };
      });
      return { ...e, elements: [...e.elements.map((x) => (x.kind === "body" && ids.includes(x.id) ? { ...x, show: { ...x.show, applied: true } } : x)), ...made] };
    });
  const chip = (active: boolean) => `h-7 rounded-full px-3 text-[12px] font-medium transition-colors ${active ? "bg-accent text-white" : "bg-(--lab-field) text-ink shadow-[0_0_0_1px_rgba(0,0,0,0.08)] hover:bg-hover"}`;
  return (
    <Pane title={t("Add vectors")}>
      <Group>
        <div className="flex flex-wrap gap-1.5 px-3.5 py-2.5" role="group" aria-label={t("Objects")}>
          {bodies.length > 1 && (
            <button type="button" aria-pressed={chosen.length === bodies.length} onClick={() => setPicked(chosen.length === bodies.length ? [] : bodies.map((b) => b.id))} className={chip(chosen.length === bodies.length)}>
              {t("All")}
            </button>
          )}
          {bodies.map((b) => (
            <button key={b.id} type="button" aria-pressed={ids.includes(b.id)} onClick={() => pick(b.id)} className={chip(ids.includes(b.id))}>
              ({b.label})
            </button>
          ))}
        </div>
      </Group>
      <Group>
        {kinds.map((k) => {
          const st = vectorStyle(exp, k as VectorKind);
          return (
            <Line
              key={k}
              label={
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: st.color }} />
                  {t(nameOf(k))}
                  <VecLetter text={st.label} className="text-muted" />
                </span>
              }
            >
              <Switch label={t(nameOf(k))} checked={on(k)} disabled={!chosen.length} onChange={(v) => setShow(k, v)} />
            </Line>
          );
        })}
        <Line label={t("Components on the axes")}>
          <Switch label={t("Components on the axes")} checked={on("components")} disabled={!chosen.length} onChange={(v) => setShow("components", v)} />
        </Line>
      </Group>
      {forces.length > 0 && (
        <Group>
          {forces.map((f) => (
            <Line
              key={f.id}
              label={
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: vectorStyle(exp, "applied").color }} />
                  <VecLetter text={f.label} />
                </span>
              }
              note={`(${bodies.find((b) => b.id === f.body)?.label ?? ""})`}
            >
              <Field label={t("Size")} value={f.F} onChange={(v) => setForce(f.id, { F: v })} unit="N" step={0.1} min={0} width="w-[78px]" />
              <Field label={t("Direction")} value={f.angle} onChange={(v) => setForce(f.id, { angle: v })} unit="°" step={5} width="w-[64px]" />
              <button type="button" title={t("Delete")} aria-label={t("Delete")} onClick={() => api.remove(f.id)} className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-hover hover:text-(--lab-red)">
                <Trash2 size={14} />
              </button>
            </Line>
          ))}
        </Group>
      )}
      <button type="button" onClick={addForce} disabled={!chosen.length} className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-subtle text-[13px] font-medium text-ink transition-colors hover:bg-hover disabled:opacity-40">
        <Plus size={14} />
        {t("Add a force")}
      </button>
    </Pane>
  );
}

function ExperimentPanel({ exp, api, noConditions }: { exp: Experiment; api: PanelApi; noConditions?: boolean }) {
  const { t } = useLab();
  const d = exp.display;
  const setD = (patch: Partial<Experiment["display"]>) => api.display((e) => ({ ...e, display: { ...e.display, ...patch } }));
  const scene = SCENES[exp.scene];
  const kinds = Object.keys(VECTOR_DEFAULTS) as VectorKind[];
  const vl = d.vecLook ?? {};
  const setVl = (patch: NonNullable<typeof d.vecLook>) => setD({ vecLook: { ...vl, ...patch } });
  const gl = d.gridLook ?? {};
  const setGl = (patch: NonNullable<typeof d.gridLook>) => setD({ gridLook: { ...gl, ...patch } });
  // the objects that move: the vectors shown are switched for all of them
  const movable = exp.elements.filter((e): e is Body => e.kind === "body" && !e.fixed);
  const setShow = (k: OverlayKey, v: boolean) => api.display((e) => ({ ...e, elements: e.elements.map((x) => (x.kind === "body" && !x.fixed ? { ...x, show: { ...x.show, [k]: v } } : x)) }));
  const per = api.sim ? vectorScales(exp, api.sim, api.frame).perCm : null;
  return (
    <>
      <ResultsPane exp={exp} api={api} />
      {!noConditions && <ConditionsPane exp={exp} api={api} open={false} />}
      <Pane title={t("Display")} open={false}>
        <Group>
          <Line label={t("Axes and origin")}>
            <Switch label={t("Axes and origin")} checked={d.axes.on} onChange={(v) => setD({ axes: { ...d.axes, on: v } })} />
          </Line>
          {d.axes.on && launchPinned(exp) && (
            // a study: its own O is the default; the user can put O elsewhere (drag it on the scene, or type it here)
            <Line label={t("Origin O")} note={d.origin ? t("put elsewhere by you") : `${t("default")}: ${t(ORIGIN_NOTE[studyOf(exp) as Study] ?? "at the launch point")}`}>
              {d.origin ? (
                <Btn onClick={() => api.display((e) => ({ ...e, display: { ...e.display, origin: undefined } }))}>{t("Back to the default O")}</Btn>
              ) : (
                <span className="text-[13px] text-muted">{t("default")}</span>
              )}
            </Line>
          )}
          {d.axes.on && (
            <>
              <Line label={t("Origin x")}>
                <Field label={t("Origin x")} value={axesOf(exp).x} onChange={(v) => api.display((e) => setOrigin(e, { x: v }))} unit="m" step={0.05} />
              </Line>
              <Line label={t("Origin y")}>
                <Field label={t("Origin y")} value={axesOf(exp).y} onChange={(v) => api.display((e) => setOrigin(e, { y: v }))} unit="m" step={0.05} />
              </Line>
              <Line label={t("Axes angle")}>
                <Field label={t("Axes angle")} value={axesOf(exp).angle} onChange={(v) => api.display((e) => setOrigin(e, { angle: v }))} unit="°" step={5} />
              </Line>
            </>
          )}
        </Group>
        {exp.stopOnLanding && studyOf(exp) !== "fall" && (
          <Group>
            <Line label={t("Summit S")} note={t("and its height H")}>
              <Switch label={t("Summit S")} checked={d.summit !== false} onChange={(v) => setD({ summit: v })} />
            </Line>
            <Line label={t("Impact point I")} note={t("and the range d = OI")}>
              <Switch label={t("Impact point I")} checked={d.range !== false} onChange={(v) => setD({ range: v })} />
            </Line>
          </Group>
        )}
        {movable.length > 0 && (
          // what the moving object leaves behind it: its path, its images and their names (for every moving object)
          <Group>
            <Line label={t("Trajectory")} note={t("the line of its path")}>
              <Switch label={t("Trajectory")} checked={movable.every((b) => !!b.show.trajectory)} onChange={(v) => setShow("trajectory", v)} />
            </Line>
            <Line label={t("Chronophotography")} note={t("its images every τ")}>
              <Switch label={t("Chronophotography")} checked={movable.every((b) => !!b.show.chrono)} onChange={(v) => setShow("chrono", v)} />
            </Line>
            {movable.some((b) => b.show.chrono) && (
              <Line label={t("Names of the images")} note="M₀, M₁, M₂…">
                <Switch label={t("Names of the images")} checked={d.chronoNames !== false} onChange={(v) => setD({ chronoNames: v ? undefined : false })} />
              </Line>
            )}
          </Group>
        )}
        <Group>
          <Line label={t("Interval τ")} note={t("between two images")}>
            <Field label={t("Chronophotography τ")} value={d.tau} onChange={(v) => setD({ tau: v })} unit="s" step={exp.scene === "space" ? 60 : 0.01} min={scene.dt} />
          </Line>
          <Line label={t("Decimals")}>
            <Field label={t("Decimals")} value={d.decimals} onChange={(v) => setD({ decimals: Math.round(v) })} step={1} min={0} max={8} width="w-[64px]" />
          </Line>
        </Group>
        <Group>
          <Line label={t("Plain white background")}>
            <Switch label={t("Plain white background")} checked={d.plainBg} onChange={(v) => setD({ plainBg: v })} />
          </Line>
        </Group>
      </Pane>
      <AddVectorsPane exp={exp} api={api} />
      <Pane title={t("Vectors")} open={false}>
        {movable.length > 0 && (
          <Group>
            {studyVectors(exp, t).map(([k, name]) => (
              <Line key={k} label={name}>
                <Switch label={name} checked={movable.every((b) => !!b.show[k])} onChange={(v) => setShow(k, v)} />
              </Line>
            ))}
            <Line label={t("Values by the vectors")} note={t("e.g. 14.1 m/s")}>
              <Switch label={t("Values by the vectors")} checked={!!vl.values} onChange={(v) => setVl({ values: v || undefined })} />
            </Line>
            <Line label={t("Vectors zoom with the scene")} note={t("zoom in on an object to explain its forces")}>
              <Switch label={t("Vectors zoom with the scene")} checked={!vl.screen} onChange={(v) => setVl({ screen: v ? undefined : true })} />
            </Line>
          </Group>
        )}
        <Group>
          <div className="flex flex-col gap-2 px-3.5 py-2.5">
            <span className="text-[13px] text-ink">{t("Line thickness")}</span>
            <Segmented
              label={t("Line thickness")}
              value={vl.width ?? "normal"}
              options={[
                { value: "thin", label: t("Thin") },
                { value: "normal", label: t("Normal") },
                { value: "thick", label: t("Thick") },
              ]}
              onChange={(v) => setVl({ width: v === "normal" ? undefined : v })}
            />
          </div>
          <div className="flex flex-col gap-2 px-3.5 py-2.5">
            <span className="text-[13px] text-ink">{t("Letter size")}</span>
            <Segmented
              label={t("Letter size")}
              value={vl.text ?? "normal"}
              options={[
                { value: "small", label: t("Small") },
                { value: "normal", label: t("Normal") },
                { value: "large", label: t("Large") },
              ]}
              onChange={(v) => setVl({ text: v === "normal" ? undefined : v })}
            />
          </div>
        </Group>
        <Group>
          <Line label={t("Automatic scale")} note={t("round values: 1 cm ↔ 1, 2, 2.5 or 5 ×10ⁿ")}>
            <Switch
              label={t("Automatic scale")}
              checked={d.scale.auto}
              onChange={(v) => {
                // turned off: the values in use are kept, so the arrows do not jump
                const per = !v && api.sim ? vectorScales(exp, api.sim, api.frame).perCm : null;
                setD({ scale: per ? { auto: false, force: per.force, velocity: per.velocity, acceleration: per.acceleration } : { ...d.scale, auto: v } });
              }}
            />
          </Line>
          {d.scale.auto && per && (
            <Line label={t("In use")}>
              <span className="text-end text-[12px] leading-snug tabular-nums text-muted">
                1 cm ↔ {+per.force.toPrecision(4)} N
                <br />1 cm ↔ {+per.velocity.toPrecision(4)} m/s
                <br />1 cm ↔ {+per.acceleration.toPrecision(4)} m/s²
              </span>
            </Line>
          )}
          {!d.scale.auto && (
            <>
              <Line label={`${t("Forces")}: 1 cm ↔`}>
                <Field label={t("Forces")} value={d.scale.force} onChange={(v) => setD({ scale: { ...d.scale, force: v } })} unit="N" step={0.1} min={1e-9} />
              </Line>
              <Line label={`${t("Velocity")}: 1 cm ↔`}>
                <Field label={t("Velocity")} value={d.scale.velocity} onChange={(v) => setD({ scale: { ...d.scale, velocity: v } })} unit="m/s" step={0.1} min={1e-9} />
              </Line>
              <Line label={`${t("Acceleration")}: 1 cm ↔`}>
                <Field label={t("Acceleration")} value={d.scale.acceleration} onChange={(v) => setD({ scale: { ...d.scale, acceleration: v } })} unit="m/s²" step={0.1} min={1e-9} />
              </Line>
            </>
          )}
          <Line label={t("Scale on the sheet")} note={t("1 cm arrows, bottom right")}>
            <Switch label={t("Scale on the sheet")} checked={vl.legend !== false} onChange={(v) => setVl({ legend: v ? undefined : false })} />
          </Line>
        </Group>
      </Pane>
      <Pane title={t("Grid and graduations")} open={false}>
        <Group>
          <Line label={t("Graph paper")}>
            <Switch label={t("Graph paper")} checked={d.grid} onChange={(v) => setD({ grid: v })} />
          </Line>
          {d.grid && (
            <>
              <Line label={t("Squares follow the zoom")} note={t("otherwise a square has a fixed size")}>
                <Switch label={t("Squares follow the zoom")} checked={!(gl.step && gl.step > 0)} onChange={(v) => setGl({ step: v ? undefined : 1 })} />
              </Line>
              {gl.step && gl.step > 0 ? (
                <Line label={t("1 square =")}>
                  <Field label={t("1 square =")} value={gl.step} onChange={(v) => setGl({ step: v })} unit="m" step={0.5} min={1e-6} />
                </Line>
              ) : null}
              <Line label={t("Millimetre lines")} note={t("ten small squares in a square")}>
                <Switch label={t("Millimetre lines")} checked={gl.minor !== false} onChange={(v) => setGl({ minor: v ? undefined : false })} />
              </Line>
              <div className="flex flex-col gap-2 px-3.5 py-2.5">
                <span className="text-[13px] text-ink">{t("Lines")}</span>
                <Segmented
                  label={t("Lines")}
                  value={gl.strength ?? "medium"}
                  options={[
                    { value: "light", label: t("Light") },
                    { value: "medium", label: t("Medium") },
                    { value: "strong", label: t("Strong") },
                  ]}
                  onChange={(v) => setGl({ strength: v === "medium" ? undefined : v })}
                />
              </div>
            </>
          )}
        </Group>
        <Group>
          <Line label={t("Graduations on the axes")} note={!d.axes.on ? t("needs the axes") : axesOf(exp).angle !== 0 ? t("axes not turned only") : t("the values in metres")}>
            <Switch label={t("Graduations on the axes")} checked={!!gl.numbers} disabled={!d.axes.on || axesOf(exp).angle !== 0} onChange={(v) => setGl({ numbers: v || undefined })} />
          </Line>
        </Group>
      </Pane>
      <Pane title={t("Vector colours and labels")} open={false}>
        <Group>
          {kinds.map((k) => {
            const st = vectorStyle(exp, k);
            const set = (patch: Partial<typeof st>) => setD({ vectors: { ...d.vectors, [k]: { ...st, ...patch } } });
            const name = t(k[0].toUpperCase() + k.slice(1));
            return (
              <div key={k} className="flex min-h-11 items-center gap-2 px-3.5 py-1.5 text-[13px]">
                <input type="color" aria-label={name} value={st.color} onChange={(e) => set({ color: e.target.value })} className="h-6 w-6 shrink-0 cursor-pointer rounded-full border-0 bg-transparent p-0" />
                <span className="min-w-0 flex-1 truncate text-ink">{name}</span>
                <input aria-label={name} value={st.label} onChange={(e) => set({ label: e.target.value })} className="h-8 w-11 rounded-lg bg-(--lab-field) text-center font-serif italic text-ink shadow-[0_0_0_1px_rgba(0,0,0,0.07)] outline-none focus:ring-[3px] focus:ring-accent/40" />
                <Switch label={t("Show the label")} checked={!st.hidden} onChange={(v) => set({ hidden: !v })} />
              </div>
            );
          })}
        </Group>
        <button type="button" onClick={() => setD({ vectors: {} })} className="flex h-9 w-full items-center justify-center rounded-xl bg-subtle text-[13px] font-medium text-ink transition-colors hover:bg-hover">
          {t("Back to the textbook defaults")}
        </button>
      </Pane>
      <Pane title={t("Card")} open={false}>
        <Group>
          <Line label={t("Show the card on the scene")} note={t("the aim and what to observe, at the top left")}>
            <Switch label={t("Show the card on the scene")} checked={!!d.cardShown} onChange={(v) => setD({ cardShown: v || undefined })} />
          </Line>
        </Group>
        <Group>
          <div className="flex flex-col gap-1.5 px-3.5 py-2.5">
            <span className="text-[13px] text-muted">{t("Aim")}</span>
            <Text multiline value={exp.card?.aim ?? ""} onChange={(v) => api.display((e) => ({ ...e, card: { aim: v, observe: e.card?.observe ?? "" } }))} />
          </div>
          <div className="flex flex-col gap-1.5 px-3.5 py-2.5">
            <span className="text-[13px] text-muted">{t("What to observe")}</span>
            <Text multiline value={exp.card?.observe ?? ""} onChange={(v) => api.display((e) => ({ ...e, card: { aim: e.card?.aim ?? "", observe: v } }))} />
          </div>
        </Group>
      </Pane>
      {exp.changes.length > 0 && (
        <Pane title={t("Changes during the run")} open={false}>
          <Group>
            {exp.changes.map((c, k) => (
              <div key={k} className="flex min-h-10 items-center gap-1 px-3.5 py-1.5 text-xs text-ink">
                <span className="flex-1 truncate">
                  t = {c.t.toFixed(exp.display.decimals)} s · {changeText(c, exp, t)}
                </span>
                <button type="button" title={t("Delete")} onClick={() => api.display((e) => ({ ...e, changes: e.changes.filter((_, j) => j !== k) }))} className="grid h-6 w-6 place-items-center rounded text-muted hover:bg-hover">
                  <X size={13} />
                </button>
              </div>
            ))}
          </Group>
        </Pane>
      )}
    </>
  );
}

const PROP_NAMES: Record<string, string> = { mu: "friction", muS: "static friction", mass: "mass", k: "stiffness", F: "force", angle: "direction", rho: "density", M: "mass", g: "g", airK: "air resistance", bounceE: "restitution" };

export function changeText(c: Experiment["changes"][number], exp: Experiment, t: (s: string) => string) {
  const el = exp.elements.find((e) => e.id === c.target);
  const who = el?.kind === "body" ? ` (${el.label})` : "";
  const name = el?.kind === "tank" && c.prop === "k" ? "fluid friction" : PROP_NAMES[c.prop] ?? c.prop;
  return `${t(name)}${who} ${t("changed")}: ${+c.from.toPrecision(4)} → ${+c.to.toPrecision(4)}`;
}
