import type { Lang } from "../i18n";
import type { LevelId } from "../core/levels";
import type { StringKey } from "../strings";

// The shelf: every component the student can take, grouped as on the shelf (tab → group), each with the years of the program
// that use it (the year picked shows only those). The years come from the ministry's yearly plans; see DECISIONS.md.
// Step 0: the shelf is shown and filtered; dragging onto the bench comes with step 1.

export type ShelfTab = "glassware" | "reagents" | "instruments" | "tools";
export const SHELF_TABS: readonly ShelfTab[] = ["glassware", "reagents", "instruments", "tools"];

export type ShelfGroup =
  | "beakers"
  | "flasks"
  | "measuring"
  | "tubes"
  | "water"
  | "acids"
  | "bases"
  | "salts"
  | "organic"
  | "solids"
  | "indicators"
  | "tests"
  | "meters"
  | "devices"
  | "electric"
  | "holding"
  | "connections"
  | "handling"
  | "heating";

/** the groups of each tab, in shelf order */
export const TAB_GROUPS: Record<ShelfTab, readonly ShelfGroup[]> = {
  glassware: ["beakers", "flasks", "measuring", "tubes"],
  reagents: ["water", "acids", "bases", "salts", "organic", "solids", "indicators", "tests"],
  instruments: ["meters", "devices", "electric"],
  tools: ["holding", "connections", "handling", "heating"],
};

export const groupKey = (g: ShelfGroup) => `group.${g}` as StringKey;
export const tabKey = (t: ShelfTab) => `tab.${t}` as StringKey;

export type Tint = "blue" | "green" | "yellow" | "pink" | "orange" | "purple" | "grey" | "cyan";

export type ShelfIcon =
  | "beaker"
  | "erlenmeyer"
  | "volumetric"
  | "roundFlask"
  | "cylinder"
  | "pipetteVol"
  | "pipetteGrad"
  | "burette"
  | "syringe"
  | "testTube"
  | "rack"
  | "funnel"
  | "sepFunnel"
  | "trough"
  | "condenser"
  | "distillation"
  | "tripod"
  | "loop"
  | "watchGlass"
  | "rod"
  | "bottle"
  | "jar"
  | "dropperBottle"
  | "paper"
  | "logger"
  | "condProbe"
  | "condCell"
  | "phProbe"
  | "thermometer"
  | "pressure"
  | "balance"
  | "stirrer"
  | "stopwatch"
  | "acGenerator"
  | "dcSupply"
  | "voltmeter"
  | "ammeter"
  | "strip"
  | "saltBridge"
  | "electrodes"
  | "electrolyser"
  | "stand"
  | "clamp"
  | "cable"
  | "stopper0"
  | "stopper1"
  | "stopper2"
  | "deliveryTube"
  | "spatula"
  | "weighingBoat"
  | "washBottle"
  | "dropper"
  | "pipetteFiller"
  | "splint"
  | "tongs"
  | "hotPlate"
  | "waterBath"
  | "iceBath"
  | "mantle"
  | "burner";

type Words = Record<Lang, string>;

export interface ShelfItem {
  id: string;
  tab: ShelfTab;
  group: ShelfGroup;
  levels: readonly LevelId[];
  icon: ShelfIcon;
  tint: Tint;
  name: Words;
  /** a capacity, a formula, a range: the same in every language */
  meta?: string;
}

const ALL: readonly LevelId[] = ["1L", "1S", "2", "3S", "3M"];
const SCI: readonly LevelId[] = ["1S", "2", "3S", "3M"];
const L23: readonly LevelId[] = ["2", "3S", "3M"];
const L3: readonly LevelId[] = ["3S", "3M"];

const w = (en: string, fr: string, ar: string): Words => ({ en, fr, ar });
type Base = Omit<ShelfItem, "tab" | "group">;
const put = (tab: ShelfTab, group: ShelfGroup, items: Base[]): ShelfItem[] => items.map((i) => ({ ...i, tab, group }));
/** the same component in several sizes */
const sizes = (id: string, sizesMl: readonly number[], rest: Omit<Base, "id" | "meta">): Base[] =>
  sizesMl.map((s) => ({
    ...rest,
    id: `${id}-${s}`,
    meta: s >= 1000 ? `${s / 1000} L` : `${s} mL`,
  }));

