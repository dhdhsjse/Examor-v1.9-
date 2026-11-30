// Lesson: the genetic code (3AS sciences expérimentales, domain I, unit 1). Words follow the course: الشفرة الوراثية,
// الرامزة, رامزة البدء, رامزات التوقف, إطار القراءة, الشفرة منحلة…

import type { ElementDef, Lesson } from "../../core/lesson";
import { C } from "../../view3d/materials";
import { TRL_ELEMENTS } from "../proteins/els3";
import { MrnaMini } from "../proteins/minis";
import { CODONS, codonNumber } from "../proteins/trl";
import * as M from "./minis";
import { readingAt } from "./read";
import { CodeScene } from "./scene";
import { DURATION, PHASES } from "./timing";

const reused = (id: string) => TRL_ELEMENTS.find((e) => e.id === id)!;

const els: ElementDef[] = [
  {
    id: "bases",
    name: { en: "The four bases", fr: "Les quatre bases", ar: "القواعد الأربع" },
    def: {
      en: "The message of the mRNA is written with four letters only, its bases: A (adenine), U (uracil), G (guanine) and C (cytosine).",
      fr: "Le message de l'ARNm s'écrit avec quatre lettres seulement, ses bases : A (adénine), U (uracile), G (guanine) et C (cytosine).",
      ar: "رسالة الـARNm مكتوبة بأربعة أحرف فقط هي قواعده: A (أدنين)، U (يوراسيل)، G (غوانين)، C (سيتوزين).",
    },
    now: {
      one: {
        en: "One base per amino acid: 4¹ = 4 words, fewer than 20",
        fr: "Une base par acide aminé : 4¹ = 4 mots, moins de 20",
        ar: "قاعدة واحدة لكل حمض أميني: 4¹ = 4 كلمات، أقل من 20",
      },
      two: {
        en: "Two bases: 4² = 16 words, still fewer than 20",
        fr: "Deux bases : 4² = 16 mots, toujours moins de 20",
        ar: "قاعدتان: 4² = 16 كلمة، دائما أقل من 20",
      },
      three: {
        en: "Three bases: 4³ = 64 words, enough for 20",
        fr: "Trois bases : 4³ = 64 mots, assez pour 20",
        ar: "ثلاث قواعد: 4³ = 64 كلمة، وهي كافية لـ20",
      },
    },
    color: C.mrna,
    Mini: M.BasesMini,
  },
  {
    id: "codon",
    name: { en: "Codon", fr: "Codon", ar: "الرامزة" },
    def: {
      en: "Three nucleotides one after the other on the mRNA. Each codon codes for one amino acid, or means stop. With four bases there are 4³ = 64 codons.",
      fr: "Trois nucléotides qui se suivent sur l'ARNm. Chaque codon code un acide aminé ou signifie stop. Avec quatre bases il y a 4³ = 64 codons.",
      ar: "ثلاث نيكليوتيدات متتالية على الـARNm، توافق كل رامزة حمضا أمينيا واحدا أو تعني التوقف. بأربع قواعد توجد 4³ = 64 رامزة.",
    },
    now: {
      three: {
        en: "64 codons: more than the 20 amino acids",
        fr: "64 codons : plus que les 20 acides aminés",
        ar: "64 رامزة: أكثر من الأحماض الأمينية العشرين",
      },
      table: {
        en: "Set out in the table, each with its amino acid",
        fr: "Rangés dans le tableau, chacun avec son acide aminé",
        ar: "تُرتب في الجدول، كل منها مع حمضه الأميني",
      },
    },
    color: C.mrna,
    Mini: M.CodonMini,
  },
  {
    id: "codetable",
    name: { en: "Genetic code table", fr: "Tableau du code génétique", ar: "جدول الشفرة الوراثية" },
    def: {
      en: "The correspondence between the 64 codons and the 20 amino acids: 61 codons code for amino acids (AUG, methionine, also marks the start) and 3 mean stop (UAA, UAG, UGA). First letter on the left, second on top, third on the right.",
      fr: "La correspondance entre les 64 codons et les 20 acides aminés : 61 codons codent des acides aminés (AUG, la méthionine, marque aussi le début) et 3 signifient stop (UAA, UAG, UGA). Première lettre à gauche, deuxième en haut, troisième à droite.",
      ar: "التوافق بين 64 رامزة و20 حمضا أمينيا: 61 رامزة توافق أحماضا أمينية (AUG للميثيونين وهي أيضا رامزة البدء) و3 رامزات للتوقف (UAA، UAG، UGA). الحرف الأول على اليسار، الثاني في الأعلى، الثالث على اليمين.",
    },
    now: {
      table: {
        en: "The 64 codons set out: first letter in rows, second in columns, third in lines",
        fr: "Les 64 codons rangés : première lettre en rangées, deuxième en colonnes, troisième en lignes",
        ar: "ترتيب الرامزات الـ64: الحرف الأول في الصفوف، الثاني في الأعمدة، الثالث في الأسطر",
      },
      read: {
        en: "Gives the amino acid of each codon read",
        fr: "Donne l'acide aminé de chaque codon lu",
        ar: "يعطي الحمض الأميني الموافق لكل رامزة مقروءة",
      },
      stop: { en: "UAA, UAG, UGA: no amino acid", fr: "UAA, UAG, UGA : aucun acide aminé", ar: "UAA، UAG، UGA: لا يوافقها أي حمض أميني" },
      redund: {
        en: "One amino acid, several codons: they differ mostly by the third letter",
        fr: "Un acide aminé, plusieurs codons : ils diffèrent surtout par la troisième lettre",
        ar: "حمض أميني واحد وعدة رامزات: تختلف غالبا في الحرف الثالث",
      },
    },
    color: "#d1d1d6",
    Mini: M.CodeTableMini,
  },
  {
    id: "mrna",
    name: { en: "Messenger RNA (mRNA)", fr: "ARN messager (ARNm)", ar: "الحمض الريبي النووي الرسول (ARNm)" },
    def: {
      en: "A copy of the β-globin gene: a sequence of nucleotides, the message to translate into a sequence of amino acids.",
      fr: "Une copie du gène de la β-globine : une suite de nucléotides, le message à traduire en une suite d'acides aminés.",
      ar: "نسخة عن مورثة الـβ-غلوبين: تتالي نيكليوتيدات، هو الرسالة التي تترجم إلى تتالي أحماض أمينية.",
    },
    now: {
      read: {
        en: "Read from 5′ to 3′, from the start codon on",
        fr: "Lu de 5′ vers 3′, à partir du codon d'initiation",
        ar: "يُقرأ في الاتجاه ⁦5′→3′⁩ ابتداء من رامزة البدء",
      },
    },
    color: C.mrna,
    Mini: MrnaMini,
  },
  {
    id: "frame",
    name: { en: "Reading frame", fr: "Cadre de lecture", ar: "إطار القراءة" },
    def: {
      en: "The mRNA is read three nucleotides at a time from the start codon AUG: the codons follow one another with no gaps, and no nucleotide belongs to two codons.",
      fr: "L'ARNm est lu trois nucléotides à la fois à partir du codon d'initiation AUG : les codons se suivent sans espace et aucun nucléotide n'appartient à deux codons.",
      ar: "يُقرأ الـARNm ثلاث نيكليوتيدات في كل مرة ابتداء من رامزة البدء AUG: تتتالى الرامزات دون فواصل، ولا تنتمي أي نيكليوتيدة إلى رامزتين.",
    },
    now: {
      start: {
        en: "Slides along one nucleotide at a time until it meets AUG",
        fr: "Glisse d'un nucléotide à la fois jusqu'à rencontrer AUG",
        ar: "ينزلق نيكليوتيدة بنيكليوتيدة حتى يصادف AUG",
      },
      codons: {
        en: "Moves on three nucleotides: one codon at a time",
        fr: "Avance de trois nucléotides : un codon à la fois",
        ar: "يتقدم بثلاث نيكليوتيدات: رامزة في كل مرة",
      },
      stop: { en: "Reaches a stop codon: reading ends", fr: "Atteint un codon stop : la lecture s'arrête", ar: "يصل إلى رامزة توقف: تنتهي القراءة" },
    },
    color: "#ffffff",
    Mini: M.FrameMini,
  },
  reused("aminoacid"),
  reused("chain"),
  reused("peptidebond"),
  reused("startcodon"),
  reused("stopcodon"),
];

export const geneticCode: Lesson = {
  id: "genetic-code",
  title: { en: "The genetic code", fr: "Le code génétique", ar: "الشفرة الوراثية" },
  program: { en: "3AS · Unit 1", fr: "3AS · Unité 1", ar: "3 ثانوي · الوحدة 1" },
  duration: DURATION,
  phases: PHASES,
  root: "code",
  levels: {
    code: {
      id: "code",
      name: { en: "Code", fr: "Code", ar: "الشفرة" },
      unit: 0,
      camera: { position: [5, 8.2, 76], target: [1, 5.2, 0], min: 10, max: 160 },
      anchors: {},
      Scene: CodeScene,
    },
  },
  elements: Object.fromEntries(els.map((e) => [e.id, e])),
  // then the code at work: protein synthesis, at the ribosome, as the start codon is found
  next: { lesson: "protein-synthesis", level: "ribosome", t: 55 },
  code: {
    levels: ["code"],
    reading: (t) => {
      const c = readingAt(t);
      return c === null ? null : { codon: CODONS[c], n: codonNumber(c) };
    },
    folded: true,
  },
};
