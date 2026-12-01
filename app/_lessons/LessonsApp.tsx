"use client";

import Link from "next/link";
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { useAppLang } from "@/app/_lang/appLang";
import { importLesson, loadLibrary, removeImported, type Entry } from "./core/library";
import { loadProgress, reached, resetProgress } from "./core/progress";
import { SUBJECTS, type Lesson, type Subject } from "./core/types";
import { CourseArt } from "./CourseArt";
import { dirOf, makeT } from "./i18n";
import "./lessons.css";
import "./courses.css";

// The player (3D scenes, maps, sounds: most of this section's code) is loaded only when a session opens, so the list of courses shows
// without waiting for it. Once the list is up it is fetched in the background, so opening a session is not slower than before.
const loadPlayer = () => import("./player/Player");
const Player = lazy(() => loadPlayer().then((m) => ({ default: m.Player })));

// The Videos section of the Labs (/lessons), in the Labs hub's look: one course per subject (math, history, geography, and "Other" when
// a lesson has none). A course opens its own page (/lessons?course=history, so Back returns to the list) with its sessions in order and
// how far the student got; a session plays full window. "Add a lesson file" imports a lesson with no new version of the app.
export default function LessonsApp() {
  const lang = useAppLang();
  const t = makeT(lang);
  const dir = dirOf(lang);
  const [lib, setLib] = useState<{ entries: Entry[]; errors: string[] } | null>(null);
  const [open, setOpen] = useState<Lesson | null>(null);
  const [course, setCourse] = useState<Course | null>(courseInUrl);
  const [note, setNote] = useState<{ ok: boolean; text: string; details?: string[] } | null>(null);

  const reload = useCallback(() => loadLibrary().then(setLib), []);
  useEffect(() => {
    void reload();
  }, [reload]);
  useEffect(() => {
    const later = window.setTimeout(() => void loadPlayer().catch(() => {}), 800);
    return () => window.clearTimeout(later);
  }, []);

  const add = async () => {
    const appIds = new Set((lib?.entries ?? []).filter((e) => e.source === "app").map((e) => e.lesson.id));
    try {
      const r = await importLesson(appIds);
      if (!r) return;
      if (r.ok) setNote({ ok: true, text: t(r.replaced ? "updated" : "added", { title: r.lesson.title }) });
      else setNote({ ok: false, text: t("importFailed"), details: r.errors });
      await reload();
    } catch (e) {
      setNote({ ok: false, text: t("importFailed"), details: [e instanceof Error ? e.message : String(e)] });
    }
  };

  useEffect(() => {
    const back = () => setCourse(courseInUrl());
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);
  const enter = (c: Course) => {
    history.pushState(null, "", `?course=${c}`);
    setCourse(c);
    window.scrollTo(0, 0);
  };

  const remove = async (id: string) => {
    await removeImported(id);
    await reload();
  };

  if (open)
    return (
      // while its code comes (a click before the background fetch ended): the player's dark page
      <Suspense fallback={<div className="ls-player" />}>
        <Player lesson={open} t={t} uiDir={dir} onClose={() => setOpen(null)} />
      </Suspense>
    );
  const entries = lib?.entries ?? [];
  const courses: Course[] = [...SUBJECTS, ...(entries.some((e) => !e.lesson.subject) ? (["other"] as const) : [])];
  const sessionsOf = (c: Course) => entries.filter((e) => (e.lesson.subject ?? "other") === c);
  const count = (n: number) => (n === 0 ? t("noSessions") : n === 1 ? t("oneSession") : t("sessions", { n }));
  const notes = (
    <>
      {note && (
        <div className={`cr-note${note.ok ? "" : " cr-note--bad"}`} role="status">
          <div className="cr-note-head">
            <span>{note.text}</span>
            <button type="button" className="cr-note-x" aria-label={t("close")} onClick={() => setNote(null)}>
              ×
            </button>
          </div>
          {note.details && (
            <ul dir="ltr">
              {note.details.map((d, i) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      {lib?.errors.map((e) => (
        <div key={e} className="cr-note cr-note--bad" dir="ltr">
          {e}
        </div>
      ))}
    </>
  );

  // a course's own page: its colour over the whole page, its picture playing, its sessions
  if (course && lib) {
    const list = sessionsOf(course);
    return (
      <div key={course} className="cr cr--course" dir={dir} lang={lang} style={{ "--c": COLOR[course] } as React.CSSProperties}>
        <header className="cr-bar cr-rise">
          <button type="button" className="cr-back" onClick={() => history.back()}>
            <BackIcon />
            {t("title")}
          </button>
        </header>
        <main className="cr-main">
          <div className="cr-hero cr-rise" style={rise(1)}>
            <div className="cr-hero-art">
              <CourseArt subject={course} />
            </div>
            <div className="cr-hero-text">
              <h1 className="cr-title">{t(course)}</h1>
              <span className="cr-count">{count(list.length)}</span>
            </div>
          </div>
          {notes}
          {list.length === 0 ? (
            <p className="cr-empty cr-rise" style={rise(2)}>
              {t("noSessions")}
            </p>
          ) : (
            <ol className="cr-sessions cr-rise" style={rise(2)}>
              {list.map(({ lesson: l, source }, k) => (
                <Session key={l.id} lesson={l} n={k + 1} imported={source === "imported"} t={t} onOpen={() => setOpen(l)} onRemove={() => remove(l.id)} />
              ))}
            </ol>
          )}
        </main>
      </div>
    );
  }

  // the list of courses: each card a stack (a playlist), with how many sessions it holds
  return (
    <div className="cr" dir={dir} lang={lang}>
      <header className="cr-bar cr-rise">
        <Link href="/labs" className="cr-back">
          <BackIcon />
          {t("labs")}
        </Link>
        <button type="button" className="cr-add" onClick={add}>
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            <path d="M7 2v10M2 7h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          {t("addLesson")}
        </button>
      </header>
      <main className="cr-main">
        <h1 className="cr-title cr-rise" style={rise(1)}>
          {t("title")}
        </h1>
        {notes}
        {!lib ? (
          <p className="cr-muted">{t("loading")}</p>
        ) : (
          <div className="cr-courses">
            {courses.map((c, n) => {
              const k = sessionsOf(c).length;
              return (
                <div key={c} className="cr-rise" style={rise(n + 2)}>
                  <button type="button" className="cr-course" style={{ "--c": COLOR[c] } as React.CSSProperties} onClick={() => enter(c)}>
                    <span className="cr-thumb">
                      <CourseArt subject={c} />
                      <span className="cr-pl" aria-hidden="true">
                        <svg width="14" height="14" viewBox="0 0 14 14">
                          <path d="M1.5 3h8M1.5 7h8M1.5 11h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                          <path d="M9.5 9v4.4l3.6 -2.2z" fill="currentColor" />
                        </svg>
                        {k}
                      </span>
                    </span>
                    <span className="cr-foot">
                      <span className="cr-foot-text">
                        <strong>{t(c)}</strong>
                        <span className="cr-count">{count(k)}</span>
                      </span>
                      <span className="cr-chev" aria-hidden="true">
                        <svg width="16" height="16" viewBox="0 0 16 16">
                          <path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </span>
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

type Course = Subject | "other";
const courseInUrl = (): Course | null => {
  const c = new URLSearchParams(location.search).get("course");
  return c === "other" || (SUBJECTS as readonly string[]).includes(c ?? "") ? (c as Course) : null;
};

const BackIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
    <path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const COLOR: Record<Course, string> = { math: "#5b4ff0", history: "#b7791f", geography: "#1d8fb5", other: "#7a68d8" };
const rise = (n: number) => ({ "--d": `${n * 40}ms` }) as React.CSSProperties;

// One session of a course: its number, its title, and where the student is in it (a bar while under way, a tick once done). The
// title keeps its own direction (an Arabic lesson in the English interface) but lines up with the interface's side. A finished
// session offers Reset: its arrow turns, the pill fades, then the progress is cleared and the row comes back as a fresh "Start".
const RESET_MS = 520;
function Session(p: { lesson: Lesson; n: number; imported: boolean; t: ReturnType<typeof makeT>; onOpen: () => void; onRemove: () => void }) {
  const { lesson: l, t } = p;
  const [phase, setPhase] = useState<"idle" | "leaving" | "fresh">("idle");
  useEffect(() => {
    if (phase !== "leaving") return;
    const id = window.setTimeout(() => {
      resetProgress(l);
      setPhase("fresh");
    }, RESET_MS);
    return () => window.clearTimeout(id);
  }, [phase, l]);
  const prog = loadProgress(l);
  const r = reached(l, prog);
  const textDir = l.lang === "ar" ? "rtl" : "ltr";
  const state = prog.done ? "done" : r > 0 ? "resume" : "start";
  return (
    <li className={`cr-session-wrap${state === "done" ? " cr-session-wrap--reset" : ""}`}>
      <button type="button" className={`cr-session cr-session--${state}${phase === "fresh" ? " cr-session--fresh" : ""}`} onClick={p.onOpen}>
        <span className="cr-num" aria-hidden="true">
          {prog.done ? (
            <svg width="14" height="14" viewBox="0 0 14 14">
              <path d="M3 7.5l2.6 2.6L11 4.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ) : (
            String(p.n).padStart(2, "0")
          )}
        </span>
        <span className="cr-session-text" lang={l.lang}>
          <strong dir={textDir}>{l.title}</strong>
          {(l.subtitle || p.imported) && (
            <span className="cr-sub">
              {l.subtitle && <span dir={textDir}>{l.subtitle}</span>}
              {p.imported && <span className="cr-tag">{t("imported")}</span>}
            </span>
          )}
          {state === "resume" && (
            <span className="cr-bar-mini" aria-hidden="true">
              <span style={{ width: `${Math.round(r * 100)}%` }} />
            </span>
          )}
        </span>
        {state !== "done" && (
          <span className="cr-go">
            {t(state)}
            <svg width="12" height="12" viewBox="0 0 18 18" aria-hidden="true">
              <path d="M5 3.2v11.6a.6.6 0 0 0 .9.5l9.2-5.8a.6.6 0 0 0 0-1L5.9 2.7a.6.6 0 0 0-.9.5z" fill="currentColor" />
            </svg>
          </span>
        )}
      </button>
      {state === "done" && (
        <button
          type="button"
          className={`cr-reset${phase === "leaving" ? " cr-reset--leaving" : ""}`}
          title={t("resetHint")}
          disabled={phase === "leaving"}
          onClick={() => setPhase("leaving")}
        >
          <svg width="13" height="13" viewBox="0 0 18 18" fill="none" aria-hidden="true">
            <path d="M3.5 9a5.5 5.5 0 1 0 1.7-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <path d="M4.6 1.8l.6 3.4-3.4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {t("reset")}
        </button>
      )}
      {p.imported && (
        <button type="button" className="cr-remove" aria-label={t("remove")} title={t("remove")} onClick={p.onRemove}>
          <svg width="12" height="12" viewBox="0 0 14 14" aria-hidden="true">
            <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
      )}
    </li>
  );
}
