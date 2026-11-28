"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useId, useRef } from "react";
import { pathOf, project, reachOf, scaleOf, transformOf, VIEW_H, VIEW_W } from "../core/geo";
import type { Camera, MapData, MapScene, TimelineScene, TitleScene } from "../core/types";

gsap.registerPlugin(useGSAP);

// The animated scenes. Each one builds its animation as one paused GSAP timeline and hands it to the player, which plays, pauses and
// times it (and so the whole lesson); the scenes themselves never decide when to go on. Everything is drawn inside a 16:9 stage, sized in
// `cqw` (hundredths of the stage's width) so a lesson looks the same at any window size.

export type OnTimeline = (tl: gsap.core.Timeline) => void;
type Dir = "ltr" | "rtl";

export function TitleView({ scene, onTimeline }: { scene: TitleScene; onTimeline: OnTimeline }) {
  const root = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const tl = gsap.timeline({ paused: true });
      tl.from(".ls-title-rule", { scaleX: 0, duration: 1, ease: "power2.inOut" }, 0)
        .from(".ls-kicker", { autoAlpha: 0, y: 14, duration: 0.7, ease: "power2.out" }, 0.3)
        // whole words (letters would break Arabic's joined writing)
        .from(".ls-word", { autoAlpha: 0, y: "0.35em", filter: "blur(10px)", duration: 1, stagger: 0.16, ease: "power3.out" }, 0.6);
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
      const lineTime = 0.45 * n;
      tl.from(".ls-tl-title", { autoAlpha: 0, y: 16, duration: 0.8, ease: "power2.out" }, 0)
        .from(".ls-tl-line", { scaleX: 0, transformOrigin: dir === "rtl" ? "right center" : "left center", duration: lineTime, ease: "none" }, 0.5)
        // each event shows as the line reaches it
        .from(".ls-tl-ev", { autoAlpha: 0, y: 10, duration: 0.5, stagger: lineTime / Math.max(1, n - 1), ease: "power2.out" }, 0.45);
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

const LAND_EXTENT = pathOf([
  [-20, 70],
  [100, 70],
  [100, -20],
  [-20, -20],
]);

export function MapView({ scene, map, dir, onTimeline }: { scene: MapScene; map: MapData; dir: Dir; onTimeline: OnTimeline }) {
  const root = useRef<HTMLDivElement>(null);
  const world = useRef<SVGGElement>(null);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const growing = (scene.regions ?? []).map((r) => r.region);
  const regions = [...(scene.shown ?? []).filter((r) => !growing.includes(r)), ...growing];
  const appearing = (scene.places ?? []).map((p) => p.place);
  const places = [...(scene.known ?? []).filter((p) => !appearing.includes(p)), ...appearing];

  useGSAP(
    () => {
      const tl = gsap.timeline({ paused: true });
      const g = world.current!;
      const { from, to, at = 0, duration = 4 } = scene.camera;
      const cam = { lon: from.center[0], lat: from.center[1], span: from.span };
      const apply = () => {
        const c: Camera = { center: [cam.lon, cam.lat], span: cam.span };
        g.setAttribute("transform", transformOf(c));
        // labels and dots keep their size on screen whatever the zoom
        g.style.setProperty("--inv", String(1 / scaleOf(c)));
      };
      apply();
      if (to) tl.to(cam, { lon: to.center[0], lat: to.center[1], span: to.span, duration, ease: "power2.inOut", onUpdate: apply }, at);

      for (const r of scene.regions ?? []) {
        const def = map.regions[r.region];
        const t = r.at ?? 0;
        const d = r.duration ?? 3;
        tl.fromTo(`[data-clip="${r.region}"]`, { attr: { r: 0 } }, { attr: { r: reachOf(def.from, def.shape) }, duration: d, ease: "power1.inOut" }, t);
        tl.from(`[data-region="${r.region}"] .ls-region-edge`, { opacity: 0, duration: 0.6 }, t);
        if (def.label) tl.from(`[data-rlabel="${r.region}"]`, { autoAlpha: 0, duration: 1 }, t + d * 0.7);
      }
      for (const p of scene.places ?? []) {
        const t = p.at ?? 0;
        tl.from(`[data-place="${p.place}"] .ls-dot`, { scale: 0, transformOrigin: "50% 50%", duration: 0.55, ease: "back.out(3)" }, t);
        tl.from(`[data-place="${p.place}"] .ls-ring`, { scale: 0.2, opacity: 0.9, transformOrigin: "50% 50%", duration: 1.2, ease: "power2.out" }, t);
        tl.from(`[data-place="${p.place}"] text`, { autoAlpha: 0, duration: 0.6 }, t + 0.15);
      }
      (scene.cards ?? []).forEach((c, i) => {
        const fromStart = (c.side ?? "end") === "start";
        const x = fromStart === (dir === "ltr") ? -40 : 40;
        tl.from(`[data-card="${i}"]`, { autoAlpha: 0, x, duration: 0.8, ease: "power3.out" }, c.at);
        if (c.until !== undefined) tl.to(`[data-card="${i}"]`, { autoAlpha: 0, x: x / 2, duration: 0.5, ease: "power2.in" }, c.until);
      });
      onTimeline(tl);
    },
    { scope: root },
  );

  return (
    <div ref={root} className="ls-scene ls-map">
      <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          {growing.map((r) => {
            const [cx, cy] = project(map.regions[r].from);
            return (
              <clipPath key={r} id={`${uid}-${r}`}>
                <circle data-clip={r} cx={cx} cy={cy} r={0} />
              </clipPath>
            );
          })}
        </defs>
        <g ref={world}>
          <path d={LAND_EXTENT} className="ls-land" />
          {regions.map((r) => {
            const def = map.regions[r];
            const d = pathOf(def.shape);
            return (
              <g key={r} data-region={r} clipPath={growing.includes(r) ? `url(#${uid}-${r})` : undefined} style={{ "--c": def.color } as React.CSSProperties}>
                <path d={d} className="ls-region" />
                <path d={d} className="ls-region-edge" />
              </g>
            );
          })}
          {map.water.map((w, i) => (
            <path key={i} d={pathOf(w)} className="ls-water" />
          ))}
          {(map.islands ?? []).map((w, i) => (
            <path key={i} d={pathOf(w)} className="ls-island" />
          ))}
          {(map.rivers ?? []).map((w, i) => (
            <path key={i} d={pathOf(w, false)} className="ls-river" />
          ))}
          {regions.map((r) => {
            const l = map.regions[r].label;
            if (!l) return null;
            const [x, y] = project(l.at);
            return (
              <text key={r} data-rlabel={r} x={x} y={y} className="ls-rlabel" style={{ "--c": map.regions[r].color } as React.CSSProperties}>
                {l.text}
              </text>
            );
          })}
          {places.map((p) => {
            const [x, y] = project(map.places[p].at);
            return (
              <g key={p} data-place={p}>
                <circle cx={x} cy={y} className="ls-ring" />
                <circle cx={x} cy={y} className="ls-dot" />
                <text x={x} y={y} className="ls-place">
                  {map.places[p].name}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
      <div className="ls-cards">
        {(scene.cards ?? []).map((c, i) => (
          <div key={i} data-card={i} className={`ls-card ls-card--${c.side ?? "end"}`}>
            {c.kicker && <div className="ls-card-kicker">{c.kicker}</div>}
            <div className="ls-card-title">{c.title}</div>
            {c.text && <div className="ls-card-text">{c.text}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}
