// Lesson: the structural unity of DNA (2AS sciences expérimentales, domain «وحدة الكائنات الحية», unit 2). Words follow
// the program: المادة الوراثية، الـADN، تقنيات التلوين، إنزيم ADNase، إنزيم البروتياز، صبغي، جزيئة ADN بكتيري.

import type { ElementDef, Lesson } from "../../core/lesson";
import { C } from "../../view3d/materials";
import * as CM from "../cells/minis";
import * as P from "../proteins/minis";
import * as N from "../proteins/minis2";
import { AnalysisScene, PHOSPHATE_COLOR, SUGAR_COLOR } from "./analysis";
import { AtomsScene } from "./atoms";
import { BurstScene } from "./burst";
import { CALC_TITLE, CalcPanel } from "./calcPanel";
import { CHARGAFF_TITLE, ChargaffPanel, chargaffOut } from "./chargaff";
import { HelixScene, STRAND_COLORS } from "./helix";
import { EGG_COLOR, GENE_COLOR, GLASS, MOUSE_COLOR, MouseScene, RAT_COLOR } from "./mouse";
import { PLATE_COLOR, XRAY_COLOR, XrayScene } from "./xray";
import { ADNASE_COLOR, ANIMAL_AT, BACT_AT, CellsScene } from "./cells";
import { ChromosomeScene, DNA_COLOR, PROTEASE_COLOR, PROTEIN_COLOR } from "./chromosome";
import * as M from "./minis";
import { DURATION, PHASE_LEVEL, PHASES } from "./timing";
import { BASE_COLOR } from "../proteins/bubble";

