"use client";

import "./home.css";
import { Arrow, Mark, rise } from "./parts";
import { useHomeLang } from "./useHomeLang";

// The start screen: the first thing the app shows. Two ways in: the exam editor (/exams) and the labs (/labs).
// Plain links: each part is a page of its own, opened with a full load (they share no state).
export default function HomeScreen() {
  const { ready, s, dir, lang } = useHomeLang();
  if (!ready) return <div className="home" />;
  return (
    <div className="home home--fit" dir={dir} lang={lang}>
      <header className="home-bar home-rise" style={rise(0)}>
        <div className="home-brand">
          <Mark />
          Examor
        </div>
      </header>

      <main className="home-main">
        <h1 className="home-title home-rise" style={rise(1)}>
          {s.greeting}
        </h1>
        <p className="home-sub home-rise" style={rise(2)}>
          {s.sub}
        </p>

        <div className="home-choices">
          <a
            href="/exams"
            className="home-choice home-choice--exam home-rise"
            style={rise(3)}
          >
            <div className="home-art">
              <ExamArt />
            </div>
            <div className="home-body">
              <div>
                <h2>{s.examTitle}</h2>
                <p>{s.examText}</p>
              </div>
              <span className="home-go">
                {s.examGo}
                <Arrow />
              </span>
            </div>
          </a>

          <a
            href="/labs"
            className="home-choice home-choice--lab home-rise"
            style={rise(4)}
          >
            <div className="home-art">
              <LabArt />
            </div>
            <div className="home-body">
              <div>
                <h2>{s.labTitle}</h2>
                <p>{s.labText}</p>
              </div>
              <span className="home-go">
                {s.labGo}
                <Arrow />
              </span>
            </div>
          </a>
        </div>
      </main>
    </div>
  );
}

// Two exam sheets; the front one has its lines written in, a little graph, and the answer the pen ticks on hover.
function ExamArt() {
  const line = (i: number, x: number, y: number, w: number, o = 0.16) => (
    <path
      key={`${i}-${y}`}
      className="ex-line"
      style={{ "--i": i } as React.CSSProperties}
      d={`M${x} ${y}h${w}`}
      stroke="var(--home-ink)"
      strokeOpacity={o}
      strokeWidth="5"
      strokeLinecap="round"
    />
  );
  return (
    <svg viewBox="0 0 320 240" aria-hidden="true">
      <g className="ex-back">
        <rect
          x="58"
          y="22"
          width="170"
          height="214"
          rx="8"
          transform="rotate(-6 143 129)"
          fill="var(--home-card)"
          stroke="var(--home-line)"
        />
      </g>
      <g className="ex-front">
        <g transform="rotate(2.5 165 125)">
          <rect
            x="80"
            y="14"
            width="176"
            height="222"
            rx="8"
            fill="var(--home-card)"
            stroke="var(--home-line)"
            style={{ filter: "drop-shadow(0 10px 18px rgb(20 20 40 / 0.12))" }}
          />
          <rect
            x="96"
            y="30"
            width="144"
            height="20"
            rx="5"
            fill="var(--home-accent)"
            fillOpacity="0.12"
          />
          {line(0, 104, 40, 60, 0.45)}
          {line(1, 200, 40, 30, 0.25)}
          {line(2, 98, 70, 120)}
          {line(3, 98, 84, 96)}
          <rect
            x="98"
            y="98"
            width="70"
            height="52"
            rx="4"
            fill="none"
            stroke="var(--home-ink)"
            strokeOpacity="0.14"
          />
          <path
            className="ex-curve"
            d="M104 144 C 120 140, 128 104, 162 104"
            fill="none"
            stroke="var(--home-accent)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          {line(4, 180, 110, 50)}
          {line(5, 180, 124, 40)}
          {line(6, 98, 168, 128)}
          {line(7, 98, 182, 104)}
          <rect
            x="98"
            y="198"
            width="12"
            height="12"
            rx="3"
            fill="none"
            stroke="var(--home-ink)"
            strokeOpacity="0.3"
            strokeWidth="1.5"
          />
          {line(8, 120, 204, 80)}
          <path
            className="ex-tick"
            d="M99 203l4 4 9-11"
            fill="none"
            stroke="#d94f3d"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </g>
    </svg>
  );
}

// A thrown ball on its arc, a lit bulb in a closed circuit, a flask with bubbles.
function LabArt() {
  return (
    <svg viewBox="0 0 300 220" aria-hidden="true">
      {/* the ground and the arc */}
      <path
        d="M14 172h272"
        stroke="var(--lab-muted)"
        strokeOpacity="0.35"
        strokeWidth="1.5"
      />
      <path
        className="lab-arc"
        d="M30 170 Q 150 -20 270 170"
        fill="none"
        stroke="var(--lab-teal)"
        strokeOpacity="0.7"
        strokeWidth="1.6"
      />
      <circle
        className="lab-ball"
        r="7"
        fill="var(--lab-teal)"
        style={{ filter: "drop-shadow(0 0 6px rgb(79 216 196 / 0.7))" }}
      />

      {/* circuit with a bulb */}
      <g transform="translate(78 118)">
        <rect
          x="0"
          y="0"
          width="74"
          height="54"
          rx="6"
          fill="none"
          stroke="var(--lab-muted)"
          strokeOpacity="0.45"
          strokeWidth="2"
        />
        <rect
          className="lab-current"
          x="0"
          y="0"
          width="74"
          height="54"
          rx="6"
          fill="none"
          stroke="var(--lab-amber)"
          strokeWidth="2"
        />
        <rect
          x="-6"
          y="20"
          width="12"
          height="16"
          rx="2"
          fill="var(--lab-bg)"
          stroke="var(--lab-muted)"
          strokeWidth="1.6"
        />
        <circle
          className="lab-glow"
          cx="74"
          cy="0"
          r="16"
          fill="var(--lab-amber)"
          opacity="0.5"
          style={{ filter: "blur(6px)" }}
        />
        <circle cx="74" cy="0" r="9" fill="var(--lab-amber)" />
        <path
          d="M70 1l2.5-3 3 3 2-3"
          fill="none"
          stroke="#5a3a05"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </g>

      {/* flask */}
      <g transform="translate(172 105)">
        <path
          d="M18 0h20M22 0v22L4 58a6 6 0 0 0 5 9h38a6 6 0 0 0 5-9L34 22V0"
          fill="none"
          stroke="var(--lab-ink)"
          strokeOpacity="0.7"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M11 46h34l7 12a6 6 0 0 1-5 9H9a6 6 0 0 1-5-9z"
          fill="var(--lab-teal)"
          fillOpacity="0.35"
        />
        <circle
          className="lab-bubble"
          style={{ "--b": "0s" } as React.CSSProperties}
          cx="24"
          cy="56"
          r="2.5"
          fill="var(--lab-teal)"
        />
        <circle
          className="lab-bubble"
          style={{ "--b": "0.9s" } as React.CSSProperties}
          cx="32"
          cy="60"
          r="2"
          fill="var(--lab-teal)"
        />
        <circle
          className="lab-bubble"
          style={{ "--b": "1.7s" } as React.CSSProperties}
          cx="28"
          cy="54"
          r="1.6"
          fill="var(--lab-teal)"
        />
      </g>
    </svg>
  );
}
