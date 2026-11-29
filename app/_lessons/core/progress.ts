import type { Lesson } from "./types";

// Where a student is in a lesson, and what they may open. A lesson is free by default, like a video: any scene can be opened and any
// question skipped. Its settings can tighten that: `skipAhead: false` keeps the student to what they have already reached, and
// `requireAnswers: true` makes each checkpoint a gate that only a right answer opens. Pure: the player and the tests share it.

export interface Progress {
  /** the scene on screen */
  at: number;
  /** the furthest scene reached by watching (not by jumping) */
  furthest: number;
  /** the checkpoints answered right */
  passed: readonly string[];
  /** watched to the end at least once */
  done: boolean;
}

export const fresh = (): Progress => ({ at: 0, furthest: 0, passed: [], done: false });

export const settingsOf = (lesson: Lesson) => ({
  skipAhead: lesson.settings?.skipAhead ?? true,
  requireAnswers: lesson.settings?.requireAnswers ?? false,
});

const isOpenCheckpoint = (lesson: Lesson, p: Progress, i: number) => {
  const s = lesson.scenes[i];
  return s?.type === "checkpoint" && !p.passed.includes(s.id);
};

/** the first checkpoint that closes the way (only in a lesson that requires answers), else -1 */
function gateOf(lesson: Lesson, passed: readonly string[]): number {
  if (!settingsOf(lesson).requireAnswers) return -1;
  return lesson.scenes.findIndex((s) => s.type === "checkpoint" && !passed.includes(s.id));
}

/** the last scene the student may open now */
export function limitOf(lesson: Lesson, p: Progress): number {
  const last = lesson.scenes.length - 1;
  const gate = gateOf(lesson, p.passed);
  const cap = gate < 0 ? last : gate;
  return settingsOf(lesson).skipAhead || p.done ? cap : Math.min(p.furthest, cap);
}

/** why scene `i` cannot be opened now: a checkpoint before it must be answered, or it is not reached yet; null when it can */
export function lockOf(lesson: Lesson, p: Progress, i: number): "answer" | "notYet" | null {
  if (i <= limitOf(lesson, p)) return null;
  const gate = gateOf(lesson, p.passed);
  return gate >= 0 && i > gate ? "answer" : "notYet";
}

/** the student stands at a checkpoint that must be answered first */
export const blocked = (lesson: Lesson, p: Progress) => settingsOf(lesson).requireAnswers && isOpenCheckpoint(lesson, p, p.at);

export const canGo = (lesson: Lesson, p: Progress, i: number) => i >= 0 && i <= limitOf(lesson, p);

/** open a scene (one the student may not open: the progress comes back unchanged) */
export const goTo = (lesson: Lesson, p: Progress, i: number): Progress => (canGo(lesson, p, i) ? { ...p, at: i } : p);

/** the scene after this one ended, or was skipped: the next one, past checkpoints already answered; at the end, the lesson is done */
export function advance(lesson: Lesson, p: Progress): Progress {
  if (blocked(lesson, p)) return p;
  let i = p.at + 1;
  while (i < lesson.scenes.length && lesson.scenes[i].type === "checkpoint" && !isOpenCheckpoint(lesson, p, i)) i++;
  if (i >= lesson.scenes.length) return { ...p, done: true, furthest: lesson.scenes.length - 1 };
  return { ...p, at: i, furthest: Math.max(p.furthest, i) };
}

/** an answer to the checkpoint on screen; right, the checkpoint is passed (the student still presses Continue) */
export function answer(lesson: Lesson, p: Progress, choice: number): { correct: boolean; progress: Progress } {
  const s = lesson.scenes[p.at];
  if (s?.type !== "checkpoint") return { correct: false, progress: p };
  const correct = choice === s.answer;
  return { correct, progress: correct && !p.passed.includes(s.id) ? { ...p, passed: [...p.passed, s.id] } : p };
}

