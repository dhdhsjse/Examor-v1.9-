// Electricity Lab: ready benches — each lesson's experiment laid out on the bench (sometimes already wired), opened as a new
// bench. No steps and no instructions: the student or the teacher uses it freely.

import { L } from "../i18n/lang";
import { type BenchDoc, CABLE_COLORS, type Part, type Wire, emptyDoc, newId } from "../core/doc";
import { defOf } from "./parts";

export interface ReadyBench {
  id: string;
  level: string;
  title: string;
  build(): Pick<BenchDoc, "parts" | "wires">;
}

/** a small builder: parts by name, cables between "<name>:<socket>" */
function bench(fn: (put: (name: string, kind: string, x: number, z: number, extra?: Partial<Part>) => void, wire: (a: string, b: string) => void) => void) {
  const parts: Part[] = [];
  const wires: Wire[] = [];
  const ids = new Map<string, string>();
  const labels = new Map<string, number>();
  const put = (name: string, kind: string, x: number, z: number, extra: Partial<Part> = {}) => {
    const def = defOf(kind)!;
    const n = (labels.get(def.labelPrefix) ?? 0) + 1;
    labels.set(def.labelPrefix, n);
    const id = newId(kind.slice(0, 3));
    ids.set(name, id);
    parts.push({ id, kind, label: `${def.labelPrefix}${n}`, x, z, rot: 0, props: {}, state: { ...def.initial }, ...extra });
  };
  const term = (t: string) => {
    const [name, socket] = t.split(":");
    return `${ids.get(name)}:${socket}`;
  };
  const wire = (a: string, b: string) => wires.push({ id: newId("w"), a: term(a), b: term(b), color: CABLE_COLORS[wires.length % CABLE_COLORS.length] });
  fn(put, wire);
  return { parts, wires };
}

