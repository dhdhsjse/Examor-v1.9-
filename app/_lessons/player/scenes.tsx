"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { Fragment, useId, useMemo, useRef } from "react";
import { linePoints, partOf, pathOf, project, reachOf, scaleOf, shapePath, transformOf, VIEW_H, VIEW_W } from "../core/geo";
import type { Camera, CameraMove, CompareScene, MapData, MapScene, TimelineScene, TitleScene } from "../core/types";

gsap.registerPlugin(useGSAP);

// The animated scenes. Each one builds its animation as one paused GSAP timeline and hands it to the player, which plays, pauses and
// times it (and so the whole lesson); the scenes themselves never decide when to go on. Everything is drawn inside a 16:9 stage, sized in
// `cqw` (hundredths of the stage's width) so a lesson looks the same at any window size. A map scene is never still: on top of its
// camera moves the camera keeps drifting, and haze drifts over the map.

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

const LAND_EXTENT = pathOf([
  [-20, 70],
  [100, 70],
  [100, -20],
  [-20, -20],
]);
const ARROWHEAD = "M-3 -8L13 0L-3 8L1 0Z"; // in screen pixels, pointing along +x
const deg = (rad: number) => (rad * 180) / Math.PI;
const EASES = { smooth: "power3.inOut", whip: "expo.inOut", gentle: "sine.inOut" } as const;

const SVG_NS = "http://www.w3.org/2000/svg";
// where a whole-world picture goes in the map's units (it is plain longitude/latitude, as the projection is)
const WORLD = (() => {
  const [x, y] = project([-180, 90]);
  const [x2, y2] = project([180, -90]);
  return { x, y, w: x2 - x, h: y2 - y };
})();

/** shows the painted world's tiles the camera needs: for each level sharper than the one under it is enough for this zoom, the
 * tiles over the part of the world in view (with room for a leaning, turning camera). A tile stays once loaded, and fades in when
 * its picture arrives. */
function tiler(layer: SVGGElement, tiles: NonNullable<MapData["tiles"]>) {
  const shown = new Set<string>();
  const have = tiles.levels.map((l) => new Set(l.tiles));
  return (c: Camera, tilt: number) => {
    const needPpd = (VIEW_W / c.span) * (1 + tilt / 40);
    const room = 1.4 + tilt / 40;
    const halfLon = (c.span / 2) * room;
    const halfLat = c.span * 0.32 * room;
    let below = tiles.world.ppd;
    tiles.levels.forEach((l, i) => {
      if (needPpd < below * 0.9) return;
      below = l.ppd;
      const west = Math.floor((c.center[0] - halfLon + 180) / l.deg) * l.deg - 180;
      const north = Math.ceil((c.center[1] + halfLat - 90) / l.deg) * l.deg + 90;
      for (let n = Math.min(90, north); n > Math.max(-90, c.center[1] - halfLat); n -= l.deg)
        for (let w = west; w < c.center[0] + halfLon; w += l.deg) {
          const ww = ((((w + 180) % 360) + 360) % 360) - 180; // wraps round the date line
          const name = `${ww}_${n}`;
          const key = `${l.z}/${name}`;
          if (!have[i].has(name) || shown.has(key)) continue;
          shown.add(key);
          const [x, y] = project([w, n]);
          const [x2, y2] = project([w + l.deg, n - l.deg]);
          const img = document.createElementNS(SVG_NS, "image");
          img.setAttribute("href", `${tiles.dir}${key}.webp`);
          img.setAttribute("x", String(x));
          img.setAttribute("y", String(y));
          // a hair wider, so neighbouring tiles leave no seam between them
          img.setAttribute("width", String(x2 - x + 0.6));
          img.setAttribute("height", String(y2 - y + 0.6));
          img.setAttribute("preserveAspectRatio", "none");
          img.setAttribute("class", "ls-tile");
          img.addEventListener("load", () => img.classList.add("ls-tile--in"), { once: true });
          (layer.querySelector(`[data-z="${l.z}"]`) ?? layer).appendChild(img);
        }
    });
  };
}

