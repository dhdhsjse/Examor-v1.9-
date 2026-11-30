import type { Item, Rel } from "../core/bench";
import { mix, type Content } from "../core/contents";
import type { Cable, Channel } from "../core/instruments";
import type { Wire } from "../core/circuit";
import type { LevelId } from "../core/levels";
import { settle } from "../core/reactions";
import { DROPPERS, pourFromRecipe, RECIPES } from "../core/reagents";
import type { Lang } from "../i18n";
import { specOf } from "./glass";

// Ready benches (step 10): the program's experiments, each in two forms: "Assembled" (set up, filled and connected, ready to
// Play) and "Equipment" (the same pieces laid out on the table, empty, nothing connected: the student assembles it).
// Each experiment is written once, assembled; its equipment is worked out from it.

export interface ReadyBench {
  id: string;
  levels: LevelId[];
  name: Record<Lang, string>;
  items: Item[];
  cables: Cable[];
  wires: Wire[];
}

const n = (en: string, fr: string, ar: string): Record<Lang, string> => ({ en, fr, ar });
/** what a bottle pours, mL (at C) */
const r = (id: string, mL: number, C?: number): Content => pourFromRecipe(RECIPES[id] ?? DROPPERS[id], mL, C);
/** liquids poured together (they react at once) */
const pourIn = (...parts: Content[]): Content => parts.slice(1).reduce((a, b) => settle(mix(a, b), [a, b]), settle(mix(undefined, parts[0])));
const withSolid = (c: Content, id: string, g: number): Content => settle({ ...c, solids: { ...(c.solids ?? {}), [id]: g } });

/** a bench being written: each component added gets the next id */
function bench() {
  const items: Item[] = [];
  const cables: Cable[] = [];
  const wires: Wire[] = [];
  const wire = (a: string, ta: string, b: string, tb: string) => wires.push({ a: { id: a, term: ta }, b: { id: b, term: tb } });
  const add = (kind: string, rel: Rel, extra: Partial<Item> = {}): string => {
    const id = `i${items.length + 1}`;
    items.push({ id, kind, rel, ...extra });
    return id;
  };
  const table = (x: number): Rel => ({ t: "table", x });
  /** a stand with its clamp holding a burette full of `fill`; returns the stand */
  const titration = (x: number, fill: Content, clampH = 330) => {
    const st = add("stand", table(x));
    const cl = add("clamp", { t: "mounted", stand: st, h: clampH });
    add("burette-25", { t: "held", clamp: cl, dy: -300 }, { content: fill });
    return st;
  };
  /** a titration stirred: the burette higher, a magnetic stirrer (on) on the stand's base under it; returns the stirrer */
  const stirredTitration = (x: number, fill: Content) => {
    const st = titration(x, fill, 450);
    return add("stirrer", { t: "on", target: st, dx: 125 }, { device: { on: true } });
  };
  const logger = (x: number, mode: Channel["mode"], extra: Partial<Channel> = {}, interval = 5) =>
    add("logger", table(x), { logger: { interval, channels: { 1: { mode, rows: [], ...extra } } } });
  const cable = (probe: string, lg: string) => cables.push({ probe, logger: lg, port: 1 });
  return { items, cables, wires, add, table, titration, stirredTitration, logger, cable, wire };
}

