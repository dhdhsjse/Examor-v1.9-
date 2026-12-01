import { problems } from "./progress";
import { DIORAMA_PATHS, DIORAMAS, SUBJECTS, type Lesson, type LonLat } from "./types";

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
  const color = (o: Record<string, unknown>, where: string) => {
    if (o.color !== undefined && (typeof o.color !== "string" || !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(o.color))) bad(where, '"color" must be like "#d9a441"');
  };
  const camera = (v: unknown, where: string) => {
    if (!isObj(v)) return bad(where, "must be { center, span }");
    point(v.center, `${where} center`);
    if (typeof v.span !== "number" || !(v.span > 0)) bad(where, '"span" must be a number above 0');
    num(v, "tilt", where);
    num(v, "rotate", where);
    if (typeof v.tilt === "number" && (v.tilt < 0 || v.tilt > 60)) bad(where, '"tilt" must be from 0 to 60 degrees');
  };
  const ease = (o: Record<string, unknown>, where: string) => {
    if (o.ease !== undefined && o.ease !== "smooth" && o.ease !== "whip" && o.ease !== "gentle" && o.ease !== "arrive") bad(where, '"ease" must be "smooth", "whip", "gentle" or "arrive"');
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
      bool(L.settings, "sounds", "settings");
    }
  }

  if (L.map !== undefined) {
    if (!isObj(L.map)) bad("lesson", '"map" must be an object');
    else {
      const M = L.map;
      if (M.look !== undefined && M.look !== "parchment" && M.look !== "atlas") bad("map", '"look" must be "parchment" or "atlas"');
      str(M, "haze", "map", true);
      if (M.world !== undefined && (typeof M.world !== "string" || !/^[a-z0-9-]+$/.test(M.world)))
        bad("map", '"world" must be the name of a shared world map, like "earth"');
      if (M.tiles !== undefined) {
        const T = M.tiles;
        if (!isObj(T) || typeof T.dir !== "string" || !isObj(T.world) || typeof T.world.src !== "string" || !Array.isArray(T.levels))
          bad("map", '"tiles" must be { dir, world: { src, ppd }, levels }');
        else
          objList(T, "levels", "map tiles", (l, lw) => {
            num(l, "z", lw, false);
            num(l, "ppd", lw, false);
            num(l, "deg", lw, false);
            strList(l, "tiles", lw, false);
          });
        if (isObj(T)) str(T, "credit", "map tiles", true);
      }
      objList(M, "labels", "map", (l, lw) => {
        str(l, "text", lw);
        point(l.at, `${lw} at`);
        num(l, "size", lw);
        num(l, "rotate", lw);
        if (l.kind !== undefined && l.kind !== "sea" && l.kind !== "land") bad(lw, '"kind" must be "sea" or "land"');
      });
      lines(M, "water", "map", 3, false);
      lines(M, "land", "map", 3);
      lines(M, "borders", "map", 2);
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
          // one outline, or a list of outlines
          if (Array.isArray(r.shape) && Array.isArray(r.shape[0]) && Array.isArray(r.shape[0][0]))
            r.shape.forEach((ring: unknown, j: number) => line(ring, `${w} shape ${j + 1}`, 3));
          else line(r.shape, `${w} shape`, 3);
          point(r.from, `${w} from`);
          bool(r, "hatch", w);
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
        objList(s, "sounds", w, (x, xw) => {
          str(x, "src", xw);
          num(x, "at", xw, false);
          num(x, "volume", xw);
        });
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
            ease(s.camera, `${w} camera`);
            objList(s.camera, "then", `${w} camera`, (m, mw) => {
              camera(m.to, `${mw} to`);
              num(m, "at", mw, false);
              num(m, "duration", mw);
              ease(m, mw);
            });
          }
          if (s.intro !== undefined && s.intro !== "rise" && s.intro !== "none") bad(w, '"intro" must be "rise" or "none"');
          if (s.outro !== undefined) {
            if (!isObj(s.outro) || (s.outro.kind !== "dive" && s.outro.kind !== "clouds")) bad(w, '"outro" must be { kind: "dive" or "clouds", at? }');
            else num(s.outro, "at", `${w} outro`);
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
          if (s.year !== undefined) {
            if (!isObj(s.year)) bad(w, '"year" must be { text, at?, until? }');
            else {
              str(s.year, "text", `${w} year`);
              num(s.year, "at", `${w} year`);
              num(s.year, "until", `${w} year`);
            }
          }
          if (s.focus !== undefined) {
            if (!isObj(s.focus)) bad(w, '"focus" must be { keep, at? }');
            else {
              strList(s.focus, "keep", `${w} focus`, false);
              num(s.focus, "at", `${w} focus`);
            }
          }
          objList(s, "lines", w, (l, lw) => {
            line(l.points, `${lw} points`, 2);
            num(l, "at", lw);
            num(l, "duration", lw);
            num(l, "bend", lw);
            bool(l, "arrow", lw);
            color(l, lw);
            if (l.label !== undefined) {
              if (!isObj(l.label)) bad(lw, '"label" must be { text, at }');
              else {
                str(l.label, "text", `${lw} label`);
                point(l.label.at, `${lw} label at`);
              }
            }
          });
          objList(s, "pulses", w, (p, pw) => (str(p, "place", pw), num(p, "at", pw), num(p, "count", pw), bool(p, "big", pw), color(p, pw)));
          objList(s, "points", w, (p, pw) => (str(p, "place", pw), str(p, "title", pw), str(p, "n", pw, true), num(p, "at", pw), bool(p, "below", pw)));
          break;
        case "diorama": {
          const anchors: readonly string[] | undefined = (DIORAMAS as Record<string, readonly string[]>)[s.model as string];
          if (!anchors) bad(w, `"model" must be ${Object.keys(DIORAMAS).map((x) => `"${x}"`).join(", ")}`);
          const dcam = (v: unknown, cw: string) => {
            if (!isObj(v)) return bad(cw, "must be { look, dist, tilt?, turn?, fov? }");
            if (!Array.isArray(v.look) || v.look.length !== 2 || !v.look.every((n) => typeof n === "number" && Number.isFinite(n))) bad(cw, '"look" must be [east, south] in metres');
            if (typeof v.dist !== "number" || !(v.dist > 0)) bad(cw, '"dist" must be a number above 0');
            num(v, "tilt", cw);
            num(v, "turn", cw);
            num(v, "fov", cw);
            if (typeof v.tilt === "number" && (v.tilt < 0 || v.tilt > 80)) bad(cw, '"tilt" must be from 0 to 80 degrees');
            if (typeof v.fov === "number" && (v.fov < 15 || v.fov > 90)) bad(cw, '"fov" must be from 15 to 90 degrees');
          };
          if (!isObj(s.camera)) bad(w, '"camera" must be { from, to?, at?, duration? }');
          else {
            dcam(s.camera.from, `${w} camera from`);
            if (s.camera.to !== undefined) dcam(s.camera.to, `${w} camera to`);
            num(s.camera, "at", `${w} camera`);
            num(s.camera, "duration", `${w} camera`);
            ease(s.camera, `${w} camera`);
            objList(s.camera, "then", `${w} camera`, (m, mw) => (dcam(m.to, `${mw} to`), num(m, "at", mw, false), num(m, "duration", mw), ease(m, mw)));
          }
          if (s.intro !== undefined && s.intro !== "rise" && s.intro !== "clouds") bad(w, '"intro" must be "rise" or "clouds"');
          if (s.outro !== undefined) {
            if (!isObj(s.outro) || (s.outro.kind !== "dive" && s.outro.kind !== "clouds")) bad(w, '"outro" must be { kind: "dive" or "clouds", at? }');
            else num(s.outro, "at", `${w} outro`);
          }
          bool(s, "stats", w);
          objList(s, "labels", w, (l, lw) => {
            str(l, "anchor", lw);
            if (anchors && typeof l.anchor === "string" && !anchors.includes(l.anchor)) bad(lw, `"anchor" must be one of ${anchors.join(", ")}`);
            str(l, "text", lw);
            str(l, "kicker", lw, true);
            num(l, "at", lw);
            num(l, "until", lw);
          });
          const paths: readonly string[] = (DIORAMA_PATHS as Record<string, readonly string[]>)[s.model as string] ?? [];
          objList(s, "lines", w, (l, lw) => {
            str(l, "path", lw);
            if (anchors && typeof l.path === "string" && !paths.includes(l.path))
              bad(lw, paths.length ? `"path" must be one of ${paths.join(", ")}` : `"path": the model "${s.model}" has no lines`);
            num(l, "at", lw);
            num(l, "duration", lw);
            color(l, lw);
          });
          objList(s, "pulses", w, (p, pw) => {
            str(p, "anchor", pw);
            if (anchors && typeof p.anchor === "string" && !anchors.includes(p.anchor)) bad(pw, `"anchor" must be one of ${anchors.join(", ")}`);
            num(p, "at", pw);
            num(p, "count", pw);
            color(p, pw);
          });
          objList(s, "cards", w, (c, cw) => {
            num(c, "at", cw, false);
            num(c, "until", cw);
            str(c, "kicker", cw, true);
            str(c, "title", cw);
            str(c, "text", cw, true);
            if (c.side !== undefined && c.side !== "start" && c.side !== "end") bad(cw, '"side" must be "start" or "end"');
          });
          break;
        }
        case "compare":
          str(s, "title", w, true);
          num(s, "step", w);
          if (s.order !== undefined && s.order !== "pairs" && s.order !== "sides") bad(w, '"order" must be "pairs" or "sides"');
          if (!Array.isArray(s.sides) || s.sides.length !== 2) bad(w, '"sides" must be a list of two columns');
          else
            objList(s, "sides", w, (c, cw) => {
              str(c, "title", cw);
              str(c, "kicker", cw, true);
              color(c, cw);
              num(c, "at", cw);
              strList(c, "items", cw);
              if (c.person !== undefined) {
                if (!isObj(c.person)) bad(cw, '"person" must be { name, role?, image? }');
                else {
                  str(c.person, "name", `${cw} person`);
                  str(c.person, "role", `${cw} person`, true);
                  str(c.person, "image", `${cw} person`, true);
                }
              }
              if (c.count !== undefined) {
                if (!isObj(c.count)) bad(cw, '"count" must be { from, to, label? }');
                else {
                  num(c.count, "from", `${cw} count`, false);
                  num(c.count, "to", `${cw} count`, false);
                  str(c.count, "label", `${cw} count`, true);
                }
              }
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
          bad(w, '"type" must be "title", "map", "diorama", "timeline", "compare" or "checkpoint"');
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
