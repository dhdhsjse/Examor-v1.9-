"use client";
// Electricity Lab, study of parts: the bottom dock (model and values) and the summary of the resistor, the lamp and the
// diode. The resistor's dock reads its colour bands.

import { LAMP_RATINGS, LED_COLORS } from "../catalog/parts";
import { SymbolBody } from "../schematic/symbols";
import { S } from "../strings";
import { Popup, Segmented } from "../ui/kit";
import {
  DIODE_MODELS,
  type DiodeKind,
  type DiodeModel,
  type DiodeState,
  LAMP_KEYS,
  LAMP_MODELS,
  type LampModel,
  type LampState,
  LED_KEYS,
  RES_MODELS,
  RES_POWER,
  RES_VALUES,
  type ResModel,
  type ResState,
  fmtOhm,
  resistorBands,
} from "./dc";
import { Field, InfoPanel, bidi } from "./panel";

const DOCK = "e-glass pointer-events-auto flex max-w-full flex-col items-center gap-2.5 rounded-[22px] px-3 pb-3 pt-2.5";
const ROW = "flex flex-wrap items-end justify-center gap-x-5 gap-y-2 px-1";

// ---- the resistor ----------------------------------------------------------------------------------------------------
export function ResDock({ res, setRes }: { res: ResState; setRes: (p: Partial<ResState>) => void }) {
  const T = S.study;
  const R = T.resistor;
  const bands = res.model === "wirewound" ? [] : resistorBands(res.ohms, res.model === "metal" ? 3 : 2);
  return (
    <div className={DOCK} data-testid="study-dock">
      <Segmented
        label={T.model}
        value={res.model}
        onChange={(v: ResModel) => setRes({ model: v })}
        options={RES_MODELS.map((v) => ({ value: v, label: R.models[v], testid: `study-model-${v}` }))}
      />
      <div className={ROW}>
        <Field label={T.value}>
          <Popup
            label={T.value}
            small
            value={res.ohms}
            onChange={(v) => setRes({ ohms: v })}
            options={RES_VALUES.map((x) => ({ value: x, label: fmtOhm(x) }))}
          />
        </Field>
        <Field label={R.power}>
          <span className="flex h-6 items-center text-[12px] font-medium tabular-nums text-(--e-ink-2)">{RES_POWER[res.model]} W</span>
        </Field>
        {bands.length > 0 && (
          <Field label={R.code}>
            <div className="flex h-6 items-center gap-1" data-testid="study-bands" dir="ltr">
              {bands.map((b, k) => (
                <span
                  key={k}
                  title={R.colors[b.name]}
                  className="flex h-6 items-center gap-1 rounded-[7px] bg-(--e-field) pe-1.5 ps-1 text-[11px] font-medium tabular-nums text-(--e-ink)"
                >
                  <span className="h-4 w-2.5 rounded-[3px] shadow-[inset_0_0_0_0.5px_rgb(0_0_0/0.3)]" style={{ background: b.color }} />
                  {b.says}
                </span>
              ))}
              <span className="ps-1 text-[12px] font-semibold text-(--e-accent-ink)">= {fmtOhm(res.ohms)}</span>
            </div>
          </Field>
        )}
      </div>
    </div>
  );
}

export function ResInfo({ model }: { model: ResModel }) {
  const R = S.study.resistor;
  return (
    <InfoPanel
      name={R.name}
      what={R.what}
      symbols={
        <svg viewBox="-34 -22 68 44" className="h-11 w-[68px]" aria-hidden>
          <SymbolBody kind="resistor" />
        </svg>
      }
      formulas={["U = R · I", "P = U · I = R · I²", "R = ρ · ℓ / S", "R = R₁ + R₂", "1/R = 1/R₁ + 1/R₂"]}
      unit={R.unit}
      uses={R.uses}
      modelName={R.models[model]}
      modelText={R.modelText[model]}
    />
  );
}

