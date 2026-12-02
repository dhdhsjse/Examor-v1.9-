// Lesson: the relation between the structure and the function of proteins (3AS sciences expérimentales, domain I
// "Functional specialisation of proteins", unit 2). Words follow the program: الأحماض الأمينية، الرابطة الببتيدية،
// البنية الأولية/الثانوية/الثالثية/الرابعية، الجذر R، جسور ثنائية الكبريت.

import type { ElementDef, Lesson } from "../../core/lesson";
import { ChainScene, HELIX_COLOR, HEME_COLOR, IONIC_COLOR, LOOP_COLOR } from "./chain";
import { ANODE_COLOR, BUFFER_COLOR, CATHODE_COLOR, GEL_COLOR, GelScene, SPOT_COLOR } from "./gel";
import { GEL_TITLE, GelPanel, gelOut, PH_TITLE, PhPanel, phOut } from "./phPanel";
import * as M from "./minis";
import * as PM from "../proteins/minis";
import * as N2 from "../proteins/minis2";
import { BloodScene, RBC_COLOR, VESSEL_COLOR } from "./blood";
import { FIBRE_COLOR, FibresScene, PATCH_COLOR } from "./fibres";
import { HORMONES_TITLE, HormonesPanel, hormonesOut } from "./hormonePanel";
import { GLU_R_COLOR, GLUCAGON_COLOR, HormonesScene, INS_R_COLOR, MEMBRANE_COLOR } from "./hormones";
import { MutationScene } from "./mutation";
import { MoleculesScene, PART_COLOR } from "./molecules";
import { CHAIN_COLORS, INS_A, INS_B, ProteinsScene, SS_COLOR } from "./proteins";
import { KIND_COLOR } from "./seq";
import { DURATION, PHASE_LEVEL, PHASES, T_CHARGE, T_GEL } from "./timing";

const start = (id: string) => PHASES.find((p) => p.id === id)!.start;

