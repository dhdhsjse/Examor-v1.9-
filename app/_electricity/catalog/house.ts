// Electricity Lab: the house installation (1AM home wiring, 3AM energy, 4AM safety). One part holds the whole
// installation: mains (230 V, neutral earthed at the transformer), the energy meter, the 30 mA differential breaker, two
// circuits with their breakers (or fuses), a lamp with its switch, two sockets with appliances, the earth of the house, a
// person and a phase tester. Its wiring is fixed (it is in the walls); what students change are its settings and faults.
// Values are effective (RMS) values: a resistive load behaves on 230 V~ as on 230 V⎓.

import type { Part, PropValue } from "../core/doc";
import type { ElementResult, ElementSpec, PartDef, PropDef } from "./parts";

type Reader = (key: string) => ElementResult | undefined;

export const MAINS = { v: 230, r: 0.3 };
/** the shared earth: the ground under the house and the person */
export const EARTH = "@earth:gnd";
export const HOUSE = {
  /** the house's earth electrode, and the neutral's at the transformer */
  rEarth: 20,
  rNeutralEarth: 1,
  rcdTrip: 0.03,
  lightBreaker: 10,
  socketBreaker: 16,
  /** insulation fault inside the washing machine (phase to its case) */
  rFault: 5,
  /** a phase tester's resistor: the current through it and the body lights its lamp */
  rTester: 1e6,
  testerLit: 1e-4,
  pricePerKWh: 4.18,
};

export const APPLIANCES: Record<string, { label: string; watts: number; metal?: boolean; filament?: boolean }> = {
  none: { label: "Nothing", watts: 0 },
  kettle: { label: "Kettle 2000 W", watts: 2000 },
  heater: { label: "Heater 2000 W", watts: 2000 },
  lamp: { label: "Desk lamp 60 W", watts: 60, filament: true },
  tv: { label: "Television 100 W", watts: 100 },
  washer: { label: "Washing machine 2200 W", watts: 2200, metal: true },
};

export const BODY: Record<string, { label: string; r: number }> = {
  wet: { label: "Barefoot, wet", r: 1000 },
  dry: { label: "Barefoot, dry", r: 2000 },
  shoes: { label: "Rubber-soled shoes", r: 200000 },
};

/** places a person or a tester can touch, and the inner point each one is */
export const TOUCH: Record<string, { label: string; node: string }> = {
  none: { label: "Nothing", node: "" },
  socketL: { label: "Socket 1: phase hole", node: "_s1L" },
  socketN: { label: "Socket 1: neutral hole", node: "_s1N" },
  lampHolder: { label: "The lamp's holder", node: "_lampA" },
  bareWire: { label: "A bare phase wire", node: "_L1" },
  case2: { label: "Socket 2 appliance's case", node: "_case2" },
};

const yesNo = (key: string, label: string): PropDef => ({
  key,
  label,
  options: [
    { value: true, label: "Yes" },
    { value: false, label: "No" },
  ],
});
const pick = (key: string, label: string, table: Record<string, { label: string }>): PropDef => ({
  key,
  label,
  options: Object.entries(table).map(([value, t]) => ({ value, label: t.label })),
});

export const HOUSE_DEFAULTS: Record<string, PropValue> = {
  protection: "breakers",
  rcdFitted: true,
  rcdOn: true,
  lightOn: true,
  socketsOn: true,
  lightSwitch: false,
  switchOn: "phase",
  app1: "kettle",
  app2: "washer",
  app1On: false,
  app2On: false,
  earthed: true,
  fault: false,
  cordShort: false,
  touch: "none",
  body: "dry",
  tester: "none",
};

const get = (p: Part, k: string) => p.props[k] ?? HOUSE_DEFAULTS[k];
const on = (p: Part, k: string) => get(p, k) === true;
const filamentR = (rHot: number, iRated: number) => (i: number) => rHot * (0.12 + 0.88 * Math.min(1.6, Math.abs(i) / iRated) ** 0.85);

