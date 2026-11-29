"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useRef } from "react";
import type { DioramaCamera, DioramaScene } from "../core/types";
import { aim, anchor, engine, project, render, resize, show, stats, type Aim } from "./diorama/engine";
import type { OnTimeline } from "./scenes";

gsap.registerPlugin(useGSAP);

// The diorama scene: a camera flying over a 3D model (a city), directed like the map's: it pushes in, sweeps round, whips. It can open
// in the clouds a map scene dived into (intro "clouds"), so the flight goes on from the map into the model. Name plates stand on
// points of the model on thin stems; cards beside it as on the map. The drawing is diorama/engine.ts; this builds the timeline and
// asks for a frame each time the scene's time moves.

const EASES = { smooth: "power3.inOut", whip: "expo.inOut", gentle: "sine.inOut", arrive: "power3.out" } as const;
const FOV = 40;

export function DioramaView({ scene, dir, onTimeline }: { scene: DioramaScene; dir: "ltr" | "rtl"; onTimeline: OnTimeline }) {
  const root = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const statsEl = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const tl = gsap.timeline({ paused: true });
      const e = engine();
      const stage = root.current!;
      const cleanups: (() => void)[] = [];

      const { from, to, at = 0, duration = 4, ease, then = [] } = scene.camera;
      // the distance moves in log, so a fall from the clouds to the rooftops feels even
      const pose = (c: DioramaCamera, last?: { tilt: number; turn: number; fov: number }) => ({
        x: c.look[0],
        z: c.look[1],
        d: Math.log(c.dist),
        tilt: c.tilt ?? last?.tilt ?? 0,
        turn: c.turn ?? last?.turn ?? 0,
        fov: c.fov ?? last?.fov ?? FOV,
      });
      const cam = pose(from);
      const drift = { d: 0 };
      let dirty = true;
      const mark = () => void (dirty = true);

      const moves = [...(to ? [{ to, at, duration, ease }] : []), ...then];
      let last = { tilt: cam.tilt, turn: cam.turn, fov: cam.fov };
      for (const m of moves) {
        const p = pose(m.to, last);
        last = p;
        tl.to(cam, { ...p, duration: m.duration ?? 4, ease: EASES[m.ease ?? "smooth"], onUpdate: mark, onReverseComplete: mark }, m.at);
      }

      if (scene.intro === "clouds") tl.fromTo(".ls-cloudwash", { autoAlpha: 1 }, { autoAlpha: 0, duration: 1.1, ease: "power2.out" }, 0.05);
      else tl.fromTo(".ls-outro", { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.9, ease: "power2.out" }, 0);

      (scene.labels ?? []).forEach((l, i) => {
        const sel = `[data-dl="${i}"] .ls-dlabel-in`;
        tl.fromTo(sel, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.6, ease: "back.out(2)" }, l.at ?? 0);
        tl.fromTo(`[data-dl="${i}"] .ls-dlabel-stem`, { scaleY: 0 }, { scaleY: 1, duration: 0.45, ease: "power2.out" }, (l.at ?? 0) + 0.05);
        tl.fromTo(`[data-dl="${i}"] .ls-dlabel-dot`, { autoAlpha: 0, scale: 0 }, { autoAlpha: 1, scale: 1, duration: 0.4, ease: "back.out(3)" }, l.at ?? 0);
        if (l.until !== undefined) {
          tl.to(sel, { autoAlpha: 0, y: -8, duration: 0.45, ease: "power2.in" }, l.until);
          tl.to(`[data-dl="${i}"] .ls-dlabel-stem`, { scaleY: 0, duration: 0.4, ease: "power2.in" }, l.until + 0.05);
          tl.to(`[data-dl="${i}"] .ls-dlabel-dot`, { autoAlpha: 0, duration: 0.3 }, l.until + 0.2);
        }
      });

      (scene.cards ?? []).forEach((c, i) => {
        const x = ((c.side ?? "end") === "start") === (dir === "ltr") ? -40 : 40;
        tl.from(`[data-card="${i}"]`, { autoAlpha: 0, x, duration: 0.8, ease: "power3.out" }, c.at);
        if (c.until !== undefined) tl.to(`[data-card="${i}"]`, { autoAlpha: 0, x: x / 2, duration: 0.5, ease: "power2.in" }, c.until);
      });

      if (scene.outro) {
        const o = scene.outro.at ?? tl.duration() + 0.3;
        tl.to(cam, { d: "-=0.8", tilt: "+=12", duration: 1.1, ease: "power3.in", onUpdate: mark, onReverseComplete: mark }, o);
        tl.to(".ls-outro", { autoAlpha: 1, duration: 0.9, ease: "power2.in" }, o + 0.2);
        tl.to(".ls-cards, .ls-dlabels", { autoAlpha: 0, duration: 0.5, ease: "power1.in" }, o);
      }
      // never still: a slow turn and a little closer over the whole scene, under the directed moves
      const length = Math.max(tl.duration(), 6);
      tl.to(drift, { d: 1, duration: length, ease: "none", onUpdate: mark }, 0);

      if (e) {
        show(scene.model);
        host.current!.appendChild(e.canvas);
        let high = 0; // a plate closer than this to the top hangs below its point instead
        const size = () => {
          const r = stage.getBoundingClientRect();
          high = r.width * 0.15;
          resize(r.width, r.height);
          mark();
        };
        size();
        const ro = new ResizeObserver(size);
        ro.observe(stage);
        cleanups.push(() => ro.disconnect());

        const labels = (scene.labels ?? []).map((l, i) => ({ el: stage.querySelector<HTMLElement>(`[data-dl="${i}"]`)!, at: anchor(l.anchor) }));
        const now: Aim = { x: 0, z: 0, dist: 1, tilt: 0, turn: 0, fov: FOV };
        let lastT = -1;
        let statsAt = 0;
        const tick = () => {
          const t = tl.time();
          if (t === lastT && !dirty) return;
          lastT = t;
          dirty = false;
          now.x = cam.x;
          now.z = cam.z;
          now.dist = Math.exp(cam.d) * (1 - drift.d * 0.04);
          now.tilt = cam.tilt;
          now.turn = cam.turn + drift.d * 4;
          now.fov = cam.fov;
          aim(now);
          render(t);
          for (const l of labels) {
            const p = l.at && project(l.at);
            if (!p) {
              l.el.style.visibility = "hidden";
              continue;
            }
            l.el.style.visibility = "";
            l.el.classList.toggle("ls-dlabel--below", p[1] < high);
            l.el.style.transform = `translate(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px)`;
          }
          if (statsEl.current && performance.now() - statsAt > 500) {
            statsAt = performance.now();
            statsEl.current.textContent = stats();
          }
        };
        gsap.ticker.add(tick);
        cleanups.push(() => gsap.ticker.remove(tick));
        cleanups.push(() => e.canvas.remove());
      }

      onTimeline(tl);
      return () => cleanups.forEach((f) => f());
    },
    { scope: root },
  );

  return (
    <div ref={root} className="ls-scene ls-dio">
      <div ref={host} className="ls-dio-host" />
      <div className="ls-dlabels">
        {(scene.labels ?? []).map((l, i) => (
          <div key={i} data-dl={i} className="ls-dlabel">
            <div className="ls-dlabel-in">
              {l.kicker && <div className="ls-dlabel-kicker">{l.kicker}</div>}
              <div className="ls-dlabel-text">{l.text}</div>
            </div>
            <div className="ls-dlabel-stem" />
            <div className="ls-dlabel-dot" />
          </div>
        ))}
      </div>
      <div className="ls-cards">
        {(scene.cards ?? []).map((c, i) => (
          <div key={i} data-card={i} className={`ls-card ls-card--${c.side ?? "end"}`}>
            {c.kicker && <div className="ls-card-kicker">{c.kicker}</div>}
            <div className="ls-card-title">{c.title}</div>
            {c.text && <div className="ls-card-text">{c.text}</div>}
          </div>
        ))}
      </div>
      <div className="ls-cloudwash" />
      <div className="ls-outro" />
      {scene.stats && <div ref={statsEl} className="ls-dstats" dir="ltr" />}
    </div>
  );
}