const els: ElementDef[] = [
  {
    id: "dna",
    name: { en: "DNA (deoxyribonucleic acid)", fr: "ADN (acide désoxyribonucléique)", ar: "الـADN (الحمض الريبي النووي منقوص الأكسجين)" },
    def: {
      en: "The genetic material of every living being: a very long molecule, a chain of a great many units called nucleotides.",
      fr: "Le matériel génétique de tous les êtres vivants : une très longue molécule, une chaîne d'un très grand nombre d'unités appelées nucléotides.",
      ar: "المادة الوراثية عند جميع الكائنات الحية: جزيئة طويلة جدا تتركب من تتالي عدد كبير من تحت وحدات تدعى النكليوتيدات.",
    },
    now: {
      stain: {
        en: "Coloured red-violet by the Feulgen reaction, which colours DNA only",
        fr: "Coloré en rouge violacé par la réaction de Feulgen, qui ne colore que l'ADN",
        ar: "يتلون بالأحمر البنفسجي بتفاعل فولغن الذي لا يلون إلا الـADN",
      },
      adnase: {
        en: "Taken apart by ADNase: nothing is coloured any more",
        fr: "Détruit par l'ADNase : plus rien n'est coloré",
        ar: "يخربه إنزيم ADNase: لم يعد شيء يتلون",
      },
      protease: {
        en: "What is left of the chromosome once its proteins are gone: one long thread",
        fr: "Ce qui reste du chromosome une fois ses protéines détruites : un long filament",
        ar: "ما يبقى من الصبغي بعد تخريب بروتيناته: خيط طويل",
      },
      burst: {
        en: "Spread out of a bacterium 1.2 µm long: about 1.5 mm of DNA",
        fr: "Étalé hors d'une bactérie de 1,2 µm : environ 1,5 mm d'ADN",
        ar: "منتشر خارج بكتيريا طولها 1.2 µm: حوالي 1.5 mm من الـADN",
      },
    },
    deeper: { cells: "chromosome", chromosome: "helix", analysis: "helix", burst: "helix" },
    color: DNA_COLOR,
    Mini: M.DnaThreadMini,
  },
  {
    id: "nucleotide",
    name: { en: "Nucleotide", fr: "Nucléotide", ar: "النكليوتيدة" },
    def: {
      en: "The unit of DNA: a phosphoric acid, a sugar (deoxyribose) and a base. There are four kinds, by their base: A, T, G or C.",
      fr: "L'unité de l'ADN : un acide phosphorique, un sucre (désoxyribose) et une base. Il en existe quatre sortes, selon leur base : A, T, G ou C.",
      ar: "وحدة الـADN: حمض الفوسفور وسكر خماسي (ريبوز منقوص الأكسجين) وقاعدة آزوتية. توجد أربعة أنواع حسب القاعدة: A أو T أو G أو C.",
    },
    now: {
      partial: { en: "Set free by partial hydrolysis: four kinds", fr: "Libérés par l'hydrolyse partielle : quatre sortes", ar: "تتحرر بالإماهة الجزئية: أربعة أنواع" },
      total: { en: "Each cut in three by total hydrolysis", fr: "Chacun coupé en trois par l'hydrolyse totale", ar: "تتفكك كل منها إلى ثلاثة مكونات بالإماهة الكلية" },
    },
    deeper: "nucleotides",
    color: SUGAR_COLOR,
    Mini: N.RntMini,
  },
  {
    id: "phosphate",
    name: { en: "Phosphoric acid", fr: "Acide phosphorique", ar: "حمض الفوسفور" },
    def: {
      en: "One of the three parts of a nucleotide: it bonds one nucleotide's sugar to the next one's, along the chain.",
      fr: "L'une des trois parties d'un nucléotide : il relie le sucre d'un nucléotide à celui du suivant, le long de la chaîne.",
      ar: "أحد المكونات الثلاثة للنكليوتيدة: يربط سكر نكليوتيدة بسكر النكليوتيدة الموالية على طول السلسلة.",
    },
    color: PHOSPHATE_COLOR,
    Mini: N.PhosphateMini,
  },
  {
    id: "deoxyribose",
    name: { en: "Deoxyribose", fr: "Désoxyribose", ar: "الريبوز منقوص الأكسجين" },
    size: { en: "C5H10O4", fr: "C5H10O4", ar: "C5H10O4" },
    def: {
      en: "The sugar of DNA, with 5 carbons. With the phosphoric acid it makes the outside of each chain.",
      fr: "Le sucre de l'ADN, à 5 carbones. Avec l'acide phosphorique, il forme l'extérieur de chaque chaîne.",
      ar: "سكر الـADN، خماسي الكربون، يشكل مع حمض الفوسفور الجهة الخارجية لكل سلسلة.",
    },
    color: SUGAR_COLOR,
    Mini: N.DeoxyriboseMini,
  },
  {
    id: "bases",
    name: { en: "Nitrogenous bases", fr: "Bases azotées", ar: "القواعد الآزوتية" },
    def: {
      en: "Four bases: adenine (A), thymine (T), guanine (G), cytosine (C). In every species there is as much A as T, and as much G as C.",
      fr: "Quatre bases : adénine (A), thymine (T), guanine (G), cytosine (C). Dans toute espèce il y a autant de A que de T, et autant de G que de C.",
      ar: "أربع قواعد: الأدنين (A)، التيمين (T)، الغوانين (G)، السيتوزين (C). في كل نوع كمية A تساوي كمية T، وكمية G تساوي كمية C.",
    },
    now: {
      chargaff: { en: "A = T and G = C, in every species", fr: "A = T et G = C, dans toute espèce", ar: "A = T و G = C عند كل الأنواع" },
    },
    color: BASE_COLOR.A,
    Mini: N.AdenineMini,
  },
  { id: "adenine", name: { en: "Adenine (A)", fr: "Adénine (A)", ar: "الأدنين (A)" }, def: { en: "A purine base (two rings). It pairs with thymine by 2 hydrogen bonds.", fr: "Une base purique (deux cycles). Elle s'apparie à la thymine par 2 liaisons hydrogène.", ar: "قاعدة بورينية (حلقتان)، تتكامل مع التيمين برابطتين هيدروجينيتين." }, color: BASE_COLOR.A, Mini: N.AdenineMini },
  { id: "thymine", name: { en: "Thymine (T)", fr: "Thymine (T)", ar: "التيمين (T)" }, def: { en: "A pyrimidine base (one ring), found in DNA only. It pairs with adenine by 2 hydrogen bonds.", fr: "Une base pyrimidique (un cycle), présente dans l'ADN seulement. Elle s'apparie à l'adénine par 2 liaisons hydrogène.", ar: "قاعدة بيريميدينية (حلقة واحدة) توجد في الـADN فقط، تتكامل مع الأدنين برابطتين هيدروجينيتين." }, color: BASE_COLOR.T, Mini: N.ThymineMini },
  { id: "guanine", name: { en: "Guanine (G)", fr: "Guanine (G)", ar: "الغوانين (G)" }, def: { en: "A purine base (two rings). It pairs with cytosine by 3 hydrogen bonds.", fr: "Une base purique (deux cycles). Elle s'apparie à la cytosine par 3 liaisons hydrogène.", ar: "قاعدة بورينية (حلقتان)، تتكامل مع السيتوزين بثلاث روابط هيدروجينية." }, color: BASE_COLOR.G, Mini: N.GuanineMini },
  { id: "cytosine", name: { en: "Cytosine (C)", fr: "Cytosine (C)", ar: "السيتوزين (C)" }, def: { en: "A pyrimidine base (one ring). It pairs with guanine by 3 hydrogen bonds.", fr: "Une base pyrimidique (un cycle). Elle s'apparie à la guanine par 3 liaisons hydrogène.", ar: "قاعدة بيريميدينية (حلقة واحدة)، تتكامل مع الغوانين بثلاث روابط هيدروجينية." }, color: BASE_COLOR.C, Mini: N.CytosineMini },
  {
    id: "strand",
    name: { en: "Chain of nucleotides (strand)", fr: "Chaîne de nucléotides (brin)", ar: "سلسلة نكليوتيدية" },
    def: {
      en: "Nucleotides joined one after another through their sugar and phosphoric acid. The two chains of DNA run in opposite directions (5′→3′ and 3′→5′).",
      fr: "Des nucléotides reliés les uns aux autres par leur sucre et leur acide phosphorique. Les deux chaînes de l'ADN vont en sens opposés (5′→3′ et 3′→5′).",
      ar: "نكليوتيدات مرتبطة ببعضها عن طريق السكر وحمض الفوسفور. السلسلتان في الـADN متعاكستا الاتجاه (⁦5′→3′⁩ و⁦3′→5′⁩).",
    },
    color: STRAND_COLORS[0],
    Mini: M.DnaThreadMini,
  },
  {
    id: "pair",
    name: { en: "Complementary base pair", fr: "Paire de bases complémentaires", ar: "زوج القواعد المتكاملة" },
    def: {
      en: "A base of one chain facing a base of the other: always A with T and G with C. That is why there is as much A as T, and as much G as C.",
      fr: "Une base d'une chaîne face à une base de l'autre : toujours A avec T et G avec C. C'est pourquoi il y a autant de A que de T, et autant de G que de C.",
      ar: "قاعدة من سلسلة مقابل قاعدة من الأخرى: دائما A مع T و G مع C، لذلك كمية A تساوي كمية T، وكمية G تساوي كمية C.",
    },
    deeper: "nucleotides",
    color: BASE_COLOR.G,
    Mini: N.HBondMini,
  },
  {
    id: "hbond",
    name: { en: "Hydrogen bonds", fr: "Liaisons hydrogène", ar: "الروابط الهيدروجينية" },
    def: {
      en: "Weak bonds holding the two chains together, between the paired bases: 2 between A and T, 3 between G and C.",
      fr: "Des liaisons faibles qui tiennent les deux chaînes ensemble, entre les bases appariées : 2 entre A et T, 3 entre G et C.",
      ar: "روابط ضعيفة تربط السلسلتين بين القواعد المتكاملة: رابطتان بين A و T، وثلاث بين G و C.",
    },
    color: "#f2f2f7",
    Mini: N.HBondMini,
  },
  {
    id: "rat",
    name: { en: "Rat", fr: "Rat", ar: "الجرذ" },
    def: {
      en: "The animal the gene is taken from: another species than the mouse.",
      fr: "L'animal d'où le gène est pris : une autre espèce que la souris.",
      ar: "الحيوان الذي تؤخذ منه المورثة: نوع آخر غير الفأر.",
    },
    color: RAT_COLOR,
    Mini: M.RatMini,
  },
  {
    id: "ghgene",
    name: { en: "Rat growth-hormone gene", fr: "Gène de l'hormone de croissance du rat", ar: "مورثة هرمون النمو عند الجرذ" },
    def: {
      en: "A piece of the rat's DNA: the information for making growth hormone. It is cut out of the rat's DNA and injected into a mouse egg.",
      fr: "Un morceau de l'ADN du rat : l'information pour fabriquer l'hormone de croissance. Il est découpé dans l'ADN du rat et injecté dans un œuf de souris.",
      ar: "قطعة من الـADN للجرذ تحمل المعلومة اللازمة لتركيب هرمون النمو، تقتطع من الـADN للجرذ وتحقن في بيضة فأر.",
    },
    now: {
      gene: { en: "Being cut out of the rat's DNA", fr: "En train d'être découpé dans l'ADN du rat", ar: "يتم اقتطاعها من الـADN للجرذ" },
      inject: { en: "Injected into a nucleus of the egg", fr: "Injecté dans un noyau de l'œuf", ar: "تحقن في نواة البيضة" },
    },
    color: GENE_COLOR,
    Mini: M.GeneMini,
  },
  {
    id: "restriction",
    name: { en: "Restriction enzymes", fr: "Enzymes de restriction", ar: "إنزيمات الإقتطاع" },
    def: {
      en: "Enzymes that cut DNA at precise places: here, at the two ends of the gene.",
      fr: "Des enzymes qui coupent l'ADN à des endroits précis : ici, aux deux bouts du gène.",
      ar: "إنزيمات تقطع الـADN في مواقع محددة: هنا عند طرفي المورثة.",
    },
    color: "#5ee0c0",
    Mini: M.AdnaseMini,
  },
  {
    id: "egg",
    name: { en: "Fertilised mouse egg", fr: "Œuf fécondé de souris", ar: "بيضة ملقحة للفأر" },
    def: {
      en: "The first cell of a mouse, with two nuclei (from the egg and the sperm) not yet joined. The rat gene is injected into one of them; the egg is then put into a mother mouse.",
      fr: "La première cellule d'une souris, avec deux noyaux (de l'ovule et du spermatozoïde) pas encore réunis. Le gène du rat est injecté dans l'un d'eux ; l'œuf est ensuite placé dans une souris porteuse.",
      ar: "الخلية الأولى للفأر، بها نواتان (من البويضة والحيوان المنوي) لم تندمجا بعد. تحقن مورثة الجرذ في إحداهما، ثم توضع البيضة في رحم فأرة حاضنة.",
    },
    color: EGG_COLOR,
    Mini: M.EggMini,
  },
  {
    id: "pipette",
    name: { en: "Micropipette", fr: "Micropipette", ar: "الماصة الدقيقة" },
    def: {
      en: "A very fine glass needle used to inject the DNA into the egg (another pipette holds the egg still).",
      fr: "Une aiguille de verre très fine pour injecter l'ADN dans l'œuf (une autre pipette maintient l'œuf).",
      ar: "إبرة زجاجية دقيقة جدا تستعمل لحقن الـADN في البيضة (وماصة أخرى تثبت البيضة).",
    },
    color: GLASS,
    Mini: M.PipetteMini,
  },
  {
    id: "mouse",
    name: { en: "Mouse (control)", fr: "Souris (témoin)", ar: "فأر شاهد" },
    def: {
      en: "A mouse from an egg that was not injected: of normal size.",
      fr: "Une souris issue d'un œuf non injecté : de taille normale.",
      ar: "فأر ناتج عن بيضة لم تحقن: حجمه عادي.",
    },
    color: MOUSE_COLOR,
    Mini: M.MouseMini,
  },
  {
    id: "giant",
    name: { en: "Transgenic mouse (giant)", fr: "Souris transgénique (géante)", ar: "الفأر المحول وراثيا (العملاق)" },
    def: {
      en: "Grown from the injected egg: its cells read the rat's gene and make the rat's growth hormone; it grows about twice as big. A gene of one species works in another: DNA has the same structure in all living beings.",
      fr: "Issue de l'œuf injecté : ses cellules lisent le gène du rat et fabriquent l'hormone de croissance du rat ; elle devient environ deux fois plus grande. Un gène d'une espèce fonctionne dans une autre : l'ADN a la même structure chez tous les êtres vivants.",
      ar: "ناتج عن البيضة المحقونة: خلاياه تقرأ مورثة الجرذ وتركب هرمون النمو للجرذ فينمو ضعف الحجم تقريبا. مورثة نوع تعمل في نوع آخر: للـADN نفس البنية عند جميع الكائنات الحية.",
    },
    now: {
      grow: { en: "Its cells make the rat's growth hormone", fr: "Ses cellules fabriquent l'hormone de croissance du rat", ar: "تركب خلاياه هرمون النمو للجرذ" },
    },
    color: MOUSE_COLOR,
    Mini: M.MouseMini,
  },
  {
    id: "xray",
    name: { en: "X-ray beam", fr: "Faisceau de rayons X", ar: "حزمة الأشعة السينية" },
    def: {
      en: "X-rays sent through crystallised DNA fibres: the molecule's regular structure scatters them into a pattern on the plate.",
      fr: "Des rayons X envoyés à travers des fibres d'ADN cristallisé : la structure régulière de la molécule les disperse en une figure sur la plaque.",
      ar: "أشعة سينية تمرر عبر ألياف ADN متبلورة: البنية المنتظمة للجزيئة تبعثرها في شكل مميز على الصفيحة.",
    },
    color: XRAY_COLOR,
    Mini: M.DnaThreadMini,
  },
  {
    id: "fibre",
    name: { en: "DNA fibre", fr: "Fibre d'ADN", ar: "ليف الـADN" },
    def: {
      en: "Many DNA molecules lying side by side, stretched in one direction (as Rosalind Franklin prepared them).",
      fr: "De nombreuses molécules d'ADN côte à côte, étirées dans une même direction (comme les préparait Rosalind Franklin).",
      ar: "عدد كبير من جزيئات الـADN متجاورة وممدودة في اتجاه واحد (كما حضرتها روزاليند فرانكلين).",
    },
    color: DNA_COLOR,
    Mini: M.DnaThreadMini,
  },
  {
    id: "plate",
    name: { en: "Photographic plate", fr: "Plaque photographique", ar: "الصفيحة الفوتوغرافية" },
    def: { en: "It records where the scattered X-rays land.", fr: "Elle enregistre où arrivent les rayons X dispersés.", ar: "تسجل مواقع وصول الأشعة السينية المبعثرة." },
    color: PLATE_COLOR,
    Mini: M.PlateMini,
  },
  {
    id: "xpattern",
    name: { en: "X-shaped pattern (photo 51)", fr: "Figure en X (cliché 51)", ar: "الشكل X (الصورة 51)" },
    def: {
      en: "Rosalind Franklin's picture (1952): spots in an X show that DNA is a helix; the dark arcs at the top and bottom show a repeat every 0.34 nm.",
      fr: "Le cliché de Rosalind Franklin (1952) : des taches en X montrent que l'ADN est une hélice ; les arcs sombres en haut et en bas montrent une répétition tous les 0,34 nm.",
      ar: "صورة روزاليند فرانكلين (1952): البقع على شكل X تدل على أن الـADN لولبي، والأقواس الداكنة في الأعلى والأسفل تدل على تكرار كل 0.34 nm.",
    },
    color: PLATE_COLOR,
    Mini: M.PlateMini,
  },
  {
    id: "helixhint",
    name: { en: "A helix", fr: "Une hélice", ar: "لولب" },
    def: {
      en: "The shape that gives such a picture: chains wound round an axis. Watson and Crick (1953) built from it their model of a double helix.",
      fr: "La forme qui donne un tel cliché : des chaînes enroulées autour d'un axe. Watson et Crick (1953) en ont tiré leur modèle de double hélice.",
      ar: "الشكل الذي يعطي مثل هذه الصورة: سلاسل ملتفة حول محور. انطلاقا منه وضع واطسون وكريك (1953) نموذج اللولب المضاعف.",
    },
    color: STRAND_COLORS[1],
    Mini: M.DnaThreadMini,
  },
  {
    id: "membrane",
    name: { en: "Cell membrane", fr: "Membrane plasmique", ar: "الغشاء الهيولي" },
    def: {
      en: "The thin boundary around the cell.",
      fr: "La fine limite autour de la cellule.",
      ar: "الحد الرقيق الذي يحيط بالخلية.",
    },
    color: C.membrane,
    Mini: P.MembraneMini,
  },
  {
    id: "nucleus",
    name: { en: "Nucleus", fr: "Noyau", ar: "النواة" },
    def: {
      en: "Holds the cell's genetic material, the chromatin.",
      fr: "Contient le matériel génétique de la cellule, la chromatine.",
      ar: "تحتوي على المادة الوراثية للخلية، الصبغين.",
    },
    now: {
      stain: { en: "Its chromatin takes the stain", fr: "Sa chromatine se colore", ar: "يتلون صبغينها" },
      adnase: { en: "Treated with ADNase: no longer stained", fr: "Traité par l'ADNase : il ne se colore plus", ar: "بعد المعالجة بإنزيم ADNase: لم تعد تتلون" },
    },
    deeper: "chromosome",
    color: C.nucleus,
    Mini: P.NucleusMini,
  },
  {
    id: "wall",
    name: { en: "Pecto-cellulosic wall", fr: "Paroi pectocellulosique", ar: "الجدار البكتوسيليلوزي" },
    def: {
      en: "The firm wall around a plant cell.",
      fr: "La paroi rigide autour d'une cellule végétale.",
      ar: "الجدار الصلب الذي يحيط بالخلية النباتية.",
    },
    color: "#a8f0a0",
    Mini: CM.WallMini,
  },
  {
    id: "bacterium",
    name: { en: "Bacterium", fr: "Bactérie", ar: "البكتيريا" },
    size: { en: "≈ 1.2 µm", fr: "≈ 1,2 µm", ar: "≈ 1.2 µm" },
    def: {
      en: "A cell with no nucleus: its genetic material is a single ring of DNA in the cytoplasm.",
      fr: "Une cellule sans noyau : son matériel génétique est un seul anneau d'ADN dans le cytoplasme.",
      ar: "خلية بدون نواة: مادتها الوراثية حلقة واحدة من الـADN في الهيولى.",
    },
    now: {
      burst: { en: "Burst by a special treatment: its DNA comes out", fr: "Éclatée par un traitement spécial : son ADN sort", ar: "فُجرت بمعالجة خاصة: يخرج منها الـADN" },
    },
    deeper: { cells: "burst" },
    color: "#8e8cff",
    Mini: M.BacteriumMini,
  },
  {
    id: "ringdna",
    name: { en: "Bacterial chromosome", fr: "Chromosome bactérien", ar: "الصبغي البكتيري" },
    def: {
      en: "The bacterium's genetic material: one DNA molecule closed in a ring, free in the cytoplasm.",
      fr: "Le matériel génétique de la bactérie : une seule molécule d'ADN fermée en anneau, libre dans le cytoplasme.",
      ar: "المادة الوراثية للبكتيريا: جزيئة ADN واحدة مغلقة على شكل حلقة، حرة في الهيولى.",
    },
    now: {
      stain: { en: "Coloured too: a bacterium's genetic material is DNA as well", fr: "Coloré lui aussi : le matériel génétique d'une bactérie est aussi de l'ADN", ar: "يتلون أيضا: المادة الوراثية للبكتيريا هي أيضا ADN" },
      burst: {
        en: "Unfolded: about 1.5 mm long, more than a thousand times the bacterium",
        fr: "Déplié : environ 1,5 mm, plus de mille fois la bactérie",
        ar: "منبسطا: طوله حوالي 1.5 mm، أي أكثر من ألف مرة طول البكتيريا",
      },
    },
    deeper: { cells: "burst" },
    color: DNA_COLOR,
    Mini: CM.RingDnaMini,
  },
  {
    id: "adnase",
    name: { en: "ADNase (an enzyme)", fr: "ADNase (une enzyme)", ar: "إنزيم ADNase" },
    def: {
      en: "An enzyme that takes DNA apart and nothing else. Nuclei treated with it no longer take the Feulgen stain: what the stain shows is DNA.",
      fr: "Une enzyme qui détruit l'ADN et rien d'autre. Les noyaux qu'elle a traités ne se colorent plus par la réaction de Feulgen : ce que montre la coloration, c'est l'ADN.",
      ar: "إنزيم يخرب الـADN فقط. الأنوية المعالجة به لا تتلون بتفاعل فولغن: ما يظهره التلوين هو الـADN.",
    },
    color: ADNASE_COLOR,
    Mini: M.AdnaseMini,
  },
  {
    id: "chromosome",
    name: { en: "Chromosome", fr: "Chromosome", ar: "الصبغي" },
    size: { en: "≈ 5 µm", fr: "≈ 5 µm", ar: "≈ 5 µm" },
    def: {
      en: "The genetic material of a dividing cell, coiled up tight: two chromatids joined at the centromere. Made of DNA and proteins.",
      fr: "Le matériel génétique d'une cellule en division, très enroulé : deux chromatides réunies au centromère. Fait d'ADN et de protéines.",
      ar: "المادة الوراثية لخلية في حالة انقسام، شديدة الالتفاف: صبيغيان مرتبطان على مستوى الجزيء المركزي. يتكون من الـADN والبروتينات.",
    },
    color: DNA_COLOR,
    Mini: M.ChromosomeMini,
  },
  {
    id: "proteins",
    name: { en: "Proteins (histones)", fr: "Protéines (histones)", ar: "البروتينات (الهستونات)" },
    def: {
      en: "Proteins the DNA thread is wound around and packed with, in the chromosome.",
      fr: "Les protéines autour desquelles le filament d'ADN est enroulé et compacté, dans le chromosome.",
      ar: "بروتينات يلتف حولها خيط الـADN ويتكدس داخل الصبغي.",
    },
    now: {
      protease: { en: "Taken apart by the protease", fr: "Détruites par la protéase", ar: "يخربها إنزيم البروتياز" },
    },
    color: PROTEIN_COLOR,
    Mini: M.ProteinsMini,
  },
  {
    id: "protease",
    name: { en: "Protease (an enzyme)", fr: "Protéase (une enzyme)", ar: "إنزيم البروتياز" },
    def: {
      en: "An enzyme that takes proteins apart. A chromosome treated with it keeps only a long DNA thread: a chromosome is DNA and proteins.",
      fr: "Une enzyme qui détruit les protéines. Un chromosome traité ne garde qu'un long filament d'ADN : un chromosome, c'est de l'ADN et des protéines.",
      ar: "إنزيم يخرب البروتينات. الصبغي المعالج به لا يبقى منه إلا خيط طويل من الـADN: يتكون الصبغي من الـADN والبروتينات.",
    },
    color: PROTEASE_COLOR,
    Mini: M.ProteaseMini,
  },
];

