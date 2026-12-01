"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useCallback, useEffect, useRef, useState } from "react";
import { enterFullscreen, exitFullscreen } from "@/app/_labkit/fullscreen";
import { advance, answer, blocked, canGo, goTo, limitOf, loadProgress, lockOf, replayOf, saveProgress, settingsOf, type Progress } from "../core/progress";
import type { CheckpointScene, Lesson } from "../core/types";
import type { T } from "../i18n";
import { prepare } from "./diorama/engine";
import { DioramaView } from "./DioramaView";
import { mapGL } from "./mapgl";
import { MapView } from "./MapView";
import { CompareView, TimelineView, TitleView } from "./scenes";
import { cueAll, hold, preload, quietly, soundsOn, stopAll } from "./sfx";

// The lesson player: plays the scenes one after the other and pauses on each checkpoint's question. The strip under the picture is
// both the progress and a scrubber: click or drag anywhere on it, inside a scene too (←/→ move 5 s). How free the student is comes
// from the lesson's settings (core/progress.ts): by default anything can be opened and any question skipped. Progress is kept in the
// browser, so a lesson can be left and taken up again. In full screen (F) the controls float over the picture and fade away while
// it plays; moving the mouse brings them back.

const HOLD = 1.5;
const STEP = 5;
// the caption is lit word by word, as if read aloud: from this moment, between these paces (seconds a word), a little after the end
const CAP_START = 0.35;
const CAP_PACE = [0.3, 0.6] as const;
const CAP_AFTER = 0.6;
const IDLE_MS = 2500; // in full screen, how long the controls stay after the mouse stops
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
// A jump inside a scene. Its tweens' updates must run (they move the camera, draw the lines, count the numbers: suppressing events, as
// GSAP's seek can, would leave them where they were), but the sounds it passes over stay silent.
const seekTo = (tl: gsap.core.Timeline, f: number) => quietly(() => tl.progress(f));

