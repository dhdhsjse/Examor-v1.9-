import { specOf } from "../catalog/glass";
import { boxOf, layout, type Item } from "../core/bench";
import { stopperIn } from "../core/gas";
import { labStore } from "../core/store";
import { ui } from "./uiState";

// The shelf's tools that are actions here, not things on the bench (asked by the user): dragged onto the bench (or onto
// something on it) they start what they do; clicked or double-clicked on the shelf, the same with nothing chosen.
//   Cable, delivery tube → the Connect tool (from the sensor, the stopper or stoppered container let go on);
//   spatula → pouring from the solid's jar let go on; dropper → pouring drops from the indicator bottle let go on;
//   pipette filler → the pipette let go on is filled; stopwatch → the clock starts (or stops);
//   electrolyser → graphite electrodes, where it is let go (into the container there).

export const ACTION_TOOLS = ["cable", "delivery-tube", "spatula", "dropper", "pipette-filler", "stopwatch", "electrolyser"] as const;
export const isActionTool = (kind: string) => (ACTION_TOOLS as readonly string[]).includes(kind);

/** what is under a point of the bench (mm, y up): the smallest thing there */
export function itemAt(items: readonly Item[], x: number, y: number, keep: (i: Item) => boolean = () => true): Item | undefined {
  const poses = layout(items);
  let best: { it: Item; area: number } | undefined;
  for (const it of items) {
    if (!keep(it)) continue;
    const b = boxOf(it, poses.get(it.id)!);
    if (x < b.x0 - 4 || x > b.x1 + 4 || y < b.y0 - 4 || y > b.y1 + 4) continue;
    const area = (b.x1 - b.x0) * (b.y1 - b.y0);
    if (!best || area < best.area) best = { it, area };
  }
  return best?.it;
}

/** an action tool let go at (x, y) on the bench (mm, y up), or used from the shelf (no point) */
export function runActionTool(kind: string, at?: { x: number; y: number }) {
  const snap = labStore.getSnapshot();
  const items = snap.bench.items;
  const actions = labStore.actions;
  const fam = (i: Item) => specOf(i.kind).family;
  const under = (keep: (i: Item) => boolean) => (at ? itemAt(items, at.x, at.y, keep) : undefined);
  switch (kind) {
    case "cable": {
      const sensor = under((i) => !!specOf(i.kind).sensor);
      ui.setTool("connect");
      if (sensor) ui.set({ connectFrom: sensor.id });
      return;
    }
    case "delivery-tube": {
      // (the solid stopper too: it becomes the one with a hole when the tube is laid)
      const hit = under((i) => fam(i) === "stopper" || !!stopperIn(items, i.id));
      const stopper = hit ? (fam(hit) === "stopper" ? hit : stopperIn(items, hit.id)) : undefined;
      ui.setTool("connect");
      if (stopper) ui.set({ connectFrom: stopper.id });
      return;
    }
    case "spatula":
    case "dropper": {
      const src = under((i) => fam(i) === (kind === "spatula" ? "jar" : "dropper"));
      if (src) ui.startPour(src.id);
      else ui.setTool("pour");
      return;
    }
    case "pipette-filler": {
      const p = under((i) => (fam(i) === "pipetteVol" || fam(i) === "pipetteGrad") && i.rel.t === "in");
      if (p) actions.pipetteFill(p.id);
      return;
    }
    case "stopwatch":
      if (snap.clock.playing) actions.pause();
      else actions.play();
      return;
    case "electrolyser":
      // (into the container under it; let go elsewhere, they lie on the table)
      if (at) actions.addItem("graphite-electrodes", Math.round(at.x), Math.round(at.y));
      return;
  }
}
