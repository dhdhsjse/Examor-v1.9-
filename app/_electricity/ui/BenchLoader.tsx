// The loading screen over the bench while the 3D view downloads and draws its first picture: a bright alternating-current
// wave scrolling as on a scope. Plain SVG + CSS (electricity.css, .e-loader), so it is in the page's HTML and moves
// before any script runs. Only a transform moves (the browser slides the wave on its own layer, without redrawing it),
// and it stands still for people who ask for less motion.

import { useState } from "react";
import { S } from "../strings";

// four periods of a sine wave (period 32, amplitude 12): the wave slides one period, then starts again unseen
const WAVE =
  "M0 20C5.3 4 10.7 4 16 20S26.7 36 32 20S42.7 4 48 20S58.7 36 64 20S74.7 4 80 20S90.7 36 96 20S106.7 4 112 20S122.7 36 128 20";

export function BenchLoader({ done }: { done: boolean }) {
  const [gone, setGone] = useState(false);
  if (gone) return null;
  return (
    <div
      className="e-loader"
      data-done={done || undefined}
      role="status"
      aria-live="polite"
      onTransitionEnd={(e) => done && e.target === e.currentTarget && setGone(true)}
    >
      <div className="e-loader-scope" aria-hidden="true">
        <svg viewBox="0 0 128 40" width="128" height="40">
          <path className="e-loader-halo" d={WAVE} />
          <path className="e-loader-wave" d={WAVE} />
        </svg>
      </div>
      <p>{S.loadingBench}</p>
    </div>
  );
}