export const dnaUnity: Lesson = {
  id: "dna-unity",
  title: { en: "The structural unity of DNA", fr: "L'unité structurale de l'ADN", ar: "الوحدة البنيوية للـADN" },
  program: { en: "2AS · Unit 2", fr: "2AS · Unité 2", ar: "2 ثانوي · الوحدة 2" },
  duration: DURATION,
  phases: PHASES,
  root: "cells",
  levels: {
    cells: {
      id: "cells",
      name: { en: "Cells", fr: "Cellules", ar: "الخلايا" },
      // three cells of very different sizes, drawn alike: a diagram
      unit: 0,
      camera: { position: [4, 7, 46], target: [0, 0.4, 0], min: 8, max: 120 },
      anchors: { chromosome: [ANIMAL_AT[0] + 0.4, 0.3, 0], burst: BACT_AT },
      Scene: CellsScene,
    },
    chromosome: {
      id: "chromosome",
      name: { en: "Chromosome", fr: "Chromosome", ar: "الصبغي" },
      parent: "cells",
      unit: 0.33e-6,
      camera: { position: [12, 6, 52], target: [0, -0.5, 0], min: 4, max: 120 },
      anchors: {},
      Scene: ChromosomeScene,
    },
    analysis: {
      id: "analysis",
      name: { en: "DNA analysis", fr: "Analyse de l'ADN", ar: "تحليل الـADN" },
      parent: "cells",
      unit: 0,
      // aimed left of the middle so the scene clears the Chargaff window
      camera: { position: [-7, 3, 54], target: [-7, -1.5, 0], min: 8, max: 120 },
      anchors: {},
      Scene: AnalysisScene,
    },
    xray: {
      id: "xray",
      name: { en: "X-ray picture", fr: "Cliché aux rayons X", ar: "صورة بالأشعة السينية" },
      parent: "cells",
      unit: 0,
      camera: { position: [20, 10, 40], target: [1, 0, -2], min: 8, max: 120 },
      anchors: {},
      Scene: XrayScene,
    },
    helix: {
      id: "helix",
      name: { en: "Double helix", fr: "Double hélice", ar: "اللولب المضاعف" },
      parent: "chromosome",
      unit: 1e-10,
      camera: { position: [26, 16, 98], target: [0, 3, 0], min: 10, max: 420 },
      anchors: { nucleotides: [0, 0, 0] },
      Scene: HelixScene,
    },
    nucleotides: {
      id: "nucleotides",
      name: { en: "Nucleotides", fr: "Nucléotides", ar: "النكليوتيدات" },
      parent: "helix",
      unit: 1e-10,
      // aimed left of the middle so the ladder clears the Chargaff window
      camera: { position: [-3, 3, 62], target: [-6, 0, 0], min: 6, max: 140 },
      anchors: {},
      Scene: AtomsScene,
    },
    mouse: {
      id: "mouse",
      name: { en: "Transgenesis", fr: "Transgenèse", ar: "التحويل الوراثي" },
      parent: "cells",
      unit: 0,
      camera: { position: [1, 6, 45], target: [1, 0.5, 0], min: 8, max: 120 },
      anchors: {},
      Scene: MouseScene,
    },
    burst: {
      id: "burst",
      name: { en: "Burst bacterium", fr: "Bactérie éclatée", ar: "بكتيريا مفجرة" },
      parent: "cells",
      unit: 0.18e-6,
      camera: { position: [8, 30, 62], target: [0, 0, 0], min: 3, max: 160 },
      anchors: {},
      Scene: BurstScene,
    },
  },
  elements: Object.fromEntries(els.map((e) => [e.id, e])),
  panels: [
    {
      id: "chargaff",
      name: CHARGAFF_TITLE,
      icon: "chart",
      levels: ["analysis", "helix", "nucleotides"],
      Panel: ChargaffPanel,
      from: PHASES.find((p) => p.id === "chargaff")!.start,
      table: chargaffOut,
    },
    // the calculations: at the double helix (drawn with the make-up typed in)
    { id: "calc", name: CALC_TITLE, icon: "calc", levels: ["helix"], Panel: CalcPanel },
  ],
  phaseLevel: PHASE_LEVEL,
  experiments: [
    { id: "feulgen", name: { en: "Feulgen staining", fr: "Coloration de Feulgen", ar: "التلوين بتفاعل فولغن" }, phase: "stain", level: "cells" },
    { id: "adnase", name: { en: "Nuclei treated with ADNase", fr: "Noyaux traités par l'ADNase", ar: "أنوية معالجة بإنزيم ADNase" }, phase: "adnase", level: "cells" },
    { id: "protease", name: { en: "A chromosome treated with protease", fr: "Chromosome traité par une protéase", ar: "صبغي معالج بالبروتياز" }, phase: "protease", level: "chromosome" },
    { id: "burst", name: { en: "The burst bacterium", fr: "La bactérie éclatée", ar: "البكتيريا المفجرة" }, phase: "burst", level: "burst" },
    { id: "hydrolysis", name: { en: "Hydrolysis of DNA", fr: "Hydrolyse de l'ADN", ar: "إماهة الـADN" }, phase: "hydrolysis", level: "analysis" },
    { id: "xray", name: { en: "Franklin's X-ray picture", fr: "Le cliché de Franklin", ar: "صورة فرانكلين بالأشعة السينية" }, phase: "franklin", level: "xray" },
    { id: "transgenesis", name: { en: "Transgenesis: the giant mouse", fr: "Transgenèse : la souris géante", ar: "التحويل الوراثي: الفأر العملاق" }, phase: "transgenesis", level: "mouse" },
  ],
};
