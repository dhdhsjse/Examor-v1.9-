"use client";
// Electricity Lab, study of parts: the bottom dock (the model) and the summary of the cell, the DC motor and the
// loudspeaker / microphone.

import { SymbolBody } from "../schematic/symbols";
import { S } from "../strings";
import { Segmented } from "../ui/kit";
import { CELL_MODELS, type CellModel, MOTOR_MODELS, type MotorModel, SOUND_MODELS, type SoundModel } from "./p5";
import { InfoPanel } from "./panel";

const DOCK = "e-glass pointer-events-auto flex max-w-full flex-col items-center gap-2.5 rounded-[22px] px-3 pb-3 pt-2.5";

function ModelDock<T extends string>({
  value,
  models,
  names,
  onChange,
}: {
  value: T;
  models: T[];
  names: Record<T, string>;
  onChange: (v: T) => void;
}) {
  return (
    <div className={DOCK} data-testid="study-dock">
      <Segmented
        label={S.study.model}
        value={value}
        onChange={onChange}
        options={models.map((v) => ({ value: v, label: names[v], testid: `study-model-${v}` }))}
      />
    </div>
  );
}

export const CellDock = ({ model, set }: { model: CellModel; set: (m: CellModel) => void }) => (
  <ModelDock value={model} models={CELL_MODELS} names={S.study.cell.models} onChange={set} />
);
export const MotorDock = ({ model, set }: { model: MotorModel; set: (m: MotorModel) => void }) => (
  <ModelDock value={model} models={MOTOR_MODELS} names={S.study.motor.models} onChange={set} />
);
export const SoundDock = ({ model, set }: { model: SoundModel; set: (m: SoundModel) => void }) => (
  <ModelDock value={model} models={SOUND_MODELS} names={S.study.speaker.models} onChange={set} />
);

const symbol = (kind: Parameters<typeof SymbolBody>[0]["kind"]) => (
  <svg viewBox="-34 -22 68 44" className="h-11 w-[68px]" aria-hidden>
    <SymbolBody kind={kind} />
  </svg>
);

export function CellInfo({ model }: { model: CellModel }) {
  const C = S.study.cell;
  return (
    <InfoPanel
      name={C.name}
      what={C.what}
      symbols={symbol("battery")}
      formulas={["U = E − r · I", "I = E / (R + r)", "Icc = E / r", "Zn → Zn²⁺ + 2e⁻", "Cu²⁺ + 2e⁻ → Cu"]}
      unit={C.unit}
      uses={C.uses}
      modelName={C.models[model]}
      modelText={C.modelText[model]}
    />
  );
}

export function MotorInfo({ model }: { model: MotorModel }) {
  const M = S.study.motor;
  return (
    <InfoPanel
      name={M.name}
      what={M.what}
      symbols={symbol("motor")}
      formulas={["F = I · ℓ · B", "U = E′ + r · I", "E′ = k · ω", "Pe = U · I", "Pm = E′ · I"]}
      unit={M.unit}
      uses={M.uses}
      modelName={M.models[model]}
      modelText={M.modelText[model]}
    />
  );
}

export function SoundInfo({ model }: { model: SoundModel }) {
  const P = S.study.speaker;
  return (
    <InfoPanel
      name={P.name}
      what={P.what}
      symbols={
        <>
          {symbol("speaker")}
          {symbol("microphone")}
        </>
      }
      formulas={["F = I · ℓ · B", "e = B · ℓ · v", "T = 1 / f", "λ = v / f"]}
      unit={P.unit}
      uses={P.uses}
      modelName={P.models[model]}
      modelText={P.modelText[model]}
    />
  );
}
