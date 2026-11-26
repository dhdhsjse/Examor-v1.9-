import { specOf } from "../catalog/glass";
import { layout, type Item, type Pose } from "./bench";
import { emptyContent, mix, solidMass, take, takeSolids, volumeOf, type Content } from "./contents";
import { closed, stopperIn } from "./gas";
import { colorOf } from "./measure";
import { lowerFirst, upperFirst } from "./layers";
import { blend, mixAll, pourIntoPlume } from "./mixing";
import { isStirred } from "./heat";
import { settle } from "./reactions";
import { pourFromRecipe, recipeOf, WASH_BOTTLE } from "./reagents";
import { brimOf, holdsLiquid, levelAt, volumeAt } from "./vessel";

// Moving liquid about (pure: a new state each time). Rough pouring from a bottle or a container into another, the precise
// tools (the pipette filled to its line and emptied, the burette's stopcock), emptying into the sink. What does not land in a
// container lands on the bench (a spill); what is poured past the brim spills over. Glassware keeps a film of what it held.
// The facts are returned as events (the lab's event log): a spill, an overflow, a volumetric flask filled past its mark.

export interface Spill {
  /** where on the table, mm */
  x: number;
  mL: number;
  color: string;
}

export type EventType = "spill" | "overflow" | "pastMark" | "popped" | "pop" | "relit" | "extinguished";
export interface LabEvent {
  /** simulated time, s */
  t: number;
  type: EventType;
  mL?: number;
  /** the component concerned (its kind) */
  kind?: string;
}

export interface Wet {
  items: Item[];
  spills: Spill[];
  /** the bench's mixing: instant (the default) or realistic (mixing.ts) */
  mixing?: "instant" | "realistic";
}

export interface Result extends Wet {
  events: Omit<LabEvent, "t">[];
}

const filmOf = (kind: string) => specOf(kind).film ?? 0;
const vol = (i: Item | undefined) => volumeOf(i?.content);
/** the item with this content (none when it is empty) */
const set = (items: Item[], id: string, content: Content | undefined): Item[] =>
  items.map((i) => {
    if (i.id !== id) return i;
    const next: Item = { ...i };
    if (content && (volumeOf(content) > 1e-9 || solidMass(content) > 1e-9)) next.content = content;
    else delete next.content;
    return next;
  });

/** opening narrower than this (mm) without a funnel: part of a rough pour misses */
export const NARROW = 7;
/** the part that misses a narrow opening */
export const MISS = 0.35;

/** something poured from: a reagent bottle, the wash bottle, or glassware with more than its film in it */
export function canPourFrom(item: Item, items?: readonly Item[]): boolean {
  const s = specOf(item.kind);
  if (items && stopperIn(items, item.id)) return false;
  return !!s.source || vol(item) > filmOf(item.kind) + 1e-6 || (vol(item) <= 1e-9 && solidMass(item.content) > 0);
}

/** what a pour from it moves: liquid (mL), or solid (g: a jar's spatula-fuls, a dry container's solid tipped out) */
export function pourUnit(item: Item): "mL" | "g" {
  if (specOf(item.kind).family === "jar") return "g";
  return vol(item) <= 1e-9 && solidMass(item.content) > 0 ? "g" : "mL";
}

/** the container that receives what is poured onto `id`: itself, or, for a funnel, the container its stem is in */
export function receiverOf(items: readonly Item[], id: string): string | null {
  const it = items.find((i) => i.id === id);
  if (!it) return null;
  if (specOf(it.kind).family === "funnel") return it.rel.t === "in" ? receiverOf(items, it.rel.target) : null;
  if (stopperIn(items, it.id)) return null; // stoppered
  return holdsLiquid(it.kind) && it.rel.t !== "lying" && !specOf(it.kind).source ? it.id : null;
}

/** something poured onto: a container standing or held, or a funnel in one */
export const canPourInto = (items: readonly Item[], id: string) => receiverOf(items, id) !== null;

export function addSpill(spills: Spill[], x: number, part: Content): Spill[] {
  const mL = volumeOf(part);
  if (mL <= 1e-6) return spills;
  const near = spills.findIndex((s) => Math.abs(s.x - x) < 40);
  const color = colorOf(part);
  if (near < 0) return [...spills, { x: Math.round(x), mL, color }];
  return spills.map((s, k) => (k === near ? { ...s, mL: s.mL + mL, color } : s));
}

