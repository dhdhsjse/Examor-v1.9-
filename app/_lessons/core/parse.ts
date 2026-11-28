import { problems } from "./progress";
import { SUBJECTS, type Lesson, type LonLat } from "./types";

// A lesson file read from anywhere (the app's own files, or one the user imports) is only played once it is known to be a lesson:
// every field of the right kind, then its content consistent (core/progress.ts `problems`). The errors say where, for whoever wrote it.

export type Parsed = { ok: true; lesson: Lesson } | { ok: false; errors: string[] };

const MAX_ERRORS = 20;

export function parseLesson(raw: unknown): Parsed {
  const errors: string[] = [];
  const bad = (where: string, what: string) => void (errors.length < MAX_ERRORS && errors.push(`${where}: ${what}`));

  const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
  const str = (o: Record<string, unknown>, k: string, where: string, optional = false) => {
    if (o[k] === undefined && optional) return;
    if (typeof o[k] !== "string" || (!optional && !(o[k] as string).trim())) bad(where, `"${k}" must be text`);
  };
  const num = (o: Record<string, unknown>, k: string, where: string, optional = true) => {
    if (o[k] === undefined && optional) return;
    if (typeof o[k] !== "number" || !Number.isFinite(o[k])) bad(where, `"${k}" must be a number`);
  };
  const bool = (o: Record<string, unknown>, k: string, where: string) => {
    if (o[k] !== undefined && typeof o[k] !== "boolean") bad(where, `"${k}" must be true or false`);
  };
  const strList = (o: Record<string, unknown>, k: string, where: string, optional = true) => {
    if (o[k] === undefined && optional) return;
    if (!Array.isArray(o[k]) || !(o[k] as unknown[]).every((x) => typeof x === "string")) bad(where, `"${k}" must be a list of texts`);
  };
  const isPoint = (v: unknown): v is LonLat =>
    Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === "number" && Number.isFinite(n)) && Math.abs(v[0]) <= 180 && Math.abs(v[1]) <= 90;
  const point = (v: unknown, where: string) => {
    if (!isPoint(v)) bad(where, "a point is [longitude, latitude]");
  };
  const line = (v: unknown, where: string, min: number) => {
    if (!Array.isArray(v) || v.length < min) return bad(where, `needs ${min} points at least`);
    v.forEach((p, i) => point(p, `${where} point ${i + 1}`));
  };
  const lines = (o: Record<string, unknown>, k: string, where: string, min: number, optional = true) => {
    if (o[k] === undefined && optional) return;
    if (!Array.isArray(o[k])) return bad(where, `"${k}" must be a list`);
    (o[k] as unknown[]).forEach((l, i) => line(l, `${where} ${k} ${i + 1}`, min));
  };
  const objList = (o: Record<string, unknown>, k: string, where: string, each: (x: Record<string, unknown>, w: string) => void) => {
    if (o[k] === undefined) return;
    if (!Array.isArray(o[k])) return bad(where, `"${k}" must be a list`);
    (o[k] as unknown[]).forEach((x, i) => (isObj(x) ? each(x, `${where} ${k} ${i + 1}`) : bad(where, `${k} ${i + 1} must be an object`)));
  };
  const camera = (v: unknown, where: string) => {
    if (!isObj(v)) return bad(where, "must be { center, span }");
    point(v.center, `${where} center`);
    if (typeof v.span !== "number" || !(v.span > 0)) bad(where, '"span" must be a number above 0');
  };

  if (!isObj(raw)) return { ok: false, errors: ["the file is not a lesson (it must be one JSON object)"] };
  const L = raw;
  str(L, "id", "lesson");
  if (typeof L.id === "string" && !/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(L.id)) bad("lesson", '"id" may use only letters, digits, "-" and "_"');
  str(L, "title", "lesson");
  str(L, "subtitle", "lesson", true);
  if (L.subject !== undefined && !(SUBJECTS as readonly unknown[]).includes(L.subject)) bad("lesson", `"subject" must be ${SUBJECTS.map((x) => `"${x}"`).join(", ")}`);
  if (L.lang !== "en" && L.lang !== "fr" && L.lang !== "ar") bad("lesson", '"lang" must be "en", "fr" or "ar"');
  if (typeof L.color !== "string" || !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(L.color)) bad("lesson", '"color" must be like "#d9a441"');
  if (L.settings !== undefined) {
    if (!isObj(L.settings)) bad("lesson", '"settings" must be an object');
    else {
      bool(L.settings, "skipAhead", "settings");
      bool(L.settings, "requireAnswers", "settings");
    }
  }

  if (L.map !== undefined) {
    if (!isObj(L.map)) bad("lesson", '"map" must be an object');
    else {
      const M = L.map;
      lines(M, "water", "map", 3, false);
      lines(M, "islands", "map", 3);
      lines(M, "rivers", "map", 2);
      if (!isObj(M.regions)) bad("map", '"regions" must be an object');
      else
        for (const [k, r] of Object.entries(M.regions)) {
          const w = `map region "${k}"`;
          if (!isObj(r)) {
            bad(w, "must be an object");
            continue;
          }
          line(r.shape, `${w} shape`, 3);
          point(r.from, `${w} from`);
          if (typeof r.color !== "string" || !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(r.color)) bad(w, '"color" must be like "#d9a441"');
          if (r.label !== undefined) {
            if (!isObj(r.label)) bad(w, '"label" must be { text, at }');
            else {
              str(r.label, "text", `${w} label`);
              point(r.label.at, `${w} label at`);
            }
          }
        }
      if (!isObj(M.places)) bad("map", '"places" must be an object');
      else
        for (const [k, p] of Object.entries(M.places)) {
          const w = `map place "${k}"`;
          if (!isObj(p)) {
            bad(w, "must be an object");
            continue;
          }
          str(p, "name", w);
          point(p.at, `${w} at`);
        }
    }
  }

  if (!Array.isArray(L.scenes) || L.scenes.length === 0) bad("lesson", '"scenes" must be a list of one scene at least');
  else
    L.scenes.forEach((s: unknown, i: number) => {
      const w = `scene ${i + 1}`;
      if (!isObj(s)) return bad(w, "must be an object");
      str(s, "id", w);
      if (s.type !== "checkpoint") {
        str(s, "caption", w, true);
        str(s, "audio", w, true);
        num(s, "hold", w);
      }
      switch (s.type) {
        case "title":
          str(s, "kicker", w, true);
          str(s, "title", w);
          break;
        case "timeline":
          str(s, "title", w, true);
          num(s, "highlight", w);
          if (!Array.isArray(s.events) || s.events.length === 0) bad(w, '"events" must be a list of one event at least');
          else objList(s, "events", w, (e, ew) => (str(e, "year", ew), str(e, "label", ew)));
          break;
        case "map":
          if (!isObj(s.camera)) bad(w, '"camera" must be { from, to?, at?, duration? }');
          else {
            camera(s.camera.from, `${w} camera from`);
            if (s.camera.to !== undefined) camera(s.camera.to, `${w} camera to`);
            num(s.camera, "at", `${w} camera`);
            num(s.camera, "duration", `${w} camera`);
          }
          strList(s, "shown", w);
          strList(s, "known", w);
          objList(s, "regions", w, (r, rw) => (str(r, "region", rw), num(r, "at", rw), num(r, "duration", rw)));
          objList(s, "places", w, (p, pw) => (str(p, "place", pw), num(p, "at", pw)));
          objList(s, "cards", w, (c, cw) => {
            num(c, "at", cw, false);
            num(c, "until", cw);
            str(c, "kicker", cw, true);
            str(c, "title", cw);
            str(c, "text", cw, true);
            if (c.side !== undefined && c.side !== "start" && c.side !== "end") bad(cw, '"side" must be "start" or "end"');
          });
          break;
        case "checkpoint":
          str(s, "question", w);
          strList(s, "options", w, false);
          num(s, "answer", w, false);
          str(s, "explain", w, true);
          str(s, "replay", w, true);
          break;
        default:
          bad(w, '"type" must be "title", "map", "timeline" or "checkpoint"');
      }
    });

  if (errors.length) return { ok: false, errors };
  const lesson = raw as unknown as Lesson;
  const more = problems(lesson);
  return more.length ? { ok: false, errors: more.slice(0, MAX_ERRORS) } : { ok: true, lesson };
}

/** a lesson from the text of a file */
export function parseLessonText(text: string): Parsed {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    return { ok: false, errors: [`not valid JSON (${e instanceof Error ? e.message : "unreadable"})`] };
  }
  return parseLesson(raw);
}
