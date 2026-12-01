"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useRef } from "react";
import type { CompareScene, TimelineScene, TitleScene } from "../core/types";

gsap.registerPlugin(useGSAP);

// The animated scenes (the map scene is in MapView.tsx). Each one builds its animation as one paused GSAP timeline and hands it to the
// player, which plays, pauses and times it (and so the whole lesson); the scenes themselves never decide when to go on. Everything is
// drawn inside a 16:9 stage, sized in `cqw` (hundredths of the stage's width) so a lesson looks the same at any window size.

export type OnTimeline = (tl: gsap.core.Timeline) => void;
type Dir = "ltr" | "rtl";

export function TitleView({ scene, onTimeline }: { scene: TitleScene; onTimeline: OnTimeline }) {
  const root = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const tl = gsap.timeline({ paused: true });
      rise(tl, root.current!);
      tl.from(".ls-title-rule", { scaleX: 0, duration: 1, ease: "power2.inOut" }, 0)
        .from(".ls-kicker", { autoAlpha: 0, y: 14, duration: 0.7, ease: "power2.out" }, 0.3)
        // whole words (letters would break Arabic's joined writing)
        .from(".ls-word", { autoAlpha: 0, y: "0.35em", duration: 1, stagger: 0.16, ease: "power3.out" }, 0.6);
      onTimeline(tl);
    },
    { scope: root },
  );
  return (
    <div ref={root} className="ls-scene ls-title">
      {scene.kicker && <div className="ls-kicker">{scene.kicker}</div>}
      <h2>
        {scene.title.split(/\s+/).map((w, i) => (
          <span key={i} className="ls-word">
            {w}{" "}
          </span>
        ))}
      </h2>
      <div className="ls-title-rule" />
    </div>
  );
}

