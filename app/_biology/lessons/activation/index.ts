// Lesson: amino-acid activation (3AS sciences expérimentales, domain I, unit 1). Words follow the course sheet: إنزيم
// تنشيط الأحماض الأمينية, المواقع الخاصة, ثنائي الفوسفات, فوسفات, المعقد حمض أميني – ARNt, حمض أميني منشط.

import type { ElementDef, Lesson } from "../../core/lesson";
import { AminoAcidMini } from "../proteins/minis";
import { AtpMini } from "../proteins/minis2";
import { AaSiteMini, TrnaMini } from "../proteins/minis3";
import { TRNA_COLOR } from "../proteins/trnaDraw";
import * as M from "./minis";
import { MoleculeScene } from "./molecules";
import { CytoplasmScene, EnzymeScene, STATIONS } from "./scenes";
import { ATP_COLORS, ENZYME_COLOR, SITE } from "./station";
import { DURATION, PHASES } from "./timing";

const els: ElementDef[] = [
  {
    id: "enzyme",
    name: { en: "Amino-acid activating enzyme", fr: "Enzyme d'activation des acides aminés", ar: "إنزيم تنشيط الأحماض الأمينية" },
    size: { en: "≈ 10 nm", fr: "≈ 10 nm", ar: "≈ 10 nm" },
    def: {
      en: "A specific enzyme: it has a site for one amino acid and a site for the tRNA of that amino acid. Using the energy of ATP, it bonds the amino acid to its tRNA. There is one for each amino acid.",
      fr: "Une enzyme spécifique : elle a un site pour un acide aminé et un site pour l'ARNt de cet acide aminé. Avec l'énergie de l'ATP, elle lie l'acide aminé à son ARNt. Il y en a une pour chaque acide aminé.",
      ar: "إنزيم نوعي يحتوي على موقع خاص بحمض أميني معين وموقع خاص بالـARNt الموافق له، باستعمال طاقة الـATP يشكل رابطة بين الحمض الأميني والـARNt الخاص به. يوجد إنزيم لكل حمض أميني.",
    },
    now: {
      bind: {
        en: "Holds the amino acid and ATP on their sites",
        fr: "Retient l'acide aminé et l'ATP sur leurs sites",
        ar: "يثبت الحمض الأميني والـATP على موقعيهما",
      },
      act: {
        en: "Uses the energy of ATP: the amino acid is joined to AMP, P–P is let go",
        fr: "Utilise l'énergie de l'ATP : l'acide aminé est lié à l'AMP, P–P est libéré",
        ar: "يستعمل طاقة الـATP: يرتبط الحمض الأميني بالـAMP ويتحرر ثنائي الفوسفات",
      },
      trna: { en: "Takes the tRNA of this amino acid", fr: "Reçoit l'ARNt de cet acide aminé", ar: "يتثبت عليه الـARNt الخاص بهذا الحمض الأميني" },
      transfer: {
        en: "Bonds the amino acid to its tRNA: enzyme – amino acid – tRNA",
        fr: "Lie l'acide aminé à son ARNt : enzyme – acide aminé – ARNt",
        ar: "يشكل رابطة بين الحمض الأميني والـARNt: المعقد إنزيم – حمض أميني – ARNt",
      },
      release: { en: "Lets the complex go, ready again", fr: "Libère le complexe, de nouveau prête", ar: "ينفصل عن المعقد ويصبح جاهزا من جديد" },
    },
    deeper: { cytoplasm: "enzyme" },
    color: ENZYME_COLOR,
    Mini: M.EnzymeMini,
  },
  {
    id: "sites",
    name: { en: "Binding sites", fr: "Sites de fixation", ar: "المواقع الخاصة" },
    def: {
      en: "Places on the enzyme that fit only its amino acid, ATP, and the tRNA of that amino acid.",
      fr: "Des endroits de l'enzyme qui ne conviennent qu'à son acide aminé, à l'ATP et à l'ARNt de cet acide aminé.",
      ar: "مواقع على الإنزيم لا يتثبت عليها إلا الحمض الأميني الخاص به والـATP والـARNt الموافق لهذا الحمض الأميني.",
    },
    color: "#cfe3ff",
    Mini: M.SitesMini,
  },
  {
    id: "aminoacid",
    name: { en: "Amino acid", fr: "Acide aminé", ar: "حمض أميني" },
    size: { en: "≈ 1 nm", fr: "≈ 1 nm", ar: "≈ 1 nm" },
    def: {
      en: "A free amino acid, a building unit of proteins: NH₂, COOH and a side chain R of its own. Before the ribosome can use it, it must be activated: bonded to its tRNA.",
      fr: "Un acide aminé libre, unité des protéines : NH₂, COOH et une chaîne latérale R qui lui est propre. Avant que le ribosome puisse l'utiliser, il doit être activé : lié à son ARNt.",
      ar: "حمض أميني حر، وحدة بنائية لتركيب البروتين: NH₂ وCOOH وجذر R خاص به. قبل أن يستعمله الريبوزوم يجب أن يُنشط: أي يرتبط بالـARNt الخاص به.",
    },
    now: {
      bind: { en: "Settling on its site on the enzyme", fr: "Se fixe sur son site de l'enzyme", ar: "يتوضع على موقعه الخاص على الإنزيم" },
      act: { en: "Bonded to AMP: activated", fr: "Lié à l'AMP : activé", ar: "يرتبط بالـAMP: يُنشط" },
    },
    deeper: { enzyme: "molecules" },
    color: "#30d158",
    Mini: AminoAcidMini,
  },
  {
    id: "atp",
    name: { en: "ATP (energy)", fr: "ATP (énergie)", ar: "الطاقة (ATP)" },
    def: {
      en: "Adenine + ribose + three phosphates. Its energy is needed for the enzyme's work.",
      fr: "Adénine + ribose + trois phosphates. Son énergie est nécessaire au travail de l'enzyme.",
      ar: "أدنين + ريبوز + ثلاث مجموعات فوسفات، طاقته ضرورية لعمل الإنزيم.",
    },
    deeper: { enzyme: "molecules" },
    color: ATP_COLORS.phosphate,
    Mini: AtpMini,
  },
  {
    id: "amp",
    name: { en: "AMP", fr: "AMP", ar: "AMP (أحادي الفوسفات)" },
    def: {
      en: "What remains of ATP once it has given its energy: adenine + ribose + one phosphate. First bonded to the amino acid, then let go.",
      fr: "Ce qui reste de l'ATP après avoir cédé son énergie : adénine + ribose + un phosphate. D'abord lié à l'acide aminé, puis libéré.",
      ar: "ما يتبقى من الـATP بعد أن يقدم طاقته: أدنين + ريبوز + فوسفات واحد، يرتبط أولا بالحمض الأميني ثم يتحرر.",
    },
    now: {
      transfer: { en: "Let go: the amino acid is now on its tRNA", fr: "Libéré : l'acide aminé est maintenant sur son ARNt", ar: "يتحرر: أصبح الحمض الأميني مرتبطا بالـARNt" },
    },
    color: ATP_COLORS.adenine,
    Mini: M.AmpMini,
  },
  {
    id: "pp",
    name: { en: "Pyrophosphate (P–P)", fr: "Pyrophosphate (P–P)", ar: "ثنائي الفوسفات (P–P)" },
    def: {
      en: "The last two phosphates of ATP, let go when the amino acid is joined to AMP.",
      fr: "Les deux derniers phosphates de l'ATP, libérés quand l'acide aminé est lié à l'AMP.",
      ar: "آخر مجموعتي فوسفات من الـATP، تتحرران عند ارتباط الحمض الأميني بالـAMP.",
    },
    color: ATP_COLORS.phosphate,
    Mini: M.PpMini,
  },
  {
    id: "phosphates",
    name: { en: "Phosphates (P)", fr: "Phosphates (P)", ar: "فوسفات (P)" },
    def: {
      en: "The pyrophosphate splits into two phosphates.",
      fr: "Le pyrophosphate se scinde en deux phosphates.",
      ar: "ينشطر ثنائي الفوسفات إلى مجموعتي فوسفات.",
    },
    color: ATP_COLORS.phosphate,
    Mini: M.PhosphatesMini,
  },
  {
    id: "aabond",
    name: { en: "The amino acid's bond", fr: "La liaison de l'acide aminé", ar: "رابطة الحمض الأميني" },
    def: {
      en: "The amino acid's COOH is bonded first to AMP (it is activated), then to the last nucleotide (A of …CCA) of its tRNA.",
      fr: "Le COOH de l'acide aminé est lié d'abord à l'AMP (il est activé), puis au dernier nucléotide (A de …CCA) de son ARNt.",
      ar: "ترتبط مجموعة COOH للحمض الأميني أولا بالـAMP (يُنشط)، ثم بآخر نيكليوتيد (A من …CCA) في الـARNt الخاص به.",
    },
    now: {
      act: { en: "With AMP", fr: "Avec l'AMP", ar: "مع الـAMP" },
      transfer: { en: "Moving to the tRNA's end", fr: "Passe à l'extrémité de l'ARNt", ar: "ينتقل إلى نهاية الـARNt" },
    },
    color: "#ffd60a",
    Mini: M.AaBondMini,
  },
  {
    id: "trna",
    name: { en: "Transfer RNA (tRNA)", fr: "ARN de transfert (ARNt)", ar: "الحمض الريبي النووي الناقل (ARNt)" },
    def: {
      en: "Its anticodon matches the codons of its amino acid; at its 3′ end (…CCA) the amino acid is attached.",
      fr: "Son anticodon correspond aux codons de son acide aminé ; à son extrémité 3′ (…CCA) se fixe l'acide aminé.",
      ar: "تتوافق رامزته المضادة مع رامزات حمضه الأميني، ويرتبط الحمض الأميني بنهايته 3′ (…CCA).",
    },
    now: {
      trna: { en: "Settling on its site on the enzyme", fr: "Se fixe sur son site de l'enzyme", ar: "يتوضع على موقعه الخاص على الإنزيم" },
    },
    color: TRNA_COLOR,
    Mini: TrnaMini,
  },
  {
    id: "complex",
    name: { en: "Activated amino acid (amino acid–tRNA)", fr: "Acide aminé activé (acide aminé–ARNt)", ar: "حمض أميني منشط (معقد حمض أميني – ARNt)" },
    def: {
      en: "The amino acid bonded to its tRNA. It goes to the ribosomes, where the tRNA's anticodon pairs with a codon of the mRNA.",
      fr: "L'acide aminé lié à son ARNt. Il va vers les ribosomes, où l'anticodon de l'ARNt s'apparie à un codon de l'ARNm.",
      ar: "الحمض الأميني مرتبطا بالـARNt الخاص به، يتجه نحو الريبوزومات حيث تتكامل الرامزة المضادة مع رامزة الـARNm.",
    },
    now: {
      release: { en: "Leaving for the ribosomes", fr: "Part vers les ribosomes", ar: "يتجه نحو الريبوزومات" },
    },
    color: TRNA_COLOR,
    Mini: AaSiteMini,
  },
  {
    id: "aasite",
    name: { en: "The tRNA's end (…CCA)", fr: "L'extrémité de l'ARNt (…CCA)", ar: "نهاية الـARNt (…CCA)" },
    def: {
      en: "The last nucleotide of the tRNA (A). The amino acid is bonded to its ribose.",
      fr: "Le dernier nucléotide de l'ARNt (A). L'acide aminé se lie à son ribose.",
      ar: "آخر نيكليوتيد في الـARNt (A)، يرتبط الحمض الأميني بسكر الريبوز فيه.",
    },
    color: "#ffd60a",
    Mini: AaSiteMini,
  },
];

