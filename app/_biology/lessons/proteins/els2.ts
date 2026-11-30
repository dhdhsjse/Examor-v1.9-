// Elements of the transcription levels (Gene, Transcription, Nucleotides). Words follow the 3AS course: المورثة, إنزيم ARN
// بوليميراز, السلسلة المستنسخة, نيكليوتيدات ريبية حرة, منطقة البداية / النهاية, الروابط الهيدروجينية…

import type { ElementDef } from "../../core/lesson";
import { C } from "../../view3d/materials";
import { BASE_COLOR, STRAND_COLOR } from "./bubble";
import { GENE_COLORS } from "./gene";
import * as M from "./minis2";
import { PART_COLOR } from "./nucleotides";

export const TX_ELEMENTS: ElementDef[] = [
  {
    id: "gene",
    name: { en: "Gene (β-globin)", fr: "Gène (β-globine)", ar: "المورثة (β-غلوبين)" },
    size: { en: "≈ 1,600 base pairs (≈ 0.5 µm)", fr: "≈ 1 600 paires de bases (≈ 0,5 µm)", ar: "≈ 1600 زوج من القواعد (≈ 0.5 µm)" },
    def: {
      en: "A segment of DNA: a precise sequence of nucleotides carrying the information for one protein. This is the gene of β-globin, one of the chains of hemoglobin.",
      fr: "Un segment d'ADN : une séquence précise de nucléotides qui porte l'information d'une protéine. Ici le gène de la β-globine, une des chaînes de l'hémoglobine.",
      ar: "قطعة من الـADN عبارة عن تتالٍ محدد من النيكليوتيدات يحمل المعلومة الوراثية لتركيب بروتين. هذه مورثة β-غلوبين، إحدى سلاسل الهيموغلوبين.",
    },
    now: {
      tx: {
        en: "Transcribed by several RNA polymerases at once (polytranscription): many copies of the same mRNA",
        fr: "Transcrit par plusieurs ARN polymérases à la fois : de nombreuses copies du même ARNm",
        ar: "تُستنسخ من طرف عدة إنزيمات ARN بوليميراز في آن واحد (الاستنساخ المتعدد): نسخ عديدة من نفس الـARNm",
      },
    },
    deeper: { gene: "transcription" },
    color: C.chromatin,
    Mini: M.GeneMini,
  },
  {
    id: "promoter",
    name: { en: "Start region", fr: "Région de début du gène", ar: "منطقة البداية" },
    def: {
      en: "The DNA sequence at the start of the gene where RNA polymerase binds to begin transcription.",
      fr: "La séquence d'ADN au début du gène où se fixe l'ARN polymérase pour commencer la transcription.",
      ar: "تتالٍ من الـADN في بداية المورثة يرتبط به إنزيم ARN بوليميراز لبدء الاستنساخ.",
    },
    now: {
      "tx-init": {
        en: "RNA polymerase binds here and opens the DNA",
        fr: "L'ARN polymérase s'y fixe et ouvre l'ADN",
        ar: "يرتبط بها إنزيم ARN بوليميراز ويفتح سلسلتي الـADN",
      },
    },
    color: GENE_COLORS.promoter,
    Mini: M.PromoterMini,
  },
  {
    id: "terminator",
    name: { en: "End region", fr: "Région de fin du gène", ar: "منطقة النهاية" },
    def: {
      en: "The DNA sequence at the end of the gene. When RNA polymerase reaches it, transcription stops: the mRNA and the enzyme come off the DNA.",
      fr: "La séquence d'ADN à la fin du gène. Quand l'ARN polymérase l'atteint, la transcription s'arrête : l'ARNm et l'enzyme se détachent de l'ADN.",
      ar: "تتالٍ من الـADN في نهاية المورثة، عند وصول إنزيم ARN بوليميراز إليه يتوقف الاستنساخ: ينفصل الـARNm والإنزيم عن الـADN.",
    },
    now: {
      "tx-term": { en: "Transcription stops here", fr: "La transcription s'arrête ici", ar: "يتوقف الاستنساخ هنا" },
    },
    color: GENE_COLORS.terminator,
    Mini: M.TerminatorMini,
  },
  {
    id: "rnapol",
    name: { en: "RNA polymerase", fr: "ARN polymérase", ar: "إنزيم ARN بوليميراز" },
    size: { en: "≈ 10–15 nm", fr: "≈ 10 à 15 nm", ar: "≈ 10–15 nm" },
    def: {
      en: "The enzyme of transcription. It opens the DNA by breaking the hydrogen bonds between its strands, reads the template strand and links free ribonucleotides into mRNA. It needs energy (ATP).",
      fr: "L'enzyme de la transcription. Elle ouvre l'ADN en rompant les liaisons hydrogène entre ses brins, lit le brin transcrit et assemble les ribonucléotides libres en ARNm. Elle a besoin d'énergie (ATP).",
      ar: "إنزيم الاستنساخ: يفتح جزيئة الـADN بكسر الروابط الهيدروجينية بين سلسلتيها، يقرأ السلسلة المستنسخة ويربط النيكليوتيدات الريبية الحرة لتشكيل الـARNm. يحتاج إلى طاقة (ATP).",
    },
    now: {
      "tx-init": {
        en: "Binds to the start region and opens the two strands",
        fr: "Se fixe sur la région de début et sépare les deux brins",
        ar: "يرتبط بمنطقة البداية ويفتح السلسلتين",
      },
      "tx-elong": {
        en: "Moves along the gene, building the mRNA 5′→3′",
        fr: "Avance le long du gène et construit l'ARNm de 5′ vers 3′",
        ar: "ينتقل على طول المورثة ويركب الـARNm في الاتجاه ⁦5′→3′⁩",
      },
      "tx-term": {
        en: "Reaches the end region and comes off the DNA",
        fr: "Atteint la région de fin et se détache de l'ADN",
        ar: "يصل إلى منطقة النهاية وينفصل عن الـADN",
      },
    },
    deeper: { gene: "transcription", transcription: "nucleotides" },
    color: GENE_COLORS.pol,
    Mini: M.RnaPolMini,
  },
  {
    id: "template",
    name: { en: "Template strand", fr: "Brin transcrit", ar: "السلسلة المستنسخة" },
    def: {
      en: "The DNA strand that is read, from its 3′ end to its 5′ end. The mRNA is complementary to it and runs the opposite way.",
      fr: "Le brin d'ADN qui est lu, de son extrémité 3′ vers 5′. L'ARNm lui est complémentaire et de sens opposé.",
      ar: "سلسلة الـADN التي تُقرأ، من النهاية 3′ إلى النهاية 5′. الـARNm مكمل لها وفي اتجاه معاكس لها.",
    },
    now: {
      "tx-elong": {
        en: "Read base by base by RNA polymerase",
        fr: "Lu base par base par l'ARN polymérase",
        ar: "تُقرأ قاعدة بقاعدة من طرف إنزيم ARN بوليميراز",
      },
    },
    deeper: { transcription: "nucleotides" },
    color: STRAND_COLOR.template,
    Mini: M.TemplateMini,
  },
  {
    id: "coding",
    name: { en: "Non-template strand", fr: "Brin non transcrit", ar: "السلسلة غير المستنسخة" },
    def: {
      en: "The other DNA strand. It is not read, but it has the same sequence as the mRNA (T in place of U) and runs the same way.",
      fr: "L'autre brin d'ADN. Il n'est pas lu, mais il a la même séquence que l'ARNm (T à la place de U) et le même sens.",
      ar: "السلسلة الأخرى للـADN، لا تُقرأ، لكن لها نفس تتالي الـARNm (T مكان U) ونفس اتجاهه.",
    },
    color: STRAND_COLOR.coding,
    Mini: M.CodingMini,
  },
  {
    id: "rnt",
    name: { en: "Free ribonucleotides", fr: "Ribonucléotides libres", ar: "نيكليوتيدات ريبية حرة" },
    size: { en: "≈ 1 nm", fr: "≈ 1 nm", ar: "≈ 1 nm" },
    def: {
      en: "The building units of mRNA: phosphoric acid + ribose + a base (A, U, G or C). Each one is chosen by complementarity with the template base it faces.",
      fr: "Les unités de l'ARNm : acide phosphorique + ribose + une base (A, U, G ou C). Chacun est choisi par complémentarité avec la base du brin transcrit en face.",
      ar: "الوحدات البنائية للـARNm: حمض الفوسفوريك + سكر الريبوز + قاعدة آزوتية (A أو U أو G أو C)، يُختار كل منها بالتكامل مع قاعدة السلسلة المستنسخة المقابلة له.",
    },
    now: {
      "tx-elong": {
        en: "Pairing with the template bases and joining the mRNA",
        fr: "S'apparient aux bases du brin transcrit et rejoignent l'ARNm",
        ar: "تتكامل مع قواعد السلسلة المستنسخة وترتبط بالـARNm",
      },
    },
    deeper: { transcription: "nucleotides" },
    color: C.mrna,
    Mini: M.RntMini,
  },
  {
    id: "atp",
    name: { en: "ATP (energy)", fr: "ATP (énergie)", ar: "الطاقة (ATP)" },
    def: {
      en: "The energy molecule the enzyme needs to work: it is used up during transcription.",
      fr: "La molécule d'énergie nécessaire au travail de l'enzyme : elle est consommée pendant la transcription.",
      ar: "جزيئة الطاقة الضرورية لعمل الإنزيم، تُستهلك أثناء الاستنساخ.",
    },
    color: "#ffd60a",
    Mini: M.AtpMini,
  },
  {
    id: "phosphate",
    name: { en: "Phosphoric acid (H₃PO₄)", fr: "Acide phosphorique (H₃PO₄)", ar: "حمض الفوسفوريك (H₃PO₄)" },
    def: {
      en: "Joins the sugars of a strand: carbon 5′ of one nucleotide to carbon 3′ of the next. With the sugars it makes the strand's backbone.",
      fr: "Relie les sucres d'un brin : le carbone 5′ d'un nucléotide au carbone 3′ du suivant. Avec les sucres il forme le squelette du brin.",
      ar: "يربط سكريات السلسلة: الكربون 5′ لنيكليوتيد بالكربون 3′ للنيكليوتيد الموالي، ويشكل مع السكر الهيكل الثابت للسلسلة.",
    },
    color: PART_COLOR.phosphate,
    Mini: M.PhosphateMini,
  },
  {
    id: "ribose",
    name: { en: "Ribose (C₅H₁₀O₅)", fr: "Ribose (C₅H₁₀O₅)", ar: "سكر الريبوز (C₅H₁₀O₅)" },
    def: {
      en: "The sugar of RNA, with five carbons (1′ to 5′). It has an OH on carbon 2′.",
      fr: "Le sucre de l'ARN, à cinq carbones (1′ à 5′). Il porte un OH sur le carbone 2′.",
      ar: "سكر الـARN، خماسي الكربون (من 1′ إلى 5′)، يحمل مجموعة OH على الكربون 2′.",
    },
    color: PART_COLOR.ribose,
    Mini: M.RiboseMini,
  },
  {
    id: "deoxyribose",
    name: { en: "Deoxyribose (C₅H₁₀O₄)", fr: "Désoxyribose (C₅H₁₀O₄)", ar: "سكر الريبوز منقوص الأكسجين (C₅H₁₀O₄)" },
    def: {
      en: "The sugar of DNA: like ribose with one oxygen less, an H in place of the OH on carbon 2′.",
      fr: "Le sucre de l'ADN : comme le ribose avec un oxygène en moins, un H à la place du OH sur le carbone 2′.",
      ar: "سكر الـADN: مثل الريبوز لكن ينقصه أكسجين واحد، H مكان OH على الكربون 2′.",
    },
    color: PART_COLOR.deoxyribose,
    Mini: M.DeoxyriboseMini,
  },
  {
    id: "adenine",
    name: { en: "Adenine (A)", fr: "Adénine (A)", ar: "الأدنين (A)" },
    def: {
      en: "A purine base (two rings). It pairs with T in DNA and with U in RNA, by 2 hydrogen bonds.",
      fr: "Une base purique (deux cycles). Elle s'apparie avec T dans l'ADN et avec U dans l'ARN, par 2 liaisons hydrogène.",
      ar: "قاعدة آزوتية بيورينية (حلقتان)، تتكامل مع T في الـADN ومع U في الـARN برابطتين هيدروجينيتين.",
    },
    color: BASE_COLOR.A,
    Mini: M.AdenineMini,
  },
  {
    id: "guanine",
    name: { en: "Guanine (G)", fr: "Guanine (G)", ar: "الغوانين (G)" },
    def: {
      en: "A purine base (two rings). It pairs with C by 3 hydrogen bonds.",
      fr: "Une base purique (deux cycles). Elle s'apparie avec C par 3 liaisons hydrogène.",
      ar: "قاعدة آزوتية بيورينية (حلقتان)، تتكامل مع C بثلاث روابط هيدروجينية.",
    },
    color: BASE_COLOR.G,
    Mini: M.GuanineMini,
  },
  {
    id: "cytosine",
    name: { en: "Cytosine (C)", fr: "Cytosine (C)", ar: "السيتوزين (C)" },
    def: {
      en: "A pyrimidine base (one ring). It pairs with G by 3 hydrogen bonds.",
      fr: "Une base pyrimidique (un cycle). Elle s'apparie avec G par 3 liaisons hydrogène.",
      ar: "قاعدة آزوتية بيريميدينية (حلقة واحدة)، تتكامل مع G بثلاث روابط هيدروجينية.",
    },
    color: BASE_COLOR.C,
    Mini: M.CytosineMini,
  },
  {
    id: "thymine",
    name: { en: "Thymine (T)", fr: "Thymine (T)", ar: "التيمين (T)" },
    def: {
      en: "A pyrimidine base (one ring), found only in DNA. It pairs with A by 2 hydrogen bonds.",
      fr: "Une base pyrimidique (un cycle), présente seulement dans l'ADN. Elle s'apparie avec A par 2 liaisons hydrogène.",
      ar: "قاعدة آزوتية بيريميدينية (حلقة واحدة) توجد في الـADN فقط، تتكامل مع A برابطتين هيدروجينيتين.",
    },
    color: BASE_COLOR.T,
    Mini: M.ThymineMini,
  },
  {
    id: "uracil",
    name: { en: "Uracil (U)", fr: "Uracile (U)", ar: "اليوراسيل (U)" },
    def: {
      en: "A pyrimidine base (one ring), found only in RNA, in place of T. It pairs with A by 2 hydrogen bonds.",
      fr: "Une base pyrimidique (un cycle), présente seulement dans l'ARN, à la place de T. Elle s'apparie avec A par 2 liaisons hydrogène.",
      ar: "قاعدة آزوتية بيريميدينية (حلقة واحدة) مميزة للأحماض الريبية النووية، تعوض T وتتكامل مع A برابطتين هيدروجينيتين.",
    },
    color: BASE_COLOR.U,
    Mini: M.UracilMini,
  },
  {
    id: "hbond",
    name: { en: "Hydrogen bonds", fr: "Liaisons hydrogène", ar: "الروابط الهيدروجينية" },
    def: {
      en: "Weak bonds between complementary bases: 2 between A and T (or U), 3 between G and C.",
      fr: "Liaisons faibles entre bases complémentaires : 2 entre A et T (ou U), 3 entre G et C.",
      ar: "روابط ضعيفة بين القواعد المتكاملة: رابطتان بين A وT (أو U)، وثلاث روابط بين G وC.",
    },
    now: {
      "tx-init": {
        en: "Broken between the two DNA strands: the DNA opens",
        fr: "Rompues entre les deux brins d'ADN : l'ADN s'ouvre",
        ar: "تنكسر بين سلسلتي الـADN: ينفتح الـADN",
      },
      "tx-elong": {
        en: "Formed between each ribonucleotide and the template base",
        fr: "Se forment entre chaque ribonucléotide et la base du brin transcrit",
        ar: "تتشكل بين كل نيكليوتيد ريبي وقاعدة السلسلة المستنسخة",
      },
      "tx-term": {
        en: "Broken between mRNA and DNA, formed again between the two DNA strands",
        fr: "Rompues entre l'ARNm et l'ADN, reformées entre les deux brins d'ADN",
        ar: "تنكسر بين الـARNm والـADN وتتشكل من جديد بين سلسلتي الـADN",
      },
    },
    color: "#f2f2f7",
    Mini: M.HBondMini,
  },
  {
    id: "bond",
    name: { en: "Bond between nucleotides", fr: "Liaison entre nucléotides", ar: "الرابطة بين النيكليوتيدات" },
    def: {
      en: "A strong (phosphodiester) bond joining the phosphate of the new nucleotide to carbon 3′ of the last one: the chain grows in the 5′→3′ direction.",
      fr: "Une liaison forte (phosphodiester) qui relie le phosphate du nouveau nucléotide au carbone 3′ du dernier : la chaîne s'allonge dans le sens 5′→3′.",
      ar: "رابطة قوية (فوسفوديستر) تربط حمض الفوسفوريك للنيكليوتيد الجديد بالكربون 3′ لآخر نيكليوتيد، فتستطيل السلسلة في الاتجاه ⁦5′→3′⁩.",
    },
    color: "#ffd60a",
    Mini: M.BondMini,
  },
];
