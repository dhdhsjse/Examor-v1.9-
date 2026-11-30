import { newId } from "./id";
import { CHROME_KINDS, chromeConfig, setChrome } from "./pageChrome";
import { buildDoc, templateById } from "./templates";
import type { ExamDoc } from "./types";
import type { T } from "./uiLang";

// File → New exam: an empty exam made like `current`. It keeps what a teacher sets up once and uses again: the header with its texts,
// sizes and alignments, the footer, the page format, margins and border, the exam's language, font, colour and points. Not its
// questions, its other pages or its correction sheet. It is another exam (a new examId): `current` stays in My exams.
export function blankLike(current: ExamDoc, t: T): ExamDoc {
  const blank = buildDoc({ ...templateById("blank-fr"), lang: current.meta.lang });
  const first = current.pages[0];
  // (its look: everything but its title, its template and its old header rule)
  const look = { ...current.meta };
  delete look.chrome;
  const page = {
    id: blank.pages[0].id,
    ...(first?.margins ? { margins: first.margins } : {}),
    ...(first?.format ? { format: first.format } : {}),
    ...(first?.border ? { border: first.border } : {}),
  };
  let doc: ExamDoc = { ...blank, examId: newId(), meta: { ...look, title: blank.meta.title, templateId: blank.meta.templateId }, pages: [page] };
  // (the header and footer of its first page, for every page of the new exam)
  for (const kind of CHROME_KINDS) {
    const c = chromeConfig(current, 0, kind);
    if (c) doc = setChrome(doc, kind, c, undefined, t);
  }
  return doc;
}