/** `part` arriving in a container: it may overflow (the excess spills beside it) or pass a volumetric flask's mark */
function arrive(w: Wet, receiver: string, part: Content, poses: Map<string, Pose>): Result {
  const it = w.items.find((i) => i.id === receiver)!;
  const s = specOf(it.kind);
  const before = vol(it);
  // realistic mixing: a plume, unless the container is stirred (on a stirrer that is on: it mixes in at once)
  let content =
    w.mixing === "realistic"
      ? isStirred(w.items, receiver)
        ? blend(pourIntoPlume(it.content, part))
        : pourIntoPlume(it.content, part)
      : settle(mix(it.content, part), [it.content, part]);
  let spills = w.spills;
  const events: Result["events"] = [];
  const brim = brimOf(it.kind);
  if (volumeOf(content) > brim) {
    // (what spills over is mixed: the plume goes with it first; of two layers, the upper one)
    const over = upperFirst(mixAll(content), volumeOf(content) - brim, w.mixing === "realistic");
    content = over.rest;
    spills = addSpill(spills, poses.get(receiver)!.x + s.w / 2 + 10, over.part);
    events.push({ type: "overflow", kind: it.kind, mL: volumeOf(over.part) });
  }
  const after = volumeOf(content);
  if (s.family === "volumetric" && s.capacity && before <= s.capacity + 0.05 && after > s.capacity + 0.05)
    events.push({ type: "pastMark", kind: it.kind });
  return { items: set(w.items, receiver, content), spills, events };
}

/** what the source gives: `mL` from a stock, or up to all but its film from glassware (of two layers, the upper one first:
 *  it is poured from the mouth) */
function draw(items: Item[], id: string, mL: number, realistic = false): { items: Item[]; part: Content } {
  const it = items.find((i) => i.id === id)!;
  const s = specOf(it.kind);
  if (s.family === "jar") {
    const part = emptyContent();
    part.solids = { [it.kind]: mL };
    return { items, part };
  }
  if (s.source)
    return {
      items,
      part: pourFromRecipe(recipeOf(it.kind)!, mL, it.bottle?.C),
    };
  if (vol(it) <= 1e-9 && solidMass(it.content) > 0) {
    const { part, rest } = takeSolids(it.content!, mL);
    return { items: set(items, id, rest), part };
  }
  const can = Math.max(0, vol(it) - filmOf(it.kind));
  // a liquid poured out is mixed as it goes (its plume); two layers are not
  const { part, rest } = upperFirst(mixAll(it.content!), Math.min(mL, can), realistic);
  return { items: set(items, id, rest), part };
}

/** what a stopcock lets out (a separating funnel's, a burette's): up to all but its film, its lower layer first */
function drawLower(items: Item[], id: string, mL: number, realistic: boolean): { items: Item[]; part: Content } {
  const it = items.find((i) => i.id === id)!;
  const can = Math.max(0, vol(it) - filmOf(it.kind));
  const { part, rest } = lowerFirst(mixAll(it.content!), Math.min(mL, can), realistic);
  return { items: set(items, id, rest), part };
}

/** A rough pour of `mL` from `source` onto `target` (a container, or a funnel in one). A narrow opening without a funnel
 *  catches only part of it (not from the wash bottle, which squirts). `exact` (the fast pour): all of it lands. */
export function pour(w: Wet, source: string, target: string, mL: number, exact = false): Result {
  const receiver = receiverOf(w.items, target);
  if (!receiver || receiver === source || mL <= 0 || stopperIn(w.items, source)) return { ...w, events: [] };
  const poses = layout(w.items);
  const d = draw(w.items, source, mL, w.mixing === "realistic");
  let part = d.part;
  let spills = w.spills;
  const events: Result["events"] = [];
  const src = w.items.find((i) => i.id === source)!;
  const rec = w.items.find((i) => i.id === receiver)!;
  const viaFunnel = target !== receiver || w.items.some((i) => i.rel.t === "in" && i.rel.target === receiver && specOf(i.kind).family === "funnel");
  if (!exact && !viaFunnel && src.kind !== WASH_BOTTLE && (specOf(rec.kind).opening?.r ?? 99) < NARROW) {
    const miss = take(part, volumeOf(part) * MISS);
    part = miss.rest;
    spills = addSpill(spills, poses.get(receiver)!.x, miss.part);
    if (volumeOf(miss.part) > 0) events.push({ type: "spill", mL: volumeOf(miss.part) });
  }
  const r = arrive({ items: d.items, spills, mixing: w.mixing }, receiver, part, poses);
  return { ...r, events: [...events, ...r.events] };
}

/** Into the sink: all but the film. */
export function emptyToSink(w: Wet, id: string): Wet {
  const it = w.items.find((i) => i.id === id);
  if (!it?.content) return w;
  return { ...w, items: draw(w.items, id, Infinity).items };
}

/** the container a pipette's tip is in (null when it is not in one) */
const pipetteIn = (items: readonly Item[], id: string) => {
  const it = items.find((i) => i.id === id);
  return it && it.rel.t === "in" ? it.rel.target : null;
};

/** A pipette filled to its line (a graduated one: to its zero) from the container its tip is in, as far as the liquid
 *  above the tip allows (what was in it mixes in: a pipette not rinsed with the solution dilutes it). */