export const READY: ReadyBench[] = [
  {
    id: "1am-circuit",
    level: "1AM",
    title: "What is an electric circuit?",
    build: () =>
      bench((put) => {
        put("g", "battery", -22, 6);
        put("l", "lamp", -6, -10);
        put("k", "switch", 8, 8);
        put("m", "motor", 10, -10);
        put("d", "ledModule", 24, 6);
      }),
  },
  {
    id: "1am-lighting",
    level: "1AM",
    title: "Lighting a lamp",
    build: () =>
      bench((put) => {
        put("g1", "battery", -22, 8);
        put("g2", "battery9", -22, -10);
        put("l1", "lamp", -2, -10, { props: { rating: "2V" } });
        put("l2", "lamp", 12, -10, { props: { rating: "4.5V" } });
        put("l3", "lamp", 26, -10, { props: { rating: "12V" } });
      }),
  },
  {
    id: "1am-series-parallel",
    level: "1AM",
    title: "Lamps in series and in parallel",
    build: () =>
      bench((put) => {
        put("g", "battery", -22, 6);
        put("k", "switch", -6, 10);
        put("l1", "lamp", 8, -8);
        put("l2", "lamp", 22, -8);
      }),
  },
  {
    id: "1am-two-way",
    level: "1AM",
    title: "Lighting from two places (two-way switches)",
    build: () =>
      bench((put, wire) => {
        put("g", "battery", -24, 8);
        put("k1", "twoway", -8, -8);
        put("k2", "twoway", 10, -8);
        put("l", "lamp", 24, 8);
        wire("g:+", "k1:c");
        wire("k1:1", "k2:1");
        wire("k1:2", "k2:2");
        wire("k2:c", "l:b");
        wire("l:a", "g:-");
      }),
  },
  {
    id: "1am-conductors",
    level: "1AM",
    title: "Conductors and insulators",
    build: () =>
      bench((put, wire) => {
        put("g", "battery", -20, 6);
        put("t", "tester", 0, -8);
        put("l", "lamp", 18, 6);
        wire("g:+", "t:a");
        wire("t:b", "l:b");
        wire("l:a", "g:-");
      }),
  },
  {
    id: "1am-short-circuit",
    level: "1AM",
    title: "The short circuit",
    build: () =>
      bench((put, wire) => {
        put("g", "battery", -22, 6);
        put("l1", "lamp", -4, -9);
        put("l2", "lamp", 12, -9);
        put("w", "steelwool", 16, 10);
        wire("g:+", "l1:b");
        wire("l1:a", "l2:b");
        wire("l2:a", "g:-");
      }),
  },
  {
    id: "1am-protection",
    level: "1AM",
    title: "Protecting a circuit",
    build: () =>
      bench((put, wire) => {
        put("g", "battery", -22, 6);
        put("f", "fuse", -6, -9, { props: { amps: 0.5 } });
        put("l", "lamp", 10, -9);
        put("q", "breaker", 12, 10, { props: { amps: 0.5 } });
        wire("g:+", "f:b");
        wire("f:a", "l:b");
        wire("l:a", "g:-");
      }),
  },
  // ---- 3AM ----
  {
    id: "3am-direction",
    level: "3AM",
    title: "The direction of the current",
    build: () =>
      bench((put) => {
        put("g", "battery", -22, 6);
        put("d", "ledModule", -2, -9);
        put("m", "motor", 14, -9);
        put("k", "switch", 12, 10);
      }),
  },
  {
    id: "3am-current",
    level: "3AM",
    title: "Measuring a current",
    build: () =>
      bench((put) => {
        put("g", "battery", -22, 6);
        put("k", "switch", -4, 10);
        put("l", "lamp", -4, -9);
        put("a", "ammeter", 14, -9, { props: { range: 1 } });
        put("x", "multimeter", 16, 10, { props: { dial: "A10" } });
      }),
  },
  {
    id: "3am-law-currents",
    level: "3AM",
    title: "The law of currents (series and parallel)",
    build: () =>
      bench((put) => {
        put("g", "supply", -24, 6, { props: { volts: 6 } });
        put("l1", "lamp", -6, -10, { props: { rating: "6V" } });
        put("l2", "lamp", 8, -10, { props: { rating: "6V" } });
        put("a1", "ammeter", -6, 10);
        put("a2", "ammeter", 8, 10);
        put("a3", "ammeter", 22, 0);
      }),
  },
  {
    id: "3am-law-voltages",
    level: "3AM",
    title: "Measuring voltages, the law of voltages",
    build: () =>
      bench((put) => {
        put("g", "supply", -24, 6, { props: { volts: 9 } });
        put("l", "lamp", -6, -10, { props: { rating: "6V" } });
        put("r", "resistorModule", 8, -10, { props: { ohms: 22 } });
        put("v1", "voltmeter", -6, 10);
        put("v2", "voltmeter", 8, 10);
        put("v3", "voltmeter", 22, 0);
      }),
  },
  {
    id: "3am-emf",
    level: "3AM",
    title: "The electromotive force of a generator",
    build: () =>
      bench((put, wire) => {
        put("g", "battery", -20, 6);
        put("x", "multimeter", -2, -9, { props: { dial: "V20" } });
        put("l", "lamp", 14, -9);
        put("k", "switch", 14, 10);
        wire("g:+", "x:V");
        wire("g:-", "x:COM");
      }),
  },
  {
    id: "3am-ohm",
    level: "3AM",
    title: "Ohm's law: an ohmic conductor",
    build: () =>
      bench((put, wire) => {
        put("g", "supply", -24, 6, { props: { volts: 0 } });
        put("a", "multimeter", -6, -10, { props: { dial: "A200m" } });
        put("r", "resistorModule", 12, -10, { props: { ohms: 47 } });
        put("v", "multimeter", 12, 10, { props: { dial: "V20" } });
        wire("g:+", "a:mA");
        wire("a:COM", "r:a");
        wire("r:b", "g:-");
        wire("r:a", "v:V");
        wire("r:b", "v:COM");
      }),
  },
  {
    id: "3am-lamp-curve",
    level: "3AM",
    title: "Is a lamp an ohmic conductor?",
    build: () =>
      bench((put, wire) => {
        put("g", "supply", -24, 6, { props: { volts: 0 } });
        put("a", "ammeter", -6, -10, { props: { range: 1 } });
        put("l", "lamp", 12, -10, { props: { rating: "6V" } });
        put("v", "multimeter", 12, 10, { props: { dial: "V20" } });
        wire("g:+", "a:+");
        wire("a:-", "l:b");
        wire("l:a", "g:-");
        wire("l:b", "v:V");
        wire("l:a", "v:COM");
      }),
  },
  {
    id: "3am-ohmmeter",
    level: "3AM",
    title: "Measuring a resistance with an ohmmeter",
    build: () =>
      bench((put) => {
        put("x", "multimeter", -20, 4, { props: { dial: "O200" } });
        put("r1", "resistorModule", -2, -10, { props: { ohms: 22 } });
        put("r2", "resistorModule", 12, -10, { props: { ohms: 47 } });
        put("r3", "resistorModule", 26, -10, { props: { ohms: 100 } });
        put("r4", "resistorModule", 12, 10, { props: { ohms: 470 } });
      }),
  },
  {
    id: "3am-rheostat",
    level: "3AM",
    title: "Changing the current with a rheostat",
    build: () =>
      bench((put, wire) => {
        put("g", "supply", -24, 6, { props: { volts: 6 } });
        put("rh", "rheostat", 0, -10, { props: { ohms: 33, pos: 0.5 } });
        put("l", "lamp", 20, -10, { props: { rating: "6V" } });
        put("k", "switch", 8, 10);
        wire("g:+", "rh:a");
        wire("rh:c", "l:b");
        wire("l:a", "k:b");
        wire("k:a", "g:-");
      }),
  },
  // ---- 2AM: magnetism ----
  {
    id: "2am-poles",
    level: "2AM",
    title: "Magnets and their poles",
    build: () =>
      bench((put) => {
        put("m1", "barMagnet", -12, -6);
        put("m2", "barMagnet", 12, -6);
        put("c1", "compass", -12, 8);
        put("c2", "compass", 12, 8);
      }),
  },
  {
    id: "2am-materials",
    level: "2AM",
    title: "Magnetic and non-magnetic materials",
    build: () =>
      bench((put) => {
        put("m", "barMagnet", 0, 8);
        ["iron", "steel", "nickel", "aluminium", "copper", "plastic", "wood", "glass"].forEach((material, k) =>
          put(`o${k}`, "objects", -21 + k * 6, -8, { props: { material } }),
        );
      }),
  },
  {
    id: "2am-spectrum",
    level: "2AM",
    title: "The magnetic spectrum (iron filings)",
    build: () =>
      bench((put) => {
        put("s1", "filings", -17, 0);
        put("m1", "barMagnet", -17, 0);
        put("s2", "filings", 17, 0);
        put("m2", "uMagnet", 17, 2);
      }),
  },
  {
    id: "2am-north",
    level: "2AM",
    title: "Finding north with a compass",
    build: () =>
      bench((put) => {
        put("c1", "compass", -14, 0);
        put("c2", "compass", 0, -8);
        put("c3", "compass", 14, 4);
        put("m", "barMagnet", 0, 14);
      }),
  },
  {
    id: "2am-oersted",
    level: "2AM",
    title: "Oersted's experiment",
    build: () =>
      bench((put, wire) => {
        put("g", "supply", -26, 6, { props: { volts: 6, ilim: 5 } });
        put("k", "switch", -10, 12);
        put("w", "oersted", 8, -2, { rot: 1 });
        put("c", "compass", 8, -2);
        wire("g:+", "k:b");
        wire("k:a", "w:a");
        wire("w:b", "g:-");
      }),
  },
  {
    id: "2am-electromagnet",
    level: "2AM",
    title: "The electromagnet",
    build: () =>
      bench((put, wire) => {
        put("g", "supply", -26, 6, { props: { volts: 6, ilim: 2 } });
        put("k", "switch", -10, 12);
        put("b", "coil", 6, -6, { props: { turns: 500, core: "iron" } });
        put("o1", "objects", 16, -6, { props: { material: "steel" } });
        put("o2", "objects", 18, 2, { props: { material: "iron" } });
        put("c", "compass", -6, -6);
        wire("g:+", "k:b");
        wire("k:a", "b:a");
        wire("b:b", "g:-");
      }),
  },
  {
    id: "2am-motor",
    level: "2AM",
    title: "The electric motor",
    build: () =>
      bench((put, wire) => {
        put("g", "supply", -22, 6, { props: { volts: 4, ilim: 1 } });
        put("k", "switch", -2, 10);
        put("m", "motor", 14, -6);
        wire("g:+", "k:b");
        wire("k:a", "m:b");
        wire("m:a", "g:-");
      }),
  },
  // ---- 2AS: magnetic field, Laplace force ----
  {
    id: "2as-coil-field",
    level: "2AS",
    title: "The magnetic field of a coil",
    build: () =>
      bench((put, wire) => {
        put("g", "supply", -26, 6, { props: { volts: 1, ilim: 2 } });
        put("a", "ammeter", -10, -10, { props: { range: 1 } });
        put("b", "coil", 8, -6, { props: { turns: 500, core: "none" } });
        put("t", "teslameter", 8, 3.5);
        wire("g:+", "a:+");
        wire("a:-", "b:a");
        wire("b:b", "g:-");
      }),
  },
  {
    id: "2as-laplace",
    level: "2AS",
    title: "Laplace force: the two-rail experiment",
    build: () =>
      bench((put, wire) => {
        put("g", "supply", -28, 8, { props: { volts: 3, ilim: 2 } });
        put("k", "switch", -14, 14);
        put("r", "laplace", 8, -4);
        wire("g:+", "k:b");
        wire("k:a", "r:a");
        wire("r:b", "g:-");
      }),
  },
  {
    id: "2as-speaker",
    level: "2AS",
    title: "The loudspeaker",
    build: () =>
      bench((put, wire) => {
        put("g", "supply", -20, 6, { props: { volts: 1, ilim: 1 } });
        put("k", "switch", -2, 10);
        put("hp", "speaker", 14, -6);
        wire("g:+", "k:b");
        wire("k:a", "hp:b");
        wire("hp:a", "g:-");
      }),
  },
  // ---- 4AM: alternating current, static electricity ----
  {
    id: "4am-alternator",
    level: "4AM",
    title: "Producing an alternating voltage",
    build: () =>
      bench((put, wire) => {
        put("g", "alternator", -20, 4, { props: { speed: 1 } });
        put("o", "oscilloscope", 4, -8, { props: { tdiv: 0.2, v1: 1 } });
        put("l", "lamp", 22, 10, { props: { rating: "2V" } });
        wire("g:b", "o:Y1");
        wire("g:a", "o:GND");
      }),
  },
  {
    id: "4am-scope",
    level: "4AM",
    title: "The oscilloscope: period and maximum voltage",
    build: () =>
      bench((put, wire) => {
        put("g", "acSupply", -20, 6, { props: { volts: 6, freq: 50 } });
        put("o", "oscilloscope", 6, -8, { props: { tdiv: 0.005, v1: 2 } });
        wire("g:b", "o:Y1");
        wire("g:a", "o:GND");
      }),
  },
  {
    id: "4am-measure",
    level: "4AM",
    title: "Measuring an alternating voltage and current",
    build: () =>
      bench((put, wire) => {
        put("g", "acSupply", -22, 6, { props: { volts: 6, freq: 50 } });
        put("x1", "multimeter", -4, -9, { props: { dial: "AAC200m" } });
        put("l", "lamp", 14, -9, { props: { rating: "6V" } });
        put("x2", "multimeter", 14, 10, { props: { dial: "VAC20" } });
        wire("g:b", "x1:mA");
        wire("x1:COM", "l:b");
        wire("l:a", "g:a");
        wire("l:b", "x2:V");
        wire("l:a", "x2:COM");
      }),
  },
  {
    id: "4am-led-ac",
    level: "4AM",
    title: "Direct or alternating? An LED tells",
    build: () =>
      bench((put, wire) => {
        put("g", "acSupply", -20, 6, { props: { volts: 6, freq: 1 } });
        put("d1", "ledModule", 0, -9, { props: { color: "red" } });
        put("d2", "ledModule", 16, -9, { props: { color: "green" } });
        // the two LEDs face opposite ways: each lights on one half of the period
        wire("g:b", "d1:+");
        wire("d1:-", "g:a");
        wire("g:b", "d2:-");
        wire("d2:+", "g:a");
      }),
  },
  {
    id: "4am-rubbing",
    level: "4AM",
    title: "Electrification by rubbing",
    build: () =>
      bench((put) => {
        put("r1", "rod", -14, -8, { props: { material: "glass" } });
        put("r2", "rod", -14, 6, { props: { material: "plastic" } });
        put("p", "paperBits", 10, 0);
      }),
  },
  {
    id: "4am-electroscope",
    level: "4AM",
    title: "The electroscope: contact and influence",
    build: () =>
      bench((put) => {
        put("e", "electroscope", 10, -4);
        put("r1", "rod", -16, -8, { props: { material: "glass", hold: "hand" } });
        put("r2", "rod", -16, 8, { props: { material: "plastic", hold: "hand" } });
      }),
  },
  {
    id: "4am-forces",
    level: "4AM",
    title: "Charged bodies attract or repel each other",
    build: () =>
      bench((put) => {
        put("r1", "rod", 0, -4, { props: { material: "glass", hold: "pivot" } });
        put("r2", "rod", -14, 12, { props: { material: "glass" } });
        put("r3", "rod", 14, 12, { props: { material: "plastic" } });
      }),
  },
  // ---- 1AS ----
  {
    id: "1as-coulomb",
    level: "1AS",
    title: "Coulomb's law: charges and distance",
    build: () =>
      bench((put) => {
        put("p", "rod", 0, -6, { props: { material: "glass", hold: "pivot" } });
        put("r1", "rod", 2, 10, { props: { material: "plastic", hold: "pivot" } });
        put("r2", "rod", -20, 14, { props: { material: "glass" } });
      }),
  },
  // ---- 2AS: energy ----
  {
    id: "2as-joule",
    level: "2AS",
    title: "The Joule effect",
    build: () =>
      bench((put, wire) => {
        put("g", "supply", -26, 6, { props: { volts: 6, ilim: 2 } });
        put("a", "ammeter", -8, -10, { props: { range: 1 } });
        put("c", "calorimeter", 12, -8, { props: { ohms: 10, water: 200 } });
        put("v", "multimeter", 12, 11, { props: { dial: "V20" } });
        wire("g:+", "a:+");
        wire("a:-", "c:b");
        wire("c:a", "g:-");
        wire("c:b", "v:V");
        wire("c:a", "v:COM");
      }),
  },
  {
    id: "2as-energy-chain",
    level: "2AS",
    title: "Electrical energy: a motor lifts a load",
    build: () =>
      bench((put, wire) => {
        put("g", "supply", -26, 6, { props: { volts: 6, ilim: 2 } });
        put("k", "switch", -10, 13);
        put("a", "ammeter", -8, -10, { props: { range: 1 } });
        put("m", "hoist", 14, -8, { props: { mass: 200 } });
        put("v", "multimeter", 16, 11, { props: { dial: "V20" } });
        wire("g:+", "k:b");
        wire("k:a", "a:+");
        wire("a:-", "m:b");
        wire("m:a", "g:-");
        wire("m:b", "v:V");
        wire("m:a", "v:COM");
      }),
  },
  // ---- 3AS: capacitor, coil, oscillations ----
  {
    id: "3as-rc-switch",
    level: "3AS",
    title: "Charging and discharging a capacitor (RC)",
    build: () =>
      bench((put, wire) => {
        put("g", "supply", -28, 6, { props: { volts: 6, ilim: 1 } });
        put("k", "twoway", -12, 12);
        put("r", "resistorModule", -6, -10, { props: { ohms: 1000 } });
        put("c", "capacitor", 12, -10, { props: { farads: 1e-3 } });
        put("v", "multimeter", 14, 10, { props: { dial: "V20" } });
        // position 1: the supply charges C through R; position 2: C discharges through R
        wire("g:+", "k:1");
        wire("k:c", "r:a");
        wire("r:b", "c:a");
        wire("c:b", "g:-");
        wire("k:2", "c:b");
        wire("c:a", "v:V");
        wire("c:b", "v:COM");
      }),
  },
  {
    id: "3as-rc-gbf",
    level: "3AS",
    title: "RC with a signal generator and an oscilloscope",
    build: () =>
      bench((put, wire) => {
        put("g", "gbf", -26, 6, { props: { wave: "square01", freq: 1, amp: 5 } });
        put("r", "resistorModule", -6, -10, { props: { ohms: 1000 } });
        put("c", "capacitor", 12, -10, { props: { farads: 1e-4 } });
        put("o", "oscilloscope", 14, 10, { props: { tdiv: 0.1, v1: 1, v2: 1 } });
        wire("g:out", "r:a");
        wire("r:b", "c:a");
        wire("c:b", "g:gnd");
        wire("g:out", "o:Y1");
        wire("c:a", "o:Y2");
        wire("c:b", "o:GND");
      }),
  },
  {
    id: "3as-rl",
    level: "3AS",
    title: "The current in a coil (RL)",
    build: () =>
      bench((put, wire) => {
        put("g", "supply", -28, 6, { props: { volts: 6, ilim: 1 } });
        put("k", "switch", -12, 12);
        put("b", "inductor", -4, -10, { props: { henry: 1, r: 10 } });
        put("r", "resistorModule", 14, -10, { props: { ohms: 47 } });
        put("o", "oscilloscope", 14, 10, { props: { tdiv: 0.01, v1: 2, v2: 2 } });
        wire("g:+", "k:b");
        wire("k:a", "b:a");
        wire("b:b", "r:a");
        wire("r:b", "g:-");
        // the voltage across R shows the current: uR = R·i
        wire("r:a", "o:Y1");
        wire("r:b", "o:GND");
      }),
  },
  {
    id: "3as-rlc-free",
    level: "3AS",
    title: "Free oscillations (RLC)",
    build: () =>
      bench((put, wire) => {
        put("g", "supply", -28, 6, { props: { volts: 5, ilim: 1 } });
        put("k", "twoway", -12, 12);
        put("c", "capacitor", -4, -10, { props: { farads: 1e-4 } });
        put("b", "inductor", 14, -10, { props: { henry: 1, r: 10 } });
        put("o", "oscilloscope", 14, 10, { props: { tdiv: 0.02, v1: 2, v2: 2 } });
        // position 1: the supply charges C; position 2: C discharges into the coil
        wire("g:+", "k:1");
        wire("k:c", "c:a");
        wire("c:b", "g:-");
        wire("k:2", "b:a");
        wire("b:b", "c:b");
        wire("c:a", "o:Y1");
        wire("c:b", "o:GND");
      }),
  },
  {
    id: "3as-rlc-maintained",
    level: "3AS",
    title: "Maintained oscillations",
    build: () =>
      bench((put, wire) => {
        put("g", "supply", -28, 6, { props: { volts: 5, ilim: 1 } });
        put("k", "twoway", -12, 12);
        put("c", "capacitor", -4, -10, { props: { farads: 1e-4 } });
        put("b", "inductor", 14, -10, { props: { henry: 1, r: 10 } });
        put("n", "negR", 26, 4, { props: { ohms: 10 } });
        put("o", "oscilloscope", 6, 12, { props: { tdiv: 0.02, v1: 2, v2: 2 } });
        wire("g:+", "k:1");
        wire("k:c", "c:a");
        wire("c:b", "g:-");
        wire("k:2", "b:a");
        wire("b:b", "n:a");
        wire("n:b", "c:b");
        wire("c:a", "o:Y1");
        wire("c:b", "o:GND");
      }),
  },
  // ---- benches added with the parts that closed the plan's gaps ----
  {
    id: "1am-doorbell",
    level: "1AM",
    title: "A doorbell: push button and buzzer",
    build: () =>
      bench((put, wire) => {
        put("g", "battery", -20, 6);
        put("k", "button", -2, 12);
        put("b", "buzzer", 14, -4);
        wire("g:+", "k:a");
        wire("k:b", "b:+");
        wire("b:-", "g:-");
      }),
  },
  {
    id: "2am-permanent",
    level: "2AM",
    title: "Temporary and permanent magnets",
    build: () =>
      bench((put, wire) => {
        put("g", "supply", -30, 6, { props: { volts: 12, ilim: 2 } });
        put("k", "switch", -16, 14);
        put("b1", "coil", 0, -12, { props: { turns: 500, core: "iron" } });
        put("b2", "coil", 0, 4, { props: { turns: 500, core: "steel" } });
        put("o1", "objects", 10, -12, { props: { material: "steel" } });
        put("o2", "objects", 10, 4, { props: { material: "steel" } });
        wire("g:+", "k:b");
        wire("k:a", "b1:a");
        wire("b1:b", "b2:a");
        wire("b2:b", "g:-");
      }),
  },
  {
    id: "4am-pith",
    level: "4AM",
    title: "The pith ball: attraction, contact, repulsion",
    build: () =>
      bench((put) => {
        put("p", "pithBall", 8, 0);
        put("r1", "rod", -16, -8, { props: { material: "glass", hold: "hand" } });
        put("r2", "rod", -16, 8, { props: { material: "plastic", hold: "hand" } });
      }),
  },
  {
    id: "2as-microphone",
    level: "2AS",
    title: "The microphone",
    build: () =>
      bench((put, wire) => {
        put("m", "microphone", -16, 2, { props: { sound: "loud" } });
        put("o", "oscilloscope", 8, -6, { props: { tdiv: 0.002, v1: 0.02 } });
        wire("m:b", "o:Y1");
        wire("m:a", "o:GND");
      }),
  },
  {
    id: "2as-frame-motor",
    level: "2AS",
    title: "A coil in a magnet turns when a current flows",
    build: () =>
      bench((put, wire) => {
        put("g", "supply", -30, 8, { props: { volts: 2, ilim: 1 } });
        put("k", "switch", -14, 14);
        put("f", "frame", 6, -6);
        wire("g:+", "k:b");
        wire("k:a", "f:b");
        wire("f:a", "g:-");
      }),
  },
  {
    id: "2as-frame-generator",
    level: "2AS",
    title: "A coil turned in a magnet gives a voltage",
    build: () =>
      bench((put, wire) => {
        put("f", "frame", -12, -6, { props: { hand: 1 } });
        put("o", "oscilloscope", 14, -4, { props: { tdiv: 0.2, v1: 0.05 } });
        wire("f:b", "o:Y1");
        wire("f:a", "o:GND");
      }),
  },
  {
    id: "3as-caps-series",
    level: "3AS",
    title: "Two capacitors in series",
    build: () =>
      bench((put, wire) => {
        put("g", "supply", -30, 6, { props: { volts: 6, ilim: 1 } });
        put("k", "twoway", -14, 14);
        put("r", "resistorModule", -10, -10, { props: { ohms: 1000 } });
        put("c1", "capacitor", 6, -10, { props: { farads: 1e-3 } });
        put("c2", "capacitor", 22, -10, { props: { farads: 1e-3 } });
        put("v", "multimeter", 14, 12, { props: { dial: "V20" } });
        wire("g:+", "k:1");
        wire("k:c", "r:a");
        wire("r:b", "c1:a");
        wire("c1:b", "c2:a");
        wire("c2:b", "g:-");
        wire("k:2", "c2:b");
        wire("c1:a", "v:V");
        wire("c2:b", "v:COM");
      }),
  },
  {
    id: "3as-caps-parallel",
    level: "3AS",
    title: "Two capacitors in parallel",
    build: () =>
      bench((put, wire) => {
        put("g", "supply", -30, 6, { props: { volts: 6, ilim: 1 } });
        put("k", "twoway", -14, 14);
        put("r", "resistorModule", -10, -10, { props: { ohms: 1000 } });
        put("c1", "capacitor", 6, -10, { props: { farads: 1e-3 } });
        put("c2", "capacitor", 6, 2, { props: { farads: 1e-3 } });
        put("v", "multimeter", 22, 10, { props: { dial: "V20" } });
        wire("g:+", "k:1");
        wire("k:c", "r:a");
        wire("r:b", "c1:a");
        wire("c1:a", "c2:a");
        wire("c1:b", "g:-");
        wire("c2:b", "c1:b");
        wire("k:2", "c1:b");
        wire("c1:a", "v:V");
        wire("c1:b", "v:COM");
      }),
  },
  // ---- the house ----
  {
    id: "1am-house",
    level: "1AM",
    title: "Electricity at home",
    build: () => bench((put) => put("h", "house", 0, 0, { props: { app1: "lamp", app2: "tv" } })),
  },
  {
    id: "3am-energy",
    level: "3AM",
    title: "Energy and the electricity bill",
    build: () => bench((put) => put("h", "house", 0, 0, { props: { lightSwitch: true, app1: "kettle", app1On: true, app2: "tv", app2On: true } })),
  },
  {
    id: "4am-phase",
    level: "4AM",
    title: "Finding the phase",
    build: () => bench((put) => put("h", "house", 0, 0, { props: { tester: "socketL", app1: "lamp", app2: "tv" } })),
  },
  {
    id: "4am-neutral-switch",
    level: "4AM",
    title: "A switch on the neutral",
    build: () => bench((put) => put("h", "house", 0, 0, { props: { switchOn: "neutral", tester: "lampHolder", app1: "lamp", app2: "tv" } })),
  },
  {
    id: "4am-protection",
    level: "4AM",
    title: "Overload and short circuit at home",
    build: () => bench((put) => put("h", "house", 0, 0, { props: { app1: "kettle", app2: "heater" } })),
  },
  {
    id: "4am-earth",
    level: "4AM",
    title: "Earthing and the differential breaker",
    build: () => bench((put) => put("h", "house", 0, 0, { props: { app1: "lamp", app2: "washer", app2On: true } })),
  },
];

const LEVEL_ORDER = ["1AM", "2AM", "3AM", "4AM", "1AS", "2AS", "3AS"];
export const READY_LEVELS = [...new Set(READY.map((r) => r.level))].sort((a, b) => LEVEL_ORDER.indexOf(a) - LEVEL_ORDER.indexOf(b));

/** a ready bench as a new bench of its own */
export function readyDoc(r: ReadyBench): BenchDoc {
  return { ...emptyDoc(), title: L(r.title), level: r.level, ...r.build() };
}