const BEAKER = w("Beaker", "Bécher", "كأس بيشر");
const ERLEN = w("Erlenmeyer flask", "Erlenmeyer", "حوجلة مخروطية (إرلنماير)");
const VOLFLASK = w("Volumetric flask", "Fiole jaugée", "حوجلة عيارية");
const CYLINDER = w("Graduated cylinder", "Éprouvette graduée", "مخبار مدرج");
const PIPETTE = w("Volumetric pipette", "Pipette jaugée", "ماصة عيارية");

export const SHELF: readonly ShelfItem[] = [
  // ---- Glassware ----
  ...put("glassware", "beakers", [
    ...sizes("beaker", [100, 250], {
      levels: ALL,
      icon: "beaker",
      tint: "blue",
      name: BEAKER,
    }),
    {
      id: "beaker-500",
      levels: SCI,
      icon: "beaker",
      tint: "blue",
      name: BEAKER,
      meta: "500 mL",
    },
  ]),
  ...put("glassware", "flasks", [
    ...sizes("erlenmeyer", [100, 250], {
      levels: SCI,
      icon: "erlenmeyer",
      tint: "green",
      name: ERLEN,
    }),
    ...sizes("volumetric", [50, 100, 250, 1000], {
      levels: SCI,
      icon: "volumetric",
      tint: "yellow",
      name: VOLFLASK,
    }),
    {
      id: "round-250",
      levels: L23,
      icon: "roundFlask",
      tint: "purple",
      name: w("Round-bottom flask", "Ballon à fond rond", "دورق ذو قاع كروي"),
      meta: "250 mL",
    },
  ]),
  ...put("glassware", "measuring", [
    ...sizes("cylinder", [10, 50, 100], {
      levels: ALL,
      icon: "cylinder",
      tint: "purple",
      name: CYLINDER,
    }),
    ...sizes("pipette", [5, 10, 20], {
      levels: SCI,
      icon: "pipetteVol",
      tint: "pink",
      name: PIPETTE,
    }),
    {
      id: "pipette-grad-10",
      levels: SCI,
      icon: "pipetteGrad",
      tint: "pink",
      name: w("Graduated pipette", "Pipette graduée", "ماصة مدرجة"),
      meta: "10 mL",
    },
    {
      id: "burette-25",
      levels: L23,
      icon: "burette",
      tint: "blue",
      name: w("Burette", "Burette graduée", "سحاحة مدرجة"),
      meta: "25 mL",
    },
    {
      id: "gas-syringe",
      levels: ["1S", "3S", "3M"],
      icon: "syringe",
      tint: "cyan",
      name: w("Gas syringe", "Seringue à gaz", "حقنة الغاز"),
      meta: "100 mL",
    },
  ]),
  ...put("glassware", "tubes", [
    {
      id: "test-tube",
      levels: ALL,
      icon: "testTube",
      tint: "blue",
      name: w("Test tube", "Tube à essai", "أنبوب اختبار"),
    },
    {
      id: "tube-rack",
      levels: ALL,
      icon: "rack",
      tint: "grey",
      name: w("Test-tube rack", "Portoir à tubes", "حامل الأنابيب"),
    },
    {
      id: "funnel",
      levels: ALL,
      icon: "funnel",
      tint: "grey",
      name: w("Funnel", "Entonnoir", "قمع"),
    },
    {
      id: "separating-funnel",
      levels: L23,
      icon: "sepFunnel",
      tint: "cyan",
      name: w("Separating funnel", "Ampoule à décanter", "قمع الفصل"),
      meta: "250 mL",
    },
    {
      id: "watch-glass",
      levels: SCI,
      icon: "watchGlass",
      tint: "grey",
      name: w("Watch glass", "Verre de montre", "زجاجة ساعة"),
    },
    {
      id: "glass-rod",
      levels: ALL,
      icon: "rod",
      tint: "grey",
      name: w("Glass rod", "Agitateur en verre", "ساق زجاجية"),
    },
    {
      id: "water-trough",
      levels: ["1S", "3S", "3M"],
      icon: "trough",
      tint: "cyan",
      name: w("Water trough", "Cuve à eau", "حوض مائي"),
    },
    {
      id: "condenser",
      levels: L23,
      icon: "condenser",
      tint: "cyan",
      name: w("Reflux condenser", "Réfrigérant à boules", "مكثف ارتدادي"),
    },
    {
      id: "distillation",
      levels: ["1L", "3S", "3M"],
      icon: "distillation",
      tint: "cyan",
      name: w("Distillation set", "Montage de distillation", "تركيب التقطير"),
    },
  ]),

  // ---- Reagents ----
  ...put("reagents", "water", [
    {
      id: "water",
      levels: ALL,
      icon: "bottle",
      tint: "cyan",
      name: w("Distilled water", "Eau distillée", "ماء مقطر"),
      meta: "H2O",
    },
    {
      id: "mineral-water",
      levels: ["1L"],
      icon: "bottle",
      tint: "cyan",
      name: w("Mineral water", "Eau minérale", "ماء معدني"),
    },
    {
      id: "orange-juice",
      levels: ["1L", "1S"],
      icon: "bottle",
      tint: "orange",
      name: w("Orange juice", "Jus d'orange", "عصير البرتقال"),
    },
    {
      id: "milk",
      levels: ["1L", "1S"],
      icon: "bottle",
      tint: "grey",
      name: w("Milk", "Lait", "الحليب"),
    },
    {
      id: "soda",
      levels: ["1L", "1S"],
      icon: "bottle",
      tint: "yellow",
      name: w("Soda", "Boisson gazeuse", "مشروب غازي"),
    },
    {
      id: "propanone",
      levels: L23,
      icon: "bottle",
      tint: "purple",
      name: w("Propanone (acetone)", "Propanone (acétone)", "البروبانون (الأسيتون)"),
      meta: "CH3COCH3",
    },
  ]),
  ...put("reagents", "acids", [
    {
      id: "hcl",
      levels: ALL,
      icon: "bottle",
      tint: "green",
      name: w("Hydrochloric acid", "Acide chlorhydrique", "حمض كلور الماء"),
      meta: "H3O+ + Cl-",
    },
    {
      id: "hcl-commercial",
      levels: ["1S", "2"],
      icon: "bottle",
      tint: "green",
      name: w("Commercial hydrochloric acid", "Acide chlorhydrique commercial", "حمض كلور الماء التجاري"),
      meta: "37 % · d = 1.18",
    },
    {
      id: "ethanoic",
      levels: SCI,
      icon: "bottle",
      tint: "green",
      name: w("Ethanoic acid", "Acide éthanoïque", "حمض الإيثانويك"),
      meta: "CH3COOH",
    },
    {
      id: "sulfuric",
      levels: L23,
      icon: "bottle",
      tint: "green",
      name: w("Sulfuric acid", "Acide sulfurique", "حمض الكبريت"),
      meta: "H2SO4",
    },
    {
      id: "nitric",
      levels: ["1S"],
      icon: "bottle",
      tint: "green",
      name: w("Nitric acid", "Acide nitrique", "حمض الآزوت"),
      meta: "HNO3",
    },
    {
      id: "sulfuric-commercial",
      levels: ["2", "3S", "3M"],
      icon: "bottle",
      tint: "green",
      name: w("Concentrated sulfuric acid", "Acide sulfurique concentré", "حمض الكبريت المركز"),
      meta: "95 % · d = 1.84",
    },
    {
      id: "oxalic",
      levels: L3,
      icon: "bottle",
      tint: "green",
      name: w("Oxalic acid", "Acide oxalique", "حمض الأكساليك"),
      meta: "H2C2O4",
    },
  ]),
  ...put("reagents", "bases", [
    {
      id: "naoh",
      levels: SCI,
      icon: "bottle",
      tint: "pink",
      name: w("Sodium hydroxide solution", "Solution d'hydroxyde de sodium", "محلول هيدروكسيد الصوديوم"),
      meta: "Na+ + HO-",
    },
    {
      id: "ammonia",
      levels: L3,
      icon: "bottle",
      tint: "pink",
      name: w("Ammonia solution", "Solution d'ammoniac", "محلول النشادر"),
      meta: "NH3",
    },
    {
      id: "sodium-ethanoate",
      levels: L3,
      icon: "bottle",
      tint: "pink",
      name: w("Sodium ethanoate", "Éthanoate de sodium", "إيثانوات الصوديوم"),
      meta: "CH3COO- + Na+",
    },
    {
      id: "nahco3",
      levels: ["1S"],
      icon: "jar",
      tint: "pink",
      name: w("Sodium hydrogen carbonate", "Hydrogénocarbonate de sodium", "هيدروجينو كربونات الصوديوم"),
      meta: "NaHCO3",
    },
  ]),
  ...put("reagents", "salts", [
    {
      id: "nacl",
      levels: ALL,
      icon: "bottle",
      tint: "grey",
      name: w("Sodium chloride solution", "Solution de chlorure de sodium", "محلول كلور الصوديوم"),
      meta: "Na+ + Cl-",
    },
    {
      id: "cacl2",
      levels: ["1L", "1S", "2"],
      icon: "bottle",
      tint: "blue",
      name: w("Calcium chloride solution", "Solution de chlorure de calcium", "محلول كلور الكالسيوم"),
      meta: "CaCl2",
    },
    {
      id: "kcl",
      levels: L23,
      icon: "bottle",
      tint: "grey",
      name: w("Potassium chloride solution", "Solution de chlorure de potassium", "محلول كلور البوتاسيوم"),
      meta: "K+ + Cl-",
    },
    {
      id: "serum",
      levels: ["2"],
      icon: "bottle",
      tint: "grey",
      name: w("Physiological serum", "Sérum physiologique", "مصل فيزيولوجي"),
      meta: "NaCl",
    },
    {
      id: "cuso4",
      levels: SCI,
      icon: "bottle",
      tint: "blue",
      name: w("Copper(II) sulfate solution", "Solution de sulfate de cuivre (II)", "محلول كبريتات النحاس الثنائي"),
      meta: "Cu2+ + SO4 2-",
    },
    {
      id: "znso4",
      levels: ["3M"],
      icon: "bottle",
      tint: "grey",
      name: w("Zinc sulfate solution", "Solution de sulfate de zinc", "محلول كبريتات الزنك"),
      meta: "Zn2+ + SO4 2-",
    },
    {
      id: "feso4",
      levels: ["2"],
      icon: "bottle",
      tint: "green",
      name: w("Iron(II) sulfate solution", "Solution de sulfate de fer (II)", "محلول كبريتات الحديد الثنائي"),
      meta: "Fe2+ + SO4 2-",
    },
    {
      id: "kmno4",
      levels: L23,
      icon: "bottle",
      tint: "purple",
      name: w("Potassium permanganate solution", "Solution de permanganate de potassium", "محلول برمنغنات البوتاسيوم"),
      meta: "K+ + MnO4-",
    },
    {
      id: "ki",
      levels: L3,
      icon: "bottle",
      tint: "grey",
      name: w("Potassium iodide solution", "Solution d'iodure de potassium", "محلول يود البوتاسيوم"),
      meta: "K+ + I-",
    },
    {
      id: "iodine",
      levels: L23,
      icon: "bottle",
      tint: "orange",
      name: w("Iodine solution", "Solution de diiode", "محلول ثنائي اليود"),
      meta: "I2",
    },
    {
      id: "thiosulfate",
      levels: L23,
      icon: "bottle",
      tint: "grey",
      name: w("Sodium thiosulfate solution", "Solution de thiosulfate de sodium", "محلول ثيوكبريتات الصوديوم"),
      meta: "2Na+ + S2O3 2-",
    },
    {
      id: "h2o2",
      levels: L3,
      icon: "bottle",
      tint: "cyan",
      name: w("Hydrogen peroxide", "Eau oxygénée", "الماء الأكسجيني"),
      meta: "H2O2",
    },
  ]),
  ...put("reagents", "organic", [
    {
      id: "rcl",
      levels: L3,
      icon: "bottle",
      tint: "yellow",
      name: w("2-chloro-2-methylpropane", "2-chloro-2-méthylpropane", "2-كلورو-2-ميثيل بروبان"),
      meta: "(CH3)3C-Cl",
    },
    {
      id: "ethanol",
      levels: L23,
      icon: "bottle",
      tint: "yellow",
      name: w("Ethanol", "Éthanol", "الإيثانول"),
      meta: "C2H5OH",
    },
    {
      id: "propan-2-ol",
      levels: ["2"],
      icon: "bottle",
      tint: "yellow",
      name: w("Propan-2-ol", "Propan-2-ol", "بروبان-2-ول"),
      meta: "CH3CHOHCH3",
    },
    {
      id: "ethanal",
      levels: ["2"],
      icon: "bottle",
      tint: "yellow",
      name: w("Ethanal", "Éthanal", "الإيثانال"),
      meta: "CH3CHO",
    },
    {
      id: "glucose",
      levels: ["1S", "2"],
      icon: "bottle",
      tint: "yellow",
      name: w("Glucose solution", "Solution de glucose", "محلول الغلوكوز"),
      meta: "C6H12O6",
    },
    {
      id: "tert-butanol",
      levels: ["2"],
      icon: "bottle",
      tint: "yellow",
      name: w("2-Methylpropan-2-ol", "2-Méthylpropan-2-ol", "2-ميثيل بروبان-2-ول"),
      meta: "(CH3)3C-OH",
    },
    {
      id: "cyclohexene",
      levels: ["2"],
      icon: "bottle",
      tint: "yellow",
      name: w("Cyclohexene", "Cyclohexène", "حلقي الهكسين"),
      meta: "C6H10",
    },
    {
      id: "ethyl-ethanoate",
      levels: L3,
      icon: "bottle",
      tint: "yellow",
      name: w("Ethyl ethanoate", "Éthanoate d'éthyle", "إيثانوات الإيثيل"),
      meta: "CH3COOC2H5",
    },
    {
      id: "ethanoic-pure",
      levels: L3,
      icon: "bottle",
      tint: "yellow",
      name: w("Pure ethanoic acid", "Acide éthanoïque pur", "حمض الإيثانويك النقي"),
      meta: "CH3COOH",
    },
    {
      id: "ethanoyl-chloride",
      levels: L3,
      icon: "bottle",
      tint: "yellow",
      name: w("Ethanoyl chloride", "Chlorure d'éthanoyle", "كلور الإيثانويل"),
      meta: "CH3COCl",
    },
  ]),
  ...put("reagents", "solids", [
    {
      id: "alumina",
      levels: ["2"],
      icon: "jar",
      tint: "grey",
      name: w("Alumina (catalyst)", "Alumine (catalyseur)", "الألومين (وسيط)"),
      meta: "Al2O3",
    },
    {
      id: "marble-chips",
      levels: ["1S", "3S", "3M"],
      icon: "jar",
      tint: "grey",
      name: w("Marble chips", "Morceaux de marbre", "قطع الرخام"),
      meta: "CaCO3",
    },
    {
      id: "marble-powder",
      levels: L3,
      icon: "jar",
      tint: "grey",
      name: w("Marble powder", "Poudre de marbre", "مسحوق الرخام"),
      meta: "CaCO3",
    },
    {
      id: "magnesium",
      levels: ["1S", "3S", "3M"],
      icon: "jar",
      tint: "grey",
      name: w("Magnesium ribbon", "Ruban de magnésium", "شريط المغنيزيوم"),
      meta: "Mg",
    },
    {
      id: "zinc-granules",
      levels: ["1S", "2"],
      icon: "jar",
      tint: "grey",
      name: w("Zinc granules", "Grenaille de zinc", "حبيبات الزنك"),
      meta: "Zn",
    },
    {
      id: "copper-turnings",
      levels: ["1S", "2"],
      icon: "jar",
      tint: "orange",
      name: w("Copper turnings", "Tournure de cuivre", "برادة النحاس"),
      meta: "Cu",
    },
    {
      id: "iron-filings",
      levels: ["2"],
      icon: "jar",
      tint: "grey",
      name: w("Iron filings", "Limaille de fer", "برادة الحديد"),
      meta: "Fe",
    },
    {
      id: "naoh-pellets",
      levels: ["1S", "2"],
      icon: "jar",
      tint: "pink",
      name: w("Sodium hydroxide pellets", "Pastilles d'hydroxyde de sodium", "حبيبات هيدروكسيد الصوديوم"),
      meta: "NaOH",
    },
    {
      id: "nacl-solid",
      levels: SCI,
      icon: "jar",
      tint: "grey",
      name: w("Sodium chloride (solid)", "Chlorure de sodium solide", "كلور الصوديوم الصلب"),
      meta: "NaCl",
    },
    {
      id: "cuso4-crystals",
      levels: ["1S", "2"],
      icon: "jar",
      tint: "blue",
      name: w("Copper(II) sulfate crystals", "Cristaux de sulfate de cuivre (II)", "بلورات كبريتات النحاس الثنائي"),
      meta: "CuSO4, 5H2O",
    },
    {
      id: "cuso4-anhydrous",
      levels: ["1L", "1S"],
      icon: "jar",
      tint: "grey",
      name: w("Anhydrous copper(II) sulfate", "Sulfate de cuivre anhydre", "كبريتات النحاس اللامائية"),
      meta: "CuSO4",
    },
    {
      id: "sugar",
      levels: ["2"],
      icon: "jar",
      tint: "grey",
      name: w("Sugar", "Sucre", "سكر"),
      meta: "C12H22O11",
    },
  ]),
  ...put("reagents", "indicators", [
    {
      id: "phenolphthalein",
      levels: L23,
      icon: "dropperBottle",
      tint: "pink",
      name: w("Phenolphthalein", "Phénolphtaléine", "فينول فتالين"),
    },
    {
      id: "bbt",
      levels: L23,
      icon: "dropperBottle",
      tint: "blue",
      name: w("Bromothymol blue (BBT)", "Bleu de bromothymol (BBT)", "أزرق البروموتيمول (BBT)"),
    },
    {
      id: "methyl-orange",
      levels: L23,
      icon: "dropperBottle",
      tint: "orange",
      name: w("Methyl orange", "Hélianthine", "الهيليانتين"),
    },
    {
      id: "starch",
      levels: L23,
      icon: "dropperBottle",
      tint: "grey",
      name: w("Starch solution", "Empois d'amidon", "صمغ النشاء"),
    },
    {
      id: "ph-paper",
      levels: ["1L", "1S", "2"],
      icon: "paper",
      tint: "yellow",
      name: w("pH paper", "Papier pH", "ورق pH"),
    },
  ]),
  ...put("reagents", "tests", [
    {
      id: "limewater",
      levels: ALL,
      icon: "dropperBottle",
      tint: "cyan",
      name: w("Limewater", "Eau de chaux", "ماء الكلس"),
      meta: "Ca(OH)2",
    },
    {
      id: "silver-nitrate",
      levels: ["1L", "1S", "2"],
      icon: "dropperBottle",
      tint: "grey",
      name: w("Silver nitrate", "Nitrate d'argent", "نترات الفضة"),
      meta: "AgNO3",
    },
    {
      id: "barium-chloride",
      levels: ["1L", "1S"],
      icon: "dropperBottle",
      tint: "grey",
      name: w("Barium chloride", "Chlorure de baryum", "كلور الباريوم"),
      meta: "BaCl2",
    },
    {
      id: "ammonium-oxalate",
      levels: ["1L"],
      icon: "dropperBottle",
      tint: "grey",
      name: w("Ammonium oxalate", "Oxalate d'ammonium", "أكسالات الأمونيوم"),
    },
    {
      id: "fehling",
      levels: ["1S", "2"],
      icon: "dropperBottle",
      tint: "blue",
      name: w("Fehling's solution", "Liqueur de Fehling", "محلول فهلنغ"),
    },
    {
      id: "dnph",
      levels: ["2"],
      icon: "dropperBottle",
      tint: "orange",
      name: w("2,4-DNPH", "2,4-DNPH", "2,4-DNPH"),
    },
    {
      id: "tollens",
      levels: ["2"],
      icon: "dropperBottle",
      tint: "grey",
      name: w("Tollens' reagent", "Réactif de Tollens", "كاشف تولنس"),
    },
    {
      id: "bromine-water",
      levels: ["2"],
      icon: "dropperBottle",
      tint: "orange",
      name: w("Bromine water", "Eau de brome", "ماء البروم"),
      meta: "Br2",
    },
    {
      id: "dichromate",
      levels: ["2"],
      icon: "dropperBottle",
      tint: "orange",
      name: w("Potassium dichromate", "Dichromate de potassium", "ثنائي كرومات البوتاسيوم"),
      meta: "K2Cr2O7",
    },
  ]),

  // ---- Instruments ----
  ...put("instruments", "meters", [
    {
      id: "logger",
      levels: SCI,
      icon: "logger",
      tint: "green",
      name: w("Data logger", "Interface d'acquisition", "واجهة الحصول على المعطيات"),
      meta: "CH 1–4",
    },
    {
      id: "cond-probe",
      levels: L23,
      icon: "condProbe",
      tint: "orange",
      name: w("Conductivity probe", "Sonde conductimétrique", "مسبار الناقلية"),
      meta: "σ",
    },
    {
      id: "cond-cell",
      levels: ["2"],
      icon: "condCell",
      tint: "orange",
      name: w("Conductance cell", "Cellule conductimétrique", "خلية قياس الناقلية"),
      meta: "G",
    },
    {
      id: "ph-probe",
      levels: ["1L", "2", "3S", "3M"],
      icon: "phProbe",
      tint: "green",
      name: w("pH probe", "Sonde pH-métrique", "مسبار pH"),
      meta: "pH",
    },
    {
      id: "thermometer",
      levels: ALL,
      icon: "thermometer",
      tint: "pink",
      name: w("Thermometer", "Thermomètre", "محرار"),
      meta: "−10 … 110 °C",
    },
    {
      id: "pressure-sensor",
      levels: ["1S", "3S", "3M"],
      icon: "pressure",
      tint: "purple",
      name: w("Pressure sensor", "Capteur de pression", "لاقط الضغط"),
      meta: "p",
    },
  ]),
  ...put("instruments", "devices", [
    {
      id: "balance",
      levels: SCI,
      icon: "balance",
      tint: "grey",
      name: w("Balance", "Balance", "ميزان"),
      meta: "± 0.01 g",
    },
    {
      id: "stirrer",
      levels: SCI,
      icon: "stirrer",
      tint: "grey",
      name: w("Magnetic stirrer", "Agitateur magnétique", "مخلاط مغناطيسي"),
    },
    {
      id: "stopwatch",
      levels: ALL,
      icon: "stopwatch",
      tint: "yellow",
      name: w("Stopwatch", "Chronomètre", "ميقاتية"),
    },
  ]),
  ...put("instruments", "electric", [
    {
      id: "wire-loop",
      levels: ["1L", "1S"],
      icon: "loop",
      tint: "orange",
      name: w("Wire loop (flame test)", "Fil métallique (test de flamme)", "سلك معدني (اختبار اللهب)"),
    },
    {
      id: "migration-strip",
      levels: ["2"],
      icon: "paper",
      tint: "cyan",
      name: w("Ion migration strip", "Migration des ions (papier filtre)", "هجرة الشوارد (ورق ترشيح)"),
    },
    {
      id: "ac-generator",
      levels: ["2"],
      icon: "acGenerator",
      tint: "yellow",
      name: w("Low-voltage AC generator", "Générateur de tension alternative", "مولد للتوتر المتناوب"),
      meta: "~",
    },
    {
      id: "voltmeter",
      levels: L23,
      icon: "voltmeter",
      tint: "yellow",
      name: w("Voltmeter", "Voltmètre", "مقياس الفولط"),
      meta: "V",
    },
    {
      id: "ammeter",
      levels: L23,
      icon: "ammeter",
      tint: "yellow",
      name: w("Ammeter", "Ampèremètre", "مقياس الأمبير"),
      meta: "A",
    },
    {
      id: "zinc-strip",
      levels: ["3M"],
      icon: "strip",
      tint: "grey",
      name: w("Zinc strip", "Lame de zinc", "صفيحة الزنك"),
      meta: "Zn",
    },
    {
      id: "copper-strip",
      levels: ["3M"],
      icon: "strip",
      tint: "orange",
      name: w("Copper strip", "Lame de cuivre", "صفيحة النحاس"),
      meta: "Cu",
    },
    {
      id: "salt-bridge",
      levels: ["3M"],
      icon: "saltBridge",
      tint: "grey",
      name: w("Salt bridge", "Pont salin", "الجسر الملحي"),
    },
    {
      id: "dc-supply",
      levels: L3,
      icon: "dcSupply",
      tint: "yellow",
      name: w("DC power supply", "Générateur de tension continue", "مولد للتوتر المستمر"),
      meta: "=",
    },
    {
      id: "graphite-electrodes",
      levels: L3,
      icon: "electrodes",
      tint: "grey",
      name: w("Graphite electrodes", "Électrodes de graphite", "مسريان من الغرافيت"),
      meta: "C",
    },
    {
      id: "electrolyser",
      levels: L3,
      icon: "electrolyser",
      tint: "cyan",
      name: w("Electrolyser", "Électrolyseur", "جهاز التحليل الكهربائي"),
    },
  ]),

  // ---- Tools ----
  ...put("tools", "holding", [
    {
      id: "stand",
      levels: ALL,
      icon: "stand",
      tint: "grey",
      name: w("Stand and clamp", "Support et pince", "حامل وملقط"),
    },
    {
      id: "clamp",
      levels: ALL,
      icon: "clamp",
      tint: "grey",
      name: w("Clamp", "Pince", "ملقط"),
    },
    {
      id: "tongs",
      levels: ALL,
      icon: "tongs",
      tint: "grey",
      name: w("Test-tube holder", "Pince en bois", "ماسك الأنابيب"),
    },
  ]),
  ...put("tools", "connections", [
    {
      id: "cable",
      levels: SCI,
      icon: "cable",
      tint: "orange",
      name: w("Cable", "Câble", "سلك توصيل"),
    },
    {
      id: "stopper-0",
      levels: SCI,
      icon: "stopper0",
      tint: "grey",
      name: w("Stopper", "Bouchon", "سدادة"),
    },
    {
      id: "stopper-1",
      levels: SCI,
      icon: "stopper1",
      tint: "grey",
      name: w("Stopper, 1 hole", "Bouchon à 1 trou", "سدادة بثقب واحد"),
    },
    {
      id: "stopper-2",
      levels: SCI,
      icon: "stopper2",
      tint: "grey",
      name: w("Stopper, 2 holes", "Bouchon à 2 trous", "سدادة بثقبين"),
    },
    {
      id: "delivery-tube",
      levels: SCI,
      icon: "deliveryTube",
      tint: "cyan",
      name: w("Delivery tube", "Tube à dégagement", "أنبوب انطلاق الغاز"),
    },
  ]),
  ...put("tools", "handling", [
    {
      id: "spatula",
      levels: SCI,
      icon: "spatula",
      tint: "grey",
      name: w("Spatula", "Spatule", "ملعقة"),
    },
    {
      id: "weighing-boat",
      levels: SCI,
      icon: "weighingBoat",
      tint: "grey",
      name: w("Weighing boat", "Coupelle de pesée", "كبسولة الوزن"),
    },
    {
      id: "wash-bottle",
      levels: ALL,
      icon: "washBottle",
      tint: "blue",
      name: w("Wash bottle", "Pissette", "قارورة الغسل"),
      meta: "H2O",
    },
    {
      id: "dropper",
      levels: ALL,
      icon: "dropper",
      tint: "pink",
      name: w("Dropper", "Compte-gouttes", "قطارة"),
    },
    {
      id: "pipette-filler",
      levels: SCI,
      icon: "pipetteFiller",
      tint: "pink",
      name: w("Pipette filler", "Propipette", "إجاصة الماصة"),
    },
    {
      id: "splint",
      levels: ALL,
      icon: "splint",
      tint: "orange",
      name: w("Wooden splint", "Bûchette", "عود خشبي"),
    },
  ]),
  ...put("tools", "heating", [
    {
      id: "hot-plate",
      levels: ALL,
      icon: "hotPlate",
      tint: "pink",
      name: w("Hot plate", "Plaque chauffante", "صفيحة تسخين"),
    },
    {
      id: "water-bath",
      levels: SCI,
      icon: "waterBath",
      tint: "pink",
      name: w("Water bath", "Bain-marie", "حمام مائي"),
    },
    {
      id: "ice-bath",
      levels: L3,
      icon: "iceBath",
      tint: "cyan",
      name: w("Ice bath", "Bain d'eau glacée", "حمام ماء مثلج"),
      meta: "0 °C",
    },
    {
      id: "heating-mantle",
      levels: L23,
      icon: "mantle",
      tint: "pink",
      name: w("Heating mantle", "Chauffe-ballon", "مسخن الدورق"),
    },
    {
      id: "burner",
      levels: ALL,
      icon: "burner",
      tint: "orange",
      name: w("Burner", "Bec Bunsen", "موقد بنزن"),
    },
    {
      id: "tripod",
      levels: ALL,
      icon: "tripod",
      tint: "grey",
      name: w("Tripod and gauze", "Trépied et toile métallique", "حامل ثلاثي وشبكة معدنية"),
    },
  ]),
];

/** What the shelf shows: the tab's items of the year, or, while searching, the matching items of the year in every tab
 *  (the name in the language shown, in English, or the formula/size). */
export function shelfItems(level: LevelId, tab: ShelfTab, query: string, lang: Lang): ShelfItem[] {
  const q = query.trim().toLocaleLowerCase();
  const ofLevel = SHELF.filter((i) => i.levels.includes(level));
  if (!q) return ofLevel.filter((i) => i.tab === tab);
  return ofLevel.filter((i) => [i.name[lang], i.name.en, i.meta ?? ""].some((s) => s.toLocaleLowerCase().includes(q)));
}
