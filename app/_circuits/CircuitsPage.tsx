"use client";

import { useState } from "react";
import CircuitStudio from "@/app/_components/circuit-studio/CircuitStudio";
import { handCircuitOn, keepCircuit, keptCircuit } from "@/app/_lib/circuit/handoff";
import { useAppLang } from "@/app/_lang/appLang";
import { translate, UiProvider } from "@/app/_lib/uiLang";

const go = (path: string) => window.location.assign(new URL(path, window.location.href).toString());
const nothing = () => {};

// 2D circuits: the Circuit Studio of the exam app, full screen. The drawing is kept as it changes (it is there again next time);
// "Convert to 3D" hands it to the 3D bench, which builds it with real modules and cables. Closing goes back to the Labs hub.
export default function CircuitsPage() {
  const lang = useAppLang();
  const [kept] = useState(keptCircuit);
  const [standalone] = useState(() => ({
    title: translate(lang, "2D circuits"),
    action: translate(lang, "Convert to 3D"),
    onAction: (config: Parameters<typeof handCircuitOn>[0]) => {
      keepCircuit(config);
      handCircuitOn(config);
      go("/electricity?from=circuit");
    },
    onChange: keepCircuit,
  }));
  return (
    <UiProvider lang={lang}>
      <CircuitStudio editing={kept} onInsert={nothing} onUpdate={nothing} onClose={() => go("/labs")} standalone={standalone} />
    </UiProvider>
  );
}