const EXPERIMENTS: { id: string; levels: LevelId[]; name: Record<Lang, string>; build: () => { items: Item[]; cables: Cable[]; wires: Wire[] } }[] = [
  {
    id: "dilution",
    levels: ["1S"],
    name: n("Diluting a solution", "Dilution d'une solution", "تمديد محلول"),
    build: () => {
      const b = bench();
      const k = b.add("beaker-100", b.table(0), { content: pourIn(r("cuso4", 50, 0.1)) });
      b.add("pipette-10", { t: "in", target: k });
      b.add("volumetric-100", b.table(120));
      b.add("wash-bottle", b.table(230));
      b.add("cuso4", b.table(330), { bottle: { C: 0.1 } });
      return b;
    },
  },
  {
    id: "dissolution",
    levels: ["1S"],
    name: n("Preparing a solution from a solid", "Préparer une solution par dissolution", "تحضير محلول بالإذابة"),
    build: () => {
      const b = bench();
      const bal = b.add("balance", b.table(0), { tare: 2 });
      b.add("weighing-boat", { t: "on", target: bal, dx: 0 });
      b.add("nacl-solid", b.table(170));
      const v = b.add("volumetric-100", b.table(280));
      b.add("funnel", { t: "in", target: v });
      b.add("wash-bottle", b.table(380));
      return b;
    },
  },
  {
    id: "molar-volume",
    levels: ["1S"],
    name: n("Molar volume of a gas (zinc and acid)", "Volume molaire d'un gaz (zinc et acide)", "الحجم المولي لغاز (الزنك والحمض)"),
    build: () => {
      const b = bench();
      const f = b.add("erlenmeyer-100", b.table(0), { content: withSolid(r("hcl", 30, 1), "zinc-granules", 0.1) });
      const w = b.add("water-trough", b.table(260));
      const c = b.add("cylinder-100", { t: "on", target: w, dx: 30 });
      b.add("stopper-1", { t: "in", target: f }, { tubes: [c] });
      b.add("hcl", b.table(450), { bottle: { C: 1 } });
      b.add("zinc-granules", b.table(530));
      return b;
    },
  },
  {
    id: "ion-tests",
    levels: ["1L", "1S"],
    name: n("Testing for ions in mineral water", "Tests des ions d'une eau minérale", "الكشف عن الشوارد في مياه معدنية"),
    build: () => {
      const b = bench();
      const k = b.add("tube-rack", b.table(0));
      for (let s = 0; s < 4; s++) b.add("test-tube", { t: "slot", rack: k, slot: s }, { content: pourIn(r("mineral-water", 5)) });
      ["silver-nitrate", "barium-chloride", "ammonium-oxalate", "limewater"].forEach((id, i) => b.add(id, b.table(170 + i * 85)));
      return b;
    },
  },
  {
    id: "conductance",
    levels: ["2"],
    name: n("Conductance and concentration", "Conductance et concentration", "الناقلية والتركيز"),
    build: () => {
      const b = bench();
      // (70 mL: the cell's plates well under)
      const k = b.add("beaker-100", b.table(0), { content: pourIn(r("nacl", 70, 0.01)) });
      const cell = b.add("cond-cell", { t: "in", target: k });
      const lg = b.logger(180, "points", { xName: "C (mol/L)" });
      b.cable(cell, lg);
      b.add("nacl", b.table(330), { bottle: { C: 0.01 } });
      b.add("volumetric-100", b.table(420));
      b.add("pipette-10", { t: "lying", x: 520 });
      b.add("wash-bottle", b.table(600));
      return b;
    },
  },
  {
    id: "conductance-ac",
    levels: ["2"],
    name: n("Conductance: U and I with an AC generator", "Conductance : U et I avec un générateur alternatif", "الناقلية: U و I بمولد متناوب"),
    build: () => {
      const b = bench();
      const k = b.add("beaker-100", b.table(0), { content: pourIn(r("nacl", 85, 0.01)) });
      const cell = b.add("cond-cell", { t: "in", target: k }, { cell: { S: 1, L: 1 } });
      const g = b.add("ac-generator", b.table(190), { device: { on: true, V: 3 } });
      const a = b.add("ammeter", b.table(370));
      const v = b.add("voltmeter", b.table(510));
      b.wire(g, "+", a, "+");
      b.wire(a, "com", cell, "a");
      b.wire(cell, "b", g, "-");
      b.wire(v, "+", cell, "a");
      b.wire(v, "com", cell, "b");
      b.add("nacl", b.table(650), { bottle: { C: 0.01 } });
      return b;
    },
  },
  {
    id: "colorimetric-titration",
    levels: ["2", "3S", "3M"],
    name: n("Titrating hydrochloric acid (indicator)", "Dosage colorimétrique de l'acide chlorhydrique", "معايرة لونية لحمض كلور الماء"),
    build: () => {
      const b = bench();
      const sti = b.stirredTitration(0, pourIn(r("naoh", 25, 0.1)));
      b.add("erlenmeyer-250", { t: "on", target: sti, dx: 0 }, { content: pourIn(r("hcl", 20, 0.08), r("bbt", 0.15)) });
      b.add("bbt", b.table(330));
      b.add("hcl", b.table(410), { bottle: { C: 0.08, unknown: true } });
      b.add("naoh", b.table(500), { bottle: { C: 0.1 } });
      return b;
    },
  },
  {
    id: "conductimetric-titration",
    levels: ["2", "3S", "3M"],
    name: n("Conductimetric titration", "Dosage conductimétrique", "معايرة بقياس الناقلية"),
    build: () => {
      const b = bench();
      const sti = b.stirredTitration(0, pourIn(r("naoh", 25, 0.1)));
      const k = b.add("beaker-250", { t: "on", target: sti, dx: 0 }, { content: pourIn(r("hcl", 100, 0.01)) });
      const p = b.add("cond-probe", { t: "in", target: k, dx: -25 });
      const lg = b.logger(360, "points", { xName: "V (mL)" });
      b.cable(p, lg);
      b.add("naoh", b.table(500), { bottle: { C: 0.1 } });
      return b;
    },
  },
  {
    id: "permanganate-iron",
    levels: ["2"],
    name: n("Titrating iron(II) with permanganate", "Dosage des ions fer(II) par le permanganate", "معايرة شوارد الحديد الثنائي بالبرمنغنات"),
    build: () => {
      const b = bench();
      const sti = b.stirredTitration(0, pourIn(r("kmno4", 25, 0.02)));
      b.add("erlenmeyer-250", { t: "on", target: sti, dx: 0 }, { content: pourIn(r("feso4", 10, 0.1), r("sulfuric", 10, 1)) });
      b.add("feso4", b.table(330), { bottle: { C: 0.1, unknown: true } });
      b.add("sulfuric", b.table(420), { bottle: { C: 1 } });
      b.add("kmno4", b.table(510), { bottle: { C: 0.02 } });
      return b;
    },
  },
  {
    id: "organic-tests",
    levels: ["2"],
    name: n("Tests of organic families", "Tests des familles organiques", "الكشف عن العائلات العضوية"),
    build: () => {
      const b = bench();
      const k = b.add("tube-rack", b.table(0));
      ["dnph", "fehling", "tollens", "dichromate"].forEach((id, s) =>
        b.add("test-tube", { t: "slot", rack: k, slot: s }, { content: pourIn(r(id, 2)) }),
      );
      b.add("water-bath", b.table(240), { device: { on: true, T: 60 } });
      ["ethanal", "propanone", "ethanol", "propan-2-ol"].forEach((id, i) => b.add(id, b.table(420 + i * 85)));
      return b;
    },
  },
  {
    id: "rcl-kinetics",
    levels: ["3S", "3M"],
    name: n("Following a reaction by conductimetry", "Suivi cinétique par conductimétrie", "متابعة زمنية بقياس الناقلية"),
    build: () => {
      const b = bench();
      const sti = b.add("stirrer", b.table(0), { device: { on: true } });
      const k = b.add("beaker-100", { t: "on", target: sti, dx: 0 }, { content: pourIn(r("water", 25), r("propanone", 25), r("rcl", 1)) });
      // (off to the side of the stir bar, down in the liquid)
      const p = b.add("cond-probe", { t: "in", target: k, dx: -17 });
      const lg = b.logger(200, "time", {}, 10);
      b.cable(p, lg);
      b.add("rcl", b.table(350));
      b.add("propanone", b.table(430));
      return b;
    },
  },
  {
    id: "iodide-kinetics",
    levels: ["3S", "3M"],
    name: n(
      "Hydrogen peroxide and iodide: titrating samples",
      "Eau oxygénée et iodure : dosage de prélèvements",
      "الماء الأكسجيني وشوارد اليود: معايرة عينات",
    ),
    build: () => {
      const b = bench();
      b.add("beaker-250", b.table(0), { content: pourIn(r("ki", 50, 0.2), r("sulfuric", 5, 1), r("h2o2", 50, 0.02)) });
      b.add("pipette-10", { t: "lying", x: 90 });
      const ib = b.add("ice-bath", b.table(240));
      b.add("erlenmeyer-100", { t: "on", target: ib, dx: 0 }, { content: { ...pourIn(r("water", 40)), T: 1 } });
      b.titration(450, pourIn(r("thiosulfate", 25, 0.01)));
      b.add("starch", b.table(700));
      return b;
    },
  },
  {
    id: "mg-pressure",
    levels: ["3S", "3M"],
    name: n("Following a reaction by gas pressure", "Suivi cinétique par mesure de pression", "متابعة زمنية بقياس ضغط الغاز"),
    build: () => {
      const b = bench();
      const f = b.add("erlenmeyer-250", b.table(0), { content: withSolid(r("hcl", 50, 0.5), "magnesium", 0.03) });
      const p = b.add("pressure-sensor", b.table(130));
      b.add("stopper-1", { t: "in", target: f }, { tubes: [p] });
      const lg = b.logger(270, "time", {}, 5);
      b.cable(p, lg);
      b.add("magnesium", b.table(420));
      return b;
    },
  },
  {
    id: "marble-surface",
    levels: ["3S", "3M"],
    name: n("Contact surface: chips or powder", "Surface de contact : morceaux ou poudre", "سطح التلامس: قطع أو مسحوق"),
    build: () => {
      const b = bench();
      const b1 = b.add("balance", b.table(0));
      b.add("beaker-100", { t: "on", target: b1, dx: 0 }, { content: withSolid(r("hcl", 50, 1), "marble-chips", 1) });
      const b2 = b.add("balance", b.table(240));
      b.add("beaker-100", { t: "on", target: b2, dx: 0 }, { content: withSolid(r("hcl", 50, 1), "marble-powder", 1) });
      b.add("marble-chips", b.table(440));
      b.add("marble-powder", b.table(520));
      return b;
    },
  },
  {
    id: "ph-titration",
    levels: ["3S", "3M"],
    name: n("pH-metric titration of ethanoic acid", "Dosage pH-métrique de l'acide éthanoïque", "معايرة حمض الإيثانويك بقياس pH"),
    build: () => {
      const b = bench();
      const sti = b.stirredTitration(0, pourIn(r("naoh", 25, 0.1)));
      // (water added so the pH probe's bulb is well under)
      const k = b.add("beaker-250", { t: "on", target: sti, dx: 0 }, { content: pourIn(r("ethanoic", 20, 0.1), r("water", 50)) });
      const p = b.add("ph-probe", { t: "in", target: k, dx: -25 });
      const lg = b.logger(360, "points", { xName: "V (mL)" });
      b.cable(p, lg);
      b.add("ethanoic", b.table(500), { bottle: { C: 0.1, unknown: true } });
      return b;
    },
  },
  {
    id: "weak-acid",
    levels: ["3S", "3M"],
    name: n("A weak acid: pH and final progress ratio", "Un acide faible : pH et taux d'avancement final", "حمض ضعيف: pH ونسبة التقدم النهائي"),
    build: () => {
      const b = bench();
      const C = [0.1, 0.01, 0.001];
      const ks = C.map((c, i) => b.add("beaker-100", b.table(i * 90), { content: pourIn(r("ethanoic", 50, c)) }));
      const p = b.add("ph-probe", { t: "in", target: ks[0] });
      const lg = b.logger(330, "points", { xName: "C (mol/L)" });
      b.cable(p, lg);
      b.add("ethanoic", b.table(470), { bottle: { C: 0.1 } });
      return b;
    },
  },
  {
    id: "esterification",
    levels: ["3S", "3M"],
    name: n("Esterification at reflux", "Estérification par chauffage à reflux", "الأسترة بالتسخين المرتد"),
    build: () => {
      const b = bench();
      const m = b.add("heating-mantle", b.table(0), { device: { on: true, T: 80 } });
      const f = b.add(
        "round-250",
        { t: "on", target: m, dx: 0 },
        { content: pourIn(r("ethanoic-pure", 5.72), r("ethanol", 5.84), r("sulfuric", 0.2, 1)) },
      );
      b.add("condenser", { t: "in", target: f });
      ["ethanoic-pure", "ethanol", "sulfuric"].forEach((id, i) => b.add(id, b.table(180 + i * 85), id === "sulfuric" ? { bottle: { C: 1 } } : {}));
      return b;
    },
  },
  {
    id: "distill-water",
    levels: ["1L", "1S"],
    name: n("Distilling salt water", "Distillation de l'eau salée", "تقطير الماء المالح"),
    build: () => {
      const b = bench();
      const m = b.add("heating-mantle", b.table(0), { device: { on: true, T: 150 } });
      const f = b.add("round-250", { t: "on", target: m, dx: 0 }, { content: pourIn(r("nacl", 120, 1)) });
      b.add("distillation", { t: "in", target: f });
      b.add("erlenmeyer-100", b.table(255));
      b.add("nacl", b.table(400), { bottle: { C: 1 } });
      return b;
    },
  },
  {
    id: "distill-ester",
    levels: ["3S", "3M"],
    name: n("Distilling the ester (after reflux)", "Distillation de l'ester (après le reflux)", "تقطير الأستر (بعد التسخين المرتد)"),
    build: () => {
      const b = bench();
      const m = b.add("heating-mantle", b.table(0), { device: { on: true, T: 120 } });
      // the reflux of 0.1 mol of acid and 0.1 mol of ethanol is over: its equilibrium (2/3 of ester, Q = K = 4)
      const third = 0.1 / 3;
      const f = b.add(
        "round-250",
        { t: "on", target: m, dx: 0 },
        {
          content: pourIn(
            r("ethanoic-pure", (third * 60.05) / 1.049),
            r("ethanol", (third * 46.07) / 0.789),
            r("ethyl-ethanoate", (2 * third * 88.11) / 0.902),
            r("water", (2 * third * 18.02) / 0.997),
            r("sulfuric", 0.2, 1),
          ),
        },
      );
      const h = b.add("distillation", { t: "in", target: f });
      b.add("erlenmeyer-100", b.table(255));
      b.cable(h, b.logger(400, "time", {}, 10));
      return b;
    },
  },
  {
    id: "flame-tests",
    levels: ["1L", "1S"],
    name: n("Flame tests", "Tests de flamme", "اختبارات اللهب"),
    build: () => {
      const b = bench();
      // the burner (blue flame), a wire loop, salt solutions in small beakers, hydrochloric acid to clean the loop
      b.add("burner", b.table(0), { device: { on: true, air: true } });
      b.add("wire-loop", { t: "hand", x: 0, b: 140 });
      const salts: [string, number][] = [
        ["nacl", 0.5],
        ["kcl", 0.5],
        ["cuso4", 0.5],
        ["cacl2", 0.5],
        ["barium-chloride", 0.5],
        ["hcl", 1],
      ];
      salts.forEach(([id, C], k) => b.add("beaker-100", b.table(120 + k * 70), { content: pourIn(r(id, 30, C)) }));
      return b;
    },
  },
  {
    id: "metals",
    levels: ["2"],
    name: n("The reducing power of metals", "Le pouvoir réducteur des métaux", "القدرة الإرجاعية للمعادن"),
    build: () => {
      const b = bench();
      // test tubes of the metals' ions in a rack; the metals' jars
      const rack = b.add("tube-rack", b.table(0));
      const ions: [string, number][] = [
        ["cuso4", 0.1],
        ["feso4", 0.1],
        ["znso4", 0.1],
        ["silver-nitrate", 0.1],
      ];
      ions.forEach(([id, C], k) => b.add("test-tube", { t: "slot", rack, slot: k }, { content: pourIn(r(id, 8, C)) }));
      ["magnesium", "zinc-granules", "iron-filings", "copper-turnings"].forEach((id, k) => b.add(id, b.table(180 + k * 75)));
      return b;
    },
  },
  {
    id: "food-tests",
    levels: ["1L", "1S"],
    name: n("Testing drinks: juice, milk, soda", "Tester des boissons : jus, lait, soda", "الكشف في المشروبات: العصير، الحليب، المشروب الغازي"),
    build: () => {
      const b = bench();
      // the three drinks, test tubes in a rack, the tests' reagents, a water bath for Fehling's
      const rack = b.add("tube-rack", b.table(0));
      for (let k = 0; k < 4; k++) b.add("test-tube", { t: "slot", rack, slot: k });
      b.add("orange-juice", b.table(170));
      b.add("milk", b.table(250));
      b.add("soda", b.table(330));
      b.add("fehling", b.table(430));
      b.add("silver-nitrate", b.table(510));
      b.add("ammonium-oxalate", b.table(590));
      b.add("limewater", b.table(670));
      b.add("water-bath", b.table(830), { device: { on: true, T: 80 } });
      return b;
    },
  },
  {
    id: "copper-cycle",
    levels: ["1S"],
    name: n("The copper cycle", "Le cycle du cuivre", "دورة النحاس"),
    build: () => {
      const b = bench();
      // copper turnings in a beaker; nitric acid, sodium hydroxide, the burner and tripod, sulfuric acid, zinc
      b.add("beaker-100", b.table(0), { content: { liquids: {}, solutes: {}, T: 25, solids: { "copper-turnings": 0.3 } } });
      b.add("nitric", b.table(110), { bottle: { C: 4 } });
      b.add("naoh", b.table(190), { bottle: { C: 2 } });
      b.add("sulfuric", b.table(270), { bottle: { C: 1 } });
      b.add("zinc-granules", b.table(350));
      b.add("tripod", b.table(500));
      b.add("burner", b.table(500), { device: { on: false, air: true } });
      return b;
    },
  },
  {
    id: "burner-heating",
    levels: ["1L", "1S", "2", "3S", "3M"],
    name: n("Heating with a burner", "Chauffer avec un bec Bunsen", "التسخين بموقد بنزن"),
    build: () => {
      const b = bench();
      // a beaker of water on the tripod's gauze over the burner (blue flame), a thermometer in it
      const tp = b.add("tripod", b.table(0));
      b.add("burner", b.table(0), { device: { on: true, air: true } });
      const k = b.add("beaker-250", { t: "on", target: tp, dx: 0 }, { content: pourIn(r("water", 150)) });
      b.add("thermometer", { t: "in", target: k });
      return b;
    },
  },
  {
    id: "carbon-sugar",
    levels: ["2"],
    name: n("Detecting carbon: heating sugar", "Mise en évidence du carbone : chauffer du sucre", "الكشف عن الكربون: تسخين السكر"),
    build: () => {
      const b = bench();
      // a test tube of sugar held in a clamp, its bottom in the flame of the burner on the stand's base
      const st = b.add("stand", b.table(0));
      const cl = b.add("clamp", { t: "mounted", stand: st, h: 250 });
      b.add("test-tube", { t: "held", clamp: cl, dy: -100 }, { content: { liquids: {}, solutes: {}, T: 25, solids: { sugar: 2 } } });
      b.add("burner", { t: "on", target: st, dx: 125 }, { device: { on: false, air: true } });
      b.add("sugar", b.table(300));
      return b;
    },
  },
  {
    id: "ion-migration",
    levels: ["2"],
    name: n("Ion migration on wet paper", "Migration des ions sur papier humide", "هجرة الشوارد على ورق مبلل"),
    build: () => {
      const b = bench();
      // a drop of copper(II) sulfate and potassium permanganate in the middle of the wet strip; the DC supply (12 V) wired
      // + to clip a, − to clip b
      const p = b.add("migration-strip", b.table(0), {
        // (the strip wet with its potassium nitrate solution, the drop on it)
        content: { liquids: { H2O: 0.15 }, solutes: { "Cu2+": 2.5e-5, "SO4 2-": 2.5e-5, "K+": 1.25e-5, "MnO4-": 2.5e-6, "NO3-": 1e-5 }, T: 25 },
      });
      const s = b.add("dc-supply", b.table(260), { device: { on: true, V: 12 } });
      b.wire(s, "+", p, "a");
      b.wire(s, "-", p, "b");
      b.add("cuso4", b.table(-200), { bottle: { C: 0.5 } });
      b.add("kmno4", b.table(-290), { bottle: { C: 0.05 } });
      return b;
    },
  },
  {
    id: "haloalkane",
    levels: ["2"],
    name: n("From an alcohol to a haloalkane", "D'un alcool à un halogénoalcane", "من كحول إلى هالوجينو ألكان"),
    build: () => {
      const b = bench();
      // 2-methylpropan-2-ol and concentrated hydrochloric acid in a stoppered separating funnel: shaken, left; the
      // 2-chloro-2-methylpropane separates on top, the acid is let out below
      const st = b.add("stand", b.table(0));
      const cl = b.add("clamp", { t: "mounted", stand: st, h: 360 });
      const f = b.add("separating-funnel", { t: "held", clamp: cl, dy: -300 }, { content: pourIn(r("tert-butanol", 10), r("hcl-commercial", 30)) });
      b.add("stopper-0", { t: "in", target: f });
      // (the beaker under the funnel stands on the stand's base)
      b.add("beaker-250", { t: "on", target: st, dx: 125 });
      b.add("tert-butanol", b.table(280));
      b.add("hcl-commercial", b.table(370));
      return b;
    },
  },
  {
    id: "dehydration",
    levels: ["2"],
    name: n("Dehydrating ethanol: ethene", "Déshydratation de l'éthanol : l'éthylène", "نزع الماء من الإيثانول: الإيثيلين"),
    build: () => {
      const b = bench();
      // ethanol in concentrated sulfuric acid, heated; the gas bubbles through bromine water
      const m = b.add("heating-mantle", b.table(0), { device: { on: true, T: 300 } });
      const f = b.add("round-250", { t: "on", target: m, dx: 0 }, { content: pourIn(r("ethanol", 5), r("sulfuric-commercial", 15)) });
      const w = b.add("beaker-100", b.table(230), { content: pourIn(r("bromine-water", 50)) });
      b.add("stopper-1", { t: "in", target: f }, { tubes: [w] });
      b.add("thermometer", b.table(330));
      return b;
    },
  },
  {
    id: "hydration",
    levels: ["2"],
    name: n("Hydrating an alkene: cyclohexanol", "Hydratation d'un alcène : le cyclohexanol", "إماهة ألسين: حلقي الهكسانول"),
    build: () => {
      const b = bench();
      // cyclohexene in warm sulfuric acid, under reflux; then the tests: bromine water, dichromate
      const m = b.add("heating-mantle", b.table(0), { device: { on: true, T: 95 } });
      const f = b.add("round-250", { t: "on", target: m, dx: 0 }, { content: pourIn(r("cyclohexene", 5), r("sulfuric", 20, 3)) });
      b.add("condenser", { t: "in", target: f });
      b.add("bromine-water", b.table(200));
      b.add("dichromate", b.table(290));
      b.add("test-tube", b.table(380));
      return b;
    },
  },
  {
    id: "separate-ester",
    levels: ["3S", "3M"],
    name: n("Separating the ester (salting out)", "Séparation de l'ester (relargage)", "فصل الأستر (الإبعاد بالملح)"),
    build: () => {
      const b = bench();
      // the reflux's mixture poured into salt water: the ester settles on top; the stopcock lets the salt water out first
      const third = 0.1 / 3;
      const st = b.add("stand", b.table(0));
      const cl = b.add("clamp", { t: "mounted", stand: st, h: 360 });
      const f = b.add(
        "separating-funnel",
        { t: "held", clamp: cl, dy: -300 },
        {
          content: pourIn(
            r("nacl", 50, 5),
            r("ethanoic-pure", (third * 60.05) / 1.049),
            r("ethanol", (third * 46.07) / 0.789),
            r("ethyl-ethanoate", (2 * third * 88.11) / 0.902),
            r("water", (2 * third * 18.02) / 0.997),
            r("sulfuric", 0.2, 1),
          ),
        },
      );
      b.add("stopper-0", { t: "in", target: f });
      // (the beaker under the funnel stands on the stand's base)
      b.add("beaker-250", { t: "on", target: st, dx: 125 });
      b.add("erlenmeyer-100", b.table(260));
      b.add("nacl", b.table(380), { bottle: { C: 5 } });
      return b;
    },
  },
  {
    id: "daniell",
    levels: ["3M"],
    name: n("The Daniell cell", "La pile Daniell", "عمود دانيال"),
    build: () => {
      const b = bench();
      const b1 = b.add("beaker-100", b.table(0), { content: pourIn(r("znso4", 50, 0.1)) });
      const b2 = b.add("beaker-100", b.table(130), { content: pourIn(r("cuso4", 50, 0.1)) });
      const zn = b.add("zinc-strip", { t: "in", target: b1, dx: -12 });
      const cu = b.add("copper-strip", { t: "in", target: b2, dx: 12 });
      b.add("salt-bridge", { t: "in", target: b1, dx: 65 });
      const v = b.add("voltmeter", b.table(320));
      b.wire(v, "+", cu, "t");
      b.wire(v, "com", zn, "t");
      b.add("ammeter", b.table(470));
      b.add("znso4", b.table(600), { bottle: { C: 0.1 } });
      b.add("cuso4", b.table(690), { bottle: { C: 0.1 } });
      return b;
    },
  },
  {
    id: "electrolysis",
    levels: ["3S", "3M"],
    name: n("Electrolysis of copper(II) sulfate", "Électrolyse du sulfate de cuivre(II)", "التحليل الكهربائي لكبريتات النحاس الثنائي"),
    build: () => {
      const b = bench();
      const k = b.add("beaker-100", b.table(0), { content: pourIn(r("cuso4", 60, 0.1)) });
      const g1 = b.add("graphite-electrodes", { t: "in", target: k, dx: -14 });
      const g2 = b.add("graphite-electrodes", { t: "in", target: k, dx: 14 });
      const s = b.add("dc-supply", b.table(220), { device: { on: true, V: 6 } });
      const a = b.add("ammeter", b.table(400));
      b.wire(s, "+", a, "+");
      b.wire(a, "com", g1, "t");
      b.wire(g2, "t", s, "-");
      b.add("cuso4", b.table(530), { bottle: { C: 0.1 } });
      return b;
    },
  },
  {
    id: "oxalic-permanganate",
    levels: ["3S", "3M"],
    name: n(
      "Oxalic acid and permanganate (a catalyst made)",
      "Acide oxalique et permanganate (autocatalyse)",
      "حمض الأكساليك والبرمنغنات (تحفيز ذاتي)",
    ),
    build: () => {
      const b = bench();
      b.add("beaker-100", b.table(0), { content: pourIn(r("oxalic", 40, 0.05), r("sulfuric", 10, 0.5), r("kmno4", 5, 0.02)) });
      const hp = b.add("hot-plate", b.table(160), { device: { on: false, T: 60 } });
      b.add("beaker-100", { t: "on", target: hp, dx: 0 }, { content: pourIn(r("oxalic", 40, 0.05), r("sulfuric", 10, 0.5)) });
      ["oxalic", "sulfuric", "kmno4"].forEach((id, i) =>
        b.add(id, b.table(330 + i * 85), { bottle: { C: id === "oxalic" ? 0.05 : id === "sulfuric" ? 0.5 : 0.02 } }),
      );
      return b;
    },
  },
];

