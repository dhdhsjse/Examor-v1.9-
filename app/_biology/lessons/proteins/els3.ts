// Elements of the translation levels (Polysome, Ribosome, tRNA). Words follow the 3AS course sheets: تحت الوحدة الصغرى
// والكبرى, الموقع P / A, الـARNt الناقل, الرامزة المضادة, رامزة البدء / التوقف, الرابطة الببتيدية, السلسلة الببتيدية…

import type { ElementDef } from "../../core/lesson";
import { C } from "../../view3d/materials";
import { AminoAcidMini } from "./minis";
import * as M from "./minis3";
import { RIBO_COLORS } from "./ribosome";
import { TRNA_COLOR } from "./trnaDraw";

export const TRL_ELEMENTS: ElementDef[] = [
  {
    id: "small",
    name: { en: "Small subunit", fr: "Petite sous-unité", ar: "تحت الوحدة الصغرى" },
    def: {
      en: "The lower part of the ribosome. The mRNA binds to its own site on it.",
      fr: "La partie inférieure du ribosome. L'ARNm se fixe sur son site propre.",
      ar: "الجزء السفلي من الريبوزوم، يرتبط الـARNm على الموقع الخاص به عليها.",
    },
    now: {
      init: {
        en: "Binds the mRNA at its start",
        fr: "Se fixe sur l'ARNm à son début",
        ar: "يرتبط بها الـARNm في بدايته",
      },
      term: { en: "Comes apart from the large subunit", fr: "Se sépare de la grande sous-unité", ar: "تنفصل عن تحت الوحدة الكبرى" },
    },
    color: RIBO_COLORS.small,
    Mini: M.SmallSubunitMini,
  },
  {
    id: "large",
    name: { en: "Large subunit", fr: "Grande sous-unité", ar: "تحت الوحدة الكبرى" },
    def: {
      en: "The upper part of the ribosome. It holds the two sites of the tRNAs, P and A, and a tunnel through which the peptide chain leaves.",
      fr: "La partie supérieure du ribosome. Elle porte les deux sites des ARNt, P et A, et un tunnel par lequel sort la chaîne peptidique.",
      ar: "الجزء العلوي من الريبوزوم، يحتوي على موقعين للـARNt: الموقع P والموقع A، ونفق لخروج السلسلة الببتيدية.",
    },
    now: {
      init: {
        en: "Joins the small subunit: the Met-tRNA is in the P site",
        fr: "Rejoint la petite sous-unité : l'ARNt-Met est dans le site P",
        ar: "تلتحق بتحت الوحدة الصغرى، فيكون المعقد ARNt-ميثيونين في الموقع P",
      },
    },
    color: RIBO_COLORS.large,
    Mini: M.LargeSubunitMini,
  },
  {
    id: "psite",
    name: { en: "P site", fr: "Site P", ar: "الموقع P" },
    def: {
      en: "The peptide site: the tRNA holding the growing peptide chain sits here.",
      fr: "Le site peptidique : l'ARNt qui porte la chaîne peptidique en cours s'y trouve.",
      ar: "الموقع الخاص بالببتيد: يوجد فيه الـARNt الحامل للسلسلة الببتيدية المتشكلة.",
    },
    color: "#fff3c4",
    Mini: M.SitesMini,
  },
  {
    id: "asite",
    name: { en: "A site", fr: "Site A", ar: "الموقع A" },
    def: {
      en: "The amino-acid site: the tRNA bringing the next amino acid comes in here, facing the codon to read.",
      fr: "Le site de l'acide aminé : l'ARNt qui apporte l'acide aminé suivant s'y place, face au codon à lire.",
      ar: "الموقع الخاص بالحمض الأميني: يتموضع فيه الـARNt الحامل للحمض الأميني الموالي مقابل الرامزة المقروءة.",
    },
    now: {
      term: {
        en: "A stop codon is here: no tRNA comes",
        fr: "Un codon stop s'y trouve : aucun ARNt ne vient",
        ar: "توجد فيه رامزة توقف: لا يأتي أي ARNt",
      },
    },
    color: "#fff3c4",
    Mini: M.SitesMini,
  },
  {
    id: "trna",
    name: { en: "Transfer RNA (tRNA)", fr: "ARN de transfert (ARNt)", ar: "الحمض الريبي النووي الناقل (ARNt)" },
    size: { en: "≈ 76 nucleotides (≈ 7 nm)", fr: "≈ 76 nucléotides (≈ 7 nm)", ar: "≈ 76 نيكليوتيد (≈ 7 nm)" },
    def: {
      en: "Binds, carries and brings the right amino acid from the cytoplasm to the ribosome. A single strand folded into an L, with two sites: the amino-acid attachment site and the anticodon.",
      fr: "Fixe, transporte et apporte l'acide aminé qui convient du cytoplasme au ribosome. Un seul brin replié en L, avec deux sites : le site de fixation de l'acide aminé et l'anticodon.",
      ar: "متخصص في تثبيت ونقل وتقديم الأحماض الأمينية الموافقة من الهيولى إلى الريبوزومات. يتكون من سلسلة واحدة تلتف لتأخذ شكل حرف L مقلوب، يتضمن موقعين: موقع ارتباط الحمض الأميني وموقع الرامزة المضادة.",
    },
    now: {
      init: {
        en: "The Met-tRNA pairs with the start codon AUG",
        fr: "L'ARNt-Met s'apparie au codon d'initiation AUG",
        ar: "يتثبت المعقد ARNt-ميثيونين على رامزة البدء AUG",
      },
      elong: {
        en: "Each one brings the amino acid its codon asks for",
        fr: "Chacun apporte l'acide aminé que demande son codon",
        ar: "يقدم كل منها الحمض الأميني الذي تحدده الرامزة",
      },
    },
    deeper: { ribosome: "trna" },
    color: TRNA_COLOR,
    Mini: M.TrnaMini,
  },
  {
    id: "anticodon",
    name: { en: "Anticodon", fr: "Anticodon", ar: "الرامزة المضادة" },
    def: {
      en: "Three bases of the tRNA complementary to a codon of the mRNA: they pair with it, so the tRNA brings the amino acid that codon stands for.",
      fr: "Trois bases de l'ARNt complémentaires d'un codon de l'ARNm : elles s'y apparient, l'ARNt apporte donc l'acide aminé de ce codon.",
      ar: "ثلاث قواعد في الـARNt مكملة لرامزة الـARNm، تتكامل معها فيقدم الـARNt الحمض الأميني الموافق لهذه الرامزة.",
    },
    deeper: { ribosome: "trna" },
    color: "#e5e5ea",
    Mini: M.AnticodonMini,
  },
  {
    id: "aasite",
    name: { en: "Amino-acid attachment site", fr: "Site de fixation de l'acide aminé", ar: "موقع تثبيت الحمض الأميني" },
    def: {
      en: "The tRNA's 3′ end (…CCA): its amino acid is attached here.",
      fr: "L'extrémité 3′ de l'ARNt (…CCA) : son acide aminé y est fixé.",
      ar: "النهاية 3′ للـARNt (…CCA)، يرتبط بها الحمض الأميني.",
    },
    color: "#ffd60a",
    Mini: M.AaSiteMini,
  },
  {
    id: "aminoacid",
    name: { en: "Amino acid", fr: "Acide aminé", ar: "حمض أميني" },
    size: { en: "≈ 1 nm", fr: "≈ 1 nm", ar: "≈ 1 nm" },
    def: {
      en: "The building unit of proteins (20 kinds). Each one is brought by its own tRNAs; the codons set their order.",
      fr: "L'unité des protéines (20 sortes). Chacun est apporté par ses propres ARNt ; les codons fixent leur ordre.",
      ar: "الوحدة البنائية للبروتين (20 نوعا)، يقدم كلا منها ARNt خاص به، وتحدد الرامزات ترتيبها.",
    },
    color: C.aa,
    Mini: AminoAcidMini,
  },
  {
    id: "chain",
    name: { en: "Peptide chain", fr: "Chaîne peptidique", ar: "السلسلة الببتيدية" },
    def: {
      en: "Amino acids joined by peptide bonds, in the order the codons of the mRNA impose. It leaves the ribosome by the tunnel of the large subunit.",
      fr: "Des acides aminés liés par des liaisons peptidiques, dans l'ordre qu'imposent les codons de l'ARNm. Elle sort du ribosome par le tunnel de la grande sous-unité.",
      ar: "أحماض أمينية مرتبطة بروابط ببتيدية، بترتيب يفرضه تتالي رامزات الـARNm، تخرج من الريبوزوم عبر نفق تحت الوحدة الكبرى.",
    },
    now: {
      elong: { en: "Lengthening by one amino acid per codon", fr: "S'allonge d'un acide aminé par codon", ar: "تستطيل بحمض أميني عند كل رامزة" },
      term: {
        en: "Set free; its first methionine is taken off",
        fr: "Libérée ; sa première méthionine est retirée",
        ar: "تتحرر وتُنزع منها الميثيونين",
      },
      fold: { en: "Folding into its 3D shape", fr: "Se replie dans sa forme 3D", ar: "تكتسب بنيتها الفراغية" },
    },
    color: "#30d158",
    Mini: M.ChainMini,
  },
  {
    id: "peptidebond",
    name: { en: "Peptide bond", fr: "Liaison peptidique", ar: "الرابطة الببتيدية" },
    def: {
      en: "The bond joining two amino acids. It forms between the amino acid of the tRNA in the A site and the chain held in the P site.",
      fr: "La liaison entre deux acides aminés. Elle se forme entre l'acide aminé de l'ARNt du site A et la chaîne tenue dans le site P.",
      ar: "الرابطة بين حمضين أمينيين، تنشأ بين الحمض الأميني للـARNt في الموقع A والسلسلة المثبتة في الموقع P.",
    },
    color: "#ffd60a",
    Mini: M.PeptideBondMini,
  },
  {
    id: "startcodon",
    name: { en: "Start codon (AUG)", fr: "Codon d'initiation (AUG)", ar: "رامزة البدء (AUG)" },
    def: {
      en: "Translation starts here: it codes for methionine, so every chain starts with Met.",
      fr: "La traduction commence ici : il code la méthionine, toute chaîne commence donc par Met.",
      ar: "تبدأ عندها الترجمة، وهي توافق الميثيونين لذلك تبدأ كل سلسلة بالميثيونين.",
    },
    color: RIBO_COLORS.start,
    Mini: M.StartCodonMini,
  },
  {
    id: "stopcodon",
    name: { en: "Stop codon (UAA)", fr: "Codon stop (UAA)", ar: "رامزة التوقف (UAA)" },
    def: {
      en: "One of the three stop codons (UAA, UAG, UGA): no tRNA matches it, so translation stops and the chain is set free.",
      fr: "Un des trois codons stop (UAA, UAG, UGA) : aucun ARNt ne lui correspond, la traduction s'arrête et la chaîne est libérée.",
      ar: "إحدى رامزات التوقف الثلاث (UAA، UAG، UGA)، لا يوافقها أي ARNt فتتوقف الترجمة وتتحرر السلسلة.",
    },
    color: RIBO_COLORS.stop,
    Mini: M.StopCodonMini,
  },
];
