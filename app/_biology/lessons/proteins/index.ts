// Lesson: protein synthesis (3AS sciences expérimentales, domain I "Functional specialisation of proteins", unit 1).
// Words follow the Algerian program: الاستنساخ, الترجمة, ARNm, الريبوزوم, متعدد الريبوزوم…

import type { ElementDef, Lesson } from "../../core/lesson";
import { C } from "../../view3d/materials";
import { BubbleScene } from "./bubble";
import { CellScene, NUCLEUS, STRAND_SITES } from "./cell";
import { TRL_ELEMENTS } from "./els3";
import { POLY_ANCHOR, PolysomeScene } from "./polysome";
import { RibosomeScene } from "./ribosome";
import { TrnaScene } from "./trnaLevel";
import { TX_ELEMENTS } from "./els2";
import { GeneScene } from "./gene";
import * as M from "./minis";
import { NucleusScene, SITES } from "./nucleus";
import { NucleotideScene } from "./nucleotides";
import { DURATION, PHASES } from "./timing";
import { CODONS, codonNumber, readingAt } from "./trl";

const els: ElementDef[] = [
  {
    id: "membrane",
    name: { en: "Plasma membrane", fr: "Membrane plasmique", ar: "الغشاء الهيولي" },
    size: { en: "≈ 7.5 nm thick", fr: "≈ 7,5 nm d'épaisseur", ar: "سمكه ≈ 7.5 nm" },
    def: {
      en: "The cell's boundary: two layers of phospholipids with proteins in them. It controls what enters and leaves the cell.",
      fr: "La limite de la cellule : une double couche de phospholipides où sont insérées des protéines. Elle contrôle les échanges.",
      ar: "حدود الخلية: طبقتان من الفوسفوليبيدات تتخللهما بروتينات، يراقب ما يدخل الخلية وما يخرج منها.",
    },
    now: {
      tx: {
        en: "Letting the labelled amino acids in",
        fr: "Laisse entrer les acides aminés marqués",
        ar: "يسمح بدخول الأحماض الأمينية الموسومة",
      },
    },
    color: C.membrane,
    Mini: M.MembraneMini,
  },
  {
    id: "cytoplasm",
    name: { en: "Cytoplasm (hyaloplasm)", fr: "Cytoplasme (hyaloplasme)", ar: "الهيولى" },
    def: {
      en: "The inside of the cell around the nucleus. Proteins are made here, on the ribosomes.",
      fr: "L'intérieur de la cellule autour du noyau. C'est là que les protéines sont fabriquées, sur les ribosomes.",
      ar: "داخل الخلية حول النواة، فيها يتم تركيب البروتين على مستوى الريبوزومات.",
    },
    now: {
      elong: {
        en: "The labelled amino acids gather here, on the polysomes",
        fr: "Les acides aminés marqués s'y accumulent, sur les polysomes",
        ar: "تتجمع فيها الأحماض الأمينية الموسومة على مستوى متعدد الريبوزوم",
      },
    },
    color: C.membrane,
    Mini: M.CytoplasmMini,
  },
  {
    id: "nucleus",
    name: { en: "Nucleus", fr: "Noyau", ar: "النواة" },
    size: { en: "≈ 6 µm", fr: "≈ 6 µm", ar: "≈ 6 µm" },
    def: {
      en: "Holds the DNA, the genetic information. Genes are transcribed into mRNA here.",
      fr: "Contient l'ADN, l'information génétique. Les gènes y sont transcrits en ARNm.",
      ar: "تحتوي على الـADN الحامل للمعلومة الوراثية، وفيها يتم استنساخ المورثات إلى ARNm.",
    },
    now: {
      tx: { en: "Transcribing a gene into mRNA", fr: "Transcrit un gène en ARNm", ar: "تستنسخ مورثة إلى ARNm" },
      exit: {
        en: "The mRNA leaves through the nuclear pores",
        fr: "L'ARNm sort par les pores nucléaires",
        ar: "يخرج الـARNm عبر الثقوب النووية",
      },
    },
    deeper: "nucleus",
    color: C.nucleus,
    Mini: M.NucleusMini,
  },
  {
    id: "rer",
    name: { en: "Rough endoplasmic reticulum", fr: "Réticulum endoplasmique granuleux", ar: "الشبكة الهيولية الداخلية المحببة" },
    def: {
      en: "Flattened sacs covered with ribosomes, joined to the nuclear envelope. Proteins made on it go on to the Golgi apparatus.",
      fr: "Saccules aplatis couverts de ribosomes, reliés à l'enveloppe nucléaire. Les protéines qui y sont faites passent ensuite à l'appareil de Golgi.",
      ar: "أكياس مسطحة تحمل ريبوزومات، متصلة بالغلاف النووي، تنتقل البروتينات المركبة عليها إلى جهاز غولجي.",
    },
    color: C.rer,
    Mini: M.RerMini,
  },
  {
    id: "ribosome",
    name: { en: "Ribosome", fr: "Ribosome", ar: "الريبوزوم" },
    size: { en: "≈ 25 nm", fr: "≈ 25 nm", ar: "≈ 25 nm" },
    def: {
      en: "Two subunits, a small one and a large one, that read the mRNA and link amino acids into a peptide chain.",
      fr: "Deux sous-unités, une petite et une grande, qui lisent l'ARNm et assemblent les acides aminés en chaîne peptidique.",
      ar: "يتكون من تحت وحدتين صغرى وكبرى، يقرأ الـARNm ويربط الأحماض الأمينية في سلسلة ببتيدية.",
    },
    deeper: "ribosome",
    color: C.ribosome,
    Mini: M.RibosomeMini,
  },
  {
    id: "polysome",
    name: { en: "Polysome", fr: "Polysome", ar: "متعدد الريبوزوم" },
    def: {
      en: "Several ribosomes reading the same mRNA at the same time: much protein in a short time.",
      fr: "Plusieurs ribosomes lisent le même ARNm en même temps : beaucoup de protéines en peu de temps.",
      ar: "عدة ريبوزومات تقرأ نفس الـARNm في آن واحد، مما يسمح بتركيب كمية كبيرة من البروتين في مدة قصيرة.",
    },
    now: {
      init: {
        en: "Ribosomes take their place at the start codon",
        fr: "Les ribosomes se placent sur le codon d'initiation",
        ar: "تتثبت الريبوزومات على رامزة البدء",
      },
      elong: {
        en: "Each ribosome lengthens its own peptide chain",
        fr: "Chaque ribosome allonge sa propre chaîne peptidique",
        ar: "يطيل كل ريبوزوم سلسلته الببتيدية",
      },
      term: {
        en: "The ribosomes reach the stop codon and let go",
        fr: "Les ribosomes atteignent le codon stop et se détachent",
        ar: "تصل الريبوزومات إلى رامزة التوقف وتنفصل",
      },
    },
    deeper: "polysome",
    color: C.ribosome,
    Mini: M.PolysomeMini,
  },
  {
    id: "mrna",
    name: { en: "Messenger RNA (mRNA)", fr: "ARN messager (ARNm)", ar: "الحمض الريبي النووي الرسول (ARNm)" },
    def: {
      en: "A single strand copied from a gene. It carries the genetic information from the nucleus to the ribosomes.",
      fr: "Un simple brin copié sur un gène. Il porte l'information génétique du noyau aux ribosomes.",
      ar: "خيط مفرد منسوخ عن مورثة، ينقل المعلومة الوراثية من النواة إلى الريبوزومات في الهيولى.",
    },
    now: {
      tx: { en: "Being made by transcription", fr: "En cours de synthèse (transcription)", ar: "في طور التركيب (الاستنساخ)" },
      exit: { en: "Leaving the nucleus through a pore", fr: "Quitte le noyau par un pore", ar: "يغادر النواة عبر ثقب نووي" },
      init: { en: "Ribosomes attach at its start", fr: "Les ribosomes s'y fixent au début", ar: "تتثبت عليه الريبوزومات في بدايته" },
      elong: {
        en: "Read codon by codon by several ribosomes",
        fr: "Lu codon par codon par plusieurs ribosomes",
        ar: "يُقرأ رامزة برامزة من طرف عدة ريبوزومات",
      },
    },
    color: C.mrna,
    Mini: M.MrnaMini,
  },
  {
    id: "mito",
    name: { en: "Mitochondrion", fr: "Mitochondrie", ar: "الميتوكوندري" },
    size: { en: "1–2 µm long", fr: "1 à 2 µm de long", ar: "طولها 1–2 µm" },
    def: {
      en: "Makes ATP, the energy the cell uses, including the energy that activates amino acids.",
      fr: "Produit l'ATP, l'énergie utilisée par la cellule, notamment pour activer les acides aminés.",
      ar: "تنتج الـATP، الطاقة التي تستعملها الخلية، ومنها طاقة تنشيط الأحماض الأمينية.",
    },
    color: C.mito,
    Mini: M.MitoMini,
  },
  {
    id: "golgi",
    name: { en: "Golgi apparatus", fr: "Appareil de Golgi", ar: "جهاز غولجي" },
    def: {
      en: "Stacked sacs that finish proteins and pack them into vesicles.",
      fr: "Saccules empilés qui achèvent les protéines et les emballent dans des vésicules.",
      ar: "أكياس متراصة تكمل نضج البروتينات وتغلفها في حويصلات.",
    },
    color: C.golgi,
    Mini: M.GolgiMini,
  },
  {
    id: "aa",
    name: { en: "Labelled amino acids", fr: "Acides aminés marqués", ar: "أحماض أمينية موسومة" },
    size: { en: "≈ 1 nm", fr: "≈ 1 nm", ar: "≈ 1 nm" },
    def: {
      en: "Radioactive amino acids given to the cell. Where they gather shows where proteins are made (autoradiography).",
      fr: "Acides aminés radioactifs fournis à la cellule. Leur accumulation montre où les protéines sont fabriquées (autoradiographie).",
      ar: "أحماض أمينية مشعة تقدم للخلية، يبين مكان تجمعها مقر تركيب البروتين (التصوير الإشعاعي الذاتي).",
    },
    now: {
      tx: {
        en: "Entering the cell and spreading in the cytoplasm",
        fr: "Entrent dans la cellule et se répartissent dans le cytoplasme",
        ar: "تدخل الخلية وتنتشر في الهيولى",
      },
      elong: {
        en: "Gathering on the polysomes: being built into proteins",
        fr: "S'accumulent sur les polysomes : elles entrent dans les protéines",
        ar: "تتجمع على مستوى متعدد الريبوزوم: تدخل في تركيب البروتين",
      },
      fold: { en: "Now part of the new proteins", fr: "Font maintenant partie des protéines", ar: "أصبحت جزءا من البروتينات الجديدة" },
    },
    color: C.aa,
    Mini: M.AminoAcidMini,
  },
  {
    id: "protein",
    name: { en: "Protein", fr: "Protéine", ar: "البروتين" },
    size: { en: "≈ 5–10 nm", fr: "≈ 5 à 10 nm", ar: "≈ 5–10 nm" },
    def: {
      en: "A chain of amino acids in the order set by the gene, folded into its own 3D shape, which gives it its function.",
      fr: "Une chaîne d'acides aminés dans l'ordre fixé par le gène, repliée dans sa forme 3D propre, qui lui donne sa fonction.",
      ar: "سلسلة من الأحماض الأمينية بترتيب تحدده المورثة، تكتسب بنية فراغية ثلاثية الأبعاد تحدد وظيفتها.",
    },
    now: {
      term: { en: "The chain is set free", fr: "La chaîne est libérée", ar: "تتحرر السلسلة الببتيدية" },
      fold: {
        en: "Folding into its 3D structure",
        fr: "Se replie dans sa structure 3D",
        ar: "تكتسب بنيتها الفراغية ثلاثية الأبعاد",
      },
    },
    color: C.protein,
    Mini: M.ProteinMini,
  },
  {
    id: "envelope",
    name: { en: "Nuclear envelope", fr: "Enveloppe nucléaire", ar: "الغلاف النووي" },
    def: {
      en: "Two membranes around the nucleus, crossed by pores. The outer one carries on into the rough reticulum.",
      fr: "Deux membranes autour du noyau, percées de pores. L'externe se prolonge par le réticulum granuleux.",
      ar: "غشاءان يحيطان بالنواة تتخللهما ثقوب، يتصل الغشاء الخارجي بالشبكة الهيولية الداخلية المحببة.",
    },
    color: C.nucleus,
    Mini: M.EnvelopeMini,
  },
  {
    id: "pore",
    name: { en: "Nuclear pore", fr: "Pore nucléaire", ar: "الثقب النووي" },
    size: { en: "≈ 120 nm", fr: "≈ 120 nm", ar: "≈ 120 nm" },
    def: {
      en: "A protein channel through the envelope. The mRNA leaves the nucleus through it.",
      fr: "Un canal protéique à travers l'enveloppe. L'ARNm quitte le noyau par là.",
      ar: "قناة بروتينية تعبر الغلاف النووي، يخرج عبرها الـARNm من النواة إلى الهيولى.",
    },
    now: {
      exit: { en: "mRNA passing through", fr: "L'ARNm le traverse", ar: "يعبره الـARNm" },
    },
    color: C.pore,
    Mini: M.PoreMini,
  },
  {
    id: "chromatin",
    name: { en: "Chromatin", fr: "Chromatine", ar: "الصبغين" },
    def: {
      en: "DNA wound on proteins. Between divisions it is loose, so genes can be transcribed.",
      fr: "L'ADN enroulé autour de protéines. Entre les divisions il est décondensé, ce qui permet la transcription des gènes.",
      ar: "الـADN ملتف حول بروتينات، يكون غير مكثف خارج فترات الانقسام مما يسمح باستنساخ المورثات.",
    },
    color: C.chromatin,
    Mini: M.ChromatinMini,
  },
  {
    id: "nucleolus",
    name: { en: "Nucleolus", fr: "Nucléole", ar: "النُّوَيّة" },
    size: { en: "1–2 µm", fr: "1 à 2 µm", ar: "1–2 µm" },
    def: {
      en: "A dense region of the nucleus where the ribosome subunits are made.",
      fr: "Une région dense du noyau où sont fabriquées les sous-unités des ribosomes.",
      ar: "منطقة كثيفة من النواة يتم فيها تركيب تحت وحدات الريبوزومات.",
    },
    color: C.nucleolus,
    Mini: M.NucleolusMini,
  },
  {
    id: "nucleoplasm",
    name: { en: "Nucleoplasm", fr: "Nucléoplasme", ar: "العصارة النووية" },
    def: {
      en: "The liquid filling the nucleus. It holds the ribonucleotides (A, U, G, C) used in transcription.",
      fr: "Le liquide qui remplit le noyau. Il contient les ribonucléotides (A, U, G, C) utilisés lors de la transcription.",
      ar: "السائل الذي يملأ النواة، يحتوي على النيكليوتيدات الريبية (A، U، G، C) المستعملة في الاستنساخ.",
    },
    color: C.nucleus,
    Mini: M.NucleoplasmMini,
  },
  {
    id: "tsite",
    name: { en: "Gene being transcribed", fr: "Gène en cours de transcription", ar: "مورثة في حالة استنساخ" },
    def: {
      en: "Here RNA polymerase opens the DNA and builds the mRNA from one of its strands, the template strand.",
      fr: "Ici l'ARN polymérase ouvre l'ADN et construit l'ARNm à partir d'un seul de ses brins, le brin transcrit.",
      ar: "هنا يفتح إنزيم ARN بوليميراز جزيئة الـADN ويركب الـARNm انطلاقا من إحدى سلسلتيه: السلسلة الناسخة.",
    },
    now: {
      tx: { en: "RNA polymerase is copying the gene", fr: "L'ARN polymérase copie le gène", ar: "إنزيم ARN بوليميراز ينسخ المورثة" },
    },
    deeper: "gene",
    color: C.mrna,
    Mini: M.TranscriptionMini,
  },
];

