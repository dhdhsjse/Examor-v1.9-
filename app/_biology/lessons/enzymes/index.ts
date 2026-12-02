// Lesson: the enzyme activity of proteins (3AS sciences expérimentales, domain I, unit 3). Words follow the program:
// الإنزيم، الركيزة (مادة التفاعل)، الموقع الفعال، المعقد إنزيم–ركيزة، التخصص، الأحماض الأمينية للتثبيت والتحفيز.

import type { ElementDef, Lesson } from "../../core/lesson";
import { COMPARE_TITLE, ComparePanel, compareOut } from "./comparePanel";
import { EnzymeScene } from "./enzyme";
import { BENCH_TITLE, BenchPanel, RESULTS_TITLE, ResultsPanel, resultsOut } from "./exaoPanel";
import { ExaoScene } from "./exaoScene";
import { IllnessScene } from "./illness";
import * as M from "./minis";
import { AGAR_COLOR, HALO_COLOR, SeedsScene, SEED_COLOR, BOILED_COLOR } from "./seeds";
import { BINDING_COLOR, CATALYTIC_COLOR, FAD_COLOR, SiteScene } from "./site";
import { ENZYME_COLOR, FRUCTOSE_COLOR, GALACTOSE_COLOR, GLUCOSE_COLOR, PHOSPHATE_COLOR, PRODUCT_COLOR } from "./sugars";
import { DURATION, PHASE_LEVEL, PHASES, span } from "./timing";

