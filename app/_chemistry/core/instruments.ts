import { massOf, specOf, surfaceOf, type Sensor } from "../catalog/glass";
import { layout, type Item, type Pose } from "./bench";
import { ROOM_T, volumeOf, type Content } from "./contents";
import { gasMass, P0, pressureOf, tubeFrom } from "./gas";
import { conductivity, contentMass, phOf } from "./measure";
import { bulkOf } from "./mixing";
import { headTemperature } from "./evaporation";
import { holdsLiquid, levelAt } from "./vessel";

// The instruments: where a sensor's tip is (in which liquid, under its surface or not), what it reads, and the balance.
// A sensor reads only when its sensing part is under the liquid (else the logger shows ---); the thermometer then reads the
// liquid, else the room.

export type Port = 1 | 2 | 3 | 4;
export const PORTS: readonly Port[] = [1, 2, 3, 4];

/** a cable: from a sensor's plug to a port of a data logger (one cable per sensor) */
export interface Cable {
  probe: string;
  logger: string;
  port: Port;
}

export interface Channel {
  /** over time (recorded by itself while the clock runs) or point by point (each point recorded with a typed x) */
  mode: "time" | "points";
  /** the x of point-by-point recording: its name with its unit, as typed ("C (mol/L)") */
  xName?: string;
  /** a computed column: its name with its unit, and its formula of x and y (step 8) */
  calc?: { name: string; expr: string };
  rows: { x: number; y: number }[];
}

export interface LoggerData {
  /** seconds between two readings over time */
  interval: number;
  channels: Partial<Record<Port, Channel>>;
}

export const INTERVALS: readonly number[] = [1, 2, 5, 10, 30, 60];
export const newLogger = (): LoggerData => ({ interval: 5, channels: {} });

/** a conductance cell's plates: area S (cm²) and distance L (cm) */
export const DEFAULT_CELL = { S: 1, L: 1 } as const;

/** The liquid a sensor's tip is in, and whether its sensing part is under the surface. */
export function dippedIn(items: readonly Item[], poses: Map<string, Pose>, id: string): { container: Item; under: boolean } | null {
  const it = items.find((i) => i.id === id);
  const p = poses.get(id);
  if (!it || !p || p.lying) return null;
  const sense = specOf(it.kind).sense ?? 10;
  let best: { container: Item; under: boolean; top: number } | null = null;
  for (const c of items) {
    if (c.id === id || !holdsLiquid(c.kind)) continue;
    const cp = poses.get(c.id)!;
    const cs = specOf(c.kind);
    if (cp.lying || Math.abs(cp.x - p.x) > (cs.opening?.r ?? cs.w / 2) || p.b < cp.b - 1 || p.b > cp.b + cs.h) continue;
    const level = cp.b + (c.content ? levelAt(c.kind, volumeOf(c.content)) : 0);
    const under = volumeOf(c.content) > 0 && p.b + sense <= level;
    if (!best || cp.b + cs.h < best.top) best = { container: c, under, top: cp.b + cs.h };
  }
  return best && { container: best.container, under: best.under };
}

/** what a sensor reads, in its unit (σ: S/m, G: mS, pH, T: °C, P: hPa); null: nothing to read (---) */
export function readSensor(items: readonly Item[], id: string, poses = layout(items)): number | null {
  const it = items.find((i) => i.id === id);
  const sensor = it ? specOf(it.kind).sensor : undefined;
  if (!it || !sensor) return null;
  // the distillation set-up's thermometer, at its vapour outlet
  if (specOf(it.kind).family === "distill") return headTemperature(items, id);
  if (sensor === "P") {
    // through its tube, the pressure in the stoppered container; else the room's
    const s = tubeFrom(items, id);
    const into = s && s.rel.t === "in" ? s.rel.target : null;
    return (into ? pressureOf(items, into) : P0) / 100;
  }
  const d = dippedIn(items, poses, id);
  // (a probe's tip is low in the liquid: what is not mixed in yet, near the surface, does not reach it)
  const content: Content | undefined = d?.under && d.container.content ? bulkOf(d.container.content) : undefined;
  if (sensor === "T") return content ? content.T : ROOM_T;
  if (!content) return null;
  if (sensor === "pH") return phOf(content);
  const sigma = conductivity(content);
  if (sigma === null) return null;
  if (sensor === "sigma") return sigma;
  const cell = it.cell ?? DEFAULT_CELL;
  return sigma * ((cell.S * 1e-4) / (cell.L * 1e-2)) * 1000; // G = σ·S/L, in mS
}

/** a quantity's symbol and unit, as the logger and the Data Drawer write them */
export const QUANTITY: Record<Sensor, { symbol: string; unit: string; decimals: (v: number) => number }> = {
  sigma: {
    symbol: "σ",
    unit: "S/m",
    decimals: (v) => (v >= 10 ? 2 : v >= 1 ? 3 : 4),
  },
  G: {
    symbol: "G",
    unit: "mS",
    decimals: (v) => (v >= 100 ? 1 : v >= 10 ? 2 : 3),
  },
  pH: { symbol: "pH", unit: "", decimals: () => 2 },
  T: { symbol: "θ", unit: "°C", decimals: () => 1 },
  P: { symbol: "P", unit: "hPa", decimals: () => 1 },
};

export function formatReading(sensor: Sensor, v: number | null): string {
  if (v === null) return "---";
  const q = QUANTITY[sensor];
  return `${v.toFixed(q.decimals(Math.abs(v)))}${q.unit ? ` ${q.unit}` : ""}`;
}

/** What a balance reads, g: everything standing on its pan (with what is in it), less its tare. */
export function balanceReading(items: readonly Item[], id: string): number {
  const bal = items.find((i) => i.id === id);
  if (!bal || !surfaceOf(bal.kind, 1)) return 0;
  const onPan = new Set(items.filter((i) => i.rel.t === "on" && i.rel.target === id).map((i) => i.id));
  // what is in those (a funnel in a flask on the pan) weighs too
  let grew = true;
  while (grew) {
    grew = false;
    for (const i of items) {
      if (i.rel.t === "in" && onPan.has(i.rel.target) && !onPan.has(i.id)) {
        onPan.add(i.id);
        grew = true;
      }
    }
  }
  let m = 0;
  for (const i of items) if (onPan.has(i.id)) m += massOf(i.kind) + contentMass(i.content) + gasMass(i.gas);
  return m - (bal.tare ?? 0);
}

/** Strips of pH paper dipped under a liquid take its pH (and keep its colour once taken out). The same list when nothing changes. */
export function markPapers(items: Item[]): Item[] {
  if (!items.some((i) => i.rel.t === "in" && specOf(i.kind).family === "strip")) return items;
  const poses = layout(items);
  let out: Item[] | null = null;
  items.forEach((it, k) => {
    if (it.rel.t !== "in" || specOf(it.kind).family !== "strip") return;
    const d = dippedIn(items, poses, it.id);
    const pH = d?.under && d.container.content ? phOf(d.container.content) : null;
    if (pH === null) return;
    const v = Math.round(pH * 10) / 10;
    if (v === it.paper) return;
    out ??= items.slice();
    out[k] = { ...it, paper: v };
  });
  return out ?? items;
}

/** the sensor a logger's port reads (through its cable), if any */
export const sensorOnPort = (cables: readonly Cable[], logger: string, port: Port) =>
  cables.find((c) => c.logger === logger && c.port === port)?.probe ?? null;