// ---- the lamp ----------------------------------------------------------------------------------------------------------
export function LampDock({ lamp, setLamp }: { lamp: LampState; setLamp: (p: Partial<LampState>) => void }) {
  const T = S.study;
  const L = T.lamp;
  return (
    <div className={DOCK} data-testid="study-dock">
      <Segmented
        label={T.model}
        value={lamp.model}
        onChange={(v: LampModel) => setLamp({ model: v })}
        options={LAMP_MODELS.map((v) => ({ value: v, label: L.models[v], testid: `study-model-${v}` }))}
      />
      <div className={ROW}>
        <Field label={L.rating}>
          <Popup
            label={L.rating}
            small
            value={lamp.rating}
            onChange={(v) => setLamp({ rating: v })}
            options={LAMP_KEYS.map((k) => ({ value: k, label: `${LAMP_RATINGS[k].u} V · ${LAMP_RATINGS[k].i} A` }))}
          />
        </Field>
      </div>
    </div>
  );
}

export function LampInfo({ model }: { model: LampModel }) {
  const L = S.study.lamp;
  return (
    <InfoPanel
      name={L.name}
      what={L.what}
      symbols={
        <svg viewBox="-34 -22 68 44" className="h-11 w-[68px]" aria-hidden>
          <SymbolBody kind="lamp" />
        </svg>
      }
      formulas={["P = U · I", "R = U / I", "E = P · t"]}
      unit={L.unit}
      uses={L.uses}
      modelName={L.models[model]}
      modelText={L.modelText[model]}
    />
  );
}

// ---- the diode ---------------------------------------------------------------------------------------------------------
export function DiodeDock({ diode, setDiode }: { diode: DiodeState; setDiode: (p: Partial<DiodeState>) => void }) {
  const T = S.study;
  const D = T.diode;
  return (
    <div className={DOCK} data-testid="study-dock">
      <Segmented
        label={T.model}
        value={diode.model}
        onChange={(v: DiodeModel) => setDiode({ model: v })}
        options={DIODE_MODELS.map((v) => ({ value: v, label: D.models[v], testid: `study-model-${v}` }))}
      />
      <div className={ROW}>
        {diode.model === "led" ? (
          <Field label={D.color}>
            <Popup
              label={D.color}
              small
              value={diode.color}
              onChange={(v) => setDiode({ color: v })}
              options={LED_KEYS.map((k) => ({ value: k, label: bidi(`${D.colors[k as keyof typeof D.colors] ?? k} · ${LED_COLORS[k].vf} V`) }))}
            />
          </Field>
        ) : (
          <Field label={D.kind}>
            <Popup
              label={D.kind}
              small
              value={diode.kind}
              onChange={(v: DiodeKind) => setDiode({ kind: v })}
              options={(["silicon", "schottky"] as DiodeKind[]).map((k) => ({
                value: k,
                label: bidi(`${D.kinds[k]} · ${k === "silicon" ? "0.65" : "0.3"} V`),
              }))}
            />
          </Field>
        )}
      </div>
    </div>
  );
}

export function DiodeInfo({ model }: { model: DiodeModel }) {
  const D = S.study.diode;
  return (
    <InfoPanel
      name={D.name}
      what={D.what}
      symbols={
        <>
          <svg viewBox="-34 -22 68 44" className="h-11 w-[68px]" aria-hidden>
            <SymbolBody kind="diode" />
          </svg>
          {model === "led" && (
            <svg viewBox="-34 -22 68 44" className="h-11 w-[68px]" aria-hidden>
              <SymbolBody kind="led" />
            </svg>
          )}
        </>
      }
      formulas={["U < Us : I ≈ 0", "U ≈ Us : I > 0", "I = (E − Us) / R"]}
      unit={D.unit}
      uses={D.uses}
      modelName={D.models[model]}
      modelText={D.modelText[model]}
    />
  );
}