function appliance(slot: 1 | 2, p: Part): ElementSpec[] {
  const a = APPLIANCES[String(get(p, `app${slot}`))] ?? APPLIANCES.none;
  const L = `_s${slot}L`;
  const N = `_s${slot}N`;
  const out: ElementSpec[] = [];
  if (a.watts > 0 && on(p, `app${slot}On`)) {
    const r = (MAINS.v * MAINS.v) / a.watts;
    out.push(a.filament ? { type: "R", key: `app${slot}`, a: L, b: N, r, rOf: filamentR(r, a.watts / MAINS.v) } : { type: "R", key: `app${slot}`, a: L, b: N, r });
  }
  if (a.metal) {
    // the metal case: joined to the earth wire (if it is connected), and to the phase if the insulation is damaged
    if (on(p, "earthed")) out.push({ type: "R", key: `pe${slot}`, a: `_case${slot}`, b: "_PE", r: 0.1 });
    if (on(p, "fault")) out.push({ type: "R", key: `fault${slot}`, a: L, b: `_case${slot}`, r: HOUSE.rFault });
  }
  return out;
}

export const house: PartDef = {
  kind: "house",
  name: "House installation",
  category: "house" as PartDef["category"],
  mount: "bench",
  labelPrefix: "H",
  props: [
    pick("protection", "Circuit protection", { breakers: { label: "Circuit breakers" }, fuses: { label: "Fuses" } }),
    yesNo("rcdFitted", "Differential breaker 30 mA fitted"),
    pick("switchOn", "Lamp switch is on the", { phase: { label: "Phase" }, neutral: { label: "Neutral" } }),
    pick("app1", "Socket 1", APPLIANCES),
    pick("app2", "Socket 2", APPLIANCES),
    yesNo("earthed", "Earth wire connected"),
    yesNo("fault", "Insulation fault in socket 2's appliance"),
    yesNo("cordShort", "Damaged cord on socket 1 (short circuit)"),
    pick("touch", "The person touches", TOUCH),
    pick("body", "The person stands", BODY),
    pick("tester", "Phase tester on", TOUCH),
  ],
  defaults: HOUSE_DEFAULTS,
  elements(p) {
    const els: ElementSpec[] = [
      // mains: the transformer's phase and neutral; the neutral is earthed there
      { type: "V", key: "mains", a: "_Lt", b: "_Nt", emf: MAINS.v, r: MAINS.r },
      { type: "R", key: "nEarth", a: "_Nt", b: EARTH, r: HOUSE.rNeutralEarth },
      // the energy meter on the phase
      { type: "R", key: "meter", a: "_Lt", b: "_L0", r: 0.01 },
      { type: "R", key: "nIn", a: "_Nt", b: "_N0", r: 0.01 },
      // the house's earth electrode
      { type: "R", key: "earth", a: "_PE", b: EARTH, r: HOUSE.rEarth },
    ];
    // differential breaker on phase and neutral (or straight through when there is none)
    const rcd = !on(p, "rcdFitted") || on(p, "rcdOn");
    els.push({ type: "SW", key: "rcdL", a: "_L0", b: "_L1", closed: rcd }, { type: "SW", key: "rcdN", a: "_N0", b: "_N1", closed: rcd });
    // lighting circuit: breaker, switch (on the phase or, wrongly, on the neutral) and the lamp
    els.push({ type: "SW", key: "brkLight", a: "_L1", b: "_La", closed: on(p, "lightOn") });
    const lampR = (MAINS.v * MAINS.v) / 100;
    const lamp: ElementSpec = { type: "R", key: "lamp", a: "_lampA", b: "_lampB", r: lampR, rOf: filamentR(lampR, 100 / MAINS.v) };
    if (get(p, "switchOn") === "phase")
      els.push({ type: "SW", key: "switch", a: "_La", b: "_lampA", closed: on(p, "lightSwitch") }, lamp, { type: "R", key: "lampN", a: "_lampB", b: "_N1", r: 0.01 });
    else
      els.push({ type: "R", key: "lampL", a: "_La", b: "_lampA", r: 0.01 }, lamp, { type: "SW", key: "switch", a: "_lampB", b: "_N1", closed: on(p, "lightSwitch") });
    // sockets circuit
    els.push({ type: "SW", key: "brkSockets", a: "_L1", b: "_Ls", closed: on(p, "socketsOn") });
    for (const s of [1, 2] as const)
      els.push({ type: "R", key: `s${s}L`, a: "_Ls", b: `_s${s}L`, r: 0.02 }, { type: "R", key: `s${s}N`, a: `_s${s}N`, b: "_N1", r: 0.02 }, ...appliance(s, p));
    if (on(p, "cordShort") && get(p, "app1") !== "none" && on(p, "app1On")) els.push({ type: "R", key: "short", a: "_s1L", b: "_s1N", r: 0.05 });
    // the person: from what they touch, through the body, to the ground
    const touch = TOUCH[String(get(p, "touch"))];
    if (touch?.node) els.push({ type: "R", key: "body", a: touch.node, b: EARTH, r: (BODY[String(get(p, "body"))] ?? BODY.dry).r });
    // the phase tester: its resistor and the hand of whoever holds it (standing dry)
    const tester = TOUCH[String(get(p, "tester"))];
    if (tester?.node) els.push({ type: "R", key: "tester", a: tester.node, b: EARTH, r: HOUSE.rTester + BODY.dry.r });
    return els;
  },
};

