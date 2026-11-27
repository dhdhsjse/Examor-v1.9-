import { SCENES, VECTOR_DEFAULTS } from "./scenes";
import { inclineTop, norm, rad, sub } from "./geom";
import { MOON, setAngles, setBalloon, setCrane, setEllipse, setFrames, setGravitation, setKepler, setMoon, setParachute, setRamp } from "./edit";
import type { Body, BodyShape, Element, Experiment, OverlayKey, SceneKind } from "./types";

let counter = 0;
export const uid = (p = "e") => `${p}${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export const FORCE_OVERLAYS: OverlayKey[] = ["weight", "reaction", "friction", "tension", "drag", "buoyancy", "applied", "gravity"];

export function newBody(shape: BodyShape, x: number, y: number, scene: SceneKind, label = "S"): Body {
  const big = scene === "outdoors";
  const space = scene === "space";
  const size: Record<BodyShape, [number, number, number]> = {
    block: big ? [1.2, 0.8, 20] : [0.1, 0.06, 0.5],
    ball: space ? [3e5, 3e5, 1000] : big ? [0.6, 0.6, 0.5] : [0.04, 0.04, 0.1],
    cart: big ? [2, 1, 50] : [0.14, 0.07, 0.5],
    mass: [0.07, 0.09, 0.2],
    puck: [0.06, 0.06, 0.1],
    slider: big ? [0.8, 0.4, 5] : [0.06, 0.03, 0.2],
  };
  const [w, h, mass] = size[shape];
  const show: Body["show"] = {};
  FORCE_OVERLAYS.forEach((k) => (show[k] = true));
  return { id: uid("b"), kind: "body", shape, label, x, y, w, h, mass, density: 2700, fixed: false, v0: 0, v0Angle: 0, show, ...(shape === "cart" ? { rolling: true, rollMu: big ? 0.015 : 0.02 } : {}) };
}

export function blankExperiment(scene: SceneKind, name = "Untitled experiment"): Experiment {
  const def = SCENES[scene];
  const elements: Element[] = [];
  let view = { cx: 0, cy: 0.16, zoom: 1 };
  if (scene === "bench") {
    elements.push({ id: uid("f"), kind: "floor", x: -0.9, y: 0, length: 1.8, mu: def.friction, muS: def.friction + 0.1, bench: true });
    elements.push({ id: uid("f"), kind: "floor", x: -3, y: -0.42, length: 6, mu: 0.4, muS: 0.5 });
  } else if (scene === "outdoors") {
    elements.push({ id: uid("f"), kind: "floor", x: -40, y: 0, length: 400, mu: def.friction, muS: def.friction + 0.1, ground: "grass" });
    view = { cx: 30, cy: 22, zoom: 1 };
  } else if (scene === "space") {
    elements.push({ id: uid("p"), kind: "planet", label: "Earth", x: 0, y: 0, r: 6.371e6, M: 5.972e24 });
    view = { cx: 0, cy: 0, zoom: 1 };
  } else view = { cx: 0, cy: 0, zoom: 1 };
  return {
    v: 1,
    id: uid("x"),
    name,
    level: "3AS",
    scene,
    look: "real",
    // Space opens in its cinematic look (the flat style draws it so)
    style: scene === "space" ? "flat" : "hand",
    g: 9.8,
    air: { on: false, model: "quadratic", k: 0.01 },
    bounce: { on: false, e: 0.6 },
    duration: def.duration,
    elements,
    changes: [],
    display: {
      grid: false,
      axes: { on: false, x: 0, y: 0, angle: 0 },
      scale: { auto: true, force: 1, velocity: 1, acceleration: 1 },
      tau: def.tau,
      decimals: 3,
      plainBg: false,
      vectors: {},
      windows: [],
    },
    view,
  };
}

// ---------------------------------------------------------------------------------------------------------------------------
// Ready-made experiments, sorted by year → unit → lesson (Algerian program). Opening one opens a copy.

type L3 = { en: string; fr: string; ar: string };
export interface ReadyMade {
  key: string;
  year: string;
  unit: L3;
  lesson: L3;
  name: L3;
  aim: L3;
  observe: L3;
  scene: SceneKind;
  /** Opens framed on the whole motion (what the object will do), not only on the setup. */
  fit?: boolean;
  build: () => Experiment;
}

const show = (b: Body, keys: OverlayKey[], on = true) => keys.forEach((k) => (b.show[k] = on));

function start(scene: SceneKind, name: string, level: string) {
  const e = blankExperiment(scene, name);
  e.level = level;
  return e;
}

/** A block on an incline at a distance along it. */
function onIncline(b: Body, inc: Extract<Element, { kind: "incline" }>, along: number) {
  const [a, top] = inclineTop(inc);
  const t = norm(sub(top, a));
  const n = { x: -t.y, y: t.x };
  const d = b.shape === "ball" ? b.w / 2 : b.h / 2;
  b.x = a.x + t.x * along + n.x * d;
  b.y = a.y + t.y * along + n.y * d;
}

export const READY_MADE: ReadyMade[] = [
  {
    key: "uniform-road",
    year: "3AM",
    unit: { en: "Mechanical phenomena", fr: "Phénomènes mécaniques", ar: "الظواهر الميكانيكية" },
    lesson: { en: "Motion and speed", fr: "Mouvement et vitesse", ar: "الحركة والسرعة" },
    name: { en: "Car at constant speed", fr: "Voiture à vitesse constante", ar: "سيارة بسرعة ثابتة" },
    aim: { en: "Recognise uniform motion from equal distances in equal times.", fr: "Reconnaître un mouvement uniforme : des distances égales pendant des durées égales.", ar: "التعرف على الحركة المنتظمة: مسافات متساوية خلال مدد متساوية." },
    observe: { en: "The dots are evenly spaced and x(t) is a straight line: v = d/t.", fr: "Les points sont régulièrement espacés et x(t) est une droite : v = d/t.", ar: "النقاط متباعدة بانتظام و x(t) خط مستقيم: v = d/t." },
    scene: "outdoors",
    fit: true,
    build: () => {
      const e = start("outdoors", "Uniform motion", "3AM");
      (e.elements[0] as Extract<Element, { kind: "floor" }>).ground = "road";
      // O at the car's start: 10 m/s for 5 s, an image every 0.5 s (5 m apart)
      const c = newBody("cart", 0, 0.5, "outdoors");
      c.mass = 1000;
      c.v0 = 10;
      // the engine keeps the speed: no friction left on the car (the forces balance, as the lesson says)
      c.rollMu = 0;
      show(c, ["chrono", "velocity"]);
      show(c, ["weight", "reaction"], false);
      e.elements.push(c);
      e.display.axes = { on: true, x: 0, y: 0.5, angle: 0 };
      e.display.tau = 0.5;
      e.duration = 5;
      e.view = { cx: 12, cy: 12, zoom: 1.6 };
      return e;
    },
  },
  {
    key: "braking",
    year: "3AM",
    unit: { en: "Mechanical phenomena", fr: "Phénomènes mécaniques", ar: "الظواهر الميكانيكية" },
    lesson: { en: "Road safety: stopping distance", fr: "Sécurité routière : distance d'arrêt", ar: "الأمن المروري: مسافة التوقف" },
    name: { en: "Braking car", fr: "Voiture qui freine", ar: "سيارة تكبح" },
    aim: { en: "Split the stopping distance into reaction distance and braking distance.", fr: "Décomposer la distance d'arrêt en distance de réaction et distance de freinage.", ar: "تقسيم مسافة التوقف إلى مسافة رد الفعل ومسافة الكبح." },
    observe: { en: "During the reaction time (1 s) the speed does not change; then the brakes lock and the car slows. A wet road (smaller μ) makes the distance longer.", fr: "Pendant le temps de réaction (1 s) la vitesse ne change pas ; puis les freins se bloquent et la voiture ralentit. Une route mouillée (μ plus petit) allonge la distance.", ar: "خلال زمن رد الفعل (1 s) لا تتغير السرعة، ثم تنغلق المكابح فتتباطأ السيارة. الطريق المبلل (μ أصغر) يطيل المسافة." },
    scene: "outdoors",
    fit: true,
    build: () => {
      const e = start("outdoors", "Braking", "3AM");
      const road = e.elements[0] as Extract<Element, { kind: "floor" }>;
      road.ground = "road";
      // O at the car's start: 72 km/h, the driver reacts in 1 s, a dry road (μ = 0.7)
      road.mu = 0.7;
      road.muS = 0.8;
      const c = newBody("cart", 0, 0.5, "outdoors");
      c.mass = 1000;
      c.v0 = 20;
      c.brakeAt = 1;
      // its speed is kept until the brakes lock (the reaction time)
      c.rollMu = 0;
      show(c, ["chrono", "velocity", "friction"]);
      show(c, ["weight", "reaction"], false);
      e.elements.push(c);
      e.display.axes = { on: true, x: 0, y: 0.5, angle: 0 };
      e.display.tau = 0.5;
      // it stops at 1 + 20 / (0.7 × 9.8) ≈ 3.9 s
      e.duration = 4.7;
      e.view = { cx: 12, cy: 12, zoom: 1.6 };
      return e;
    },
  },
  {
    key: "hanging-equilibrium",
    year: "4AM",
    unit: { en: "Mechanical phenomena", fr: "Phénomènes mécaniques", ar: "الظواهر الميكانيكية" },
    lesson: { en: "Weight and equilibrium under two forces", fr: "Poids et équilibre sous deux forces", ar: "الثقل وتوازن جسم خاضع لقوتين" },
    name: { en: "Mass hanging from a spring", fr: "Masse suspendue à un ressort", ar: "كتلة معلقة بنابض" },
    aim: { en: "See two forces that balance: same line, same value, opposite directions.", fr: "Voir deux forces qui se compensent : même droite d'action, même valeur, sens opposés.", ar: "ملاحظة قوتين متعادلتين: نفس الحامل، نفس الشدة، اتجاهان متعاكسان." },
    observe: { en: "At rest T = P = m·g. Change the mass while it runs: the spring finds a new length.", fr: "Au repos T = P = m·g. Changez la masse pendant l'expérience : le ressort prend une nouvelle longueur.", ar: "عند التوازن T = P = m·g. غيّر الكتلة أثناء التجربة: يأخذ النابض طولا جديدا." },
    scene: "bench",
    fit: true,
    build: () => {
      const e = start("bench", "Equilibrium under two forces", "4AM");
      // only the support, the spring, the mass and the dynamometer
      e.elements = [];
      const s = { id: uid("s"), kind: "support" as const, x: 0, y: 0.75 };
      const m = newBody("mass", 0, 0.75 - 0.25 - (0.2 * 9.8) / 20, "bench");
      const sp = { id: uid("k"), kind: "spring" as const, a: { id: s.id, ox: 0, oy: 0 }, b: { id: m.id, ox: 0, oy: 0 }, k: 20, l0: 0.25 };
      e.elements.push(s, m, sp, { id: uid("d"), kind: "dynamometer", x: 0.18, y: 0.6, target: sp.id });
      // O at the mass at rest
      e.display.axes = { on: true, x: m.x, y: m.y, angle: 0 };
      e.display.tau = 0.1;
      e.duration = 5;
      e.view = { cx: 0, cy: 0.3, zoom: 1 };
      return e;
    },
  },
  {
    key: "friction-pull",
    year: "4AM",
    unit: { en: "Mechanical phenomena", fr: "Phénomènes mécaniques", ar: "الظواهر الميكانيكية" },
    lesson: { en: "Friction", fr: "Les frottements", ar: "الاحتكاك" },
    name: { en: "Pulling a block on a table", fr: "Tirer un solide sur une table", ar: "جر جسم صلب على طاولة" },
    aim: { en: "See friction hold a block, then give way.", fr: "Voir le frottement retenir un solide, puis céder.", ar: "ملاحظة الاحتكاك يمسك الجسم ثم يستسلم." },
    observe: { en: "With F = 1 N the block stays: friction equals F. Raise F while it runs: past about 1.5 N the block starts to move.", fr: "Avec F = 1 N le solide reste immobile : le frottement égale F. Augmentez F pendant l'expérience : au-delà d'environ 1,5 N le solide démarre.", ar: "من أجل F = 1 N يبقى الجسم ساكنا: الاحتكاك يساوي F. ارفع F أثناء التجربة: بعد حوالي 1.5 N يبدأ الجسم بالحركة." },
    scene: "bench",
    fit: true,
    build: () => {
      const e = start("bench", "Friction", "4AM");
      const bench = e.elements[0] as Extract<Element, { kind: "floor" }>;
      bench.mu = 0.2;
      bench.muS = 0.3;
      const b = newBody("block", -0.4, 0.03, "bench");
      show(b, ["velocity", "acceleration"]);
      e.elements.push(b, { id: uid("F"), kind: "force", body: b.id, label: "F", F: 1, angle: 0 });
      // O at the block's start
      e.display.axes = { on: true, x: b.x, y: b.y, angle: 0 };
      e.display.tau = 0.2;
      e.duration = 3;
      return e;
    },
  },
  {
    key: "collision-airtable",
    year: "1AS",
    unit: { en: "Motion and forces", fr: "Mouvement et forces", ar: "الحركة والقوى" },
    lesson: { en: "Mutual actions", fr: "Actions réciproques", ar: "الأفعال المتبادلة" },
    name: { en: "Two pucks colliding", fr: "Choc de deux autoporteurs", ar: "تصادم حاملين ذاتيين" },
    aim: { en: "See two bodies act on each other during a collision.", fr: "Voir deux corps agir l'un sur l'autre pendant un choc.", ar: "ملاحظة تأثير جسمين على بعضهما أثناء التصادم." },
    observe: { en: "Equal masses swap their velocities. Change one mass, or switch bounces off: they go on together.", fr: "Deux masses égales échangent leurs vitesses. Changez une masse, ou désactivez les rebonds : ils repartent ensemble.", ar: "كتلتان متساويتان تتبادلان سرعتيهما. غيّر إحدى الكتلتين أو ألغ الارتداد: يتحركان معا." },
    scene: "airtable",
    fit: true,
    build: () => {
      const e = start("airtable", "Collision", "1AS");
      e.bounce = { on: true, e: 1 };
      const a = newBody("puck", -0.4, 0, "airtable");
      a.v0 = 0.4;
      const b = newBody("puck", 0.1, 0, "airtable", "S'");
      for (const p of [a, b]) {
        show(p, ["chrono", "velocity"]);
        show(p, ["weight", "reaction"], false);
      }
      b.chronoName = "N";
      e.elements.push(a, b);
      // O at the start of S
      e.display.axes = { on: true, x: a.x, y: a.y, angle: 0 };
      e.display.tau = 0.1;
      e.duration = 2.5;
      return e;
    },
  },
  {
    key: "inertia-airtable",
    year: "1AS",
    unit: { en: "Motion and forces", fr: "Mouvement et forces", ar: "الحركة والقوى" },
    lesson: { en: "Principle of inertia", fr: "Principe d'inertie", ar: "مبدأ العطالة" },
    name: { en: "Puck launched on an air table", fr: "Autoporteur lancé sur une table à coussin d'air", ar: "حامل ذاتي مقذوف على طاولة هوائية" },
    aim: { en: "See the motion of a body on which the forces cancel out.", fr: "Observer le mouvement d'un corps soumis à des forces qui se compensent.", ar: "ملاحظة حركة جسم تخضع لقوى تتعادل." },
    observe: { en: "Equal distances between the dots in equal times: the motion is uniform and in a straight line.", fr: "Des distances égales entre les points pendant des durées égales : le mouvement est rectiligne uniforme.", ar: "مسافات متساوية بين النقاط خلال مدد متساوية: الحركة مستقيمة منتظمة." },
    scene: "airtable",
    fit: true,
    build: () => {
      const e = start("airtable", "Principle of inertia", "1AS");
      const p = newBody("puck", -0.45, -0.18, "airtable");
      p.v0 = 0.32;
      p.v0Angle = 18;
      show(p, ["chrono", "velocity"]);
      show(p, ["weight", "reaction"], false);
      e.elements.push(p);
      e.display.axes = { on: true, x: p.x, y: p.y, angle: 0 };
      e.display.tau = 0.08;
      e.duration = 3;
      return e;
    },
  },
  {
    key: "circular-airtable",
    year: "1AS",
    unit: { en: "Motion and forces", fr: "Mouvement et forces", ar: "الحركة والقوى" },
    lesson: { en: "Circular motion", fr: "Mouvement circulaire", ar: "الحركة الدائرية" },
    name: { en: "Puck held by a string", fr: "Autoporteur retenu par un fil", ar: "حامل ذاتي مربوط بخيط" },
    aim: { en: "See how a string changes the direction of the velocity.", fr: "Voir comment un fil change la direction de la vitesse.", ar: "ملاحظة كيف يغيّر الخيط اتجاه السرعة." },
    observe: { en: "The speed stays the same, the velocity turns, the tension points to the centre.", fr: "La vitesse garde sa valeur, sa direction tourne, la tension est dirigée vers le centre.", ar: "تبقى قيمة السرعة ثابتة ويتغير اتجاهها، والتوتر متجه نحو المركز." },
    scene: "airtable",
    fit: true,
    build: () => {
      const e = start("airtable", "Circular motion", "1AS");
      const s = { id: uid("s"), kind: "support" as const, x: 0, y: 0 };
      const p = newBody("puck", 0.25, 0, "airtable");
      p.v0 = 0.6;
      p.v0Angle = 90;
      show(p, ["chrono", "velocity", "tension"]);
      e.elements.push(s, p, { id: uid("r"), kind: "rope", a: { id: s.id, ox: 0, oy: 0 }, b: { id: p.id, ox: 0, oy: 0 } });
      // O at the centre of the circle
      e.display.axes = { on: true, x: 0, y: 0, angle: 0 };
      e.display.tau = 0.1;
      e.duration = 6;
      return e;
    },
  },
  {
    key: "moon",
    year: "1AS",
    unit: { en: "Motion and forces", fr: "Mouvement et forces", ar: "الحركة والقوى" },
    lesson: { en: "Universal gravitation", fr: "Gravitation universelle", ar: "الجذب العام" },
    name: { en: "The Earth and the Moon", fr: "La Terre et la Lune", ar: "الأرض والقمر" },
    aim: { en: "See the Earth and the Moon attract each other, and why the Moon does not fall.", fr: "Voir la Terre et la Lune s'attirer, et pourquoi la Lune ne tombe pas.", ar: "ملاحظة تجاذب الأرض والقمر، ولماذا لا يسقط القمر." },
    observe: {
      en: "F(T/L) = F(L/T) = G·M·m/d²: equal and opposite. Cut the attraction: the Moon goes on in a straight line at constant speed.",
      fr: "F(T/L) = F(L/T) = G·M·m/d² : égales et opposées. Coupez l'attraction : la Lune continue en ligne droite à vitesse constante.",
      ar: "F(T/L) = F(L/T) = G·M·m/d²: متساويتان ومتعاكستان. ألغِ التجاذب: يواصل القمر في خط مستقيم بسرعة ثابتة.",
    },
    scene: "space",
    fit: true,
    build: () => {
      const e = start("space", "The Earth and the Moon", "1AS");
      const m = newBody("ball", 0, MOON.d, "space", "L");
      m.point = true;
      m.sprite = "moon";
      m.w = m.h = 2 * MOON.R;
      m.mass = MOON.M;
      show(m, ["velocity", "gravity", "trajectory"]);
      e.elements.push(m);
      e.dt = 120;
      e.display.axes = { on: true, x: 0, y: 0, angle: 0 };
      e.display.rate = 2e5;
      e.display.tau = 86400;
      return setMoon(e, {});
    },
  },
  {
    key: "gravitation",
    year: "1AS",
    unit: { en: "Motion and forces", fr: "Mouvement et forces", ar: "الحركة والقوى" },
    lesson: { en: "Universal gravitation", fr: "Gravitation universelle", ar: "الجذب العام" },
    name: { en: "Gravitation and altitude", fr: "Gravitation et altitude", ar: "الجاذبية والارتفاع" },
    aim: { en: "Compare the attraction of the Earth on the same object at different heights.", fr: "Comparer l'attraction de la Terre sur un même objet à différentes altitudes.", ar: "مقارنة جذب الأرض لنفس الجسم على ارتفاعات مختلفة." },
    observe: {
      en: "Twice as far from the centre, four times weaker: F = G·M·m/d², and g = F/m = G·M/d².",
      fr: "Deux fois plus loin du centre, quatre fois plus faible : F = G·M·m/d², et g = F/m = G·M/d².",
      ar: "على ضعف المسافة من المركز، أضعف بأربع مرات: F = G·M·m/d² و g = F/m = G·M/d².",
    },
    scene: "space",
    fit: true,
    build: () => {
      const e = start("space", "Gravitation and altitude", "1AS");
      for (let k = 0; k < 4; k++) {
        const b = newBody("ball", 0, 0, "space", `S${"₁₂₃₄"[k]}`);
        b.point = true;
        b.mass = 1;
        show(b, ["velocity", "gravity", "trajectory"]);
        e.elements.push(b);
      }
      e.display.axes = { on: true, x: 0, y: 0, angle: 0 };
      e.display.rate = 600;
      e.display.tau = 600;
      e.display.vecLook = { values: true };
      return setGravitation(e, { heights: [0.002, 1, 2, 3].map((k) => k * 6.371e6) });
    },
  },
  {
    key: "frames",
    year: "1AS",
    unit: { en: "Motion and forces", fr: "Mouvement et forces", ar: "الحركة والقوى" },
    lesson: { en: "Relativity of motion", fr: "Relativité du mouvement", ar: "نسبية الحركة" },
    name: { en: "Satellites seen from two frames", fr: "Satellites vus de deux référentiels", ar: "أقمار اصطناعية في مرجعين" },
    aim: { en: "Compare the motion of satellites in the geocentric frame and in the terrestrial frame.", fr: "Comparer le mouvement de satellites dans le référentiel géocentrique et dans le référentiel terrestre.", ar: "مقارنة حركة أقمار اصطناعية في المرجع المركزي الأرضي وفي المرجع الأرضي." },
    observe: {
      en: "S₁ turns in the geocentric frame but stays still over Algeria in the terrestrial frame: motion depends on the frame.",
      fr: "S₁ tourne dans le référentiel géocentrique mais reste immobile au-dessus de l'Algérie dans le référentiel terrestre : le mouvement dépend du référentiel.",
      ar: "S₁ يدور في المرجع المركزي الأرضي لكنه ساكن فوق الجزائر في المرجع الأرضي: الحركة تتعلق بالمرجع.",
    },
    scene: "space",
    fit: true,
    build: () => {
      const e = start("space", "Two frames", "1AS");
      for (let k = 0; k < 3; k++) {
        const b = newBody("ball", 0, 0, "space", `S${"₁₂₃"[k]}`);
        b.point = true;
        b.mass = 1000;
        show(b, ["velocity", "trajectory"]);
        show(b, ["gravity"], false);
        e.elements.push(b);
      }
      e.dt = 5;
      e.display.axes = { on: true, x: 0, y: 0, angle: 0 };
      e.display.rate = 3600;
      e.display.tau = 3600;
      const geo = Math.cbrt((6.674e-11 * 5.972e24 * 86164.1 * 86164.1) / (4 * Math.PI * Math.PI)) - 6.371e6;
      return setFrames(e, { heights: [geo, 2000e3, 60000e3] });
    },
  },
  {
    key: "incline-friction",
    year: "2AS",
    unit: { en: "Work and kinetic energy", fr: "Travail et énergie cinétique", ar: "العمل والطاقة الحركية" },
    lesson: { en: "Energy and friction", fr: "Énergie et frottements", ar: "الطاقة والاحتكاك" },
    name: { en: "Block sliding down an incline", fr: "Solide glissant sur un plan incliné", ar: "جسم صلب ينزلق على مستو مائل" },
    aim: { en: "Follow the energies of a block that slides down with friction.", fr: "Suivre les énergies d'un solide qui descend avec frottement.", ar: "تتبع طاقات جسم ينزل مع وجود احتكاك." },
    observe: { en: "Kinetic energy grows, potential energy falls, and the mechanical energy decreases because of friction.", fr: "L'énergie cinétique augmente, l'énergie potentielle diminue et l'énergie mécanique baisse à cause des frottements.", ar: "تزداد الطاقة الحركية وتتناقص الطاقة الكامنة، وتتناقص الطاقة الميكانيكية بسبب الاحتكاك." },
    scene: "bench",
    fit: true,
    build: () => {
      const e = start("bench", "Block on an incline", "2AS");
      const bench = e.elements[0] as Extract<Element, { kind: "floor" }>;
      bench.mu = 0.3;
      bench.muS = 0.4;
      const inc = { id: uid("i"), kind: "incline" as const, x: -0.7, y: 0, base: 0.6, angle: 30, rising: "left" as const, mu: 0.2, muS: 0.3 };
      e.elements.push(inc);
      const b = newBody("block", 0, 0, "bench");
      onIncline(b, inc, 0.08);
      show(b, ["velocity", "energy"]);
      e.elements.push(b);
      // O at the foot of the incline, at the height of the block's centre: Ep = 0 on the bench
      e.display.axes = { on: true, x: -0.1, y: b.h / 2, angle: 0 };
      e.display.tau = 0.1;
      e.duration = 2;
      e.view = { cx: 0, cy: 0.2, zoom: 1 };
      return e;
    },
  },
  {
    key: "spring-energy",
    year: "2AS",
    unit: { en: "Work and kinetic energy", fr: "Travail et énergie cinétique", ar: "العمل والطاقة الحركية" },
    lesson: { en: "Elastic potential energy", fr: "Énergie potentielle élastique", ar: "الطاقة الكامنة المرونية" },
    name: { en: "Horizontal spring and block", fr: "Ressort horizontal et solide", ar: "نابض أفقي وجسم صلب" },
    aim: { en: "Exchange between kinetic energy and elastic energy.", fr: "Échange entre énergie cinétique et énergie élastique.", ar: "التحويل بين الطاقة الحركية والطاقة المرونية." },
    observe: { en: "Without friction the mechanical energy stays the same; the block oscillates with period T₀ = 2π√(m/k).", fr: "Sans frottement l'énergie mécanique se conserve ; le solide oscille avec la période T₀ = 2π√(m/k).", ar: "بدون احتكاك تنحفظ الطاقة الميكانيكية ويهتز الجسم بدور T₀ = 2π√(m/k)." },
    scene: "bench",
    fit: true,
    build: () => {
      const e = start("bench", "Spring oscillator", "2AS");
      const table = e.elements[0] as Extract<Element, { kind: "floor" }>;
      table.mu = 0;
      table.muS = 0;
      table.x = -0.8;
      table.length = 0.9;
      const w = { id: uid("w"), kind: "wall" as const, x: -0.7, y: 0, height: 0.16, side: "left" as const };
      // the spring holds the centre of the block: at rest the centre is at wall + l₀; pulled 5 cm further
      const b = newBody("block", -0.7 + 0.3 + 0.05, 0.03, "bench");
      b.mass = 0.2;
      show(b, ["velocity", "energy"]);
      e.elements.push(w, b, { id: uid("k"), kind: "spring", a: { id: w.id, ox: 0, oy: 0.03 }, b: { id: b.id, ox: 0, oy: 0 }, k: 20, l0: 0.3 });
      // O where the block is at rest
      e.display.axes = { on: true, x: -0.7 + 0.3, y: 0.03, angle: 0 };
      e.display.tau = 0.05;
      e.duration = 2.5;
      e.view = { cx: -0.2, cy: 0.15, zoom: 1.2 };
      return e;
    },
  },
  {
    key: "fall",
    year: "3AS",
    unit: { en: "Evolution of mechanical systems", fr: "Évolution des systèmes mécaniques", ar: "تطور جملة ميكانيكية" },
    lesson: { en: "Vertical fall", fr: "Chute verticale", ar: "السقوط الشاقولي" },
    name: { en: "Falling ball", fr: "Chute d'une bille", ar: "سقوط كرية" },
    aim: { en: "Study the fall of a ball, with and without the air.", fr: "Étudier la chute d'une bille, avec et sans l'air.", ar: "دراسة سقوط كرية، مع الهواء ودونه." },
    observe: {
      en: "Without air v grows in a straight line and a = g; with air v reaches a limit speed v_lim and a goes to 0.",
      fr: "Sans air v croît linéairement et a = g ; avec l'air v atteint une vitesse limite v_lim et a tend vers 0.",
      ar: "دون هواء تتزايد v خطيا و a = g، ومع الهواء تبلغ v سرعة حدية v_lim ويؤول a إلى 0.",
    },
    scene: "outdoors",
    fit: true,
    build: () => {
      const e = start("outdoors", "Falling ball", "3AS");
      // O at the starting point, the ground 20 m under it (it can be taken away in the conditions)
      const ground = e.elements.find((x): x is Extract<Element, { kind: "floor" }> => x.kind === "floor");
      if (ground) {
        ground.x = -200;
        ground.length = 400;
        ground.y = -20;
      }
      e.stopOnLanding = true;
      e.air = { on: false, model: "quadratic", k: 0.01 };
      const b = newBody("ball", 0, 0, "outdoors");
      b.point = true;
      b.mass = 0.5;
      b.v0 = 0;
      b.v0Angle = -90;
      show(b, ["chrono", "velocity", "weight", "drag"]);
      e.elements.push(b);
      e.display.axes = { on: true, x: 0, y: 0, angle: 0 };
      e.display.grid = true;
      e.display.gridLook = { numbers: true };
      e.display.tau = 0.1;
      e.duration = 6;
      return e;
    },
  },
  {
    key: "projectile",
    year: "3AS",
    unit: { en: "Evolution of mechanical systems", fr: "Évolution des systèmes mécaniques", ar: "تطور جملة ميكانيكية" },
    lesson: { en: "Projectile motion", fr: "Mouvement d'un projectile", ar: "حركة قذيفة" },
    name: { en: "Projectile", fr: "Projectile", ar: "قذيفة" },
    aim: { en: "Study the motion in the two directions.", fr: "Étudier le mouvement selon les deux directions.", ar: "دراسة الحركة وفق الاتجاهين." },
    observe: { en: "Uniform motion along x, uniformly varied along y; the path is a parabola.", fr: "Mouvement uniforme selon x, uniformément varié selon y ; la trajectoire est une parabole.", ar: "حركة منتظمة وفق x ومتغيرة بانتظام وفق y، والمسار قطع مكافئ." },
    scene: "outdoors",
    fit: true,
    build: () => {
      const e = start("outdoors", "Projectile", "3AS");
      e.stopOnLanding = true;
      const b = newBody("ball", 0, 0, "outdoors");
      b.point = true;
      b.v0 = 20;
      b.v0Angle = 45;
      show(b, ["chrono", "velocity", "components", "trajectory"]);
      e.elements.push(b);
      e.display.axes = { on: true, x: 0, y: 0, angle: 0 };
      e.display.tau = 0.2;
      e.duration = 3.2;
      return e;
    },
  },
  {
    key: "table-pulley",
    year: "3AS",
    unit: { en: "Evolution of mechanical systems", fr: "Évolution des systèmes mécaniques", ar: "تطور جملة ميكانيكية" },
    lesson: { en: "Newton's second law", fr: "Deuxième loi de Newton", ar: "القانون الثاني لنيوتن" },
    name: { en: "Block pulled by a hanging mass", fr: "Solide tiré par une masse suspendue", ar: "جسم صلب تجره كتلة معلقة" },
    aim: { en: "Find the acceleration of two linked bodies.", fr: "Trouver l'accélération de deux corps liés.", ar: "إيجاد تسارع جسمين مرتبطين." },
    observe: { en: "a = (m'g − μmg)/(m + m'); the tension is less than the hanging weight.", fr: "a = (m'g − μmg)/(m + m') ; la tension est plus petite que le poids suspendu.", ar: "a = (m'g − μmg)/(m + m')، والتوتر أصغر من ثقل الكتلة المعلقة." },
    scene: "bench",
    fit: true,
    build: () => {
      const e = start("bench", "Block and hanging mass", "3AS");
      const bench = e.elements[0] as Extract<Element, { kind: "floor" }>;
      bench.x = -0.8;
      bench.length = 1.1;
      bench.mu = 0.1;
      bench.muS = 0.15;
      const b = newBody("block", -0.5, 0.03, "bench");
      b.mass = 0.4;
      const r = 0.025;
      const pul = { id: uid("p"), kind: "pulley" as const, x: 0.3 + 0.02, y: 0.03 - r, r };
      const m = newBody("mass", pul.x + r, -0.15, "bench", "S'");
      m.mass = 0.1;
      show(b, ["velocity", "acceleration"]);
      e.elements.push(b, pul, m, { id: uid("r"), kind: "rope", a: { id: b.id, ox: 0, oy: 0 }, b: { id: m.id, ox: 0, oy: 0 }, via: pul.id });
      // O at the block's start, x along the table
      e.display.axes = { on: true, x: b.x, y: b.y, angle: 0 };
      e.display.tau = 0.1;
      e.duration = 1.6;
      return e;
    },
  },
  {
    key: "incline-pulley",
    year: "3AS",
    unit: { en: "Evolution of mechanical systems", fr: "Évolution des systèmes mécaniques", ar: "تطور جملة ميكانيكية" },
    lesson: { en: "Newton's second law", fr: "Deuxième loi de Newton", ar: "القانون الثاني لنيوتن" },
    name: { en: "Incline, pulley and hanging mass", fr: "Plan incliné, poulie et masse suspendue", ar: "مستو مائل وبكرة وكتلة معلقة" },
    aim: { en: "Apply Newton's second law to a system on an incline.", fr: "Appliquer la deuxième loi de Newton à un système sur un plan incliné.", ar: "تطبيق القانون الثاني لنيوتن على جملة فوق مستو مائل." },
    observe: { en: "The block goes up if m'g > mg·sinα + f.", fr: "Le solide monte si m'g > mg·sinα + f.", ar: "يصعد الجسم إذا كان m'g > mg·sinα + f." },
    scene: "bench",
    fit: true,
    build: () => {
      const e = start("bench", "Incline and pulley", "3AS");
      const bench = e.elements[0] as Extract<Element, { kind: "floor" }>;
      // the bench ends under the top of the incline: the mass hangs beside it, over the floor
      bench.x = -0.85;
      bench.length = 0.9;
      const inc = { id: uid("i"), kind: "incline" as const, x: -0.6, y: 0, base: 0.65, angle: 25, rising: "right" as const, mu: 0.1, muS: 0.15 };
      const b = newBody("block", 0, 0, "bench");
      b.mass = 0.5;
      onIncline(b, inc, 0.25);
      const r = 0.025;
      const [, top] = inclineTop(inc);
      const a = rad(inc.angle);
      const off = b.h / 2 - r; // the rope stays parallel to the incline
      const pul = { id: uid("p"), kind: "pulley" as const, x: top.x + 0.03 * Math.cos(a) - off * Math.sin(a), y: top.y + 0.03 * Math.sin(a) + off * Math.cos(a), r };
      // the hanging mass 25 cm above the floor (its bottom)
      const m = newBody("mass", pul.x + r, -0.42 + 0.25 + 0.045, "bench", "S'");
      m.mass = 0.4;
      show(b, ["velocity", "acceleration"]);
      e.elements.push(inc, b, pul, m, { id: uid("r"), kind: "rope", a: { id: b.id, ox: 0, oy: 0 }, b: { id: m.id, ox: 0, oy: 0 }, via: pul.id });
      // O at the block's start, x up the incline
      e.display.axes = { on: true, x: b.x, y: b.y, angle: inc.angle };
      e.display.tau = 0.1;
      e.duration = 0.9;
      e.view = { cx: -0.15, cy: 0.18, zoom: 1.15 };
      return e;
    },
  },
  {
    key: "pendulum",
    year: "3AS",
    unit: { en: "Mechanical oscillations", fr: "Oscillations mécaniques", ar: "الاهتزازات الميكانيكية" },
    lesson: { en: "Simple pendulum", fr: "Pendule simple", ar: "النواس البسيط" },
    name: { en: "Simple pendulum", fr: "Pendule simple", ar: "النواس البسيط" },
    aim: { en: "Measure the period and compare it with T₀ = 2π√(l/g), with and without the air.", fr: "Mesurer la période et la comparer à T₀ = 2π√(l/g), avec et sans l'air.", ar: "قياس الدور ومقارنته بـ T₀ = 2π√(l/g)، مع الهواء ودونه." },
    observe: {
      en: "For small angles the period does not depend on the mass or the angle; with the air the amplitude goes down.",
      fr: "Pour de petits angles la période ne dépend ni de la masse ni de l'angle ; avec l'air l'amplitude diminue.",
      ar: "من أجل زوايا صغيرة لا يتعلق الدور بالكتلة ولا بالزاوية، ومع الهواء تتناقص السعة.",
    },
    scene: "bench",
    fit: true,
    build: () => {
      const e = start("bench", "Simple pendulum", "3AS");
      // only the pendulum: the pivot l = 0.5 m above O, O at the rest position, let go from 20°
      e.elements = [];
      const L = 0.5;
      const th = rad(20);
      const s = { id: uid("s"), kind: "support" as const, x: 0, y: L };
      const b = newBody("ball", L * Math.sin(th), L - L * Math.cos(th), "bench");
      b.mass = 0.2;
      b.v0 = 0;
      b.v0Angle = 200;
      show(b, ["velocity", "weight", "tension", "trajectory"]);
      e.elements.push(s, b, { id: uid("r"), kind: "rope", a: { id: s.id, ox: 0, oy: 0 }, b: { id: b.id, ox: 0, oy: 0 } });
      e.air = { on: false, model: "linear", k: 0.02 };
      e.display.axes = { on: true, x: 0, y: 0, angle: 0 };
      e.display.tau = 0.1;
      e.duration = 10;
      e.view = { cx: 0, cy: 0.25, zoom: 0.95 };
      return e;
    },
  },
  {
    key: "archimedes",
    year: "3AS",
    unit: { en: "Evolution of mechanical systems", fr: "Évolution des systèmes mécaniques", ar: "تطور جملة ميكانيكية" },
    lesson: { en: "Falling in a liquid", fr: "Chute dans un liquide", ar: "السقوط في سائل" },
    name: { en: "Ball sinking in a liquid", fr: "Bille qui coule dans un liquide", ar: "كرية تغوص في سائل" },
    aim: { en: "See Archimedes' thrust and the fluid friction act together.", fr: "Voir la poussée d'Archimède et le frottement du fluide agir ensemble.", ar: "ملاحظة دافعة أرخميدس واحتكاك المائع معا." },
    observe: {
      en: "P, Π and f = k·v act together: v reaches v_lim = (m − ρ·V)·g / k after a few τ = m / k.",
      fr: "P, Π et f = k·v agissent ensemble : v atteint v_lim = (m − ρ·V)·g / k au bout de quelques τ = m / k.",
      ar: "تؤثر P و Π و f = k·v معا: تبلغ v السرعة الحدية v_lim = (m − ρ·V)·g / k بعد بضع τ = m / k.",
    },
    scene: "bench",
    fit: true,
    build: () => {
      const e = start("bench", "Archimedes' thrust", "3AS");
      // a viscous liquid 50 cm deep: τ = m / k = 0.25 s, v_lim ≈ 0.41 m/s
      const tank = { id: uid("t"), kind: "tank" as const, x: -0.15, y: 0, w: 0.3, h: 0.58, level: 0.5, rho: 1000, k: 0.16 };
      // let go in the liquid, its top at the surface; its size from its mass and density (V = m / ρ_s)
      const b = newBody("ball", 0, 0.5 - 0.02, "bench");
      b.mass = 0.04;
      b.density = 1200;
      const r = Math.cbrt((3 * (b.mass / b.density)) / (4 * Math.PI));
      b.w = b.h = 2 * r;
      b.y = 0.5 - r;
      show(b, ["velocity", "acceleration", "weight", "buoyancy", "drag"]);
      e.elements.push(tank, b);
      e.display.axes = { on: true, x: b.x, y: b.y, angle: 0 };
      e.display.tau = 0.1;
      e.duration = 2.4;
      e.view = { cx: 0, cy: 0.3, zoom: 1 };
      return e;
    },
  },
  {
    key: "satellite",
    year: "3AS",
    unit: { en: "Evolution of mechanical systems", fr: "Évolution des systèmes mécaniques", ar: "تطور جملة ميكانيكية" },
    lesson: { en: "Satellites and planets", fr: "Satellites et planètes", ar: "الأقمار الاصطناعية والكواكب" },
    name: { en: "Geostationary satellite", fr: "Satellite géostationnaire", ar: "قمر اصطناعي جيومستقر" },
    aim: { en: "See uniform circular motion under gravity alone.", fr: "Voir un mouvement circulaire uniforme sous la seule gravitation.", ar: "ملاحظة حركة دائرية منتظمة تحت تأثير الجاذبية وحدها." },
    observe: { en: "At h ≈ 35 800 km, v = √(GM/r) ≈ 3.07 km/s and T = 2π√(r³/GM) ≈ 24 h: it turns with the Earth.", fr: "À h ≈ 35 800 km, v = √(GM/r) ≈ 3,07 km/s et T = 2π√(r³/GM) ≈ 24 h : il tourne avec la Terre.", ar: "على ارتفاع h ≈ 35 800 km تكون v = √(GM/r) ≈ 3.07 km/s و T = 2π√(r³/GM) ≈ 24 h: يدور مع الأرض." },
    scene: "space",
    fit: true,
    build: () => {
      const e = start("space", "Satellite", "3AS");
      // the Earth at O, the satellite over it on the geostationary orbit, at the speed of a circular orbit
      // the geostationary orbit: the radius of the orbit that turns in a sidereal day, r = (G·M·T²/4π²)^(1/3)
      const r = Math.cbrt((6.674e-11 * 5.972e24 * 86164.1 * 86164.1) / (4 * Math.PI * Math.PI));
      const b = newBody("ball", 0, r, "space");
      b.point = true;
      b.mass = 1000;
      b.v0 = Math.sqrt((6.674e-11 * 5.972e24) / r);
      b.v0Angle = 180;
      show(b, ["velocity", "gravity", "trajectory"]);
      e.elements.push(b);
      e.display.axes = { on: true, x: 0, y: 0, angle: 0 };
      e.display.rate = 3600;
      e.display.tau = 3600;
      e.duration = 26 * 3600;
      e.view = { cx: 0, cy: 0, zoom: 0.5 };
      return e;
    },
  },
  {
    key: "kepler",
    year: "3AS",
    unit: { en: "Evolution of mechanical systems", fr: "Évolution des systèmes mécaniques", ar: "تطور جملة ميكانيكية" },
    lesson: { en: "Satellites and planets", fr: "Satellites et planètes", ar: "الأقمار الاصطناعية والكواكب" },
    name: { en: "Satellites at different heights", fr: "Satellites à différentes altitudes", ar: "أقمار اصطناعية على ارتفاعات مختلفة" },
    aim: { en: "Check Kepler's third law with several satellites and find the planet's mass.", fr: "Vérifier la troisième loi de Kepler avec plusieurs satellites et trouver la masse de la planète.", ar: "التحقق من القانون الثالث لكبلر بعدة أقمار واستنتاج كتلة الكوكب." },
    observe: {
      en: "The higher the orbit, the slower and the longer the turn; T²/r³ is the same for all of them: 4π²/(G·M).",
      fr: "Plus l'orbite est haute, plus le satellite est lent et sa période longue ; T²/r³ est la même pour tous : 4π²/(G·M).",
      ar: "كلما ارتفع المدار تباطأ القمر وطال دوره؛ والنسبة T²/r³ نفسها للجميع: 4π²/(G·M).",
    },
    scene: "space",
    fit: true,
    build: () => {
      const e = start("space", "Kepler's third law", "3AS");
      for (let k = 0; k < 4; k++) {
        const b = newBody("ball", 0, 0, "space", `S${"₁₂₃₄"[k]}`);
        b.point = true;
        b.mass = 1000;
        show(b, ["velocity", "gravity", "trajectory"]);
        e.elements.push(b);
      }
      e.display.axes = { on: true, x: 0, y: 0, angle: 0 };
      e.display.rate = 3600;
      e.display.tau = 3600;
      e.duration = 25 * 3600;
      return setKepler(e, { heights: [400e3, 2000e3, 20200e3, 35786e3] });
    },
  },
  {
    key: "ellipse",
    year: "3AS",
    unit: { en: "Evolution of mechanical systems", fr: "Évolution des systèmes mécaniques", ar: "تطور جملة ميكانيكية" },
    lesson: { en: "Satellites and planets", fr: "Satellites et planètes", ar: "الأقمار الاصطناعية والكواكب" },
    name: { en: "Elliptical orbit: Kepler's laws", fr: "Orbite elliptique : lois de Kepler", ar: "مدار إهليلجي: قوانين كبلر" },
    aim: { en: "Follow a satellite on an ellipse: its perigee, its apogee, the areas swept.", fr: "Suivre un satellite sur une ellipse : son périgée, son apogée, les aires balayées.", ar: "تتبع قمر على مسار إهليلجي: الحضيض والأوج والمساحات الممسوحة." },
    observe: {
      en: "It goes faster near the Earth (perigee) and slower far from it (apogee): it sweeps equal areas in equal times.",
      fr: "Il va plus vite près de la Terre (périgée) et plus lentement loin d'elle (apogée) : il balaie des aires égales en des durées égales.",
      ar: "يسرع قرب الأرض (الحضيض) ويتباطأ بعيدا عنها (الأوج): يمسح مساحات متساوية خلال مدد متساوية.",
    },
    scene: "space",
    fit: true,
    build: () => {
      const e = start("space", "Elliptical orbit", "3AS");
      const b = newBody("ball", 0, 0, "space");
      b.point = true;
      b.mass = 84;
      show(b, ["velocity", "gravity", "chrono", "trajectory"]);
      e.elements.push(b);
      e.display.axes = { on: true, x: 0, y: 0, angle: 0 };
      e.display.rate = 600;
      // a low perigee, a high apogee: a clear ellipse
      b.x = 6.371e6 + 300e3;
      b.v0 = 8000;
      b.v0Angle = 90;
      return setEllipse(e, { hP: 300e3, hA: 6000e3 });
    },
  },
  {
    key: "planets",
    year: "3AS",
    unit: { en: "Evolution of mechanical systems", fr: "Évolution des systèmes mécaniques", ar: "تطور جملة ميكانيكية" },
    lesson: { en: "Satellites and planets", fr: "Satellites et planètes", ar: "الأقمار الاصطناعية والكواكب" },
    name: { en: "Planets around the Sun", fr: "Les planètes autour du Soleil", ar: "الكواكب حول الشمس" },
    aim: { en: "Study the planets in the heliocentric frame: their periods, Kepler's third law, the Sun's mass.", fr: "Étudier les planètes dans le référentiel héliocentrique : leurs périodes, la troisième loi de Kepler, la masse du Soleil.", ar: "دراسة الكواكب في المرجع المركزي الشمسي: أدوارها، القانون الثالث لكبلر، كتلة الشمس." },
    observe: {
      en: "Mercury turns in 88 days, Mars in 687: the farther, the slower; T²/r³ = 4π²/(G·M_S) for all of them.",
      fr: "Mercure tourne en 88 jours, Mars en 687 : plus loin, plus lent ; T²/r³ = 4π²/(G·M_S) pour toutes.",
      ar: "يدور عطارد في 88 يوما والمريخ في 687: كلما ابتعد تباطأ؛ T²/r³ = 4π²/(G·M_S) للجميع.",
    },
    scene: "space",
    fit: true,
    build: () => {
      const e = start("space", "Planets around the Sun", "3AS");
      for (let k = 0; k < 4; k++) {
        const b = newBody("ball", 0, 0, "space", `S${"₁₂₃₄"[k]}`);
        b.point = true;
        b.mass = [3.301e23, 4.867e24, 5.972e24, 6.417e23][k];
        show(b, ["velocity", "gravity", "trajectory"]);
        e.elements.push(b);
      }
      e.display.axes = { on: true, x: 0, y: 0, angle: 0 };
      return setKepler(e, { planet: "sun" });
    },
  },
  {
    key: "parachute",
    year: "3AS",
    unit: { en: "Evolution of mechanical systems", fr: "Évolution des systèmes mécaniques", ar: "تطور جملة ميكانيكية" },
    lesson: { en: "Vertical fall in the air", fr: "Chute verticale dans l'air", ar: "السقوط الشاقولي في الهواء" },
    name: { en: "Parachutist", fr: "Parachutiste", ar: "مظلي" },
    aim: { en: "A free fall, then the parachute opens: two kinds of motion one after the other.", fr: "Une chute libre, puis le parachute s'ouvre : deux mouvements l'un après l'autre.", ar: "سقوط حر ثم تنفتح المظلة: حركتان متتاليتان." },
    observe: {
      en: "First v = g·t; once the parachute opens, the friction slows it down to a small limit speed v_lim = m·g/k.",
      fr: "D'abord v = g·t ; une fois le parachute ouvert, le frottement le ralentit jusqu'à une petite vitesse limite v_lim = m·g/k.",
      ar: "في البداية v = g·t؛ وبعد انفتاح المظلة يبطئه الاحتكاك إلى سرعة حدية صغيرة v_lim = m·g/k.",
    },
    scene: "outdoors",
    fit: true,
    build: () => {
      const e = start("outdoors", "Parachutist", "3AS");
      const ground = e.elements.find((x): x is Extract<Element, { kind: "floor" }> => x.kind === "floor");
      if (ground) {
        ground.x = -200;
        ground.length = 400;
      }
      const b = newBody("ball", 0, 0, "outdoors");
      b.point = true;
      b.mass = 85;
      show(b, ["velocity", "weight", "drag", "chrono"]);
      e.elements.push(b);
      e.air = { on: true, model: "linear", k: 0 };
      e.changes = [{ t: 3, target: "exp", prop: "airK", from: 0, to: 120 }];
      e.display.axes = { on: true, x: 0, y: 0, angle: 0 };
      e.display.tau = 1;
      e.duration = 60;
      return setParachute(e, { h: 300, t1: 3, k: 120 });
    },
  },
  {
    key: "balloon",
    year: "3AS",
    unit: { en: "Evolution of mechanical systems", fr: "Évolution des systèmes mécaniques", ar: "تطور جملة ميكانيكية" },
    lesson: { en: "Vertical motion in the air", fr: "Mouvement vertical dans l'air", ar: "الحركة الشاقولية في الهواء" },
    name: { en: "Weather balloon rising", fr: "Ballon-sonde qui monte", ar: "منطاد مسبار يصعد" },
    aim: { en: "See Archimedes' thrust of the air lift a balloon, and the friction limit its speed.", fr: "Voir la poussée d'Archimède de l'air soulever un ballon, et le frottement limiter sa vitesse.", ar: "ملاحظة دافعة أرخميدس للهواء ترفع المنطاد والاحتكاك يحد من سرعته." },
    observe: {
      en: "It rises because Π > P; its speed grows up to v_lim = √((Π − P)/k), then it goes up at constant speed.",
      fr: "Il monte car Π > P ; sa vitesse augmente jusqu'à v_lim = √((Π − P)/k), puis il monte à vitesse constante.",
      ar: "يصعد لأن Π > P؛ وتتزايد سرعته حتى v_lim = √((Π − P)/k) ثم يصعد بسرعة ثابتة.",
    },
    scene: "outdoors",
    fit: true,
    build: () => {
      const e = start("outdoors", "Weather balloon", "3AS");
      const ground = e.elements.find((x): x is Extract<Element, { kind: "floor" }> => x.kind === "floor");
      if (ground) {
        ground.x = -200;
        ground.length = 400;
      }
      const b = newBody("ball", 0, 1, "outdoors");
      b.mass = 2.6;
      show(b, ["velocity", "weight", "buoyancy", "drag", "chrono"]);
      e.elements.push(b);
      e.air = { on: true, model: "quadratic", k: 1.7, rho: 1.29 };
      e.display.axes = { on: true, x: 0, y: 0, angle: 0 };
      e.display.tau = 2;
      e.duration = 40;
      const out = setBalloon(e, { mass: 2.6, V: 9, rho: 1.29, k: 1.7 });
      out.display.axes = { ...out.display.axes, y: out.elements.find((x) => x.kind === "body")!.y as number };
      return out;
    },
  },
  {
    key: "crane",
    year: "3AS",
    unit: { en: "Evolution of mechanical systems", fr: "Évolution des systèmes mécaniques", ar: "تطور جملة ميكانيكية" },
    lesson: { en: "Newton's second law", fr: "Deuxième loi de Newton", ar: "القانون الثاني لنيوتن" },
    name: { en: "Load lifted by a crane", fr: "Charge soulevée par une grue", ar: "حمولة ترفعها رافعة" },
    aim: { en: "Find the pull of the cable while the load speeds up, goes up steadily, then slows down.", fr: "Trouver la tension du câble quand la charge accélère, monte à vitesse constante, puis ralentit.", ar: "إيجاد توتر الحبل حين تتسارع الحمولة ثم تصعد بسرعة ثابتة ثم تتباطأ." },
    observe: {
      en: "T = m·(g + a) while it speeds up, T = m·g at constant speed, T = m·(g − a′) while it slows down.",
      fr: "T = m·(g + a) quand elle accélère, T = m·g à vitesse constante, T = m·(g − a′) quand elle ralentit.",
      ar: "T = m·(g + a) أثناء التسارع، T = m·g بسرعة ثابتة، T = m·(g − a′) أثناء التباطؤ.",
    },
    scene: "outdoors",
    fit: true,
    build: () => {
      const e = start("outdoors", "Crane", "3AS");
      const ground = e.elements.find((x): x is Extract<Element, { kind: "floor" }> => x.kind === "floor");
      if (ground) {
        ground.x = -200;
        ground.length = 400;
      }
      const b = newBody("block", 0, 0.4, "outdoors");
      b.mass = 500;
      show(b, ["velocity", "acceleration", "weight", "applied", "chrono"]);
      show(b, ["reaction"], false);
      e.elements.push(b);
      for (let k = 0; k < 4; k++) e.elements.push({ id: uid("F"), kind: "force", body: b.id, label: "T", F: 4900, angle: 90, from: k, until: k < 3 ? k + 1 : undefined });
      // the pull of the cable is written T on the scene
      e.display.vectors = { applied: { ...VECTOR_DEFAULTS.applied, label: "T" } };
      e.display.axes = { on: true, x: b.x, y: b.y, angle: 0 };
      e.display.tau = 0.5;
      return setCrane(e, { mass: 500, a: 0.6, t1: 2.5, t2: 5, t3: 2 });
    },
  },
  {
    key: "angles",
    year: "3AS",
    unit: { en: "Evolution of mechanical systems", fr: "Évolution des systèmes mécaniques", ar: "تطور جملة ميكانيكية" },
    lesson: { en: "Projectile motion", fr: "Mouvement d'un projectile", ar: "حركة قذيفة" },
    name: { en: "Same speed, different angles", fr: "Même vitesse, angles différents", ar: "نفس السرعة وزوايا مختلفة" },
    aim: { en: "Throw several balls at the same speed and compare their ranges.", fr: "Lancer plusieurs balles à la même vitesse et comparer leurs portées.", ar: "قذف عدة كرات بنفس السرعة ومقارنة مداها." },
    observe: {
      en: "The range d = v₀²·sin 2α / g is largest at 45°; two angles adding up to 90° land at the same place.",
      fr: "La portée d = v₀²·sin 2α / g est maximale à 45° ; deux angles dont la somme fait 90° tombent au même endroit.",
      ar: "المدى d = v₀²·sin 2α / g أعظمي عند 45°، وزاويتان مجموعهما 90° تسقطان في نفس المكان.",
    },
    scene: "outdoors",
    fit: true,
    build: () => {
      const e = start("outdoors", "Same speed, different angles", "3AS");
      [15, 30, 45, 60, 75].forEach((a, k) => {
        const b = newBody("ball", 0, 0, "outdoors", `S${"₁₂₃₄₅"[k]}`);
        b.point = true;
        b.v0 = 20;
        b.v0Angle = a;
        show(b, ["trajectory"]);
        show(b, ["weight", "reaction", "friction", "tension", "drag", "buoyancy", "applied", "gravity"], false);
        e.elements.push(b);
      });
      e.display.axes = { on: true, x: 0, y: 0, angle: 0 };
      e.display.tau = 0.2;
      return setAngles(e, { v0: 20 });
    },
  },
  {
    key: "ramp",
    year: "3AS",
    unit: { en: "Evolution of mechanical systems", fr: "Évolution des systèmes mécaniques", ar: "تطور جملة ميكانيكية" },
    lesson: { en: "Newton's second law", fr: "Deuxième loi de Newton", ar: "القانون الثاني لنيوتن" },
    name: { en: "Up a ramp and into the air", fr: "Sur un tremplin puis dans les airs", ar: "صعود منحدر ثم قفزة في الهواء" },
    aim: { en: "A block slows down up a ramp, leaves it at its top C and flies to the ground.", fr: "Un solide ralentit en montant un tremplin, le quitte en C et vole jusqu'au sol.", ar: "جسم يتباطأ صعودا على منحدر ويغادره عند قمته C ثم يطير حتى الأرض." },
    observe: {
      en: "On the ramp a = −g·(sin α + μ·cos α); from C it moves as a projectile thrown at α with v_C.",
      fr: "Sur le tremplin a = −g·(sin α + μ·cos α) ; à partir de C il se déplace comme un projectile lancé à α avec v_C.",
      ar: "على المنحدر a = −g·(sin α + μ·cos α)؛ وابتداء من C يتحرك كقذيفة مقذوفة بزاوية α وسرعة v_C.",
    },
    scene: "outdoors",
    fit: true,
    build: () => {
      const e = start("outdoors", "Ramp", "3AS");
      const inc = { id: uid("i"), kind: "incline" as const, x: 0, y: 0, base: 4, angle: 25, rising: "right" as const, mu: 0.1, muS: 0.15 };
      const b = newBody("block", 0, 0, "outdoors");
      b.point = true;
      b.mass = 60;
      show(b, ["velocity", "weight", "chrono", "trajectory"]);
      e.elements.push(inc, b);
      e.display.axes = { on: true, x: 0, y: 0, angle: 0 };
      e.display.tau = 0.1;
      return setRamp(e, { angle: 25, L: 6, vA: 12, mu: 0.1 });
    },
  },
  {
    // the two glass tubes of the exams: one emptied of air, one full of it, the same ball let go in each (Bac 2023 prep.)
    key: "vacuum-tube",
    year: "3AS",
    unit: { en: "Evolution of mechanical systems", fr: "Évolution des systèmes mécaniques", ar: "تطور جملة ميكانيكية" },
    lesson: { en: "Vertical fall in the air", fr: "Chute verticale dans l'air", ar: "السقوط الشاقولي في الهواء" },
    name: { en: "Vacuum tube and air tube", fr: "Tube vide et tube plein d'air", ar: "أنبوب مفرغ وأنبوب مملوء بالهواء" },
    aim: {
      en: "Let the same ball fall in a tube emptied of air and in a tube full of air: is the air why they fall differently?",
      fr: "Lâcher la même bille dans un tube vide d'air et dans un tube plein d'air : l'air est-il la cause de la différence ?",
      ar: "ترك نفس الكرية تسقط في أنبوب مفرغ من الهواء وفي أنبوب مملوء به: هل الهواء سبب اختلاف السقوط؟",
    },
    observe: {
      en: "In the vacuum (A) v = g·t and it lands after √(2h/g) = 0.40 s; in the air (B) Π and f = k·v slow it down to v_lim = (m − ρV)·g/k and it lands after 1.1 s.",
      fr: "Dans le vide (A) v = g·t et elle arrive après √(2h/g) = 0,40 s ; dans l'air (B) Π et f = k·v la freinent jusqu'à v_lim = (m − ρV)·g/k et elle arrive après 1,1 s.",
      ar: "في الفراغ (A) تكون v = g·t وتصل بعد √(2h/g) = 0.40 s؛ وفي الهواء (B) تبطئها Π و f = k·v حتى v_lim = (m − ρV)·g/k فتصل بعد 1.1 s.",
    },
    scene: "bench",
    fit: true,
    build: () => {
      const e = start("bench", "Vacuum tube and air tube", "3AS");
      // V = 2.57 cm³, m = 6.0 g (ρs = m/V), h = 0.784 m, ρ_air = 1.3 kg/m³; k such that the fall in the air lasts 1.1 s
      const h = 0.784;
      const V = 2.57e-6;
      const r = Math.cbrt((3 * V) / (4 * Math.PI));
      e.air = { on: true, model: "linear", k: 0.0766, rho: 1.3 };
      const balls = (["A", "B"] as const).map((label, k) => {
        const x = k === 0 ? -0.15 : 0.15;
        // the tube: a glass of the right height, with no liquid in it
        e.elements.push({ id: uid("t"), kind: "tank", x: x - 0.03, y: 0, w: 0.06, h: h + 0.08, level: 0, rho: 1.3, k: 0 });
        const b = newBody("ball", x, h + r, "bench", label);
        b.w = b.h = 2 * r;
        b.mass = 6.0e-3;
        b.density = b.mass / V;
        b.vacuum = k === 0 ? true : undefined;
        show(b, ["weight", "drag", "buoyancy", "velocity", "chrono"]);
        show(b, ["reaction", "friction", "tension", "applied", "gravity"], false);
        e.elements.push(b);
        return b;
      });
      e.display.axes = { on: true, x: 0, y: h + r, angle: 0 };
      e.display.tau = 0.04;
      e.display.windows = [{ id: uid("w"), type: "graph", x: 24, y: 24, w: 470, h: 300, body: balls[0].id, body2: balls[1].id, qty: "v" }];
      e.duration = 1.4;
      return e;
    },
  },
  {
    // "Do all bodies fall at the same speed?": two balls of the same material, 20 g and 160 g, f = ¼·ρ_air·S·v² each
    key: "two-balls",
    year: "3AS",
    unit: { en: "Evolution of mechanical systems", fr: "Évolution des systèmes mécaniques", ar: "تطور جملة ميكانيكية" },
    lesson: { en: "Vertical fall in the air", fr: "Chute verticale dans l'air", ar: "السقوط الشاقولي في الهواء" },
    name: { en: "Two balls falling side by side", fr: "Deux boules qui tombent côte à côte", ar: "كرتان تسقطان جنبا إلى جنب" },
    aim: {
      en: "Two balls of the same material, one 8 times heavier, let go together: do they fall at the same speed?",
      fr: "Deux boules du même matériau, l'une 8 fois plus lourde, lâchées ensemble : tombent-elles à la même vitesse ?",
      ar: "كرتان من نفس المادة، إحداهما أثقل بثماني مرات، تُتركان معا: هل تسقطان بنفس السرعة؟",
    },
    observe: {
      en: "They start together (a₀ = g), then each reaches its own v_lim = √(m·g/k) with k = ¼·ρ·S: the heavier one falls faster. Plot a against v² to see two straight lines.",
      fr: "Elles partent ensemble (a₀ = g), puis chacune atteint sa vitesse limite v_lim = √(m·g/k) avec k = ¼·ρ·S : la plus lourde tombe plus vite. Tracez a en fonction de v² : deux droites.",
      ar: "تنطلقان معا (a₀ = g) ثم تبلغ كل منهما سرعتها الحدية v_lim = √(m·g/k) حيث k = ¼·ρ·S: الأثقل تسقط أسرع. ارسم a بدلالة v² فتحصل على مستقيمين.",
    },
    scene: "outdoors",
    fit: true,
    build: () => {
      const e = start("outdoors", "Two balls falling side by side", "3AS");
      const ground = e.elements.find((x): x is Extract<Element, { kind: "floor" }> => x.kind === "floor");
      if (ground) {
        ground.x = -100;
        ground.length = 200;
        ground.y = -150;
      }
      const rho = 1.3;
      const rhoS = 100; // the material of both balls (kg/m³)
      e.g = 10;
      e.air = { on: true, model: "quadratic", k: 0.0013, rho };
      const balls = ([0.02, 0.16] as const).map((m, k) => {
        const r = Math.cbrt((3 * m) / (4 * Math.PI * rhoS));
        const b = newBody("ball", k === 0 ? -3 : 3, 0, "outdoors", k === 0 ? "B₁" : "B₂");
        b.point = true;
        b.mass = m;
        b.density = rhoS;
        b.w = b.h = 2 * r;
        b.airK = +(0.25 * rho * Math.PI * r * r).toPrecision(4);
        b.v0Angle = -90;
        show(b, ["weight", "drag", "velocity", "chrono"]);
        show(b, ["reaction", "friction", "tension", "applied", "gravity", "buoyancy"], false);
        e.elements.push(b);
        return b;
      });
      e.display.axes = { on: true, x: 0, y: 0, angle: 0 };
      e.display.tau = 0.5;
      e.display.windows = [{ id: uid("w"), type: "graph", x: 24, y: 24, w: 470, h: 300, body: balls[0].id, body2: balls[1].id, qty: "vy" }];
      e.duration = 10;
      return e;
    },
  },
  {
    // the cheese factory: a piece held at C, let go by the knives, falls into a box carried by the belt at constant speed
    key: "belt-drop",
    year: "3AS",
    unit: { en: "Evolution of mechanical systems", fr: "Évolution des systèmes mécaniques", ar: "تطور جملة ميكانيكية" },
    lesson: { en: "Free fall", fr: "Chute libre", ar: "السقوط الحر" },
    name: { en: "Dropped into a moving box", fr: "Lâché dans une boîte en mouvement", ar: "سقوط في علبة متحركة" },
    aim: {
      en: "A piece held 1 m above a belt is let go at the right moment to fall into a box the belt carries at constant speed.",
      fr: "Une pièce retenue à 1 m au-dessus d'un tapis est lâchée au bon moment pour tomber dans une boîte que le tapis transporte à vitesse constante.",
      ar: "قطعة ممسوكة على ارتفاع 1 m فوق شريط تُترك في اللحظة المناسبة لتسقط في علبة يحملها الشريط بسرعة ثابتة.",
    },
    observe: {
      en: "The fall lasts √(2h/g) ≈ 0.45 s; the box covers OD = v·t in the same 10 s as the piece (let go at 9.55 s): it lands in it.",
      fr: "La chute dure √(2h/g) ≈ 0,45 s ; la boîte parcourt OD = v·t pendant les mêmes 10 s que la pièce (lâchée à 9,55 s) : elle tombe dedans.",
      ar: "يدوم السقوط √(2h/g) ≈ 0.45 s؛ تقطع العلبة OD = v·t خلال نفس 10 s (تُترك القطعة عند 9.55 s): فتسقط فيها.",
    },
    scene: "bench",
    fit: true,
    build: () => {
      const e = start("bench", "Dropped into a moving box", "3AS");
      e.g = 9.81;
      const box = newBody("cart", -0.8, 0, "bench", "D");
      box.y = box.h / 2;
      box.mass = 50;
      // from O (x = −0.8) to D (x = 0.5) in 10 s
      box.v0 = 0.13;
      box.v0Angle = 0;
      // the box moves at a steady speed (pulled along): no friction left on it
      box.rollMu = 0;
      show(box, ["weight", "reaction", "friction", "tension", "drag", "buoyancy", "applied", "gravity"], false);
      show(box, ["velocity", "chrono"]);
      const piece = newBody("block", 0.5, 0, "bench", "S");
      piece.w = 0.06;
      piece.h = 0.04;
      piece.mass = 5;
      // its bottom 1 m above the top of the box
      piece.y = box.h + 1 + piece.h / 2;
      piece.releaseAt = 10 - Math.sqrt((2 * 1) / e.g);
      show(piece, ["reaction", "friction", "tension", "drag", "buoyancy", "applied", "gravity"], false);
      show(piece, ["weight", "velocity", "chrono"]);
      e.elements.push(box, piece);
      e.display.axes = { on: true, x: -0.8, y: box.h, angle: 0 };
      e.display.tau = 0.5;
      e.duration = 11;
      return e;
    },
  },
];

export const pick = (l: L3, lang: string) => (lang === "fr" ? l.fr : lang === "ar" ? l.ar : l.en);

export function openReadyMade(rm: ReadyMade, lang: string): Experiment {
  const e = rm.build();
  e.id = uid("x");
  e.name = pick(rm.name, lang);
  e.card = { aim: pick(rm.aim, lang), observe: pick(rm.observe, lang) };
  e.readyMade = rm.key;
  // the axes and the origin start hidden (the Display pane or the View menu shows them); O still gives every measure
  e.display = { ...e.display, axes: { ...e.display.axes, on: false } };
  return e;
}