export const activation: Lesson = {
  id: "aa-activation",
  title: { en: "Amino-acid activation", fr: "Activation des acides aminés", ar: "تنشيط الأحماض الأمينية" },
  program: { en: "3AS · Unit 1", fr: "3AS · Unité 1", ar: "3 ثانوي · الوحدة 1" },
  duration: DURATION,
  phases: PHASES,
  root: "cytoplasm",
  levels: {
    cytoplasm: {
      id: "cytoplasm",
      name: { en: "Cytoplasm", fr: "Cytoplasme", ar: "الهيولى" },
      unit: 0.5e-9 / 0.42,
      camera: { position: [2, 4, 78], target: [3, 0, 0], min: 10, max: 180 },
      anchors: { enzyme: STATIONS[0].at },
      Scene: CytoplasmScene,
    },
    enzyme: {
      id: "enzyme",
      name: { en: "Enzyme", fr: "Enzyme", ar: "الإنزيم" },
      parent: "cytoplasm",
      unit: 0.5e-9,
      camera: { position: [3, 6, 58], target: [-2, 3, 0], min: 10, max: 160 },
      anchors: { molecules: SITE.aa.toArray() as [number, number, number] },
      Scene: EnzymeScene,
    },
    molecules: {
      id: "molecules",
      name: { en: "Molecules", fr: "Molécules", ar: "الجزيئات" },
      parent: "enzyme",
      unit: 1e-10,
      camera: { position: [4, 5, 48], target: [1.5, 2.5, 0], min: 8, max: 120 },
      anchors: {},
      Scene: MoleculeScene,
    },
  },
  elements: Object.fromEntries(els.map((e) => [e.id, e])),
  // back to translation: the ribosome, at initiation
  next: { lesson: "protein-synthesis", level: "ribosome", t: 55 },
};