const els: ElementDef[] = [
  // ── proteins ──
  {
    id: "hemoglobin",
    name: { en: "Hemoglobin", fr: "Hémoglobine", ar: "الهيموغلوبين" },
    size: { en: "≈ 6.5 nm · 574 amino acids", fr: "≈ 6,5 nm · 574 acides aminés", ar: "≈ 6.5 nm · 574 حمضا أمينيا" },
    def: {
      en: "The protein of red blood cells that carries oxygen: four chains (two α, two β), each folded round a heme where an oxygen molecule binds.",
      fr: "La protéine des globules rouges qui transporte le dioxygène : quatre chaînes (deux α, deux β), chacune repliée autour d'un hème où se fixe une molécule de dioxygène.",
      ar: "بروتين الكريات الحمراء الذي ينقل الأكسجين: أربع سلاسل (اثنتان α واثنتان β)، كل منها منطوية حول مجموعة الهيم التي يتثبت عليها جزيء أكسجين.",
    },
    now: {
      shapes: { en: "Taking up oxygen", fr: "Fixe le dioxygène", ar: "يثبت الأكسجين" },
      quaternary: { en: "Four chains coming together", fr: "Quatre chaînes qui s'assemblent", ar: "أربع سلاسل تتجمع" },
      function: { en: "Only the whole molecule, in its shape, carries oxygen", fr: "Seule la molécule entière, dans sa forme, transporte le dioxygène", ar: "الجزيئة الكاملة ببنيتها الفراغية هي وحدها التي تنقل الأكسجين" },
    },
    deeper: "chain",
    color: CHAIN_COLORS.b1,
    Mini: M.HemoglobinMini,
  },
  {
    id: "alphachain",
    name: { en: "α chain", fr: "Chaîne α", ar: "السلسلة α" },
    size: { en: "141 amino acids", fr: "141 acides aminés", ar: "141 حمضا أمينيا" },
    def: {
      en: "One of hemoglobin's two α chains: 141 amino acids, folded round a heme.",
      fr: "L'une des deux chaînes α de l'hémoglobine : 141 acides aminés, repliée autour d'un hème.",
      ar: "إحدى سلسلتي α في الهيموغلوبين: 141 حمضا أمينيا، منطوية حول مجموعة هيم.",
    },
    deeper: "chain",
    color: CHAIN_COLORS.a1,
    Mini: M.AlphaMini,
  },
  {
    id: "betachain",
    name: { en: "β chain", fr: "Chaîne β", ar: "السلسلة β" },
    size: { en: "146 amino acids", fr: "146 acides aminés", ar: "146 حمضا أمينيا" },
    def: {
      en: "One of hemoglobin's two β chains: 146 amino acids, folded round a heme. It is the protein the gene of the protein synthesis lesson codes for.",
      fr: "L'une des deux chaînes β de l'hémoglobine : 146 acides aminés, repliée autour d'un hème. C'est la protéine que code le gène de la leçon sur la synthèse des protéines.",
      ar: "إحدى سلسلتي β في الهيموغلوبين: 146 حمضا أمينيا، منطوية حول مجموعة هيم. هي البروتين الذي تشفر له مورثة درس تركيب البروتين.",
    },
    deeper: "chain",
    lesson: { lesson: "protein-synthesis" },
    color: CHAIN_COLORS.b1,
    Mini: M.BetaMini,
  },
  {
    id: "heme",
    name: { en: "Heme", fr: "Hème", ar: "الهيم" },
    def: {
      en: "A flat group with an iron atom in its middle, held in a pocket of each chain. The oxygen molecule binds to the iron.",
      fr: "Un groupement plat avec un atome de fer en son centre, logé dans une poche de chaque chaîne. La molécule de dioxygène se fixe sur le fer.",
      ar: "مجموعة مسطحة في وسطها ذرة حديد، تستقر في جيب من كل سلسلة. يتثبت جزيء الأكسجين على الحديد.",
    },
    now: {
      tertiary: { en: "In the pocket the fold makes", fr: "Dans la poche que forme le repliement", ar: "في الجيب الذي يشكله الانطواء" },
    },
    color: HEME_COLOR,
    Mini: M.HemeMini,
  },
  {
    id: "oxygen",
    name: { en: "Oxygen (O₂)", fr: "Dioxygène (O₂)", ar: "الأكسجين (O₂)" },
    def: {
      en: "One molecule binds to each heme: a hemoglobin carries four.",
      fr: "Une molécule se fixe sur chaque hème : une hémoglobine en transporte quatre.",
      ar: "يتثبت جزيء على كل هيم: يحمل الهيموغلوبين أربعة جزيئات.",
    },
    color: "#ff453a",
    Mini: M.OxygenMini,
  },
  {
    id: "insulin",
    name: { en: "Insulin", fr: "Insuline", ar: "الأنسولين" },
    size: { en: "51 amino acids", fr: "51 acides aminés", ar: "51 حمضا أمينيا" },
    def: {
      en: "A hormone made by the pancreas that lowers the blood sugar: two chains, A (21 amino acids) and B (30), held together by disulfide bridges.",
      fr: "Une hormone du pancréas qui fait baisser la glycémie : deux chaînes, A (21 acides aminés) et B (30), reliées par des ponts disulfure.",
      ar: "هرمون يفرزه البنكرياس يخفض نسبة السكر في الدم: سلسلتان A (21 حمضا أمينيا) و B (30) مرتبطتان بجسور ثنائية الكبريت.",
    },
    now: {
      quaternary: { en: "Its two chains held by three disulfide bridges", fr: "Ses deux chaînes tenues par trois ponts disulfure", ar: "سلسلتاه مرتبطتان بثلاثة جسور ثنائية الكبريت" },
    },
    deeper: "aminoacids",
    color: INS_A,
    Mini: M.InsulinMini,
  },
  {
    id: "insulinA",
    name: { en: "Chain A", fr: "Chaîne A", ar: "السلسلة A" },
    size: { en: "21 amino acids", fr: "21 acides aminés", ar: "21 حمضا أمينيا" },
    def: {
      en: "Insulin's short chain. A bridge inside it joins its 6th and 11th amino acids (two cysteines).",
      fr: "La chaîne courte de l'insuline. Un pont interne relie ses 6e et 11e acides aminés (deux cystéines).",
      ar: "السلسلة القصيرة للأنسولين، يربط جسر داخلي حمضيها الأمينيين 6 و 11 (سيستيينان).",
    },
    color: INS_A,
    Mini: M.InsulinAMini,
  },
  {
    id: "insulinB",
    name: { en: "Chain B", fr: "Chaîne B", ar: "السلسلة B" },
    size: { en: "30 amino acids", fr: "30 acides aminés", ar: "30 حمضا أمينيا" },
    def: {
      en: "Insulin's long chain, joined to chain A by two disulfide bridges (A7–B7 and A20–B19).",
      fr: "La chaîne longue de l'insuline, reliée à la chaîne A par deux ponts disulfure (A7–B7 et A20–B19).",
      ar: "السلسلة الطويلة للأنسولين، ترتبط بالسلسلة A بجسرين ثنائيي الكبريت (A7–B7 و A20–B19).",
    },
    color: INS_B,
    Mini: M.InsulinBMini,
  },
  {
    id: "disulfide",
    name: { en: "Disulfide bridge (S–S)", fr: "Pont disulfure (S–S)", ar: "جسر ثنائي الكبريت (S–S)" },
    def: {
      en: "A strong bond between the sulfur atoms of two cysteines, in the same chain or in two chains: it holds the protein's shape.",
      fr: "Une liaison forte entre les atomes de soufre de deux cystéines, dans une même chaîne ou entre deux chaînes : elle maintient la forme de la protéine.",
      ar: "رابطة قوية بين ذرتي الكبريت لحمضين أمينيين من نوع سيستيين، في نفس السلسلة أو بين سلسلتين: تحافظ على البنية الفراغية للبروتين.",
    },
    color: SS_COLOR,
    Mini: M.DisulfideMini,
  },
  // ── the chain ──
  {
    id: "aminoacid",
    name: { en: "Amino acid", fr: "Acide aminé", ar: "الحمض الأميني" },
    def: {
      en: "The unit of proteins. There are 20 kinds; they differ only by their side chain R. Coloured by class: acidic, basic, neutral.",
      fr: "L'unité des protéines. Il en existe 20 sortes, qui ne diffèrent que par leur chaîne latérale R. Colorés selon leur classe : acide, basique, neutre.",
      ar: "وحدة البروتينات. توجد 20 نوعا لا تختلف إلا في الجذر R. ملونة حسب صنفها: حمضي، قاعدي، متعادل.",
    },
    deeper: "aminoacids",
    color: KIND_COLOR.neutral,
    Mini: M.AminoAcidMini,
  },
  {
    id: "polypeptide",
    name: { en: "Polypeptide chain", fr: "Chaîne polypeptidique", ar: "السلسلة الببتيدية" },
    def: {
      en: "Amino acids joined one after another by peptide bonds. The order of its amino acids, its sequence, is its primary structure, set by the gene.",
      fr: "Des acides aminés reliés les uns aux autres par des liaisons peptidiques. L'ordre de ses acides aminés, sa séquence, est sa structure primaire, fixée par le gène.",
      ar: "أحماض أمينية مرتبطة ببعضها بروابط ببتيدية. تتالي أحماضها الأمينية هو بنيتها الأولية التي تحددها المورثة.",
    },
    now: {
      primary: { en: "Stretched out: its sequence, from –NH₂ to –COOH", fr: "Étirée : sa séquence, de –NH₂ à –COOH", ar: "ممدودة: تتالي أحماضها الأمينية من NH₂– إلى COOH–" },
      secondary: { en: "Parts of it coiling into α helices", fr: "Des parties s'enroulent en hélices α", ar: "أجزاء منها تلتف في حلزونات α" },
      tertiary: { en: "Folding on itself into a ball", fr: "Se replie sur elle-même en une pelote", ar: "تنطوي على نفسها في شكل كروي" },
    },
    deeper: "aminoacids",
    color: LOOP_COLOR,
    Mini: M.ChainMini,
  },
  {
    id: "nterm",
    name: { en: "N-terminal end (–NH₂)", fr: "Extrémité N-terminale (–NH₂)", ar: "النهاية الأمينية (NH₂–)" },
    def: {
      en: "The first amino acid of the chain, whose amine group is free. The chain is read from here.",
      fr: "Le premier acide aminé de la chaîne, dont le groupement amine est libre. La chaîne se lit à partir d'ici.",
      ar: "الحمض الأميني الأول في السلسلة، وظيفته الأمينية حرة. تقرأ السلسلة انطلاقا منه.",
    },
    color: PART_COLOR.amine,
    Mini: M.AmineMini,
  },
  {
    id: "cterm",
    name: { en: "C-terminal end (–COOH)", fr: "Extrémité C-terminale (–COOH)", ar: "النهاية الكربوكسيلية (COOH–)" },
    def: {
      en: "The last amino acid of the chain, whose acid group is free.",
      fr: "Le dernier acide aminé de la chaîne, dont le groupement acide est libre.",
      ar: "الحمض الأميني الأخير في السلسلة، وظيفته الحمضية حرة.",
    },
    color: PART_COLOR.carboxyl,
    Mini: M.CarboxylMini,
  },
  {
    id: "helix",
    name: { en: "α helix", fr: "Hélice α", ar: "الحلزون α" },
    def: {
      en: "A part of the chain coiled like a spring (3.6 amino acids a turn), held by hydrogen bonds between turns: the secondary structure. 75% of hemoglobin's chains are helices.",
      fr: "Une partie de la chaîne enroulée en ressort (3,6 acides aminés par tour), maintenue par des liaisons hydrogène entre les tours : la structure secondaire. 75 % des chaînes de l'hémoglobine sont en hélice.",
      ar: "جزء من السلسلة ملتف كالنابض (3.6 حمض أميني في كل لفة)، تثبته روابط هيدروجينية بين اللفات: البنية الثانوية. 75% من سلاسل الهيموغلوبين حلزونات.",
    },
    color: HELIX_COLOR,
    Mini: M.HelixMini,
  },
  {
    id: "hbond",
    name: { en: "Hydrogen bonds", fr: "Liaisons hydrogène", ar: "الروابط الهيدروجينية" },
    def: {
      en: "Weak bonds between the C=O of one amino acid and the N–H of the one four further on: they hold the helix.",
      fr: "Des liaisons faibles entre le C=O d'un acide aminé et le N–H de celui situé quatre plus loin : elles maintiennent l'hélice.",
      ar: "روابط ضعيفة بين C=O لحمض أميني و N–H للحمض الأميني الرابع بعده: تثبت الحلزون.",
    },
    color: "#f2f2f7",
    Mini: M.HBondMini,
  },
  {
    id: "ionic",
    name: { en: "Ionic bonds", fr: "Liaisons ioniques", ar: "الروابط الشاردية" },
    def: {
      en: "Bonds between an acidic amino acid's side chain (–COO⁻) and a basic one's (–NH₃⁺), far apart in the sequence but brought close by the fold: with other bonds they hold the tertiary structure.",
      fr: "Des liaisons entre la chaîne latérale d'un acide aminé acide (–COO⁻) et celle d'un basique (–NH₃⁺), éloignés dans la séquence mais rapprochés par le repliement : avec d'autres liaisons, elles maintiennent la structure tertiaire.",
      ar: "روابط بين جذر حمض أميني حمضي (–COO⁻) وجذر حمض أميني قاعدي (–NH₃⁺)، متباعدين في التتالي لكن الانطواء يقربهما: تثبت مع روابط أخرى البنية الثالثية.",
    },
    color: IONIC_COLOR,
    Mini: M.IonicMini,
  },
  // ── amino acids ──
  {
    id: "amine",
    name: { en: "Amine group (–NH₂)", fr: "Groupement amine (–NH₂)", ar: "الوظيفة الأمينية (NH₂–)" },
    def: {
      en: "Common to all amino acids, on the α carbon. It is basic: it can take an H⁺ (–NH₃⁺).",
      fr: "Commun à tous les acides aminés, sur le carbone α. Il est basique : il peut capter un H⁺ (–NH₃⁺).",
      ar: "مشتركة بين جميع الأحماض الأمينية، على الكربون α. ذات طابع قاعدي: يمكنها أن تكتسب H⁺ (–NH₃⁺).",
    },
    now: { charge: { en: "Takes an H⁺ when the pH is below the pHi: –NH₃⁺", fr: "Capte un H⁺ quand le pH est inférieur au pHi : –NH₃⁺", ar: "تكتسب H⁺ عندما يكون الـ pH أقل من pHi: –NH₃⁺" } },
    color: PART_COLOR.amine,
    Mini: M.AmineMini,
  },
  {
    id: "carboxyl",
    name: { en: "Acid group (–COOH)", fr: "Groupement carboxyle (–COOH)", ar: "الوظيفة الحمضية (COOH–)" },
    def: {
      en: "Common to all amino acids, on the α carbon. It is acidic: it can give up an H⁺ (–COO⁻).",
      fr: "Commun à tous les acides aminés, sur le carbone α. Il est acide : il peut libérer un H⁺ (–COO⁻).",
      ar: "مشتركة بين جميع الأحماض الأمينية، على الكربون α. ذات طابع حمضي: يمكنها أن تفقد H⁺ (–COO⁻).",
    },
    now: { charge: { en: "Gives up its H⁺ when the pH is above the pHi: –COO⁻", fr: "Libère son H⁺ quand le pH est supérieur au pHi : –COO⁻", ar: "تفقد H⁺ عندما يكون الـ pH أكبر من pHi: –COO⁻" } },
    color: PART_COLOR.carboxyl,
    Mini: M.CarboxylMini,
  },
  {
    id: "calpha",
    name: { en: "α carbon", fr: "Carbone α", ar: "الكربون α" },
    def: {
      en: "The central carbon: it carries the amine group, the acid group, a hydrogen and the side chain R.",
      fr: "Le carbone central : il porte le groupement amine, le groupement acide, un hydrogène et la chaîne latérale R.",
      ar: "الكربون المركزي: يحمل الوظيفة الأمينية والوظيفة الحمضية وذرة هيدروجين والجذر R.",
    },
    color: PART_COLOR.calpha,
    Mini: M.CalphaMini,
  },
  {
    id: "sidechain",
    name: { en: "Side chain (R)", fr: "Chaîne latérale (R)", ar: "الجذر (R)" },
    def: {
      en: "The only part that differs from one amino acid to another. By it, amino acids are acidic (an extra –COOH), basic (an extra –NH₂) or neutral.",
      fr: "La seule partie qui diffère d'un acide aminé à l'autre. Selon elle, les acides aminés sont acides (un –COOH en plus), basiques (un –NH₂ en plus) ou neutres.",
      ar: "الجزء الوحيد الذي يختلف من حمض أميني لآخر. حسبه تكون الأحماض الأمينية حمضية (COOH– إضافية) أو قاعدية (NH₂– إضافية) أو متعادلة.",
    },
    now: {
      classes: { en: "Glycine: H · valine, serine: neutral · glutamic acid: –COOH · lysine: –NH₂", fr: "Glycine : H · valine, sérine : neutres · acide glutamique : –COOH · lysine : –NH₂", ar: "الغليسين: H · الفالين، السيرين: متعادلة · حمض الغلوتاميك: COOH– · الليزين: NH₂–" },
    },
    color: PART_COLOR.sidechain,
    Mini: M.SideChainMini,
  },
  {
    id: "water",
    name: { en: "Water (H₂O)", fr: "Eau (H₂O)", ar: "الماء (H₂O)" },
    def: {
      en: "Given off by each peptide bond: the –OH of one amino acid's acid group and an –H of the next one's amine group (a condensation).",
      fr: "Libérée par chaque liaison peptidique : le –OH du groupement acide d'un acide aminé et un –H du groupement amine du suivant (une condensation).",
      ar: "يتحرر مع كل رابطة ببتيدية: OH– من الوظيفة الحمضية لحمض أميني و H– من الوظيفة الأمينية للحمض الموالي (تكاثف).",
    },
    color: "#ff453a",
    Mini: M.WaterMini,
  },
  {
    id: "peptidebond",
    name: { en: "Peptide bond", fr: "Liaison peptidique", ar: "الرابطة الببتيدية" },
    def: {
      en: "The bond between the C of one amino acid's acid group and the N of the next one's amine group (–CO–NH–), a water molecule given off. Two amino acids: a dipeptide; many: a polypeptide.",
      fr: "La liaison entre le C du groupement acide d'un acide aminé et le N du groupement amine du suivant (–CO–NH–), avec libération d'une molécule d'eau. Deux acides aminés : un dipeptide ; beaucoup : un polypeptide.",
      ar: "الرابطة بين C الوظيفة الحمضية لحمض أميني و N الوظيفة الأمينية للحمض الموالي (–CO–NH–) مع تحرير جزيء ماء. حمضان أمينيان: ثنائي ببتيد؛ عدد كبير: متعدد الببتيد.",
    },
    color: "#ffd60a",
    Mini: M.PeptideBondMini,
  },
  // ── the electrophoresis bench ──
  {
    id: "tank",
    name: { en: "Electrophoresis tank", fr: "Cuve d'électrophorèse", ar: "حوض الهجرة الكهربائية" },
    def: {
      en: "A tank holding the buffer, the gel the samples move in, and the two electrodes at its ends.",
      fr: "Une cuve qui contient le tampon, le gel où migrent les échantillons, et les deux électrodes à ses extrémités.",
      ar: "حوض يحتوي على المحلول المنظم والهلام الذي تهاجر فيه العينات، والمسريين في طرفيه.",
    },
    color: "#9ad0ff",
    Mini: M.BufferMini,
  },
  {
    id: "buffer",
    name: { en: "Buffer solution", fr: "Solution tampon", ar: "المحلول المنظم (الدارئ)" },
    def: {
      en: "A solution that keeps the same pH all through the run: that pH sets the charge of each amino acid, so the way it moves.",
      fr: "Une solution qui garde le même pH pendant toute la migration : ce pH fixe la charge de chaque acide aminé, donc son sens de migration.",
      ar: "محلول يحافظ على نفس قيمة الـ pH طوال الهجرة: هذا الـ pH يحدد شحنة كل حمض أميني وبالتالي اتجاه هجرته.",
    },
    color: BUFFER_COLOR,
    Mini: M.BufferMini,
  },
  {
    id: "gelplate",
    name: { en: "Gel (support)", fr: "Gel (support)", ar: "الهلام (الدعامة)" },
    def: {
      en: "A thin slab soaked in the buffer, in which the amino acids move; the electric field runs along it.",
      fr: "Une fine plaque imbibée de tampon, dans laquelle migrent les acides aminés ; le champ électrique s'exerce le long de celle-ci.",
      ar: "صفيحة رقيقة مشبعة بالمحلول المنظم تهاجر فيها الأحماض الأمينية، ويسري الحقل الكهربائي على طولها.",
    },
    color: GEL_COLOR,
    Mini: M.BufferMini,
  },
  {
    id: "cathode",
    name: { en: "Cathode (−)", fr: "Cathode (−)", ar: "المهبط (−)" },
    def: {
      en: "The negative electrode: the cations (positive charge) move toward it.",
      fr: "L'électrode négative : les cations (charge positive) migrent vers elle.",
      ar: "المسرى السالب: تهاجر نحوه الشوارد الموجبة.",
    },
    color: CATHODE_COLOR,
    Mini: M.CathodeMini,
  },
  {
    id: "anode",
    name: { en: "Anode (+)", fr: "Anode (+)", ar: "المصعد (+)" },
    def: {
      en: "The positive electrode: the anions (negative charge) move toward it.",
      fr: "L'électrode positive : les anions (charge négative) migrent vers elle.",
      ar: "المسرى الموجب: تهاجر نحوه الشوارد السالبة.",
    },
    color: ANODE_COLOR,
    Mini: M.AnodeMini,
  },
  {
    id: "generator",
    name: { en: "Generator", fr: "Générateur", ar: "المولد" },
    def: {
      en: "Gives the direct current that sets up the electric field between the electrodes.",
      fr: "Fournit le courant continu qui crée le champ électrique entre les électrodes.",
      ar: "يزود التيار المستمر الذي ينشئ الحقل الكهربائي بين المسريين.",
    },
    now: { run: { en: "On: the current runs", fr: "En marche : le courant passe", ar: "يعمل: يمر التيار" } },
    color: "#30d158",
    Mini: M.GeneratorMini,
  },
  {
    id: "wells",
    name: { en: "Deposit line (wells)", fr: "Ligne de dépôt (puits)", ar: "خط وضع العينات (الحفر)" },
    def: {
      en: "The samples are put in the middle of the gel, so each one can move either way.",
      fr: "Les échantillons sont déposés au milieu du gel, pour que chacun puisse migrer d'un côté ou de l'autre.",
      ar: "توضع العينات في وسط الهلام حتى يتمكن كل منها من الهجرة في أحد الاتجاهين.",
    },
    color: "#8e8e93",
    Mini: M.WellsMini,
  },
  {
    id: "pipette",
    name: { en: "Micropipette", fr: "Micropipette", ar: "الماصة الدقيقة" },
    def: {
      en: "Puts a drop of each sample in its well.",
      fr: "Dépose une goutte de chaque échantillon dans son puits.",
      ar: "تضع قطرة من كل عينة في حفرتها.",
    },
    color: "#5e5ce6",
    Mini: M.PipetteMini,
  },
  {
    id: "ninhydrin",
    name: { en: "Ninhydrin", fr: "Ninhydrine", ar: "النينهيدرين" },
    def: {
      en: "Amino acids have no colour: sprayed on the gel after the run, ninhydrin colours them violet, showing where each one went.",
      fr: "Les acides aminés sont incolores : pulvérisée sur le gel après la migration, la ninhydrine les colore en violet et montre où chacun est allé.",
      ar: "الأحماض الأمينية عديمة اللون: يرش النينهيدرين على الهلام بعد الهجرة فيلونها بالبنفسجي ويظهر موضع كل منها.",
    },
    color: SPOT_COLOR,
    Mini: M.SprayMini,
  },
  {
    id: "spots",
    name: { en: "Spots (bands)", fr: "Taches (bandes)", ar: "البقع (الأشرطة)" },
    def: {
      en: "Where the amino acids stopped: toward the cathode for a cation, toward the anode for an anion, at the deposit for a dipolar ion (pH = pHi). The greater the charge and the smaller the amino acid, the further.",
      fr: "Là où les acides aminés se sont arrêtés : vers la cathode pour un cation, vers l'anode pour un anion, au dépôt pour un ion dipolaire (pH = pHi). Plus la charge est grande et l'acide aminé petit, plus il va loin.",
      ar: "مواضع توقف الأحماض الأمينية: نحو المهبط للشاردة الموجبة، نحو المصعد للشاردة السالبة، وفي موضع الوضع للشاردة ثنائية القطب (pH = pHi). كلما كانت الشحنة أكبر والحمض الأميني أصغر كانت المسافة أطول.",
    },
    color: SPOT_COLOR,
    Mini: M.SpotsMini,
  },
  // ── denaturation ──
  {
    id: "denatured",
    name: { en: "Denatured protein", fr: "Protéine dénaturée", ar: "بروتين متمسخ" },
    def: {
      en: "Heat (or a strong acid or base) breaks the weak bonds that hold the folded shape: ionic bonds, hydrogen bonds. The chain unfolds and loses its shape, so its work: hemoglobin no longer holds its heme nor carries oxygen. The peptide bonds are not broken: the sequence is still the same.",
      fr: "La chaleur (ou un acide ou une base forte) rompt les liaisons faibles qui maintiennent la forme repliée : liaisons ioniques, liaisons hydrogène. La chaîne se déplie et perd sa forme, donc sa fonction : l'hémoglobine ne retient plus son hème et ne transporte plus le dioxygène. Les liaisons peptidiques ne sont pas rompues : la séquence reste la même.",
      ar: "الحرارة (أو حمض أو قاعدة قوية) تفكك الروابط الضعيفة التي تثبت البنية المنطوية: الروابط الشاردية والروابط الهيدروجينية، فتنبسط السلسلة وتفقد بنيتها الفراغية وبالتالي وظيفتها: لم يعد الهيموغلوبين يحتفظ بالهيم ولا ينقل الأكسجين. لا تتفكك الروابط الببتيدية: يبقى تتالي الأحماض الأمينية نفسه.",
    },
    now: {
      heat: { en: "The bonds of the fold breaking", fr: "Les liaisons du repliement se rompent", ar: "تتفكك روابط الانطواء" },
      lost: { en: "The same sequence, no shape, no work", fr: "La même séquence, plus de forme, plus de fonction", ar: "نفس التتالي، دون بنية فراغية ودون وظيفة" },
    },
    color: LOOP_COLOR,
    Mini: M.DenaturedMini,
  },
  {
    id: "heat",
    name: { en: "Temperature", fr: "Température", ar: "درجة الحرارة" },
    def: {
      en: "From 37 °C (body temperature) up to 70 °C: above about 50 °C most proteins of the body are denatured.",
      fr: "De 37 °C (température du corps) jusqu'à 70 °C : au-delà d'environ 50 °C, la plupart des protéines du corps sont dénaturées.",
      ar: "من 37 °C (درجة حرارة الجسم) إلى 70 °C: فوق حوالي 50 °C تتمسخ معظم بروتينات الجسم.",
    },
    color: "#ff453a",
    Mini: M.HeatMini,
  },
  // ── sickle cell ──
  {
    id: "gene",
    name: { en: "β-globin gene (HBB)", fr: "Gène de la β-globine (HBB)", ar: "مورثة الغلوبين β (HBB)" },
    def: {
      en: "The gene of hemoglobin's β chain (the one of the protein synthesis lesson): its codons 1 to 8, written on the coding strand.",
      fr: "Le gène de la chaîne β de l'hémoglobine (celui de la leçon sur la synthèse des protéines) : ses codons 1 à 8, écrits sur le brin codant.",
      ar: "مورثة السلسلة β للهيموغلوبين (مورثة درس تركيب البروتين): رامزاتها من 1 إلى 8 على السلسلة غير المستنسخة.",
    },
    color: "#ff453a",
    Mini: N2.GeneMini,
  },
  {
    id: "mrna",
    name: { en: "mRNA", fr: "ARNm", ar: "الـ ARNm" },
    def: {
      en: "The copy of the gene read by the ribosomes: a codon of three letters for each amino acid.",
      fr: "La copie du gène lue par les ribosomes : un codon de trois lettres pour chaque acide aminé.",
      ar: "نسخة المورثة التي تقرؤها الريبوزومات: رامزة من ثلاثة أحرف لكل حمض أميني.",
    },
    color: "#e5e5ea",
    Mini: PM.MrnaMini,
  },
  {
    id: "mutation",
    name: { en: "Mutation (substitution)", fr: "Mutation (substitution)", ar: "طفرة (استبدال)" },
    def: {
      en: "One letter of the gene replaced by another: in codon 6, A → T on the coding strand (GAG → GTG). The mRNA reads GUG: valine instead of glutamic acid.",
      fr: "Une lettre du gène remplacée par une autre : dans le codon 6, A → T sur le brin codant (GAG → GTG). L'ARNm porte GUG : valine au lieu d'acide glutamique.",
      ar: "استبدال حرف من المورثة بحرف آخر: في الرامزة 6، A ← T على السلسلة غير المستنسخة (GAG ← GTG). يحمل الـ ARNm الرامزة GUG: فالين بدل حمض الغلوتاميك.",
    },
    color: "#30d158",
    Mini: M.MutationMini,
  },
  {
    id: "glu6",
    name: { en: "Glutamic acid at 6 (HbA)", fr: "Acide glutamique en 6 (HbA)", ar: "حمض الغلوتاميك في الموقع 6 (HbA)" },
    def: {
      en: "In hemoglobin A, the 6th amino acid of each β chain: acidic, charged (–COO⁻), at the surface of the molecule, where it is surrounded by water.",
      fr: "Dans l'hémoglobine A, le 6e acide aminé de chaque chaîne β : acide, chargé (–COO⁻), à la surface de la molécule, au contact de l'eau.",
      ar: "في الهيموغلوبين A، الحمض الأميني السادس في كل سلسلة β: حمضي مشحون (–COO⁻) على سطح الجزيئة في تماس مع الماء.",
    },
    color: "#ff453a",
    Mini: M.GluMini,
  },
  {
    id: "val6",
    name: { en: "Valine at 6 (HbS)", fr: "Valine en 6 (HbS)", ar: "الفالين في الموقع 6 (HbS)" },
    def: {
      en: "In hemoglobin S, valine instead: neutral, without charge, non-polar. A single amino acid changed out of 146.",
      fr: "Dans l'hémoglobine S, une valine à la place : neutre, sans charge, apolaire. Un seul acide aminé changé sur 146.",
      ar: "في الهيموغلوبين S، فالين في مكانه: متعادل، غير مشحون، غير قطبي. تغير حمض أميني واحد من 146.",
    },
    color: "#30d158",
    Mini: M.ValMini,
  },
  {
    id: "hba",
    name: { en: "Hemoglobin A", fr: "Hémoglobine A", ar: "الهيموغلوبين A" },
    def: {
      en: "A healthy person's hemoglobin: without its oxygen, the molecules stay apart.",
      fr: "L'hémoglobine d'une personne saine : sans son dioxygène, les molécules restent séparées.",
      ar: "هيموغلوبين الشخص السليم: دون أكسجين تبقى جزيئاته منفصلة.",
    },
    color: CHAIN_COLORS.a1,
    Mini: M.HemoglobinMini,
  },
  {
    id: "hbs",
    name: { en: "Hemoglobin S", fr: "Hémoglobine S", ar: "الهيموغلوبين S" },
    def: {
      en: "The sick person's hemoglobin: the same, but valine at 6 of each β chain. It carries oxygen; without it, its molecules stick to one another.",
      fr: "L'hémoglobine de la personne malade : la même, mais une valine en 6 de chaque chaîne β. Elle transporte le dioxygène ; sans lui, ses molécules s'accrochent les unes aux autres.",
      ar: "هيموغلوبين الشخص المريض: نفسه لكن مع فالين في الموقع 6 من كل سلسلة β. ينقل الأكسجين، ودونه تلتصق جزيئاته ببعضها.",
    },
    now: { hbs: { en: "Without oxygen: lining up into fibres", fr: "Sans dioxygène : alignées en fibres", ar: "دون أكسجين: تصطف في ألياف" } },
    color: CHAIN_COLORS.b1,
    Mini: M.HbSMini,
  },
  {
    id: "patch",
    name: { en: "Valine patch", fr: "Zone de la valine", ar: "منطقة الفالين" },
    def: {
      en: "The valine at the surface makes a small non-polar patch; it fits into a non-polar pocket of the next molecule, which holds them together.",
      fr: "La valine en surface forme une petite zone apolaire ; elle s'emboîte dans une poche apolaire de la molécule voisine, ce qui les accroche.",
      ar: "الفالين على السطح يشكل منطقة صغيرة غير قطبية تتداخل في جيب غير قطبي للجزيئة المجاورة فتلتصقان.",
    },
    color: PATCH_COLOR,
    Mini: M.PatchMini,
  },
  {
    id: "fibre",
    name: { en: "HbS fibre", fr: "Fibre d'HbS", ar: "ليف الهيموغلوبين S" },
    def: {
      en: "Long stiff fibres of HbS molecules stuck to one another: they bend the red cell into a sickle.",
      fr: "De longues fibres rigides de molécules d'HbS accrochées les unes aux autres : elles déforment l'hématie en faucille.",
      ar: "ألياف طويلة صلبة من جزيئات HbS ملتصقة ببعضها، تشوه الكرية الحمراء إلى شكل منجلي.",
    },
    color: FIBRE_COLOR,
    Mini: M.FibreMini,
  },
  {
    id: "rbc",
    name: { en: "Red blood cell", fr: "Globule rouge (hématie)", ar: "الكرية الحمراء" },
    size: { en: "≈ 7.5 µm", fr: "≈ 7,5 µm", ar: "≈ 7.5 µm" },
    def: {
      en: "A biconcave disc full of hemoglobin, supple: it folds to get through vessels narrower than itself.",
      fr: "Un disque biconcave rempli d'hémoglobine, souple : il se plie pour passer dans des vaisseaux plus étroits que lui.",
      ar: "قرص مقعر الوجهين مملوء بالهيموغلوبين، مرن: ينثني ليمر في أوعية أضيق منه.",
    },
    color: RBC_COLOR,
    Mini: M.RbcMini,
  },
  {
    id: "sicklecell",
    name: { en: "Sickled red cell", fr: "Hématie en faucille", ar: "كرية حمراء منجلية" },
    def: {
      en: "A red cell bent by the HbS fibres: stiff, it can no longer fold; it is also destroyed sooner (anaemia).",
      fr: "Une hématie déformée par les fibres d'HbS : rigide, elle ne peut plus se plier ; elle est aussi détruite plus tôt (anémie).",
      ar: "كرية حمراء شوهتها ألياف HbS: صلبة لا تستطيع الانثناء، كما تتخرب بسرعة (فقر الدم).",
    },
    color: "#b8323a",
    Mini: M.SickleMini,
  },
  {
    id: "capillary",
    name: { en: "Capillary", fr: "Capillaire sanguin", ar: "شعيرة دموية" },
    def: {
      en: "The smallest blood vessels, about as wide as a red cell.",
      fr: "Les plus petits vaisseaux sanguins, à peu près aussi larges qu'une hématie.",
      ar: "أدق الأوعية الدموية، قطرها قريب من قطر الكرية الحمراء.",
    },
    color: VESSEL_COLOR,
    Mini: M.CapillaryMini,
  },
  {
    id: "blockage",
    name: { en: "Blocked vessel", fr: "Vaisseau bouché", ar: "انسداد الوعاء" },
    def: {
      en: "The sickles jam at a narrow place: the blood no longer flows, the tissues behind get no oxygen (pain, damage to organs). One amino acid changed: a different shape, a different behaviour, the illness.",
      fr: "Les faucilles se coincent dans un passage étroit : le sang ne circule plus, les tissus en aval ne reçoivent plus de dioxygène (douleurs, lésions des organes). Un acide aminé changé : une autre forme, un autre comportement, la maladie.",
      ar: "تنحشر الكريات المنجلية في ممر ضيق: يتوقف جريان الدم ولا تتلقى الأنسجة الأكسجين (آلام وأضرار في الأعضاء). تغير حمض أميني واحد: بنية مختلفة، سلوك مختلف، المرض.",
    },
    color: "#b8323a",
    Mini: M.BlockageMini,
  },
  // ── insulin and glucagon ──
  {
    id: "glucagon",
    name: { en: "Glucagon", fr: "Glucagon", ar: "الغلوكاغون" },
    size: { en: "29 amino acids", fr: "29 acides aminés", ar: "29 حمضا أمينيا" },
    def: {
      en: "A hormone of the pancreas (α cells) that raises the blood sugar: one chain of 29 amino acids, mostly an α helix. Another sequence than insulin's, so another shape.",
      fr: "Une hormone du pancréas (cellules α) qui fait augmenter la glycémie : une chaîne de 29 acides aminés, surtout une hélice α. Une autre séquence que l'insuline, donc une autre forme.",
      ar: "هرمون يفرزه البنكرياس (الخلايا α) يرفع نسبة السكر في الدم: سلسلة من 29 حمضا أمينيا، حلزون α في معظمها. تتالٍ مختلف عن الأنسولين، إذن بنية فراغية مختلفة.",
    },
    color: GLUCAGON_COLOR,
    Mini: M.GlucagonMini,
  },
  {
    id: "insulinreceptor",
    name: { en: "Insulin receptor", fr: "Récepteur de l'insuline", ar: "مستقبل الأنسولين" },
    def: {
      en: "A protein of the cell membrane whose shape fits insulin's (complementary shapes): only insulin binds to it.",
      fr: "Une protéine de la membrane de la cellule dont la forme est complémentaire de celle de l'insuline : seule l'insuline s'y fixe.",
      ar: "بروتين غشائي بنيته الفراغية متكاملة مع بنية الأنسولين: لا يتثبت عليه إلا الأنسولين.",
    },
    now: { receptors: { en: "Insulin bound: the cell takes up glucose", fr: "Insuline fixée : la cellule absorbe le glucose", ar: "الأنسولين مثبت: تمتص الخلية الغلوكوز" } },
    color: INS_R_COLOR,
    Mini: M.InsulinReceptorMini,
  },
  {
    id: "glucagonreceptor",
    name: { en: "Glucagon receptor", fr: "Récepteur du glucagon", ar: "مستقبل الغلوكاغون" },
    def: {
      en: "Another protein of the membrane, whose shape fits glucagon's: only glucagon binds to it.",
      fr: "Une autre protéine de la membrane, dont la forme est complémentaire de celle du glucagon : seul le glucagon s'y fixe.",
      ar: "بروتين غشائي آخر بنيته الفراغية متكاملة مع بنية الغلوكاغون: لا يتثبت عليه إلا الغلوكاغون.",
    },
    now: { receptors: { en: "Glucagon bound: the cell releases glucose", fr: "Glucagon fixé : la cellule libère du glucose", ar: "الغلوكاغون مثبت: تحرر الخلية الغلوكوز" } },
    color: GLU_R_COLOR,
    Mini: M.GlucagonReceptorMini,
  },
  {
    id: "livercell",
    name: { en: "Liver cell membrane", fr: "Membrane d'une cellule du foie", ar: "غشاء خلية كبدية" },
    def: {
      en: "The liver cell has both receptors: it answers insulin by storing glucose, glucagon by releasing it.",
      fr: "La cellule du foie porte les deux récepteurs : elle répond à l'insuline en stockant le glucose, au glucagon en le libérant.",
      ar: "تحمل الخلية الكبدية المستقبلين: تستجيب للأنسولين بتخزين الغلوكوز، وللغلوكاغون بتحريره.",
    },
    color: MEMBRANE_COLOR,
    Mini: PM.MembraneMini,
  },
];

