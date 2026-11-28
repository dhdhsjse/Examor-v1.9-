// The screen shown from the click on a lab until the lab's page arrives (a few seconds for the electricity lab): current
// flowing round a little circuit until the lamp glows. Plain SVG + CSS (home.css, .lab-loading): no script runs while
// it plays, so the browser has all its time for loading the lab.

// the circuit: a rounded loop, battery on the left, lamp on top, resistor on the right
const LOOP = "M24 50V32a10 10 0 0 1 10-10h92a10 10 0 0 1 10 10v36a10 10 0 0 1-10 10H34a10 10 0 0 1-10-10Z";

export function LabLoading({ text }: { text: string }) {
  return (
    <div className="lab-loading" role="status" aria-live="polite">
      <svg viewBox="0 0 160 100" width="208" height="130" aria-hidden="true">
        <circle className="ll-glow" cx="80" cy="22" r="18" />
        <path className="ll-wire" d={LOOP} />
        <path className="ll-flow" d={LOOP} pathLength={100} />
        {/* battery: long plate + (top), short plate − */}
        <rect className="ll-cover" x="14" y="43" width="20" height="14" />
        <path className="ll-sym" d="M14 46h20" />
        <path className="ll-sym ll-plate" d="M19 54h10" />
        {/* lamp: a circle with a cross */}
        <circle className="ll-cover ll-sym" cx="80" cy="22" r="8" />
        <path className="ll-sym ll-filament" d="M74.3 16.3l11.4 11.4M85.7 16.3L74.3 27.7" />
        {/* resistor */}
        <rect className="ll-cover ll-sym" x="131" y="41" width="10" height="18" rx="1.5" />
      </svg>
      <p>{text}</p>
    </div>
  );
}