export function TimelineView({ scene, dir, onTimeline }: { scene: TimelineScene; dir: Dir; onTimeline: OnTimeline }) {
  const root = useRef<HTMLDivElement>(null);
  const n = scene.events.length;
  useGSAP(
    () => {
      const tl = gsap.timeline({ paused: true });
      rise(tl, root.current!);
      const lineTime = 0.45 * n;
      const every = lineTime / Math.max(1, n - 1);
      tl.from(".ls-tl-title", { autoAlpha: 0, y: 16, duration: 0.8, ease: "power2.out" }, 0)
        .from(".ls-tl-line", { scaleX: 0, transformOrigin: dir === "rtl" ? "right center" : "left center", duration: lineTime, ease: "none" }, 0.5)
        // each event shows as the line reaches it
        .from(".ls-tl-ev", { autoAlpha: 0, y: 10, duration: 0.5, stagger: every, ease: "power2.out" }, 0.45);

      if (scene.highlight !== undefined) tl.to(`.ls-tl-ev[data-i="${scene.highlight}"]`, { "--hl": 1, duration: 0.8, ease: "power2.out" }, ">0.2");
      onTimeline(tl);
    },
    { scope: root },
  );
  return (
    <div ref={root} className="ls-scene ls-tl">
      {scene.title && <h2 className="ls-tl-title">{scene.title}</h2>}
      <div className="ls-tl-track" style={{ "--n": n } as React.CSSProperties}>
        <div className="ls-tl-line" />
        {scene.events.map((e, i) => (
          <div key={i} className="ls-tl-ev" data-i={i}>
            <span className="ls-tl-year">{e.year}</span>
            <span className="ls-tl-dot" />
            <span className="ls-tl-label">{e.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const GOLD = "#d9a441";

export function CompareView({ scene, onTimeline }: { scene: CompareScene; onTimeline: OnTimeline }) {
  const root = useRef<HTMLDivElement>(null);
  const step = scene.step ?? 1.4;
  const [a, b] = scene.sides;
  const na = a.items?.length ?? 0;
  // when each column comes in, and each of its points
  const startA = a.at ?? 0.3;
  const startB = b.at ?? (scene.order === "sides" ? startA + 1.2 + na * step + 0.4 : 0.65);
  const extraA = (a.person ? 0.6 : 0) + (a.count ? 2.6 : 0);
  const extraB = (b.person ? 0.6 : 0) + (b.count ? 2.6 : 0);
  const itemAt = (j: number, i: number) => {
    if (scene.order === "sides") return (j ? startB + extraB : startA + extraA) + 1.1 + i * step;
    const base = Math.max(startA + extraA, startB + extraB) + 1.1;
    return base + (2 * i + j) * step;
  };

  useGSAP(
    () => {
      const tl = gsap.timeline({ paused: true });
      rise(tl, root.current!);
      tl.from(".ls-cmp-title", { autoAlpha: 0, y: 14, duration: 0.8, ease: "power2.out" }, 0);
      scene.sides.forEach((c, j) => {
        const t = j ? startB : startA;
        const col = `[data-side="${j}"]`;
        tl.from(`${col} .ls-cmp-head`, { autoAlpha: 0, y: 18, duration: 0.7, ease: "power3.out" }, t);
        tl.from(`${col} .ls-cmp-rule`, { scaleX: 0, duration: 0.8, ease: "power2.inOut" }, t + 0.1);
        if (c.person) {
          tl.from(`${col} .ls-cmp-medal`, { autoAlpha: 0, scale: 0.7, duration: 0.7, ease: "back.out(2)" }, t + 0.3);
          tl.from(`${col} .ls-cmp-plate`, { autoAlpha: 0, y: 10, duration: 0.6, ease: "power2.out" }, t + 0.6);
        }
        if (c.count) {
          const el = root.current!.querySelector<HTMLElement>(`${col} .ls-cmp-num`)!;
          const o = { v: c.count.from };
          const show = () => (el.textContent = String(Math.round(o.v)));
          const ct = t + (c.person ? 0.9 : 0.4);
          tl.from(`${col} .ls-cmp-count`, { autoAlpha: 0, duration: 0.5 }, ct);
          tl.to(o, { v: c.count.to, duration: 2.4, ease: "power2.out", onUpdate: show, onReverseComplete: show }, ct + 0.2);
        }
        (c.items ?? []).forEach((_, i) => {
          const it = itemAt(j, i);
          tl.from(`[data-item="${j}-${i}"]`, { autoAlpha: 0, y: 12, duration: 0.6, ease: "power2.out" }, it);
        });
      });
      onTimeline(tl);
    },
    { scope: root },
  );

  return (
    <div ref={root} className="ls-scene ls-cmp">
      {scene.title && <h2 className="ls-cmp-title">{scene.title}</h2>}
      <div className="ls-cmp-cols">
        {scene.sides.map((c, j) => (
          <div key={j} data-side={j} className="ls-cmp-col" style={{ "--c": c.color ?? GOLD } as React.CSSProperties}>
            <div className="ls-cmp-head">
              {c.kicker && <div className="ls-cmp-kicker">{c.kicker}</div>}
              <div className="ls-cmp-name-big">{c.title}</div>
            </div>
            <div className="ls-cmp-rule" />
            {c.person && (
              <div className="ls-cmp-person">
                <div className="ls-cmp-medal">
                  {/* a picture named by the lesson file, from anywhere: next/image's optimising does not apply (the app is exported static) */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {c.person.image ? <img src={c.person.image} alt="" /> : <Silhouette />}
                </div>
                <div className="ls-cmp-plate">
                  <div className="ls-cmp-pname">{c.person.name}</div>
                  {c.person.role && <div className="ls-cmp-role">{c.person.role}</div>}
                </div>
              </div>
            )}
            {c.count && (
              <div className="ls-cmp-count">
                <span className="ls-cmp-num" dir="ltr">
                  {c.count.from}
                </span>
                {c.count.label && <span className="ls-cmp-unit">{c.count.label}</span>}
              </div>
            )}
            {c.items && (
              <ul className="ls-cmp-items">
                {c.items.map((it, i) => (
                  <li key={i} data-item={`${j}-${i}`}>
                    {it}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/** a head and shoulders, for a person with no picture */
const Silhouette = () => (
  <svg viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="38" r="19" />
    <path d="M14 100c2-24 17-36 36-36s34 12 36 36z" />
  </svg>
);

/** a scene comes up out of the dark, a little large, settling into place (no hard cut from the scene before). No blur: blurring the
 * whole picture redraws all of it on every frame, where a fade and a scale only move it. */
function rise(tl: gsap.core.Timeline, el: HTMLElement) {
  tl.fromTo(el, { autoAlpha: 0, scale: 1.08 }, { autoAlpha: 1, scale: 1, duration: 0.9, ease: "power3.out" }, 0);
}