/** where "Watch again" goes from the checkpoint at `i`: its `replay` scene, else the nearest scene before it that is not a checkpoint */
export function replayOf(lesson: Lesson, i: number): number {
  const s = lesson.scenes[i];
  if (s?.type === "checkpoint" && s.replay) {
    const r = lesson.scenes.findIndex((x) => x.id === s.replay);
    if (r >= 0 && r < i) return r;
  }
  for (let j = i - 1; j >= 0; j--) if (lesson.scenes[j].type !== "checkpoint") return j;
  return 0;
}

/** how much of the lesson has been reached, 0 to 1 */
export const reached = (lesson: Lesson, p: Progress) => (p.done ? 1 : lesson.scenes.length <= 1 ? 0 : p.furthest / (lesson.scenes.length - 1));

/** a saved progress made safe for this lesson (the lesson may have changed since): unknown checkpoints dropped, and nothing past a
 *  checkpoint the lesson requires and that is not answered */
export function restore(lesson: Lesson, raw: unknown): Progress {
  if (!raw || typeof raw !== "object") return fresh();
  const r = raw as Partial<Progress>;
  const ids = new Set(lesson.scenes.filter((s) => s.type === "checkpoint").map((s) => s.id));
  const passed = Array.isArray(r.passed) ? r.passed.filter((x): x is string => typeof x === "string" && ids.has(x)) : [];
  const last = lesson.scenes.length - 1;
  const gate = gateOf(lesson, passed);
  const int = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0);
  const furthest = Math.min(int(r.furthest), gate < 0 ? last : gate);
  const p: Progress = { at: 0, furthest, passed, done: r.done === true && gate < 0 };
  return { ...p, at: Math.min(int(r.at), limitOf(lesson, p)) };
}

/** what is wrong in a lesson's content (an empty list when nothing is); its shape is checked first, by core/parse.ts */
export function problems(lesson: Lesson): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const map = lesson.map;
  lesson.scenes.forEach((s, i) => {
    if (seen.has(s.id)) out.push(`scene ${i + 1}: the id "${s.id}" is used twice`);
    seen.add(s.id);
    if (s.type === "checkpoint") {
      if (s.options.length < 2) out.push(`${s.id}: a question needs two options at least`);
      if (!Number.isInteger(s.answer) || s.answer < 0 || s.answer >= s.options.length) out.push(`${s.id}: the answer is not one of the options`);
      const r = s.replay ? lesson.scenes.findIndex((x) => x.id === s.replay) : -1;
      if (s.replay && r < 0) out.push(`${s.id}: no scene "${s.replay}" to replay`);
      else if (s.replay && r >= i) out.push(`${s.id}: "replay" must be a scene before the checkpoint`);
    }
    if (s.type === "map") {
      if (!map) out.push(`${s.id}: a map scene in a lesson without a map`);
      for (const r of [...(s.shown ?? []), ...(s.regions ?? []).map((x) => x.region), ...(s.focus?.keep ?? [])])
        if (map && !map.regions[r]) out.push(`${s.id}: no region "${r}"`);
      const placeRefs = [...(s.known ?? []), ...[...(s.places ?? []), ...(s.pulses ?? []), ...(s.points ?? [])].map((x) => x.place)];
      for (const pl of placeRefs) if (map && !map.places[pl]) out.push(`${s.id}: no place "${pl}"`);
    }
    if (s.type === "timeline" && s.highlight !== undefined && (s.highlight < 0 || s.highlight >= s.events.length)) out.push(`${s.id}: "highlight" is not one of the events`);
  });
  return out;
}

const KEY = (id: string) => `examBuilder.lessons.progress.${id}`;

export function loadProgress(lesson: Lesson): Progress {
  try {
    return restore(lesson, JSON.parse(localStorage.getItem(KEY(lesson.id)) ?? "null"));
  } catch {
    return fresh();
  }
}

export function saveProgress(lesson: Lesson, p: Progress) {
  try {
    localStorage.setItem(KEY(lesson.id), JSON.stringify(p));
  } catch {}
}

/** forget everything the student did in the lesson: it starts again, questions unanswered */
export function resetProgress(lesson: Lesson) {
  try {
    localStorage.removeItem(KEY(lesson.id));
  } catch {}
}
