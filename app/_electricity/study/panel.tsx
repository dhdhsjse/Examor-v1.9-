"use client";
// Electricity Lab, study of parts: pieces of the Study screen's panels shared by every part — the summary on the side and
// a named field of the bottom dock.

import { arabicText, currentLang } from "../i18n/lang";
import { S } from "../strings";

/** in Arabic, quantities such as "0.6–0.7 V" keep their order inside the sentence */
export const bidi = (s: string) => (currentLang() === "ar" ? arabicText(s) : s);
import { Caption, Group } from "../ui/kit";

/** the short summary of a part: what it is, its symbol, formulas, unit, uses, and a line on the model shown */
export function InfoPanel(p: {
  name: string;
  what: string;
  symbols: React.ReactNode;
  formulas: string[];
  unit: string;
  uses: string;
  modelName: string;
  modelText: string;
}) {
  const T = S.study;
  return (
    <aside
      className="flex w-[300px] shrink-0 flex-col gap-4 overflow-y-auto border-s border-(--e-sep) bg-(--e-sidebar) px-4 pb-5 pt-4"
      data-testid="study-info"
    >
      <div className="flex flex-col gap-1.5">
        <h2 className="text-[20px] font-semibold tracking-[-0.015em]">{p.name}</h2>
        <p className="text-[13px] leading-[1.45] text-(--e-ink-2)">{bidi(p.what)}</p>
      </div>
      <div className="flex flex-col gap-1.5">
        <Caption>{T.info.symbol}</Caption>
        <div className="flex items-center justify-center gap-6 rounded-xl bg-(--e-panel) py-3 text-(--e-ink) shadow-(--e-card-shadow)">
          {p.symbols}
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <Caption>{T.info.formulas}</Caption>
        <Group>
          {p.formulas.map((f) => (
            <div key={f} dir="ltr" className="flex min-h-8 items-center px-3 py-1 text-[13px] font-medium tabular-nums">
              {f}
            </div>
          ))}
        </Group>
      </div>
      <Text title={T.info.unit}>{bidi(p.unit)}</Text>
      <Text title={T.info.uses}>{bidi(p.uses)}</Text>
      <Text title={`${T.info.model} · ${p.modelName}`}>{bidi(p.modelText)}</Text>
    </aside>
  );
}

function Text({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <Caption>{title}</Caption>
      <p className="px-1 text-[13px] leading-[1.45] text-(--e-ink)">{children}</p>
    </div>
  );
}

/** a control with its name over it, in the bottom dock */
export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 text-[12px]">
      <span className="text-(--e-ink-2)">{label}</span>
      {children}
    </div>
  );
}