export const proteinSynthesis: Lesson = {
  id: "protein-synthesis",
  title: { en: "Protein synthesis", fr: "Synthèse des protéines", ar: "تركيب البروتين" },
  program: { en: "3AS · Unit 1", fr: "3AS · Unité 1", ar: "3 ثانوي · الوحدة 1" },
  duration: DURATION,
  phases: PHASES,
  root: "cell",
  levels: {
    cell: {
      id: "cell",
      name: { en: "Cell", fr: "Cellule", ar: "الخلية" },
      unit: 1e-6,
      camera: { position: [11, 8, 33], target: [0, 0, 0], min: 2.5, max: 80 },
      anchors: { nucleus: NUCLEUS, polysome: STRAND_SITES[0] },
      Scene: CellScene,
    },
    nucleus: {
      id: "nucleus",
      name: { en: "Nucleus", fr: "Noyau", ar: "النواة" },
      parent: "cell",
      unit: 0.3e-6,
      camera: { position: [18, 12, 52], target: [0, 0, 0], min: 3, max: 110 },
      anchors: { gene: SITES[0] },
      Scene: NucleusScene,
    },
    gene: {
      id: "gene",
      name: { en: "Gene", fr: "Gène", ar: "المورثة" },
      parent: "nucleus",
      unit: 13.6e-9,
      camera: { position: [20, 14, 84], target: [20, 0, 0], min: 6, max: 180 },
      anchors: { transcription: [4, 0, 0] },
      Scene: GeneScene,
    },
    transcription: {
      id: "transcription",
      name: { en: "Transcription", fr: "Transcription", ar: "الاستنساخ" },
      parent: "gene",
      unit: 0.34e-9,
      camera: { position: [22, 16, 92], target: [22, 0, 0], min: 6, max: 200 },
      anchors: { nucleotides: [20, 0, 0] },
      Scene: BubbleScene,
    },
    nucleotides: {
      id: "nucleotides",
      name: { en: "Nucleotides", fr: "Nucléotides", ar: "النيكليوتيدات" },
      parent: "transcription",
      unit: 1e-10,
      camera: { position: [4, 16, 84], target: [-2, 9, 0], min: 8, max: 160 },
      anchors: {},
      Scene: NucleotideScene,
    },
    polysome: {
      id: "polysome",
      name: { en: "Polysome", fr: "Polysome", ar: "متعدد الريبوزوم" },
      parent: "cell",
      unit: 3.4e-9,
      camera: { position: [28, 14, 72], target: [27, 3, 0], min: 8, max: 180 },
      anchors: { ribosome: POLY_ANCHOR },
      Scene: PolysomeScene,
    },
    ribosome: {
      id: "ribosome",
      name: { en: "Ribosome", fr: "Ribosome", ar: "الريبوزوم" },
      parent: "polysome",
      unit: 0.34e-9,
      camera: { position: [34, 16, 72], target: [-4, 9, -5], min: 10, max: 220 },
      anchors: { trna: [0, 8, -4] },
      Scene: RibosomeScene,
    },
    trna: {
      id: "trna",
      name: { en: "tRNA", fr: "ARNt", ar: "ARNt" },
      parent: "ribosome",
      unit: 0.55e-9,
      camera: { position: [4, 1, 72], target: [0, 0.5, 0], min: 8, max: 150 },
      anchors: {},
      Scene: TrnaScene,
    },
  },
  elements: Object.fromEntries([...els, ...TX_ELEMENTS, ...TRL_ELEMENTS].map((e) => [e.id, e])),
  // amino-acid activation, its own lesson: offered at the end of this one
  next: { lesson: "aa-activation" },
  // the code table window where codons are read, and the lesson about the code
  code: {
    levels: ["polysome", "ribosome", "trna"],
    reading: (t) => {
      const c = readingAt(t);
      return c === null ? null : { codon: CODONS[c], n: codonNumber(c) };
    },
    lesson: "genetic-code",
  },
};

