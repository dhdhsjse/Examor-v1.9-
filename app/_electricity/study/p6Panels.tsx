"use client";
// Electricity Lab, study of parts: the bottom dock (the model) and the summary of the fuse, the circuit breaker and the
// switches.

import { SymbolBody } from "../schematic/symbols";
import { S } from "../strings";
import { Segmented } from "../ui/kit";
import { BREAKER_MODELS, type BreakerModel, FUSE_MODELS, type FuseModel, SWITCH_MODELS, type SwitchModel } from "./p6";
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

export const FuseDock = ({ model, set }: { model: FuseModel; set: (m: FuseModel) => void }) => (
  <ModelDock value={model} models={FUSE_MODELS} names={S.study.fuse.models} onChange={set} />
);
export const BreakerDock = ({ model, set }: { model: BreakerModel; set: (m: BreakerModel) => void }) => (
  <ModelDock value={model} models={BREAKER_MODELS} names={S.study.breaker.models} onChange={set} />
);
export const SwitchDock = ({ model, set }: { model: SwitchModel; set: (m: SwitchModel) => void }) => (
  <ModelDock value={model} models={SWITCH_MODELS} names={S.study.switches.models} onChange={set} />
);

const symbol = (kind: Parameters<typeof SymbolBody>[0]["kind"]) => (
  <svg viewBox="-34 -22 68 44" className="h-11 w-[68px]" aria-hidden>
    <SymbolBody kind={kind} />
  </svg>
);

export function FuseInfo({ model }: { model: FuseModel }) {
  const F = S.study.fuse;
  return (
    <InfoPanel
      name={F.name}
      what={F.what}
      symbols={symbol("fuse")}
      formulas={["P = R · I²", "E = R · I² · t", "I ≤ 1.5 · In ⇒ t = ∞", "I = 10 · In ⇒ t ≈ 10 ms"]}
      unit={F.unit}
      uses={F.uses}
      modelName={F.models[model]}
      modelText={F.modelText[model]}
    />
  );
}

export function BreakerInfo({ model }: { model: BreakerModel }) {
  const B = S.study.breaker;
  return (
    <InfoPanel
      name={B.name}
      what={B.what}
      symbols={symbol("breaker")}
      formulas={["1.45 · In < I < 8 · In ⇒ t ≈ s … min", "I ≥ 8 · In ⇒ t ≈ 10 ms", "ΔI = Iph − IN ≥ 30 mA ⇒ t < 40 ms"]}
      unit={B.unit}
      uses={B.uses}
      modelName={B.models[model]}
      modelText={B.modelText[model]}
    />
  );
}

export function SwitchInfo({ model }: { model: SwitchModel }) {
  const W = S.study.switches;
  return (
    <InfoPanel
      name={W.name}
      what={W.what}
      symbols={symbol(model === "push" ? "button" : model === "twoway" ? "twoway" : "switch")}
      formulas={["UK ≈ 0 ⇔ I > 0", "I = 0 ⇔ UK = E"]}
      unit={W.unit}
      uses={W.uses}
      modelName={W.models[model]}
      modelText={W.modelText[model]}
    />
  );
}