const els: ElementDef[] = [
  // ── the illnesses ──
  {
    id: "lactose",
    name: { en: "Lactose", fr: "Lactose", ar: "اللاكتوز" },
    def: {
      en: "Milk's sugar: a glucose and a galactose joined. Too big to pass into the blood as it is.",
      fr: "Le sucre du lait : un glucose et un galactose liés. Trop gros pour passer tel quel dans le sang.",
      ar: "سكر الحليب: غلوكوز وغالاكتوز مرتبطان. لا يمكنه المرور إلى الدم على حالته.",
    },
    color: GALACTOSE_COLOR,
    Mini: M.LactoseMini,
  },
  {
    id: "lactase",
    name: { en: "Lactase (an enzyme)", fr: "Lactase (une enzyme)", ar: "اللاكتاز (إنزيم)" },
    def: {
      en: "An enzyme of the small intestine's wall: it cuts lactose into glucose and galactose, which pass into the blood. Without it, lactose goes on to the colon, where bacteria ferment it (gas, pain): lactose intolerance.",
      fr: "Une enzyme de la paroi de l'intestin grêle : elle coupe le lactose en glucose et galactose, qui passent dans le sang. Sans elle, le lactose arrive au côlon où des bactéries le fermentent (gaz, douleurs) : l'intolérance au lactose.",
      ar: "إنزيم في جدار الأمعاء الدقيقة يفكك اللاكتوز إلى غلوكوز وغالاكتوز يمران إلى الدم. في غيابه يصل اللاكتوز إلى القولون حيث تخمره البكتيريا (غازات، آلام): عدم تحمل اللاكتوز.",
    },
    color: ENZYME_COLOR,
    Mini: M.EnzymeMini,
  },
  {
    id: "glucose",
    name: { en: "Glucose", fr: "Glucose", ar: "الغلوكوز" },
    size: { en: "C₆H₁₂O₆", fr: "C₆H₁₂O₆", ar: "C₆H₁₂O₆" },
    def: {
      en: "A simple sugar, the cells' fuel. Glucose oxidase's substrate: the only sugar it changes.",
      fr: "Un sucre simple, le carburant des cellules. Le substrat de la glucose oxydase : le seul sucre qu'elle transforme.",
      ar: "سكر بسيط، وقود الخلايا. ركيزة الغلوكوز أوكسيداز: السكر الوحيد الذي يحوله.",
    },
    now: {
      fit: { en: "Held in the active site by its OH groups", fr: "Retenu dans le site actif par ses groupements OH", ar: "مثبت في الموقع الفعال بوظائفه OH" },
    },
    color: GLUCOSE_COLOR,
    Mini: M.GlucoseMini,
  },
  {
    id: "galactose",
    name: { en: "Galactose", fr: "Galactose", ar: "الغالاكتوز" },
    def: { en: "A simple sugar, the other half of lactose.", fr: "Un sucre simple, l'autre moitié du lactose.", ar: "سكر بسيط، النصف الآخر من اللاكتوز." },
    color: GALACTOSE_COLOR,
    Mini: M.GalactoseMini,
  },
  {
    id: "intestine",
    name: { en: "Small intestine wall", fr: "Paroi de l'intestin grêle", ar: "جدار الأمعاء الدقيقة" },
    def: { en: "Where digested food passes into the blood.", fr: "Là où les aliments digérés passent dans le sang.", ar: "حيث تمر الأغذية المهضومة إلى الدم." },
    color: "#ff8a9a",
    Mini: M.IntestineMini,
  },
  {
    id: "blood",
    name: { en: "Blood", fr: "Sang", ar: "الدم" },
    def: { en: "Carries the sugars to every cell.", fr: "Transporte les sucres vers toutes les cellules.", ar: "ينقل السكريات إلى جميع الخلايا." },
    color: "#c0303a",
    Mini: M.BloodMini,
  },
  {
    id: "bacteria",
    name: { en: "Colon bacteria", fr: "Bactéries du côlon", ar: "بكتيريا القولون" },
    def: {
      en: "They ferment the lactose that was not digested: gas, bloating, pain.",
      fr: "Elles fermentent le lactose non digéré : gaz, ballonnements, douleurs.",
      ar: "تخمر اللاكتوز غير المهضوم: غازات، انتفاخ، آلام.",
    },
    color: "#8e8cff",
    Mini: M.BacteriaMini,
  },
  {
    id: "glycogen",
    name: { en: "Glycogen", fr: "Glycogène", ar: "الغليكوجين" },
    def: {
      en: "The liver's store of glucose: many glucose joined in branches. Between meals it is cut into glucose-6-phosphate.",
      fr: "La réserve de glucose du foie : de nombreux glucoses liés en branches. Entre les repas, il est coupé en glucose-6-phosphate.",
      ar: "مدخر الغلوكوز في الكبد: عدد كبير من الغلوكوز مرتبط في تفرعات. بين الوجبات يفكك إلى غلوكوز-6-فوسفات.",
    },
    color: GLUCOSE_COLOR,
    Mini: M.GlycogenMini,
  },
  {
    id: "g6p",
    name: { en: "Glucose-6-phosphate", fr: "Glucose-6-phosphate", ar: "غلوكوز-6-فوسفات" },
    def: {
      en: "Glucose carrying a phosphate: it cannot leave the cell as it is.",
      fr: "Du glucose portant un phosphate : il ne peut pas sortir de la cellule tel quel.",
      ar: "غلوكوز يحمل مجموعة فوسفات: لا يمكنه الخروج من الخلية على حالته.",
    },
    color: PHOSPHATE_COLOR,
    Mini: M.G6pMini,
  },
  {
    id: "g6pase",
    name: { en: "Glucose-6-phosphatase", fr: "Glucose-6-phosphatase", ar: "الغلوكوز-6-فوسفاتاز" },
    def: {
      en: "The liver enzyme that takes the phosphate off glucose-6-phosphate so glucose can go out into the blood. Without it, the blood sugar falls between meals (hypoglycaemia).",
      fr: "L'enzyme du foie qui retire le phosphate du glucose-6-phosphate pour que le glucose sorte dans le sang. Sans elle, la glycémie baisse entre les repas (hypoglycémie).",
      ar: "إنزيم الكبد الذي ينزع الفوسفات من الغلوكوز-6-فوسفات ليخرج الغلوكوز إلى الدم. في غيابه تنخفض نسبة السكر في الدم بين الوجبات.",
    },
    color: ENZYME_COLOR,
    Mini: M.EnzymeMini,
  },
  {
    id: "livercell",
    name: { en: "Liver cell", fr: "Cellule du foie", ar: "خلية كبدية" },
    def: { en: "It stores glucose as glycogen and gives it back to the blood.", fr: "Elle stocke le glucose en glycogène et le rend au sang.", ar: "تخزن الغلوكوز في شكل غليكوجين وتعيده إلى الدم." },
    color: "#a8783c",
    Mini: M.LiverCellMini,
  },
  // ── the wheat seeds ──
  {
    id: "dish",
    name: { en: "Petri dish", fr: "Boîte de Petri", ar: "علبة بتري" },
    def: { en: "A shallow glass dish.", fr: "Une boîte en verre peu profonde.", ar: "علبة زجاجية قليلة العمق." },
    color: "#dfeefa",
    Mini: M.AgarMini,
  },
  {
    id: "agar",
    name: { en: "Starch agar", fr: "Gélose à l'amidon", ar: "هلام النشاء" },
    def: {
      en: "A jelly containing starch. Starch is coloured blue-violet by iodine.",
      fr: "Une gelée contenant de l'amidon. L'amidon est coloré en bleu-violet par l'eau iodée.",
      ar: "هلام يحتوي على النشاء. يتلون النشاء بالأزرق البنفسجي بالماء اليودي.",
    },
    now: { iodine: { en: "Blue: starch is still there", fr: "Bleue : l'amidon est toujours là", ar: "أزرق: النشاء لا يزال موجودا" } },
    color: AGAR_COLOR,
    Mini: M.AgarMini,
  },
  {
    id: "seeds",
    name: { en: "Germinating wheat seeds", fr: "Graines de blé en germination", ar: "بذور قمح في حالة إنتاش" },
    def: {
      en: "Half grains, cut face on the agar. A germinating seed makes amylase, which breaks starch down into sugars for the young plant.",
      fr: "Des demi-grains, face coupée sur la gélose. Une graine qui germe produit de l'amylase, qui hydrolyse l'amidon en sucres pour la jeune plante.",
      ar: "أنصاف حبوب وجهها المقطوع على الهلام. تنتج البذرة المنتشة إنزيم الأميلاز الذي يفكك النشاء إلى سكريات تستعملها النبتة الفتية.",
    },
    color: SEED_COLOR,
    Mini: M.SeedMini,
  },
  {
    id: "boiled",
    name: { en: "Boiled seeds (control)", fr: "Graines bouillies (témoin)", ar: "بذور مغلية (شاهد)" },
    def: {
      en: "The same seeds, killed by boiling: their enzymes are destroyed by heat. No halo round them.",
      fr: "Les mêmes graines, tuées par ébullition : leurs enzymes sont détruites par la chaleur. Pas de halo autour d'elles.",
      ar: "نفس البذور مقتولة بالغلي: أُتلفت إنزيماتها بالحرارة. لا تظهر حولها هالة.",
    },
    color: BOILED_COLOR,
    Mini: M.BoiledMini,
  },
  {
    id: "iodine",
    name: { en: "Iodine solution", fr: "Eau iodée", ar: "الماء اليودي" },
    def: { en: "It turns starch blue-violet; where there is no starch it stays pale yellow-brown.", fr: "Elle colore l'amidon en bleu-violet ; là où il n'y a pas d'amidon, elle reste jaune pâle.", ar: "يلون النشاء بالأزرق البنفسجي، وحيث لا يوجد نشاء يبقى أصفر فاتحا." },
    color: "#5a3a1a",
    Mini: M.IodineMini,
  },
  {
    id: "halo",
    name: { en: "Clear halo", fr: "Halo clair", ar: "الهالة الفاتحة" },
    def: {
      en: "Round each living seed: no blue, so no starch left. The seed's amylase has hydrolysed it. An enzyme at work.",
      fr: "Autour de chaque graine vivante : pas de bleu, donc plus d'amidon. L'amylase de la graine l'a hydrolysé. Une enzyme à l'œuvre.",
      ar: "حول كل بذرة حية: لا لون أزرق، إذن لم يبق نشاء. أميلاز البذرة أماهه. إنزيم في حالة نشاط.",
    },
    color: HALO_COLOR,
    Mini: M.HaloMini,
  },
  // ── glucose oxidase ──
  {
    id: "glucoseoxidase",
    name: { en: "Glucose oxidase (an enzyme)", fr: "Glucose oxydase (une enzyme)", ar: "الغلوكوز أوكسيداز (إنزيم)" },
    def: {
      en: "A protein that speeds up the oxidation of glucose by O₂ into gluconic acid (and H₂O₂). Like every enzyme, it is a biological catalyst: it acts in small amounts and comes out of the reaction unchanged.",
      fr: "Une protéine qui accélère l'oxydation du glucose par O₂ en acide gluconique (et H₂O₂). Comme toute enzyme, c'est un catalyseur biologique : elle agit en petite quantité et sort de la réaction intacte.",
      ar: "بروتين يسرع أكسدة الغلوكوز بالأكسجين إلى حمض الغلوكونيك (و H₂O₂). كأي إنزيم هو وسيط حيوي: يعمل بكميات قليلة ويخرج من التفاعل دون أن يتغير.",
    },
    now: {
      unchanged: { en: "The same molecule, reaction after reaction", fr: "La même molécule, réaction après réaction", ar: "نفس الجزيئة، تفاعلا بعد تفاعل" },
    },
    deeper: "site",
    color: ENZYME_COLOR,
    Mini: M.EnzymeMini,
  },
  {
    id: "activesite",
    name: { en: "Active site", fr: "Site actif", ar: "الموقع الفعال" },
    def: {
      en: "A pocket of the enzyme's surface, made by amino acids far apart in the chain but brought together by the fold. Its shape fits the substrate's: the substrate binds there and is changed there.",
      fr: "Une poche à la surface de l'enzyme, formée d'acides aminés éloignés dans la chaîne mais rapprochés par le repliement. Sa forme est complémentaire de celle du substrat : le substrat s'y fixe et y est transformé.",
      ar: "تجويف على سطح الإنزيم تشكله أحماض أمينية متباعدة في السلسلة لكن يقربها الانطواء. بنيته متكاملة مع بنية الركيزة: تتثبت فيه الركيزة وفيه تتحول.",
    },
    deeper: "site",
    color: "#ffd60a",
    Mini: M.ActiveSiteMini,
  },
  {
    id: "product",
    name: { en: "Gluconic acid (the product)", fr: "Acide gluconique (le produit)", ar: "حمض الغلوكونيك (الناتج)" },
    def: {
      en: "What glucose becomes: two hydrogens taken off its carbon 1 (gluconolactone, which turns into gluconic acid in water). It no longer fits the site and leaves.",
      fr: "Ce que devient le glucose : deux hydrogènes retirés à son carbone 1 (gluconolactone, qui devient acide gluconique dans l'eau). Il ne s'ajuste plus au site et part.",
      ar: "ما يصبح عليه الغلوكوز: نزع ذرتي هيدروجين من الكربون 1 (غلوكونولاكتون يصبح حمض الغلوكونيك في الماء). لم يعد يتكامل مع الموقع فيغادره.",
    },
    color: PRODUCT_COLOR,
    Mini: M.ProductMini,
  },
  {
    id: "fructose",
    name: { en: "Fructose", fr: "Fructose", ar: "الفركتوز" },
    size: { en: "C₆H₁₂O₆", fr: "C₆H₁₂O₆", ar: "C₆H₁₂O₆" },
    def: {
      en: "A sugar with the same formula as glucose, but another shape (a ring of five). It does not fit glucose oxidase's site: it is not changed. The enzyme is specific to its substrate.",
      fr: "Un sucre de même formule que le glucose, mais d'une autre forme (un cycle à cinq). Il ne s'ajuste pas au site de la glucose oxydase : il n'est pas transformé. L'enzyme est spécifique de son substrat.",
      ar: "سكر له نفس صيغة الغلوكوز لكن ببنية أخرى (حلقة خماسية). لا يتكامل مع موقع الغلوكوز أوكسيداز فلا يتحول: الإنزيم متخصص بركيزته.",
    },
    color: FRUCTOSE_COLOR,
    Mini: M.FructoseMini,
  },
  // ── the active site ──
  {
    id: "binding",
    name: { en: "Binding amino acids", fr: "Acides aminés de fixation", ar: "أحماض أمينية التثبيت" },
    def: {
      en: "Amino acids of the site placed exactly where glucose's OH groups come: each holds one by a hydrogen bond. They recognise the substrate.",
      fr: "Des acides aminés du site placés exactement là où arrivent les groupements OH du glucose : chacun en retient un par une liaison hydrogène. Ils reconnaissent le substrat.",
      ar: "أحماض أمينية في الموقع موضوعة بالضبط حيث تأتي وظائف OH للغلوكوز: كل منها يثبت واحدة برابطة هيدروجينية. تتعرف على الركيزة.",
    },
    now: {
      phsite: { en: "Their charges change with the pH (Glu, Tyr)", fr: "Leurs charges changent avec le pH (Glu, Tyr)", ar: "تتغير شحناتها مع الـ pH (Glu، Tyr)" },
      tsite: { en: "Moved apart by the heat: glucose no longer fits", fr: "Écartés par la chaleur : le glucose ne s'ajuste plus", ar: "تتباعد بفعل الحرارة: لم يعد الغلوكوز يتكامل معها" },
    },
    color: BINDING_COLOR,
    Mini: M.BindingMini,
  },
  {
    id: "catalytic",
    name: { en: "Catalytic amino acids", fr: "Acides aminés catalytiques", ar: "أحماض أمينية التحفيز" },
    def: {
      en: "Amino acids of the site (here two histidines, with the FAD beside them) that change the substrate once it is held: they take two hydrogens off glucose.",
      fr: "Des acides aminés du site (ici deux histidines, avec le FAD à côté) qui transforment le substrat une fois fixé : ils retirent deux hydrogènes au glucose.",
      ar: "أحماض أمينية في الموقع (هنا هيستيدينان مع الـ FAD بجانبهما) تحول الركيزة بعد تثبيتها: تنزع ذرتي هيدروجين من الغلوكوز.",
    },
    now: {
      change: { en: "Taking the hydrogens", fr: "Retirent les hydrogènes", ar: "تنزع ذرات الهيدروجين" },
      tsite: { en: "Moved apart by the heat: the site's shape lost", fr: "Écartés par la chaleur : la forme du site perdue", ar: "تتباعد بفعل الحرارة: تضيع بنية الموقع" },
    },
    color: CATALYTIC_COLOR,
    Mini: M.CatalyticMini,
  },
  {
    id: "fad",
    name: { en: "FAD", fr: "FAD", ar: "الـ FAD" },
    def: {
      en: "A small molecule held in the site that takes the hydrogens from glucose, then gives them to O₂ (which leaves as H₂O₂). Pale while it carries them, yellow again after.",
      fr: "Une petite molécule tenue dans le site qui prend les hydrogènes du glucose puis les cède à O₂ (qui part en H₂O₂). Pâle quand il les porte, de nouveau jaune ensuite.",
      ar: "جزيئة صغيرة مثبتة في الموقع تأخذ الهيدروجين من الغلوكوز ثم تمنحه للأكسجين (الذي يغادر في شكل H₂O₂). شاحبة حين تحمله وصفراء من جديد بعد ذلك.",
    },
    color: FAD_COLOR,
    Mini: M.FadMini,
  },
  {
    id: "hbond",
    name: { en: "Hydrogen bonds", fr: "Liaisons hydrogène", ar: "الروابط الهيدروجينية" },
    def: {
      en: "Weak bonds between glucose's OH groups and the binding amino acids: they hold glucose in the site for a moment.",
      fr: "Des liaisons faibles entre les OH du glucose et les acides aminés de fixation : elles retiennent le glucose dans le site un instant.",
      ar: "روابط ضعيفة بين وظائف OH للغلوكوز وأحماض التثبيت الأمينية: تثبت الغلوكوز في الموقع لحظة.",
    },
    color: "#f2f2f7",
    Mini: M.HbondMini,
  },
  {
    id: "complex",
    name: { en: "Enzyme–substrate complex", fr: "Complexe enzyme–substrat", ar: "المعقد إنزيم–ركيزة" },
    def: {
      en: "The enzyme with its substrate held in the active site: a short-lived union, possible only because their shapes fit (complementary shapes, like a key in its lock). E + S → ES → E + P.",
      fr: "L'enzyme avec son substrat fixé dans le site actif : une union brève, possible seulement parce que leurs formes sont complémentaires (comme une clé dans sa serrure). E + S → ES → E + P.",
      ar: "الإنزيم وركيزته مثبتة في الموقع الفعال: ارتباط مؤقت لا يتم إلا لأن بنيتيهما متكاملتان (كالمفتاح في قفله). ⁦E + S → ES → E + P⁩.",
    },
    color: GLUCOSE_COLOR,
    Mini: M.ComplexMini,
  },
  {
    id: "o2",
    name: { en: "Oxygen (O₂)", fr: "Dioxygène (O₂)", ar: "الأكسجين (O₂)" },
    def: {
      en: "The reaction's second substrate: it takes the two hydrogens from the FAD and leaves as hydrogen peroxide (H₂O₂). That is the O₂ the oxygen probe sees going down.",
      fr: "Le second substrat de la réaction : il prend les deux hydrogènes au FAD et part en peroxyde d'hydrogène (H₂O₂). C'est le O₂ que la sonde voit diminuer.",
      ar: "الركيزة الثانية للتفاعل: يأخذ ذرتي الهيدروجين من الـ FAD ويغادر في شكل بيروكسيد الهيدروجين (H₂O₂). هذا هو الأكسجين الذي يقيس المسبار تناقصه.",
    },
    color: "#ff453a",
    Mini: M.O2Mini,
  },
  // ── the oxygen-probe bench ──
  {
    id: "vessel",
    name: { en: "Reaction vessel", fr: "Enceinte de réaction (bioréacteur)", ar: "وعاء التفاعل (المفاعل الحيوي)" },
    def: {
      en: "A vessel of buffer kept at a set pH and temperature, saturated with O₂ (8 mg/L), with glucose oxidase in it; the substrate is injected into it.",
      fr: "Une enceinte de solution tampon maintenue à un pH et une température choisis, saturée en O₂ (8 mg/L), contenant la glucose oxydase ; on y injecte le substrat.",
      ar: "وعاء به محلول منظم في pH ودرجة حرارة محددتين، مشبع بالأكسجين (8 mg/L)، يحتوي على الغلوكوز أوكسيداز؛ تحقن فيه الركيزة.",
    },
    color: "#9ad0ff",
    Mini: M.VesselMini,
  },
  {
    id: "probe",
    name: { en: "Oxygen probe", fr: "Sonde à dioxygène", ar: "مسبار الأكسجين" },
    def: {
      en: "It measures, second by second, the O₂ dissolved in the vessel and sends it to the computer: as the enzyme oxidises glucose, the O₂ goes down.",
      fr: "Elle mesure, seconde après seconde, le O₂ dissous dans l'enceinte et l'envoie à l'ordinateur : quand l'enzyme oxyde le glucose, le O₂ diminue.",
      ar: "يقيس لحظة بلحظة الأكسجين المنحل في الوعاء ويرسله إلى الحاسوب: عندما يؤكسد الإنزيم الغلوكوز يتناقص الأكسجين.",
    },
    color: "#1c1c1e",
    Mini: M.ProbeMini,
  },
  {
    id: "stirrer",
    name: { en: "Magnetic stirrer", fr: "Agitateur magnétique", ar: "المحرك المغناطيسي" },
    def: { en: "It keeps the vessel stirred so the reading is the same everywhere.", fr: "Il agite l'enceinte pour que la mesure soit la même partout.", ar: "يحرك محتوى الوعاء ليبقى القياس متجانسا." },
    color: "#8e8e93",
    Mini: M.StirrerMini,
  },
  {
    id: "syringe",
    name: { en: "Syringes (glucose, fructose)", fr: "Seringues (glucose, fructose)", ar: "المحاقن (غلوكوز، فركتوز)" },
    def: {
      en: "The substrate is injected at a known moment of the run (here at 30 s, and again at 130 s for a second dose).",
      fr: "Le substrat est injecté à un moment connu de l'enregistrement (ici à 30 s, et à 130 s pour une seconde dose).",
      ar: "تحقن الركيزة في لحظة معلومة من التسجيل (هنا عند 30 s، ثم عند 130 s لجرعة ثانية).",
    },
    color: GLUCOSE_COLOR,
    Mini: M.SyringeMini,
  },
  {
    id: "computer",
    name: { en: "Computer (ExAO)", fr: "Ordinateur (ExAO)", ar: "الحاسوب (التجريب المدعم بالحاسوب)" },
    def: {
      en: "It records the probe's measurements and draws the curve as they come: a fast, precise measure, kept to compare runs.",
      fr: "Il enregistre les mesures de la sonde et trace la courbe au fur et à mesure : une mesure rapide et précise, conservée pour comparer les essais.",
      ar: "يسجل قياسات المسبار ويرسم المنحنى مباشرة: قياس سريع ودقيق يُحفظ لمقارنة المحاولات.",
    },
    color: "#0b1a2a",
    Mini: M.ComputerMini,
  },
  {
    id: "curve",
    name: { en: "O₂ curve", fr: "Courbe du O₂", ar: "منحنى الأكسجين" },
    def: {
      en: "The O₂ in the vessel against time. Where it goes down, the enzyme is at work; how steeply it goes down just after the injection is the initial speed of the reaction.",
      fr: "Le O₂ de l'enceinte en fonction du temps. Là où elle descend, l'enzyme agit ; sa pente juste après l'injection est la vitesse initiale de la réaction.",
      ar: "تغير الأكسجين في الوعاء بدلالة الزمن. حيث ينخفض يكون الإنزيم نشطا، وميله مباشرة بعد الحقن هو السرعة الابتدائية للتفاعل.",
    },
    now: {
      o2: { en: "Down after glucose; flat without enzyme (dashed)", fr: "Descend après le glucose ; plate sans enzyme (pointillés)", ar: "ينخفض بعد الغلوكوز؛ ثابت بدون إنزيم (متقطع)" },
      again: { en: "Down, flat once glucose is used up, down again", fr: "Descend, plate quand le glucose est épuisé, descend de nouveau", ar: "ينخفض، يستقر عند نفاد الغلوكوز، ثم ينخفض من جديد" },
      speed: { en: "Steeper with more glucose, up to a limit", fr: "Plus raide avec plus de glucose, jusqu'à une limite", ar: "أشد ميلا كلما زاد الغلوكوز حتى حد أقصى" },
      fructose: { en: "Flat: fructose is not a substrate", fr: "Plate : le fructose n'est pas un substrat", ar: "ثابت: الفركتوز ليس ركيزة" },
    },
    color: PRODUCT_COLOR,
    Mini: M.CurveMini,
  },
];