export function Player({ lesson, t, uiDir, onClose }: { lesson: Lesson; t: T; uiDir: "ltr" | "rtl"; onClose: () => void }) {
  const dir = lesson.lang === "ar" ? "rtl" : "ltr";
  const { skipAhead, requireAnswers } = settingsOf(lesson);
  const [p, setP] = useState<Progress>(() => loadProgress(lesson));
  const pRef = useRef(p);
  const [playing, setPlaying] = useState(false);
  // a lesson taken up again on a checkpoint opens on its question: there is nothing to start, and a Start button would sit over the
  // options (and do nothing, since a checkpoint does not play)
  const [started, setStarted] = useState(() => lesson.scenes[p.at].type === "checkpoint");
  const [ended, setEnded] = useState(false);
  const [nonce, setNonce] = useState(0); // a new value opens the scene on screen again
  const playingRef = useRef(playing); // for the scene that opens: start playing at once, or wait (kept by the effect on `playing`)
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const parts = useRef({ anim: false, audio: false });
  const fillRef = useRef<HTMLSpanElement | null>(null);
  // the fill of the scene on screen; the one it leaves loses its progress, or a scene scrubbed out of would stay part filled
  const fillAt = useCallback((el: HTMLSpanElement | null) => {
    if (fillRef.current && fillRef.current !== el) fillRef.current.style.removeProperty("--p");
    fillRef.current = el;
  }, []);
  const stripRef = useRef<HTMLDivElement>(null);
  const pendingSeek = useRef(0); // where the scene being opened starts (0 to 1)
  const watched = useRef({ scene: -1, frac: 0 }); // how far the furthest scene has played (for lessons that keep students from skipping)
  const drag = useRef<{ resume: boolean } | null>(null);
  const [scrubbing, setScrubbing] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const [canFull] = useState(() => typeof document !== "undefined" && document.fullscreenEnabled);
  const [full, setFull] = useState(false);
  const [idle, setIdle] = useState(false);
  const idleTimer = useRef<number | undefined>(undefined);
  const overControls = useRef(false);

  const scene = lesson.scenes[p.at];
  const isCheck = scene.type === "checkpoint";

  const commit = useCallback(
    (next: Progress) => {
      pRef.current = next;
      setP(next);
      saveProgress(lesson, next);
    },
    [lesson],
  );

  /** how far into scene `i` the student may go (0 to 1) */
  const allowedIn = useCallback(
    (i: number) => {
      const q = pRef.current;
      if (skipAhead || q.done || i < q.furthest) return 1;
      if (i > q.furthest) return 0;
      return watched.current.scene === i ? watched.current.frac : 0;
    },
    [skipAhead],
  );

  /** open scene `i` at `frac` of it; `play`: start playing (true), stay paused (false) */
  const open = useCallback(
    (i: number, frac = 0, play = true) => {
      if (!canGo(lesson, pRef.current, i)) return;
      pendingSeek.current = Math.min(frac, allowedIn(i));
      commit(goTo(lesson, pRef.current, i));
      setNonce((n) => n + 1);
      setEnded(false);
      setStarted(true);
      setPlaying(play);
    },
    [lesson, commit, allowedIn],
  );

  /** move inside the scene on screen */
  const seek = useCallback(
    (frac: number) => {
      const tl = tlRef.current;
      if (!tl) return;
      const f = Math.max(0, Math.min(frac, allowedIn(pRef.current.at), 0.999));
      seekTo(tl, f);
      fillRef.current?.style.setProperty("--p", String(f));
      parts.current.anim = false;
      const a = audioRef.current;
      if (a) {
        const at = tl.time();
        a.currentTime = Number.isFinite(a.duration) ? Math.min(at, a.duration) : at;
        parts.current.audio = Number.isFinite(a.duration) && at >= a.duration;
      }
    },
    [allowedIn],
  );

  const next = useCallback(() => {
    const before = pRef.current;
    const after = advance(lesson, before);
    commit(after);
    if (after.at === before.at) {
      if (after.done) {
        setEnded(true);
        setPlaying(false);
      }
    } else {
      pendingSeek.current = 0;
      setNonce((n) => n + 1);
    }
  }, [lesson, commit]);

  // a scene ends when its animation and its narration have both ended
  const finish = useCallback(
    (part: "anim" | "audio") => {
      parts.current[part] = true;
      if (parts.current.anim && parts.current.audio) next();
    },
    [next],
  );

  const onTimeline = useCallback(
    (tl: gsap.core.Timeline) => {
      const s = lesson.scenes[pRef.current.at];
      if (s.type !== "checkpoint" && s.sounds) cueAll(tl, s.sounds);
      // the caption's words lit one after the other over the scene; a scene too short for its caption waits for the reader
      // (read from the page: the scene builds its timeline before the caption's own ref is set, the caption coming after it)
      const words = rootRef.current?.querySelectorAll<HTMLElement>(".ls-caption .ls-cap-w");
      if (words?.length) {
        const content = tl.duration();
        const pace = Math.min(CAP_PACE[1], Math.max(CAP_PACE[0], (content - CAP_START - CAP_AFTER) / words.length));
        words.forEach((w, i) => {
          const t = CAP_START + i * pace;
          tl.fromTo(w, { "--k": 0 }, { "--k": 1, duration: 0.12, ease: "none" }, t).to(w, { "--k": 0, duration: 0.3, ease: "none" }, t + pace);
        });
        const end = CAP_START + words.length * pace + CAP_AFTER;
        if (end > content) tl.to({}, { duration: end - content }, content);
      }
      tl.to({}, { duration: s.type === "checkpoint" ? 0 : (s.hold ?? HOLD) });
      tl.eventCallback("onUpdate", () => {
        const pr = tl.progress();
        fillRef.current?.style.setProperty("--p", String(pr));
        const q = pRef.current;
        if (q.at === q.furthest) {
          if (watched.current.scene !== q.at) watched.current = { scene: q.at, frac: 0 };
          watched.current.frac = Math.max(watched.current.frac, pr);
        }
      });
      tl.eventCallback("onComplete", () => finish("anim"));
      tlRef.current = tl;
      const f = pendingSeek.current;
      pendingSeek.current = 0;
      if (f > 0) {
        seekTo(tl, Math.min(f, 0.999));
        fillRef.current?.style.setProperty("--p", String(f));
      }
      if (playingRef.current) tl.play();
    },
    [lesson, finish],
  );

  // each time a scene opens: its narration (from where the animation starts), and nothing of the last one's
  useEffect(() => {
    const s = lesson.scenes[p.at];
    parts.current = { anim: false, audio: s.type === "checkpoint" || !s.audio };
    if (s.type === "checkpoint") tlRef.current = null;
    if (!tlRef.current) fillRef.current?.style.setProperty("--p", "0");
    if (s.type === "checkpoint" || !s.audio) return;
    const a = new Audio(s.audio);
    a.currentTime = tlRef.current?.time() ?? 0;
    a.onended = () => finish("audio");
    a.onerror = () => finish("audio"); // a missing file must not stop the lesson
    audioRef.current = a;
    if (playingRef.current) a.play().catch(() => {});
    return () => {
      a.pause();
      a.onended = a.onerror = null;
      audioRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.at, nonce]);

  // a scene's effects end with it, and all sound ends when the lesson closes
  useEffect(() => {
    stopAll();
  }, [p.at, nonce]);
  useEffect(() => () => stopAll(), []);
  useEffect(() => {
    hold(!playing);
  }, [playing]);

  useEffect(() => {
    // the world's coarse picture (map.tiles), fetched and sent to the graphics card as the lesson opens (while its first scenes play), so
    // the first map scene does not wait for it
    if (lesson.map?.tiles) mapGL()?.picture(lesson.map.tiles.dir + lesson.map.tiles.world.src, true);
    // a diorama's model is built as the lesson opens too (about half a second), then made ready on the graphics card in the
    // background, in short steps, before its scene comes (diorama/PERFORMANCE.md)
    const models = [...new Set(lesson.scenes.flatMap((s) => (s.type === "diorama" ? [s.model] : [])))];
    // (the background part failing only means the scene does that work itself when it opens)
    const prep = models.length ? window.setTimeout(() => models.forEach((m) => prepare(m).catch((err) => console.warn("diorama: preparing", m, err))), 60) : undefined;
    soundsOn(lesson.settings?.sounds !== false);
    if (lesson.settings?.sounds !== false) preload(lesson.scenes.flatMap((s) => (s.type !== "checkpoint" && s.sounds ? s.sounds.map((x) => x.src) : [])));
    return () => window.clearTimeout(prep);
  }, [lesson]);

  useEffect(() => {
    playingRef.current = playing;
    const tl = tlRef.current;
    if (tl) tl.paused(!playing);
    const a = audioRef.current;
    if (a) {
      if (playing) a.play().catch(() => {});
      else a.pause();
    }
  }, [playing]);

  const toggle = useCallback(() => {
    if (isCheck || ended) return;
    setStarted(true);
    setPlaying((v) => !v);
  }, [isCheck, ended]);
  const back = useCallback(() => open(Math.max(0, pRef.current.at - 1)), [open]);

  // ---- full screen ----

  useEffect(() => {
    const sync = () => setFull(document.fullscreenElement === rootRef.current);
    document.addEventListener("fullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      void exitFullscreen();
    };
  }, []);
  const toggleFull = useCallback(() => {
    if (document.fullscreenElement) void exitFullscreen();
    else void enterFullscreen(rootRef.current);
  }, []);

  // the controls hide only in full screen, while the lesson plays, once the mouse has rested a moment
  const hideable = full && playing && !scrubbing;
  const arm = useCallback(() => {
    window.clearTimeout(idleTimer.current);
    if (hideable) idleTimer.current = window.setTimeout(() => !overControls.current && setIdle(true), IDLE_MS);
  }, [hideable]);
  /** show the controls again (the mouse moved, a key was pressed) */
  const wake = useCallback(() => {
    setIdle(false);
    arm();
  }, [arm]);
  useEffect(() => {
    arm();
    return () => window.clearTimeout(idleTimer.current);
  }, [arm]);

  /** ←/→: 5 s back or on, inside the scene; back from its first moments goes to the scene before */
  const step = useCallback(
    (sec: number) => {
      const tl = tlRef.current;
      if (!tl || isCheck || ended) {
        if (sec < 0) back();
        return;
      }
      if (sec < 0 && tl.time() < 1 && pRef.current.at > 0) return back();
      seek((tl.time() + sec) / tl.duration());
    },
    [isCheck, ended, back, seek],
  );

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("button") && (e.key === " " || e.key === "Enter")) return;
      wake();
      const forward = dir === "rtl" ? "ArrowLeft" : "ArrowRight";
      const backward = dir === "rtl" ? "ArrowRight" : "ArrowLeft";
      if (e.key === " ") {
        e.preventDefault();
        toggle();
      } else if (e.key === forward) step(STEP);
      else if (e.key === backward) step(-STEP);
      else if (e.key === "f" || e.key === "F") toggleFull();
      else if (e.key === "Escape" && !document.fullscreenElement) onClose(); // in full screen, Escape only leaves it
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [toggle, step, onClose, dir, wake, toggleFull]);

  // ---- the strip as a scrubber ----

  /** the scene under x on the strip, and how far into it */
  const hitAt = (x: number): { i: number; frac: number } | null => {
    const segs = [...(stripRef.current?.querySelectorAll<HTMLElement>("[data-seg]") ?? [])];
    let best: { i: number; frac: number; d: number } | null = null;
    for (const el of segs) {
      const r = el.getBoundingClientRect();
      const i = Number(el.dataset.seg);
      const check = el.dataset.check === "1";
      const frac = check ? 0 : clamp01((dir === "rtl" ? r.right - x : x - r.left) / r.width);
      const d = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
      if (!best || d < best.d) best = { i, frac, d };
    }
    return best && { i: best.i, frac: best.frac };
  };

  const scrubTo = (x: number) => {
    let h = hitAt(x);
    if (!h) return;
    const lim = limitOf(lesson, pRef.current);
    if (h.i > lim) h = { i: lim, frac: 1 };
    if (h.i === pRef.current.at && !ended && lesson.scenes[h.i].type !== "checkpoint" && tlRef.current) seek(h.frac);
    else open(h.i, h.frac, false);
  };

  const onStripDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    drag.current = { resume: playing || !started };
    setScrubbing(true);
    setPlaying(false);
    setStarted(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    scrubTo(e.clientX);
  };
  const onStripMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (drag.current) scrubTo(e.clientX);
  };
  const onStripUp = () => {
    if (!drag.current) return;
    const { resume } = drag.current;
    drag.current = null;
    setScrubbing(false);
    if (resume && lesson.scenes[pRef.current.at].type !== "checkpoint") setPlaying(true);
  };

  const sceneKey = `${scene.id}-${nonce}`;
  return (
    <div
      ref={rootRef}
      className={`ls-player${full ? " ls-player--full" : ""}${idle && hideable ? " ls-player--idle" : ""}`}
      dir={uiDir}
      onPointerMove={full ? wake : undefined}
      onPointerDown={full ? wake : undefined}
    >
      <div className="ls-stage-wrap">
        <div className="ls-stage" dir={dir} lang={lesson.lang}>
          {scene.type === "title" && <TitleView key={sceneKey} scene={scene} onTimeline={onTimeline} />}
          {scene.type === "timeline" && <TimelineView key={sceneKey} scene={scene} dir={dir} onTimeline={onTimeline} />}
          {scene.type === "map" && lesson.map && <MapView key={sceneKey} scene={scene} map={lesson.map} dir={dir} onTimeline={onTimeline} />}
          {scene.type === "diorama" && <DioramaView key={sceneKey} scene={scene} dir={dir} onTimeline={onTimeline} />}
          {scene.type === "compare" && <CompareView key={sceneKey} scene={scene} onTimeline={onTimeline} />}
          {scene.type === "checkpoint" && (
            <Checkpoint
              key={sceneKey}
              scene={scene}
              t={t}
              uiDir={uiDir}
              wasPassed={p.passed.includes(scene.id)}
              canSkip={!requireAnswers}
              onAnswer={(choice) => {
                const r = answer(lesson, pRef.current, choice);
                commit(r.progress);
                return r.correct;
              }}
              onContinue={() => {
                setPlaying(true);
                next();
              }}
              onReplay={() => open(replayOf(lesson, pRef.current.at))}
            />
          )}
          <div className="ls-vignette" />
          {!isCheck && scene.caption && (
            <div key={`caption-${sceneKey}`} className="ls-caption">
              <span className="ls-cap-box">
                {scene.caption.split(/\s+/).map((w, i) => (
                  <span key={i} className="ls-cap-w" style={{ "--k": 0 } as React.CSSProperties}>
                    {w}{" "}
                  </span>
                ))}
              </span>
            </div>
          )}

          {!started && !ended && (
            <button type="button" className="ls-big-play" onClick={toggle} dir={uiDir}>
              <PlayIcon />
              <span>{p.furthest > 0 ? t("resume") : t("start")}</span>
            </button>
          )}
          {started && !playing && !isCheck && !ended && !scrubbing && (
            <button type="button" className="ls-big-play ls-big-play--paused" onClick={toggle} aria-label={t("play")}>
              <PlayIcon />
            </button>
          )}
          {ended && (
            <div className="ls-end" dir={uiDir}>
              <div className="ls-end-mark">✓</div>
              <h2>{t("complete")}</h2>
              <p>{t("completeText")}</p>
              <div className="ls-end-actions">
                <button type="button" className="ls-btn" onClick={() => open(0)}>
                  {t("rewatch")}
                </button>
                <button type="button" className="ls-btn ls-btn--primary" onClick={onClose}>
                  {t("close")}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div
        className="ls-controls"
        onPointerEnter={() => (overControls.current = true)}
        onPointerLeave={() => {
          overControls.current = false;
          wake();
        }}
      >
        <button type="button" className="ls-icon" onClick={toggle} disabled={isCheck || ended} aria-label={playing ? t("pause") : t("play")} title={playing ? t("pause") : t("play")}>
          {playing && !isCheck ? <PauseIcon /> : <PlayIcon />}
        </button>
        <button type="button" className="ls-icon" onClick={back} disabled={p.at === 0} aria-label={t("back")} title={t("back")}>
          <BackIcon flip={uiDir === "rtl"} />
        </button>
        <button type="button" className="ls-icon" onClick={() => open(0)} aria-label={t("restart")} title={t("restart")}>
          <RestartIcon />
        </button>
        <div
          ref={stripRef}
          className="ls-strip"
          dir={dir}
          title={t("seek")}
          onPointerDown={onStripDown}
          onPointerMove={onStripMove}
          onPointerUp={onStripUp}
          onPointerCancel={onStripUp}
        >
          {lesson.scenes.map((s, i) => {
            const lock = lockOf(lesson, p, i);
            const locked = lock !== null;
            const state = i < p.at || (ended && i === p.at) ? "seen" : i === p.at ? "now" : "ahead";
            const label = s.type === "checkpoint" ? t("checkpoint") : t("scene", { n: i + 1 });
            return (
              <button
                key={s.id}
                type="button"
                data-seg={i}
                data-check={s.type === "checkpoint" ? "1" : undefined}
                className={`ls-seg ls-seg--${state}${s.type === "checkpoint" ? " ls-seg--check" : ""}${locked ? " ls-seg--locked" : ""}${s.type === "checkpoint" && p.passed.includes(s.id) ? " ls-seg--passed" : ""}`}
                // the pointer is the strip's (it scrubs); this is the keyboard's way in
                onClick={(e) => e.detail === 0 && open(i)}
                aria-disabled={locked}
                tabIndex={locked ? -1 : undefined}
                aria-label={label}
                title={lock === "answer" ? t("locked") : lock === "notYet" ? t("notYet") : label}
              >
                <span ref={i === p.at && !ended ? fillAt : undefined} className="ls-seg-fill" />
              </button>
            );
          })}
        </div>
        {canFull && (
          <button type="button" className="ls-icon" onClick={toggleFull} aria-label={full ? t("exitFullscreen") : t("fullscreen")} title={full ? t("exitFullscreen") : t("fullscreen")}>
            <FullIcon exit={full} />
          </button>
        )}
        <button type="button" className="ls-icon" onClick={onClose} aria-label={t("close")} title={t("close")}>
          <CloseIcon />
        </button>
      </div>
      {blocked(lesson, p) && <div className="ls-locked-note">{t("locked")}</div>}
    </div>
  );
}

function Checkpoint(props: {
  scene: CheckpointScene;
  t: T;
  uiDir: "ltr" | "rtl";
  wasPassed: boolean;
  canSkip: boolean;
  onAnswer: (choice: number) => boolean;
  onContinue: () => void;
  onReplay: () => void;
}) {
  const { scene, t, uiDir } = props;
  const root = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<{ kind: "ask" | "right" | "wrong"; choice?: number }>(props.wasPassed ? { kind: "right", choice: scene.answer } : { kind: "ask" });
  useGSAP(
    () => {
      gsap
        .timeline()
        .from(".ls-check-tag", { autoAlpha: 0, y: -10, duration: 0.5, ease: "power2.out" })
        .from(".ls-check-q", { autoAlpha: 0, y: 16, duration: 0.7, ease: "power3.out" }, "-=0.2")
        .from(".ls-opt", { autoAlpha: 0, y: 14, duration: 0.5, stagger: 0.08, ease: "power2.out" }, "-=0.3");
    },
    { scope: root },
  );
  const choose = (i: number) => {
    if (state.kind === "right") return;
    const ok = props.onAnswer(i);
    setState({ kind: ok ? "right" : "wrong", choice: i });
    if (!ok) gsap.fromTo(root.current!.querySelector(`[data-opt="${i}"]`), { x: -8 }, { x: 0, duration: 0.5, ease: "elastic.out(1, 0.3)" });
  };
  const skip = props.canSkip && state.kind !== "right" && (
    <button type="button" className="ls-btn ls-btn--quiet" onClick={props.onContinue}>
      {t("skip")}
    </button>
  );
  return (
    <div ref={root} className="ls-scene ls-check">
      <div className="ls-check-tag" dir={uiDir}>
        ◆ {t("checkpoint")}
      </div>
      <h2 className="ls-check-q">{scene.question}</h2>
      <div className="ls-opts">
        {scene.options.map((o, i) => {
          const mark = state.choice === i ? (state.kind === "right" ? " ls-opt--right" : state.kind === "wrong" ? " ls-opt--wrong" : "") : "";
          return (
            <button key={i} type="button" data-opt={i} className={`ls-opt${mark}`} onClick={() => choose(i)} disabled={state.kind === "right"}>
              {o}
            </button>
          );
        })}
      </div>
      <div className="ls-check-foot" dir={uiDir} aria-live="polite">
        {state.kind === "ask" && skip}
        {state.kind === "right" && (
          <>
            <div className="ls-verdict ls-verdict--right">
              {t("correct")} {scene.explain && <span dir="auto">{scene.explain}</span>}
            </div>
            <button type="button" className="ls-btn ls-btn--primary" onClick={props.onContinue} autoFocus>
              {t("continue")}
            </button>
          </>
        )}
        {state.kind === "wrong" && (
          <>
            <div className="ls-verdict ls-verdict--wrong">{t("wrong")}</div>
            <button type="button" className="ls-btn" onClick={() => setState({ kind: "ask" })}>
              {t("tryAgain")}
            </button>
            <button type="button" className="ls-btn ls-btn--primary" onClick={props.onReplay}>
              {t("watchAgain")}
            </button>
            {skip}
          </>
        )}
      </div>
    </div>
  );
}

const PlayIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
    <path d="M5 3.2v11.6a.6.6 0 0 0 .9.5l9.2-5.8a.6.6 0 0 0 0-1L5.9 2.7a.6.6 0 0 0-.9.5z" fill="currentColor" />
  </svg>
);
const PauseIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
    <rect x="4" y="3" width="3.6" height="12" rx="1" fill="currentColor" />
    <rect x="10.4" y="3" width="3.6" height="12" rx="1" fill="currentColor" />
  </svg>
);
const BackIcon = ({ flip }: { flip: boolean }) => (
  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" style={flip ? { transform: "scaleX(-1)" } : undefined}>
    <path d="M4 3v12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <path d="M14.5 3.6v10.8a.6.6 0 0 1-.92.5L6.4 9.5a.6.6 0 0 1 0-1l7.18-5.4a.6.6 0 0 1 .92.5z" fill="currentColor" />
  </svg>
);
const RestartIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
    <path d="M3.5 9a5.5 5.5 0 1 0 1.7-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M4.6 1.8l.6 3.4-3.4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const FullIcon = ({ exit }: { exit: boolean }) => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d={exit ? "M6 2v4H2M10 2v4h4M6 14v-4H2M10 14v-4h4" : "M2 6V2h4M14 6V2h-4M2 10v4h4M14 10v4h-4"}
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
const CloseIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
    <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);