/** What trips now (and when): circuit breakers or fuses on overload / short circuit, the differential breaker on a leak. */
export function houseTrips(p: Part, el: Reader): { ms: number; props: Record<string, PropValue> }[] {
  const out: { ms: number; props: Record<string, PropValue> }[] = [];
  const i = (k: string) => Math.abs(el(k)?.i ?? 0);
  const fuses = get(p, "protection") === "fuses";
  const circuit = (key: string, prop: string, rating: number) => {
    if (!on(p, prop)) return;
    const a = i(key);
    if (a > 5 * rating) out.push({ ms: fuses ? 30 : 10, props: { [prop]: false } });
    else if (a > rating) out.push({ ms: fuses ? 2500 : 1500, props: { [prop]: false } });
  };
  circuit("brkLight", "lightOn", HOUSE.lightBreaker);
  circuit("brkSockets", "socketsOn", HOUSE.socketBreaker);
  if (on(p, "rcdFitted") && on(p, "rcdOn") && leak(el) > HOUSE.rcdTrip) out.push({ ms: 30, props: { rcdOn: false } });
  return out;
}

/** current leaving the house other than by its neutral: what the differential breaker sees */
export const leak = (el: Reader) => Math.abs((el("rcdL")?.i ?? 0) + (el("rcdN")?.i ?? 0));

export interface HouseReadings {
  lamp: number;
  app1: number;
  app2: number;
  /** power drawn from the mains */
  total: number;
  leak: number;
  body: number;
  /** body current danger: none, felt, cannot let go, dangerous */
  danger: "none" | "felt" | "hold" | "danger";
  testerLit: boolean;
  /** potential of the second appliance's case (to the ground) */
  caseV: number;
  /** lamp brightness 0..1 */
  lampGlow: number;
}

export function houseReadings(el: Reader, vAt: (node: string) => number): HouseReadings {
  const p = (k: string) => Math.abs(el(k)?.p ?? 0);
  const body = Math.abs(el("body")?.i ?? 0);
  const lamp = p("lamp");
  return {
    lamp,
    app1: p("app1"),
    app2: p("app2"),
    total: Math.abs((el("meter")?.i ?? 0) * (vAt("_L0") - vAt("_N0"))),
    leak: leak(el),
    body,
    danger: body > 0.03 ? "danger" : body > 0.01 ? "hold" : body > 0.0005 ? "felt" : "none",
    testerLit: Math.abs(el("tester")?.i ?? 0) > HOUSE.testerLit,
    caseV: Math.abs(vAt("_case2") - vAt(EARTH.slice(1))),
    lampGlow: Math.max(0, Math.min(1, lamp / 100)),
  };
}