export function pipetteFill(w: Wet, id: string): Wet {
  const it = w.items.find((i) => i.id === id);
  const from = pipetteIn(w.items, id);
  if (!it || !from) return w;
  const s = specOf(it.kind);
  const src = w.items.find((i) => i.id === from)!;
  const full = s.family === "pipetteGrad" ? volumeAt(it.kind, s.h - 28) : (s.capacity ?? 0) + filmOf(it.kind);
  const need = Math.max(0, full - vol(it));
  // the liquid above the tip (the tip sits a few mm over the container's floor)
  const tipLevel = (specOf(src.kind).opening?.floor ?? 3) + 5; // its tip is 3 mm over the floor: 2 mm of liquid above it
  const above = Math.max(0, vol(src) - volumeAt(src.kind, tipLevel));
  const got = Math.min(need, above);
  if (got <= 0) return w;
  // (its tip near the floor: of two layers, the lower one)
  const { part, rest } = lowerFirst(mixAll(src.content!), got, w.mixing === "realistic");
  const items = set(set(w.items, from, rest), id, settle(mix(it.content, part)));
  return { ...w, items };
}

/** A pipette emptied (all it delivers; a graduated one: `mL` of it) into the container its tip is in, or onto the bench. */
export function pipetteDeliver(w: Wet, id: string, mL?: number): Result {
  const it = w.items.find((i) => i.id === id);
  if (!it?.content) return { ...w, events: [] };
  const can = Math.max(0, vol(it) - filmOf(it.kind));
  const amount = Math.min(can, mL ?? can);
  const d = draw(w.items, id, amount);
  const poses = layout(w.items);
  const into = pipetteIn(w.items, id);
  const receiver = into ? receiverOf(w.items, into) : null;
  if (receiver) return arrive({ items: d.items, spills: w.spills, mixing: w.mixing }, receiver, d.part, poses);
  return {
    items: d.items,
    spills: addSpill(w.spills, poses.get(id)!.x, d.part),
    events: [{ type: "spill", mL: volumeOf(d.part) }],
  };
}

/** The container a burette's drops fall into: of those whose opening is right under its tip (or round it), the highest. */
export function underTip(items: readonly Item[], id: string): string | null {
  const poses = layout(items);
  const p = poses.get(id);
  if (!p) return null;
  let best: { id: string; top: number } | null = null;
  for (const c of items) {
    if (c.id === id) continue;
    const cs = specOf(c.kind);
    const cp = poses.get(c.id)!;
    const rid = receiverOf(items, c.id);
    if (!rid || cp.lying) continue;
    const top = cp.b + cs.h;
    const r = cs.family === "funnel" ? cs.w / 2 : (cs.opening?.r ?? 0);
    if (Math.abs(cp.x - p.x) > r || cp.b > p.b) continue;
    if (!best || top > best.top) best = { id: c.id, top };
  }
  return best?.id ?? null;
}

/** `mL` let out of a burette's or a separating funnel's stopcock: into what is under its tip, or onto the bench. A separating
 *  funnel lets out its lower layer first; closed (a stopper in, no hole open), nothing comes out (no air gets in over it). */
export function buretteFlow(w: Wet, id: string, mL: number): Result {
  const it = w.items.find((i) => i.id === id);
  if (!it?.content || mL <= 0) return { ...w, events: [] };
  const sep = specOf(it.kind).family === "sepFunnel";
  if (sep && closed(w.items, it)) return { ...w, events: [] };
  const d = drawLower(w.items, id, mL, w.mixing === "realistic");
  if (volumeOf(d.part) <= 0) return { ...w, events: [] };
  const poses = layout(w.items);
  const under = underTip(w.items, id);
  const receiver = under ? receiverOf(w.items, under) : null;
  if (receiver) return arrive({ items: d.items, spills: w.spills, mixing: w.mixing }, receiver, d.part, poses);
  return {
    items: d.items,
    spills: addSpill(w.spills, poses.get(id)!.x, d.part),
    events: [{ type: "spill", mL: volumeOf(d.part) }],
  };
}

/** Glassware laid down (it could not stand) spills what it held, all but its film. */
export function layDownSpills(w: Wet): Result {
  const poses = layout(w.items);
  let { items, spills } = w;
  const events: Result["events"] = [];
  for (const it of w.items) {
    if (it.rel.t !== "lying" || vol(it) <= filmOf(it.kind) + 1e-6) continue;
    const d = draw(items, it.id, Infinity);
    items = d.items;
    spills = addSpill(spills, poses.get(it.id)!.x, d.part);
    events.push({ type: "spill", mL: volumeOf(d.part), kind: it.kind });
  }
  return { items, spills, events };
}

/** the level of the liquid in an item, mm from its bottom (0 when empty) */
export const levelOf = (item: Item) => (item.content ? levelAt(item.kind, volumeOf(item.content)) : 0);
