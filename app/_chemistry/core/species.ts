import type { Lang } from "../i18n";

// The substances the lab knows: each one once, with what the engine and the screen need. Formulas are written as the
// formula component draws them ("H3O+", "SO4 2-"). Molar masses in g/mol (from the atomic masses the textbooks use).
// `absorb`: how strongly it absorbs red, green and blue light per mol/L (its colour in solution; colourless when absent).
// `liquid`: a pure liquid measured by volume (density in g/mL); its volume counts in the volume of a mixture.

export interface Species {
  id: string;
  formula: string;
  name: Record<Lang, string>;
  /** g/mol */
  M: number;
  charge?: number;
  absorb?: [number, number, number];
  /** a pure liquid: its density (g/mL), its boiling point (°C) and enthalpy of vaporisation (J/mol) */
  liquid?: { density: number; Tb?: number; Hvap?: number };
  /** a gas: what makes it leaves the liquid (to the air, or the closed space above it) */
  gas?: true;
  /** it clouds the liquid white (milk's proteins and fat), per mol/L */
  white?: number;
}

const n = (en: string, fr: string, ar: string): Record<Lang, string> => ({
  en,
  fr,
  ar,
});

export const SPECIES: Readonly<Record<string, Species>> = Object.fromEntries(
  (
    [
      // pure liquids
      {
        id: "H2O",
        formula: "H2O",
        name: n("water", "eau", "الماء"),
        M: 18.02,
        liquid: { density: 1.0, Tb: 100, Hvap: 40700 },
      },
      {
        id: "C2H5OH",
        formula: "C2H5OH",
        name: n("ethanol", "éthanol", "الإيثانول"),
        M: 46.07,
        liquid: { density: 0.789, Tb: 78.4, Hvap: 38600 },
      },
      {
        id: "CH3COCH3",
        formula: "CH3COCH3",
        name: n("propanone", "propanone", "البروبانون"),
        M: 58.08,
        liquid: { density: 0.791, Tb: 56, Hvap: 29100 },
      },
      {
        id: "RCl",
        formula: "(CH3)3C-Cl",
        name: n("2-chloro-2-methylpropane", "2-chloro-2-méthylpropane", "2-كلورو-2-ميثيل بروبان"),
        M: 92.57,
        liquid: { density: 0.842, Tb: 51, Hvap: 27600 },
      },
      {
        id: "C3H7OH",
        formula: "CH3CHOHCH3",
        name: n("propan-2-ol", "propan-2-ol", "بروبان-2-ول"),
        M: 60.1,
        liquid: { density: 0.786, Tb: 82.5, Hvap: 39900 },
      },
      {
        id: "CH3CHO",
        formula: "CH3CHO",
        name: n("ethanal", "éthanal", "الإيثانال"),
        M: 44.05,
        liquid: { density: 0.788, Tb: 20.2, Hvap: 25800 },
      },
      {
        id: "C6H10",
        formula: "C6H10",
        name: n("cyclohexene", "cyclohexène", "حلقي الهكسين"),
        M: 82.14,
        liquid: { density: 0.811, Tb: 83, Hvap: 30500 },
      },
      {
        id: "CH3COOC2H5",
        formula: "CH3COOC2H5",
        name: n("ethyl ethanoate", "éthanoate d'éthyle", "إيثانوات الإيثيل"),
        M: 88.11,
        liquid: { density: 0.902, Tb: 77.1, Hvap: 31900 },
      },
      {
        id: "CH3COCl",
        formula: "CH3COCl",
        name: n("ethanoyl chloride", "chlorure d'éthanoyle", "كلور الإيثانويل"),
        M: 78.5,
        liquid: { density: 1.1, Tb: 51, Hvap: 30000 },
      },
      // 2AS organic chemistry: the alcohol that gives the haloalkane, the alkene's hydration and what oxidises it
      {
        id: "ROH",
        formula: "(CH3)3C-OH",
        name: n("2-methylpropan-2-ol", "2-méthylpropan-2-ol", "2-ميثيل بروبان-2-ول"),
        M: 74.12,
        liquid: { density: 0.781, Tb: 82.4, Hvap: 39100 },
      },
      {
        id: "C6H11OH",
        formula: "C6H11OH",
        name: n("cyclohexanol", "cyclohexanol", "حلقي الهكسانول"),
        M: 100.16,
        liquid: { density: 0.962, Tb: 161.8, Hvap: 45500 },
      },
      {
        id: "C6H10O",
        formula: "C6H10O",
        name: n("cyclohexanone", "cyclohexanone", "حلقي الهكسانون"),
        M: 98.14,
        liquid: { density: 0.948, Tb: 155.6, Hvap: 44900 },
      },
      // ions
      {
        id: "H3O+",
        formula: "H3O+",
        name: n("oxonium ion", "ion oxonium", "شاردة الهيدرونيوم"),
        M: 19.02,
        charge: 1,
      },
      {
        id: "HO-",
        formula: "HO-",
        name: n("hydroxide ion", "ion hydroxyde", "شاردة الهيدروكسيد"),
        M: 17.01,
        charge: -1,
      },
      {
        id: "Na+",
        formula: "Na+",
        name: n("sodium ion", "ion sodium", "شاردة الصوديوم"),
        M: 22.99,
        charge: 1,
      },
      {
        id: "K+",
        formula: "K+",
        name: n("potassium ion", "ion potassium", "شاردة البوتاسيوم"),
        M: 39.1,
        charge: 1,
      },
      {
        id: "Cl-",
        formula: "Cl-",
        name: n("chloride ion", "ion chlorure", "شاردة الكلور"),
        M: 35.45,
        charge: -1,
      },
      {
        id: "SO4 2-",
        formula: "SO4 2-",
        name: n("sulfate ion", "ion sulfate", "شاردة الكبريتات"),
        M: 96.06,
        charge: -2,
      },
      {
        id: "Cu2+",
        formula: "Cu2+",
        name: n("copper(II) ion", "ion cuivre (II)", "شاردة النحاس الثنائي"),
        M: 63.55,
        charge: 2,
        absorb: [6, 1.2, 0.2],
      },
      {
        id: "Zn2+",
        formula: "Zn2+",
        name: n("zinc ion", "ion zinc", "شاردة الزنك"),
        M: 65.38,
        charge: 2,
      },
      {
        id: "Fe2+",
        formula: "Fe2+",
        name: n("iron(II) ion", "ion fer (II)", "شاردة الحديد الثنائي"),
        M: 55.85,
        charge: 2,
        absorb: [3, 0.5, 3],
      },
      {
        id: "MnO4-",
        formula: "MnO4-",
        name: n("permanganate ion", "ion permanganate", "شاردة البرمنغنات"),
        M: 118.94,
        charge: -1,
        absorb: [300, 3600, 240],
      },
      {
        id: "I-",
        formula: "I-",
        name: n("iodide ion", "ion iodure", "شاردة اليود"),
        M: 126.9,
        charge: -1,
      },
      {
        id: "S2O3 2-",
        formula: "S2O3 2-",
        name: n("thiosulfate ion", "ion thiosulfate", "شاردة الثيوكبريتات"),
        M: 112.13,
        charge: -2,
      },
      {
        id: "CH3COO-",
        formula: "CH3COO-",
        name: n("ethanoate ion", "ion éthanoate", "شاردة الإيثانوات"),
        M: 59.04,
        charge: -1,
      },
      {
        id: "Ca2+",
        formula: "Ca2+",
        name: n("calcium ion", "ion calcium", "شاردة الكالسيوم"),
        M: 40.08,
        charge: 2,
      },
      {
        id: "Mg2+",
        formula: "Mg2+",
        name: n("magnesium ion", "ion magnésium", "شاردة المغنيزيوم"),
        M: 24.31,
        charge: 2,
      },
      {
        id: "HCO3-",
        formula: "HCO3-",
        name: n("hydrogen carbonate ion", "ion hydrogénocarbonate", "شاردة الهيدروجينو كربونات"),
        M: 61.02,
        charge: -1,
      },
      // molecules in solution
      {
        id: "CH3COOH",
        formula: "CH3COOH",
        name: n("ethanoic acid", "acide éthanoïque", "حمض الإيثانويك"),
        M: 60.05,
        // pure (glacial) acid is a liquid; in water it is a dissolved weak acid
        liquid: { density: 1.049, Tb: 118, Hvap: 23700 },
      },
      {
        id: "H2C2O4",
        formula: "H2C2O4",
        name: n("oxalic acid", "acide oxalique", "حمض الأكساليك"),
        M: 90.03,
      },
      {
        id: "NH3",
        formula: "NH3",
        name: n("ammonia", "ammoniac", "النشادر"),
        M: 17.03,
      },
      {
        id: "I2",
        formula: "I2",
        name: n("iodine", "diiode", "ثنائي اليود"),
        M: 253.8,
        absorb: [20, 400, 1500],
      },
      // diiodine in an organic layer (layers.ts): violet, as in cyclohexane (it absorbs green)
      {
        id: "I2(org)",
        formula: "I2",
        name: n("iodine (organic layer)", "diiode (phase organique)", "ثنائي اليود (الطور العضوي)"),
        M: 253.8,
        absorb: [60, 1000, 120],
      },
      {
        id: "H2O2",
        formula: "H2O2",
        name: n("hydrogen peroxide", "peroxyde d'hydrogène", "الماء الأكسجيني"),
        M: 34.01,
      },
      {
        id: "C6H12O6",
        formula: "C6H12O6",
        name: n("glucose", "glucose", "الغلوكوز"),
        M: 180.16,
      },
      // 1AS: what natural and manufactured products hold (orange juice, milk, a soda)
      { id: "lactose", formula: "C12H22O11", name: n("lactose", "lactose", "اللاكتوز"), M: 342.3 },
      { id: "C6H8O7", formula: "C6H8O7", name: n("citric acid", "acide citrique", "حمض الليمون"), M: 192.12 },
      {
        id: "C6H7O7-",
        formula: "C6H7O7-",
        name: n("dihydrogencitrate ion", "ion dihydrogénocitrate", "شاردة ثنائي هيدروجين السيترات"),
        M: 191.11,
        charge: -1,
      },
      {
        id: "C6H6O7 2-",
        formula: "C6H6O7 2-",
        name: n("hydrogencitrate ion", "ion hydrogénocitrate", "شاردة هيدروجين السيترات"),
        M: 190.1,
        charge: -2,
      },
      { id: "C6H5O7 3-", formula: "C6H5O7 3-", name: n("citrate ion", "ion citrate", "شاردة السيترات"), M: 189.1, charge: -3 },
      {
        id: "casein",
        formula: "",
        name: n("milk proteins and fat", "protéines et matières grasses du lait", "بروتينات الحليب ودسمه"),
        M: 24000,
        white: 9000,
      },
      {
        id: "carotene",
        formula: "",
        name: n("orange colouring (carotenoids)", "colorant orange (caroténoïdes)", "ملون برتقالي (كاروتينات)"),
        M: 536.9,
        absorb: [0, 650, 1700],
      },
      { id: "caramel", formula: "", name: n("caramel colouring", "colorant caramel", "ملون الكراميل"), M: 1000, absorb: [400, 700, 1200] },
      {
        id: "C12H22O11",
        formula: "C12H22O11",
        name: n("sucrose", "saccharose", "السكروز"),
        M: 342.3,
      },
      // the other members of the weak pairs (they appear once the acid–base side has settled)
      {
        id: "NH4+",
        formula: "NH4+",
        name: n("ammonium ion", "ion ammonium", "شاردة الأمونيوم"),
        M: 18.04,
        charge: 1,
      },
      {
        id: "H2CO3",
        formula: "CO2,H2O",
        name: n("carbon dioxide (dissolved)", "dioxyde de carbone dissous", "ثنائي أكسيد الكربون المنحل"),
        M: 62.03,
      },
      {
        id: "CO3 2-",
        formula: "CO3 2-",
        name: n("carbonate ion", "ion carbonate", "شاردة الكربونات"),
        M: 60.01,
        charge: -2,
      },
      {
        id: "HC2O4-",
        formula: "HC2O4-",
        name: n("hydrogen oxalate ion", "ion hydrogénooxalate", "شاردة الهيدروجينو أكسالات"),
        M: 89.03,
        charge: -1,
      },
      {
        id: "C2O4 2-",
        formula: "C2O4 2-",
        name: n("oxalate ion", "ion oxalate", "شاردة الأكسالات"),
        M: 88.02,
        charge: -2,
      },
      // products of the redox reactions
      {
        id: "Mn2+",
        formula: "Mn2+",
        name: n("manganese(II) ion", "ion manganèse (II)", "شاردة المنغنيز الثنائي"),
        M: 54.94,
        charge: 2,
      },
      {
        id: "Fe3+",
        formula: "Fe3+",
        name: n("iron(III) ion", "ion fer (III)", "شاردة الحديد الثلاثي"),
        M: 55.85,
        charge: 3,
        absorb: [0, 2, 12],
      },
      {
        id: "S4O6 2-",
        formula: "S4O6 2-",
        name: n("tetrathionate ion", "ion tétrathionate", "شاردة رباعي الثيونات"),
        M: 224.26,
        charge: -2,
      },
      // indicators (their colour follows the pH; starch with iodine is blue-black)
      {
        id: "PP",
        formula: "",
        name: n("phenolphthalein", "phénolphtaléine", "فينول فتالين"),
        M: 318.3,
      },
      {
        id: "BBT",
        formula: "BBT",
        name: n("bromothymol blue", "bleu de bromothymol", "أزرق البروموتيمول"),
        M: 624.4,
      },
      {
        id: "MO",
        formula: "",
        name: n("methyl orange", "hélianthine", "الهيليانتين"),
        M: 327.3,
      },
      {
        id: "starch",
        formula: "",
        name: n("starch", "amidon", "النشاء"),
        M: 1000,
      },
      // products of the slow reactions
      // the test reagents and what they give (step 7)
      { id: "Ag+", formula: "Ag+", name: n("silver ion", "ion argent", "شاردة الفضة"), M: 107.87, charge: 1 },
      { id: "NO3-", formula: "NO3-", name: n("nitrate ion", "ion nitrate", "شاردة النترات"), M: 62.0, charge: -1 },
      { id: "Ba2+", formula: "Ba2+", name: n("barium ion", "ion baryum", "شاردة الباريوم"), M: 137.33, charge: 2 },
      { id: "Br2", formula: "Br2", name: n("dibromine", "dibrome", "ثنائي البروم"), M: 159.81, absorb: [0, 7, 45] },
      { id: "C2H4(OH)2", formula: "HOCH2-CH2OH", name: n("ethane-1,2-diol", "éthane-1,2-diol", "إيثان-1،2-ثنائي الأول"), M: 62.07 },
      // phosphates (milk)
      { id: "H3PO4", formula: "H3PO4", name: n("phosphoric acid", "acide phosphorique", "حمض الفوسفور"), M: 98.0 },
      {
        id: "H2PO4-",
        formula: "H2PO4-",
        name: n("dihydrogenphosphate ion", "ion dihydrogénophosphate", "شاردة ثنائي هيدروجين الفوسفات"),
        M: 96.99,
        charge: -1,
      },
      {
        id: "HPO4 2-",
        formula: "HPO4 2-",
        name: n("hydrogenphosphate ion", "ion hydrogénophosphate", "شاردة هيدروجين الفوسفات"),
        M: 95.98,
        charge: -2,
      },
      { id: "PO4 3-", formula: "PO4 3-", name: n("phosphate ion", "ion phosphate", "شاردة الفوسفات"), M: 94.97, charge: -3 },
      { id: "C2H4Br2", formula: "BrCH2-CH2Br", name: n("1,2-dibromoethane", "1,2-dibromoéthane", "2،1-ثنائي برومو الإيثان"), M: 187.86 },
      { id: "C6H10Br2", formula: "C6H10Br2", name: n("1,2-dibromocyclohexane", "1,2-dibromocyclohexane", "2،1-ثنائي برومو حلقي الهكسان"), M: 241.95 },
      {
        id: "Cr2O7 2-",
        formula: "Cr2O7 2-",
        name: n("dichromate ion", "ion dichromate", "شاردة ثنائي الكرومات"),
        M: 216.0,
        charge: -2,
        absorb: [0, 10, 70],
      },
      {
        id: "Cr3+",
        formula: "Cr3+",
        name: n("chromium(III) ion", "ion chrome(III)", "شاردة الكروم الثلاثي"),
        M: 52.0,
        charge: 3,
        absorb: [9, 2, 7],
      },
      {
        id: "CuT",
        formula: "",
        name: n("copper(II)–tartrate complex", "complexe cuivre(II)–tartrate", "معقد النحاس الثنائي–الطرطرات"),
        M: 211.6,
        absorb: [70, 9, 0],
      },
      { id: "T2-", formula: "", name: n("tartrate ion", "ion tartrate", "شاردة الطرطرات"), M: 148.07, charge: -2 },
      { id: "Ag(NH3)2+", formula: "Ag(NH3)2+", name: n("diamminesilver ion", "ion diammineargent", "شاردة ثنائي أمين الفضة"), M: 141.94, charge: 1 },
      { id: "DNPH", formula: "", name: n("2,4-DNPH", "2,4-DNPH", "2،4-DNPH"), M: 198.14, absorb: [0, 4, 40] },
      { id: "C6H11O7-", formula: "C6H11O7-", name: n("gluconate ion", "ion gluconate", "شاردة الغلوكونات"), M: 195.15, charge: -1 },
      // the gases (they leave the liquid)
      { id: "O2", formula: "O2", name: n("dioxygen", "dioxygène", "ثنائي الأكسجين"), M: 32.0, gas: true },
      { id: "H2", formula: "H2", name: n("dihydrogen", "dihydrogène", "ثنائي الهيدروجين"), M: 2.016, gas: true },
      { id: "CO2", formula: "CO2", name: n("carbon dioxide", "dioxyde de carbone", "ثنائي أكسيد الكربون"), M: 44.01, gas: true },
      { id: "Cl2", formula: "Cl2", name: n("dichlorine", "dichlore", "ثنائي الكلور"), M: 70.9, gas: true },
      { id: "C2H4", formula: "CH2=CH2", name: n("ethene", "éthylène", "الإيثيلين"), M: 28.05, gas: true },
      // copper attacked by nitric acid: the brown fumes
      { id: "NO2", formula: "NO2", name: n("nitrogen dioxide", "dioxyde d'azote", "ثنائي أكسيد الآزوت"), M: 46.01, gas: true },
      // the vapour a shaken organic liquid fills a stoppered container's head with (layers.ts; let out by venting)
      {
        id: "CH3COOC2H5(g)",
        formula: "CH3COOC2H5",
        name: n("ethyl ethanoate vapour", "vapeur d'éthanoate d'éthyle", "بخار إيثانوات الإيثيل"),
        M: 88.11,
        gas: true,
      },
      { id: "C6H10(g)", formula: "C6H10", name: n("cyclohexene vapour", "vapeur de cyclohexène", "بخار حلقي الهكسين"), M: 82.14, gas: true },
      {
        id: "RCl(g)",
        formula: "(CH3)3C-Cl",
        name: n("2-chloro-2-methylpropane vapour", "vapeur de 2-chloro-2-méthylpropane", "بخار 2-كلورو-2-ميثيل بروبان"),
        M: 92.57,
        gas: true,
      },
    ] as Species[]
  ).map((s) => [s.id, s]),
);

export const speciesOf = (id: string): Species | undefined => SPECIES[id];