/** an ink stain of radius about `r` round (cx, cy): a wobbling outline whose lobes drift as it spreads (`t`), never a clean circle */
function inkPath(cx: number, cy: number, r: number, t: number, seed: number): string {
  if (r <= 0) return "M0 0Z";
  let d = "";
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const k = 1 + 0.2 * Math.sin(3 * a + seed + t * 2.1) + 0.11 * Math.sin(7 * a - seed * 1.7 - t * 3.3) + 0.05 * Math.sin(13 * a + seed * 2.3 + t * 5);
    d += `${i ? "L" : "M"}${(cx + Math.cos(a) * r * k).toFixed(1)} ${(cy + Math.sin(a) * r * k).toFixed(1)}`;
  }
  return d + "Z";
}

export function MapView({ scene, map, dir, onTimeline }: { scene: MapScene; map: MapData; dir: Dir; onTimeline: OnTimeline }) {
  const root = useRef<HTMLDivElement>(null);
  const world = useRef<SVGGElement>(null);
  const rig = useRef<HTMLDivElement>(null);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const growing = (scene.regions ?? []).map((r) => r.region);
  const regions = [...(scene.shown ?? []).filter((r) => !growing.includes(r)), ...growing];
  const appearing = (scene.places ?? []).map((p) => p.place);
  const places = [...(scene.known ?? []).filter((p) => !appearing.includes(p)), ...appearing];
  const keep = scene.focus?.keep;
  const painted = !!(map.tiles || map.plates?.length);
  const dimmable = keep ? " ls-dimmable" : "";
  // stripes about 9 pixels apart at the scene's first view
  const stripe = 9 / scaleOf(scene.camera.from);
  const lines = useMemo(() => (scene.lines ?? []).map((l) => linePoints(l.points, l.bend)), [scene.lines]);

  useGSAP(
    () => {
      const tl = gsap.timeline({ paused: true });
      const g = world.current!;
      const lens = rig.current!;
      const showTiles = map.tiles ? tiler(root.current!.querySelector<SVGGElement>(".ls-tiles")!, map.tiles) : null;
      const { from, to, at = 0, duration = 4, ease, then = [] } = scene.camera;
      // the zoom moves in log(span), so it feels even from the whole world down to a city; the camera can lean back (an oblique view,
      // the picture tilted in perspective) and turn
      const cam = { lon: from.center[0], lat: from.center[1], z: Math.log(from.span), tilt: from.tilt ?? 0, rot: from.rotate ?? 0 };
      const drift = { d: 0 };
      const last = { t: 0, lon: cam.lon, lat: cam.lat, z: cam.z };
      const apply = () => {
        // the breathing drift on top of the moves: a little closer and a little turned by the end of the scene
        const span = Math.exp(cam.z) * (1 - drift.d * 0.05);
        const c: Camera = { center: [cam.lon, cam.lat], span };
        g.setAttribute("transform", transformOf(c));
        // labels and dots keep their size on screen whatever the zoom
        g.style.setProperty("--inv", String(1 / scaleOf(c)));
        showTiles?.(c, cam.tilt);
        // leaning back, the far edge recedes: the picture grows so it still fills the frame
        const grow = 1 + (cam.tilt / 60) * 1.15 + Math.abs(cam.rot) * 0.006;
        // the far edge fades into the atmosphere, the more the camera leans back
        lens.style.setProperty("--horizon", `${((cam.tilt / 45) * 22).toFixed(1)}%`);
        lens.style.transform = `perspective(1100px) rotateX(${cam.tilt.toFixed(2)}deg) rotateZ(${(cam.rot + drift.d * 0.8).toFixed(3)}deg) scale(${grow.toFixed(3)})`;
        // motion blur on fast moves (screen distance per millisecond); a jump (a seek, a pause) is not a move
        const now = performance.now();
        const dt = now - last.t;
        const moved = (Math.hypot(cam.lon - last.lon, cam.lat - last.lat) / span) * VIEW_W + Math.abs(cam.z - last.z) * 900;
        const blur = dt > 0 && dt < 80 ? Math.min(3.5, (moved / dt) * 0.35) : 0;
        lens.style.filter = blur > 0.5 ? `blur(${blur.toFixed(1)}px)` : "";
        Object.assign(last, { t: now, lon: cam.lon, lat: cam.lat, z: cam.z });
      };
      apply();
      const moves: CameraMove[] = [...(to ? [{ to, at, duration, ease }] : []), ...then];
      let pose = { tilt: cam.tilt, rot: cam.rot };
      for (const m of moves) {
        pose = { tilt: m.to.tilt ?? pose.tilt, rot: m.to.rotate ?? pose.rot };
        const vars = { lon: m.to.center[0], lat: m.to.center[1], z: Math.log(m.to.span), tilt: pose.tilt, rot: pose.rot };
        tl.to(cam, { ...vars, duration: m.duration ?? 4, ease: EASES[m.ease ?? "smooth"], onUpdate: apply }, m.at);
      }
      // a map scene rises out of the dark, unless it carries on from the map before
      if ((scene.intro ?? "rise") === "rise") tl.fromTo(".ls-outro", { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.9, ease: "power2.out" }, 0);

      if (scene.year) {
        const y0 = scene.year.at ?? 0;
        const y1 = scene.year.until ?? y0 + 2.6;
        tl.fromTo(".ls-year-shade", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6, ease: "power1.out" }, y0)
          .fromTo(".ls-year", { autoAlpha: 0, scale: 1.18, filter: "blur(16px)" }, { autoAlpha: 1, scale: 1, filter: "blur(0px)", duration: 1.2, ease: "power3.out" }, y0)
          // it keeps growing slowly while it is there, then the camera goes through it
          .to(".ls-year", { scale: 1.06, duration: Math.max(0.1, y1 - y0 - 1.2), ease: "none" }, y0 + 1.2)
          .to(".ls-year", { autoAlpha: 0, scale: 2.2, filter: "blur(22px)", duration: 1, ease: "power2.in" }, y1)
          .to(".ls-year-shade", { autoAlpha: 0, duration: 1.1, ease: "power1.in" }, y1);
      }

      for (const r of scene.regions ?? []) {
        const def = map.regions[r.region];
        const t = r.at ?? 0;
        const d = r.duration ?? 3;
        // the colour spreads like ink from its start, its front uneven and moving; the border runs ahead of it, then the fill catches up
        const [cx, cy] = project(def.from);
        const reach = reachOf(def.from, def.shape) * 1.7; // the stain's lobes dip to 0.6 of its radius: it must still cover everything
        const seed = r.region.length * 1.7 + cx * 0.001;
        const fill = root.current!.querySelector<SVGPathElement>(`[data-clip="${r.region}"]`)!;
        const edge = root.current!.querySelector<SVGPathElement>(`[data-clip-edge="${r.region}"]`)!;
        const ink = { p: 0 };
        const spread = () => {
          fill.setAttribute("d", inkPath(cx, cy, reach * ink.p, ink.p * 3, seed));
          edge.setAttribute("d", inkPath(cx, cy, reach * Math.min(1, ink.p * 1.6), ink.p * 3, seed + 1));
        };
        spread();
        tl.to(ink, { p: 1, duration: d, ease: "power2.inOut", onUpdate: spread, onReverseComplete: spread }, t);
        tl.from(`[data-region="${r.region}"] .ls-region-edge`, { opacity: 0, duration: 0.4 }, t);
        // its border flares as it fills, then settles
        tl.fromTo(`[data-region="${r.region}"]`, { "--flash": 0 }, { "--flash": 1, duration: d * 0.6, ease: "power1.in" }, t).to(
          `[data-region="${r.region}"]`,
          { "--flash": 0, duration: 1.4, ease: "power2.out" },
          t + d * 0.6,
        );
        if (def.label)
          tl.fromTo(`[data-rlabel="${r.region}"]`, { autoAlpha: 0, filter: "blur(8px)" }, { autoAlpha: 1, filter: "blur(0px)", duration: 1.2, ease: "power2.out" }, t + d * 0.6);
      }

      if (scene.focus) tl.fromTo(root.current, { "--dim": 0 }, { "--dim": 1, duration: 1.2, ease: "power1.inOut" }, scene.focus.at ?? 0);

      (scene.lines ?? []).forEach((l, i) => {
        const pts = lines[i];
        const el = g.querySelector<SVGGElement>(`[data-line="${i}"]`)!;
        const paths = el.querySelectorAll<SVGPathElement>(".ls-line, .ls-line-halo");
        const head = el.querySelector<SVGPathElement>(".ls-arrowhead");
        const draw = (f: number) => {
          const part = partOf(pts, f);
          paths.forEach((p) => p.setAttribute("d", part.d));
          if (head) {
            head.style.transform = `translate(${part.end[0]}px, ${part.end[1]}px) rotate(${deg(part.angle)}deg) scale(var(--inv))`;
            head.style.opacity = f > 0.02 ? "1" : "0";
          }
        };
        draw(0);
        const o = { f: 0 };
        const t = l.at ?? 0;
        const d = l.duration ?? 2;
        tl.to(o, { f: 1, duration: d, ease: "power1.inOut", onUpdate: () => draw(o.f), onReverseComplete: () => draw(0) }, t);
        if (l.label) tl.from(el.querySelector(".ls-line-label"), { autoAlpha: 0, duration: 0.8 }, t + d * 0.8);

      });

      (scene.pulses ?? []).forEach((p, i) => {
        const t = p.at ?? 0;
        const rings = gsap.utils.toArray<SVGElement>(`[data-pulse="${i}"] .ls-pulse-ring`);
        rings.forEach((ring, k) => {
          const s = t + k * 0.55;
          tl.fromTo(ring, { autoAlpha: 0, scale: 0.2, transformOrigin: "50% 50%" }, { autoAlpha: 0.95, duration: 0.05 }, s).to(
            ring,
            { autoAlpha: 0, scale: 3.4, duration: 1.7, ease: "power2.out" },
            s + 0.05,
          );
        });
        if (p.big) {
          tl.fromTo(`[data-pulse="${i}"] .ls-pulse-flash`, { autoAlpha: 0, scale: 0.1, transformOrigin: "50% 50%" }, { autoAlpha: 0.95, scale: 1, duration: 0.25, ease: "power2.out" }, t).to(
            `[data-pulse="${i}"] .ls-pulse-flash`,
            { autoAlpha: 0, scale: 5, duration: 1.6, ease: "power2.out" },
            t + 0.25,
          );
        }
      });

      for (const p of scene.places ?? []) {
        const t = p.at ?? 0;
        tl.from(`[data-place="${p.place}"] .ls-dot`, { scale: 0, transformOrigin: "50% 50%", duration: 0.55, ease: "back.out(3)" }, t);
        tl.from(`[data-place="${p.place}"] .ls-ring`, { scale: 0.2, opacity: 0.9, transformOrigin: "50% 50%", duration: 1.2, ease: "power2.out" }, t);
        tl.from(`[data-place="${p.place}"] text`, { autoAlpha: 0, duration: 0.6 }, t + 0.15);
      }

      (scene.points ?? []).forEach((p, i) => {
        const t = p.at ?? 0;
        const q = `[data-point="${i}"]`;
        tl.from(`${q} .ls-pt-dot`, { scale: 0, transformOrigin: "50% 50%", duration: 0.45, ease: "back.out(3)" }, t)
          .from(`${q} .ls-pt-stem`, { scaleY: 0, transformOrigin: p.below ? "50% 0%" : "50% 100%", duration: 0.4, ease: "power2.out" }, t + 0.15)
          .from(`${q} .ls-pt-text`, { autoAlpha: 0, y: p.below ? -8 : 8, duration: 0.5, ease: "back.out(2)" }, t + 0.4);
      });

      (scene.cards ?? []).forEach((c, i) => {
        const fromStart = (c.side ?? "end") === "start";
        const x = fromStart === (dir === "ltr") ? -40 : 40;
        tl.from(`[data-card="${i}"]`, { autoAlpha: 0, x, duration: 0.8, ease: "power3.out" }, c.at);
        if (c.until !== undefined) tl.to(`[data-card="${i}"]`, { autoAlpha: 0, x: x / 2, duration: 0.5, ease: "power2.in" }, c.until);
      });

      // the dive out: the camera plunges on into the map, leaning in, as it blurs into the dark (into the next, non-map scene)
      if (scene.outro) {
        const o = scene.outro.at ?? tl.duration() + 0.3;
        tl.to(cam, { z: `-=1.3`, tilt: "+=12", duration: 1.1, ease: "power3.in", onUpdate: apply }, o);
        tl.to(".ls-outro", { autoAlpha: 1, duration: 0.9, ease: "power2.in" }, o + 0.2);
        tl.to(".ls-cards", { autoAlpha: 0, duration: 0.5, ease: "power1.in" }, o);
      }

      // never still: the camera drifts over the whole scene, and two layers of haze slide across at different speeds
      const length = Math.max(tl.duration(), 6);
      tl.to(drift, { d: 1, duration: length, ease: "none", onUpdate: apply }, 0);
      if (map.haze) {
        tl.fromTo(".ls-haze--far", { xPercent: 0 }, { xPercent: -8, duration: length, ease: "none" }, 0);
        tl.fromTo(".ls-haze--near", { xPercent: -4 }, { xPercent: -18, duration: length, ease: "none" }, 0);
      }
      onTimeline(tl);
    },
    { scope: root },
  );

  return (
    <div ref={root} className={`ls-scene ls-map${map.look === "atlas" ? " ls-map--atlas" : ""}${painted ? " ls-map--textured" : ""}`}>
      <div ref={rig} className="ls-rig">
      <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          {/* a growing region shows through an ink stain (its fill) and a stain running ahead of it (its border) */}
          {growing.map((r) => (
            <Fragment key={r}>
              <clipPath id={`${uid}-${r}`}>
                <path data-clip={r} d="M0 0Z" />
              </clipPath>
              <clipPath id={`${uid}-e-${r}`}>
                <path data-clip-edge={r} d="M0 0Z" />
              </clipPath>
            </Fragment>
          ))}
          {regions
            .filter((r) => map.regions[r].hatch)
            .map((r) => (
              <pattern key={r} id={`${uid}-h-${r}`} patternUnits="userSpaceOnUse" width={stripe} height={stripe} patternTransform="rotate(45)">
                <rect width={stripe} height={stripe} fill={map.regions[r].color} fillOpacity={0.2} />
                <rect width={stripe * 0.45} height={stripe} fill={map.regions[r].color} fillOpacity={0.85} />
              </pattern>
            ))}
        </defs>
        <g ref={world}>
          {map.tiles && (
            <>
              <image href={map.tiles.dir + map.tiles.world.src} x={WORLD.x} y={WORLD.y} width={WORLD.w} height={WORLD.h} preserveAspectRatio="none" className={`ls-texture${dimmable}`} />
              <g className={`ls-tiles${dimmable}`}>
                {map.tiles.levels.map((l) => (
                  <g key={l.z} data-z={l.z} />
                ))}
              </g>
            </>
          )}
          {(map.plates ?? []).map((p, i) => {
            const [x, y] = project([p.box[0], p.box[3]]);
            const [x2, y2] = project([p.box[2], p.box[1]]);
            return <image key={i} href={p.src} x={x} y={y} width={x2 - x} height={y2 - y} preserveAspectRatio="none" className={`ls-texture${dimmable}`} />;
          })}
          {painted ? (
            // (painted tiles have their borders in the picture, drawn from finer outlines than these)
            !map.tiles &&
            map.borders && <path d={map.borders.map((b) => pathOf(b, false)).join("")} className={`ls-borders${dimmable}`} />
          ) : map.land ? (
            <>
              <path d={map.land.map((r) => pathOf(r)).join("")} className={`ls-land-shape${dimmable}`} />
              {map.borders && <path d={map.borders.map((b) => pathOf(b, false)).join("")} className={`ls-borders${dimmable}`} />}
            </>
          ) : (
            <path d={LAND_EXTENT} className={`ls-land${dimmable}`} />
          )}
          {/* each region twice: its fill (which tints the terrain under it: a blend needs its own group, as a clipped group blends
              only with what is inside it) and then its edge on top (which glows) */}
          {(["fill", "edge"] as const).map((part) =>
            regions.map((r) => {
              const def = map.regions[r];
              const d = shapePath(def.shape);
              const kept = keep?.includes(r);
              return (
                <g
                  key={`${part}-${r}`}
                  data-region={part === "edge" ? r : undefined}
                  data-region-fill={part === "fill" ? r : undefined}
                  className={`ls-region-${part}${keep ? (kept ? " ls-keep" : " ls-dimmable") : ""}`}
                  clipPath={growing.includes(r) ? `url(#${uid}-${part === "edge" ? "e-" : ""}${r})` : undefined}
                  style={{ "--c": def.color } as React.CSSProperties}
                >
                  {part === "fill" ? (
                    <path d={d} className="ls-region" style={def.hatch ? { fill: `url(#${uid}-h-${r})`, fillOpacity: 1 } : undefined} />
                  ) : (
                    <path d={d} className="ls-region-edge" />
                  )}
                </g>
              );
            }),
          )}
          {map.water.map((w, i) => (
            <path key={i} d={pathOf(w)} className="ls-water" />
          ))}
          {(map.islands ?? []).map((w, i) => (
            <path key={i} d={pathOf(w)} className="ls-island" />
          ))}
          {(map.rivers ?? []).map((w, i) => (
            <path key={i} d={pathOf(w, false)} className="ls-river" />
          ))}
          {/* names printed on the map: sized in the map's own units, so they grow and shrink with it */}
          {(map.labels ?? []).map((l, i) => {
            const [x, y] = project(l.at);
            return (
              <text
                key={`ml-${i}`}
                x={x}
                y={y}
                fontSize={(l.size ?? 3) * 40}
                transform={l.rotate ? `rotate(${l.rotate} ${x} ${y})` : undefined}
                className={`ls-maplabel ls-maplabel--${l.kind ?? "land"}${dimmable}`}
              >
                {l.text}
              </text>
            );
          })}
          {regions.map((r) => {
            const l = map.regions[r].label;
            if (!l) return null;
            const [x, y] = project(l.at);
            return (
              <text key={r} data-rlabel={r} x={x} y={y} className={`ls-rlabel${keep && !keep.includes(r) ? " ls-dimmable" : ""}`} style={{ "--c": map.regions[r].color } as React.CSSProperties}>
                {l.text}
              </text>
            );
          })}
          {(scene.lines ?? []).map((l, i) => {
            const label = l.label && project(l.label.at);
            return (
              <g key={i} data-line={i} style={{ "--lc": l.color ?? "#f2ead8" } as React.CSSProperties}>
                <path className="ls-line-halo" />
                <path className="ls-line" />
                {l.arrow && <path d={ARROWHEAD} className="ls-arrowhead" />}
                {label && l.label && (
                  <text x={label[0]} y={label[1]} className="ls-line-label">
                    {l.label.text}
                  </text>
                )}
              </g>
            );
          })}
          {(scene.pulses ?? []).map((p, i) => {
            const [x, y] = project(map.places[p.place].at);
            return (
              <g key={i} data-pulse={i} transform={`translate(${x} ${y})`} style={{ "--pc": p.color ?? "#fff4dc" } as React.CSSProperties}>
                <g className="ls-pin">
                  {p.big && <circle r={22} className="ls-pulse-flash" />}
                  {Array.from({ length: Math.max(1, p.count ?? 2) }, (_, k) => (
                    <circle key={k} r={14} className="ls-pulse-ring" />
                  ))}
                </g>
              </g>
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
          {(scene.points ?? []).map((p, i) => {
            const [x, y] = project(map.places[p.place].at);
            const s = p.below ? 1 : -1;
            return (
              <g key={i} data-point={i} transform={`translate(${x} ${y})`}>
                <g className="ls-pin">
                  <line y2={s * 62} className="ls-pt-stem" />
                  <circle r={6} className="ls-pt-dot" />
                  <text y={s * 62 + (p.below ? 30 : -12)} className="ls-pt-text">
                    {p.n && <tspan className="ls-pt-n">{p.n}. </tspan>}
                    {p.title}
                  </text>
                </g>
              </g>
            );
          })}
        </g>
      </svg>
      </div>
      {map.haze && (
        <>
          <div className="ls-haze ls-haze--far" style={{ backgroundImage: `url("${map.haze}")` }} />
          <div className="ls-haze ls-haze--near" style={{ backgroundImage: `url("${map.haze}")` }} />
        </>
      )}
      {painted ? <div className="ls-dof" /> : null}
      <div className="ls-outro" />
      {scene.year && (
        <>
          <div className="ls-year-shade" />
          <div className="ls-year" dir="ltr">
            {scene.year.text}
          </div>
        </>
      )}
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

/** a scene comes up out of the dark, a little large and soft, settling into focus (no hard cut from the scene before) */
function rise(tl: gsap.core.Timeline, el: HTMLElement) {
  tl.fromTo(el, { autoAlpha: 0, scale: 1.08, filter: "blur(12px)" }, { autoAlpha: 1, scale: 1, filter: "blur(0px)", duration: 0.9, ease: "power3.out" }, 0);
}