/** the experiments a year does, assembled */
export function readyBenches(level: LevelId): ReadyBench[] {
  return EXPERIMENTS.filter((e) => e.levels.includes(level)).map((e) => ({ id: e.id, levels: e.levels, name: e.name, ...e.build() }));
}
export const allReady = (): ReadyBench[] => EXPERIMENTS.map((e) => ({ id: e.id, levels: e.levels, name: e.name, ...e.build() }));

const isSource = (kind: string) => !!specOf(kind).source;

/** The equipment of an assembled bench: each piece on the table in a row (what cannot stand lies down), empty; the stand
 *  keeps its clamp; nothing connected, devices off, nothing recorded; the stocks (bottles, jars) stay as they are. */
export function equipmentOf(b: { items: Item[]; cables: Cable[] }): { items: Item[]; cables: Cable[]; wires: Wire[] } {
  let x = 0;
  const out: Item[] = [];
  const order = [...b.items.filter((i) => !isSource(i.kind)), ...b.items.filter((i) => isSource(i.kind))];
  for (const it of order) {
    const s = specOf(it.kind);
    if (it.kind === "clamp" && it.rel.t === "mounted") {
      out.push({ id: it.id, kind: it.kind, rel: it.rel });
      continue;
    }
    const w = it.kind === "stand" ? 230 : s.w;
    const at = Math.round(x + w / 2);
    const next: Item = { id: it.id, kind: it.kind, rel: s.stands ? { t: "table", x: at } : { t: "lying", x: at } };
    if (isSource(it.kind)) {
      if (it.bottle) next.bottle = { ...it.bottle };
    }
    if (it.tare !== undefined && s.family === "balance") next.tare = 0;
    if (it.device) next.device = { on: false, ...(it.device.T !== undefined ? { T: it.device.T } : {}) };
    if (it.logger) next.logger = { interval: it.logger.interval, channels: {} };
    if (it.cell) next.cell = { ...it.cell };
    out.push(next);
    x += (s.stands ? w : 30) + 25;
  }
  return { items: out, cables: [], wires: [] };
}