export const enzymeActivity: Lesson = {
  id: "enzymes",
  title: { en: "Enzyme activity of proteins", fr: "L'activité enzymatique des protéines", ar: "النشاط الإنزيمي للبروتينات" },
  program: { en: "3AS · Unit 3", fr: "3AS · Unité 3", ar: "3 ثانوي · الوحدة 3" },
  duration: DURATION,
  phases: PHASES,
  root: "illness",
  levels: {
    enzyme: {
      id: "enzyme",
      name: { en: "Glucose oxidase", fr: "Glucose oxydase", ar: "الغلوكوز أوكسيداز" },
      parent: "illness",
      unit: 1e-10,
      camera: { position: [6, 8, 124], target: [2, 0, 6], min: 20, max: 260 },
      anchors: { site: [0, 6, 14] },
      Scene: EnzymeScene,
    },
    site: {
      id: "site",
      name: { en: "Active site", fr: "Site actif", ar: "الموقع الفعال" },
      parent: "enzyme",
      unit: 1e-10,
      camera: { position: [2, 0.5, 48], target: [1.5, 0.2, 0], min: 8, max: 110 },
      anchors: {},
      Scene: SiteScene,
    },
    illness: {
      id: "illness",
      name: { en: "Enzymes in the body", fr: "Les enzymes dans l'organisme", ar: "الإنزيمات في العضوية" },
      // a diagram: no scale bar
      unit: 0,
      camera: { position: [0, 1, 76], target: [0, 0, 0], min: 20, max: 200 },
      anchors: { enzyme: [0, 0, 0], seeds: [0, 0, 0], exao: [0, 0, 0] },
      Scene: IllnessScene,
    },
    exao: {
      id: "exao",
      name: { en: "Oxygen probe", fr: "Sonde à dioxygène", ar: "مسبار الأكسجين" },
      parent: "illness",
      // a bench drawn as a diagram: no scale bar
      unit: 0,
      camera: { position: [-6, 15, 48], target: [-5.5, 6.5, 0], min: 8, max: 140 },
      anchors: {},
      Scene: ExaoScene,
    },
    seeds: {
      id: "seeds",
      name: { en: "Wheat seeds", fr: "Graines de blé", ar: "بذور القمح" },
      parent: "illness",
      unit: 1e-2,
      camera: { position: [0, 22, 19], target: [0, 0, 0.8], min: 5, max: 70 },
      anchors: {},
      Scene: SeedsScene,
    },
  },
  elements: Object.fromEntries(els.map((e) => [e.id, e])),
  phaseLevel: PHASE_LEVEL,
  panels: [
    { id: "exao", name: BENCH_TITLE, icon: "bench", levels: ["exao"], Panel: BenchPanel, from: span("exao").start },
    { id: "results", name: RESULTS_TITLE, icon: "chart", levels: ["exao"], Panel: ResultsPanel, from: span("exao").start, table: resultsOut },
    { id: "heatph", name: COMPARE_TITLE, icon: "chart", levels: ["site"], Panel: ComparePanel, from: span("compare").start, table: compareOut },
  ],
  experiments: [
    { id: "exao", name: { en: "Oxygen probe: your run", fr: "Sonde à dioxygène : votre essai", ar: "مسبار الأكسجين: تجربتك" }, phase: "o2", level: "exao" },
    { id: "phsite", name: { en: "The active site at another pH", fr: "Le site actif à un autre pH", ar: "الموقع الفعال في pH آخر" }, phase: "phsite", level: "site" },
    { id: "tsite", name: { en: "The active site heated", fr: "Le site actif chauffé", ar: "الموقع الفعال عند التسخين" }, phase: "tsite", level: "site" },
    { id: "seeds", name: { en: "Wheat seeds on starch agar", fr: "Graines de blé sur gélose à l'amidon", ar: "بذور القمح على هلام النشاء" }, phase: "seeds", level: "seeds" },
  ],
};