export const proteinStructure: Lesson = {
  id: "protein-structure",
  title: { en: "Structure and function of proteins", fr: "Relation entre structure et fonction des protéines", ar: "العلاقة بين بنية ووظيفة البروتين" },
  program: { en: "3AS · Unit 2", fr: "3AS · Unité 2", ar: "3 ثانوي · الوحدة 2" },
  duration: DURATION,
  phases: PHASES,
  root: "proteins",
  levels: {
    proteins: {
      id: "proteins",
      name: { en: "Proteins", fr: "Protéines", ar: "البروتينات" },
      unit: 1e-10,
      camera: { position: [-4, 15, 190], target: [-4, 2, 0], min: 30, max: 420 },
      anchors: { chain: [-27, 14, -7], aminoacids: [12, 0, 0], gel: [0, -20, 0], fibres: [-42, 0, 0], hormones: [12, 0, 0] },
      Scene: ProteinsScene,
    },
    chain: {
      id: "chain",
      name: { en: "The chain", fr: "La chaîne", ar: "السلسلة" },
      parent: "proteins",
      unit: 1e-10,
      camera: { position: [0, 10, 170], target: [0, 0, 0], min: 20, max: 420 },
      anchors: { aminoacids: [0, 0, 0] },
      Scene: ChainScene,
    },
    aminoacids: {
      id: "aminoacids",
      name: { en: "Amino acids", fr: "Acides aminés", ar: "الأحماض الأمينية" },
      parent: "chain",
      unit: 1e-10,
      camera: { position: [0, 2, 46], target: [0, -1.5, 0], min: 6, max: 140 },
      anchors: {},
      Scene: MoleculesScene,
    },
    gel: {
      id: "gel",
      name: { en: "Electrophoresis", fr: "Électrophorèse", ar: "الهجرة الكهربائية" },
      parent: "proteins",
      // a bench drawn as a diagram: no scale bar
      unit: 0,
      camera: { position: [-10, 40, 58], target: [-10, -3, -1], min: 10, max: 140 },
      anchors: {},
      Scene: GelScene,
    },
    mutation: {
      id: "mutation",
      name: { en: "The mutation", fr: "La mutation", ar: "الطفرة" },
      parent: "chain",
      // a diagram: no scale bar
      unit: 0,
      camera: { position: [-2, 1, 84], target: [-2, -0.5, 0], min: 20, max: 200 },
      anchors: {},
      Scene: MutationScene,
    },
    fibres: {
      id: "fibres",
      name: { en: "HbA and HbS", fr: "HbA et HbS", ar: "HbA و HbS" },
      parent: "proteins",
      unit: 1e-9,
      camera: { position: [0, 6, 92], target: [0, 1, 0], min: 15, max: 220 },
      anchors: {},
      Scene: FibresScene,
    },
    blood: {
      id: "blood",
      name: { en: "Blood vessels", fr: "Vaisseaux sanguins", ar: "الأوعية الدموية" },
      parent: "fibres",
      unit: 1e-6,
      camera: { position: [0, 4, 80], target: [0, 0, 0], min: 12, max: 200 },
      anchors: {},
      Scene: BloodScene,
    },
    hormones: {
      id: "hormones",
      name: { en: "Insulin and glucagon", fr: "Insuline et glucagon", ar: "الأنسولين والغلوكاغون" },
      parent: "proteins",
      unit: 1e-10,
      camera: { position: [-18, 4, 128], target: [-18, -4, 0], min: 15, max: 260 },
      anchors: {},
      Scene: HormonesScene,
    },
  },
  elements: Object.fromEntries(els.map((e) => [e.id, e])),
  panels: [
    { id: "ph", name: PH_TITLE, icon: "ph", levels: ["aminoacids"], Panel: PhPanel, from: T_CHARGE, table: phOut },
    { id: "gel", name: GEL_TITLE, icon: "bench", levels: ["gel"], Panel: GelPanel, from: T_GEL, table: gelOut },
    { id: "hormones", name: HORMONES_TITLE, icon: "chart", levels: ["hormones"], Panel: HormonesPanel, from: start("hormones"), table: hormonesOut },
  ],
  experiments: [
    { id: "charge", name: { en: "An amino acid at different pH", fr: "Un acide aminé à différents pH", ar: "حمض أميني في أوساط مختلفة الـ pH" }, phase: "charge", level: "aminoacids" },
    { id: "electrophoresis", name: { en: "Electrophoresis of amino acids", fr: "Électrophorèse d'acides aminés", ar: "الهجرة الكهربائية للأحماض الأمينية" }, phase: "electrophoresis", level: "gel" },
    { id: "denature", name: { en: "Denaturation by heat", fr: "Dénaturation par la chaleur", ar: "التمسخ بالحرارة" }, phase: "heat", level: "chain" },
    { id: "hbgel", name: { en: "Electrophoresis of HbA and HbS", fr: "Électrophorèse de HbA et HbS", ar: "الهجرة الكهربائية لـ HbA و HbS" }, phase: "hbgel", level: "gel" },
  ],
  phaseLevel: PHASE_LEVEL,
};
