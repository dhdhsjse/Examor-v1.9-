import { readJson, removeJson, writeJson } from "./appStore";
import { newId } from "./id";
import { MATH_CHAR } from "./inlineMath";
import { plainText } from "./richText";
import type { ExamDoc } from "./types";
import { addVersion, examSummary, type ExamSummary } from "./versions";

// My exams: every exam the teacher works on, kept with the app's own files (appStore): an index of them (what the list shows), and each
// exam in its own file, read only when it is opened. An exam is known by its `examId`, which it carries with it (through undo, the version
// history, saved files): what is written always goes to the entry of the exam it belongs to.

export interface ExamInfo extends ExamSummary {
  id: string;
  time: number; // when it last changed
  preview: string; // the first words in it (most exams keep the default name: this tells them apart)
}

const INDEX = "exams/index.json";
const docFile = (id: string) => `exams/${id}.exam.json`;
const PREVIEW_LENGTH = 110;

// The first texts of the exam, in reading order (the blocks' own order is the order of the layers), without its headers and footers.
function previewOf(doc: ExamDoc): string {
  const pageOf = new Map(doc.pages.map((p, i) => [p.id, i]));
  const place = (b: ExamDoc["blocks"][number]) => (pageOf.get(b.layout.pageId) ?? 0) * 1e6 + b.layout.y;
  const texts = doc.blocks
    .filter((b) => !b.meta?.role && "text" in b && typeof b.text === "string")
    .sort((a, b) => place(a) - place(b))
    .map((b) => plainText((b as { text: string }).text).split(MATH_CHAR).join("").replace(/\s+/g, " ").trim())
    .filter(Boolean);
  let out = "";
  for (const text of texts) {
    out = out ? `${out} · ${text}` : text;
    if (out.length >= PREVIEW_LENGTH) break;
  }
  return out.length > PREVIEW_LENGTH ? `${out.slice(0, PREVIEW_LENGTH).trimEnd()}…` : out;
}

const infoOf = (doc: ExamDoc, id: string, time: number): ExamInfo => ({ id, time, preview: previewOf(doc), ...examSummary(doc) });

/** Is there something of the teacher's in it? (headers and footers are not) */
export const hasContent = (doc: ExamDoc) => doc.blocks.some((b) => !b.meta?.role);

// The same exam, whichever entry it is in
function sameContent(a: ExamDoc, b: ExamDoc) {
  const bare = (d: ExamDoc) => JSON.stringify({ ...d, examId: undefined });
  return bare(a) === bare(b);
}

// The index, read once. Changes go one after the other.
let index: Promise<ExamInfo[]> | null = null;
let queue: Promise<unknown> = Promise.resolve();
const loadIndex = () => (index ??= readJson<ExamInfo[]>(INDEX).then((list) => list ?? []));
const inTurn = <T>(work: () => Promise<T>): Promise<T> => {
  const next = queue.then(work, work);
  queue = next.catch(() => undefined);
  return next;
};

async function put(doc: ExamDoc, id: string, time: number) {
  await writeJson(docFile(id), doc);
  const info = infoOf(doc, id, time);
  const list = await loadIndex();
  const next = list.some((e) => e.id === id) ? list.map((e) => (e.id === id ? info : e)) : [info, ...list];
  await writeJson(INDEX, next);
  index = Promise.resolve(next);
}

/** The exams, the one changed last first. */
export async function listExams(): Promise<ExamInfo[]> {
  return [...(await loadIndex())].sort((a, b) => b.time - a.time);
}

/** The exam, or null when it can't be read. */
export const loadExam = (id: string) => readJson<ExamDoc>(docFile(id));

/** Writes this exam to its entry (made if it has none). Throws when it could not be written. */
export function keepExam(doc: ExamDoc): Promise<void> {
  const id = doc.examId;
  if (!id) return Promise.resolve();
  return inTurn(() => put(doc, id, Date.now()));
}

/** The exam the app starts with: its entry brought up to date (the app may have stopped between writing the two). Not listed: nothing to do. */
export function syncExam(doc: ExamDoc): Promise<void> {
  const id = doc.examId;
  if (!id) return Promise.resolve();
  return inTurn(async () => {
    const info = (await loadIndex()).find((e) => e.id === id);
    if (!info) return;
    const kept = await readJson<ExamDoc>(docFile(id));
    if (!kept || !sameContent(kept, doc)) await put(doc, id, info.time);
  });
}

export function renameExam(id: string, title: string): Promise<void> {
  return inTurn(async () => {
    const info = (await loadIndex()).find((e) => e.id === id);
    const doc = await readJson<ExamDoc>(docFile(id));
    if (!info || !doc) throw new Error("This exam can't be read");
    await put({ ...doc, meta: { ...doc.meta, title } }, id, info.time);
  });
}

/** A copy of the exam, as an exam of its own. */
export function copyExam(id: string, title: string): Promise<void> {
  return inTurn(async () => {
    const doc = await readJson<ExamDoc>(docFile(id));
    if (!doc) throw new Error("This exam can't be read");
    const copy = newId();
    await put({ ...doc, examId: copy, meta: { ...doc.meta, title } }, copy, Date.now());
  });
}

/** Takes the exam out of the list; a copy stays in the version history (`label`: its name there). */
export function deleteExam(id: string, label: string): Promise<void> {
  return inTurn(async () => {
    const doc = await readJson<ExamDoc>(docFile(id));
    if (doc) await addVersion(doc, "before", label);
    const list = (await loadIndex()).filter((e) => e.id !== id);
    await writeJson(INDEX, list);
    index = Promise.resolve(list);
    await removeJson(docFile(id)).catch(() => undefined);
  });
}

/** A document come from elsewhere, and whether it is already in the list as it is. */
export interface Adopted {
  doc: ExamDoc;
  listed: boolean;
}

/**
 * A document read from a file: the entry that holds exactly this exam if there is one (opening a file twice makes one entry), else an entry of its own.
 * The id in the file is never trusted to name an entry: the file may be older than it, and would replace it.
 */
export function adoptFile(doc: ExamDoc): Promise<Adopted> {
  return inTurn(async () => {
    for (const e of await loadIndex()) {
      if (e.title !== doc.meta.title || e.pages !== doc.pages.length) continue;
      const kept = await readJson<ExamDoc>(docFile(e.id));
      if (kept && sameContent(kept, doc)) return { doc: { ...doc, examId: e.id }, listed: true };
    }
    return { doc: { ...doc, examId: newId() }, listed: false };
  });
}

/** A copy from the version history: an earlier state of the exam open now goes on in its entry; a copy of any other exam never replaces that exam. */
export const adoptVersion = (doc: ExamDoc, currentId: string | undefined): Promise<Adopted> =>
  doc.examId && doc.examId === currentId ? Promise.resolve({ doc, listed: false }) : adoptFile(doc);
