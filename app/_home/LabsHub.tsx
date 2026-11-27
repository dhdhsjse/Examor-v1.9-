"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import "./home.css";
import { Arrow, BackArrow, Mark, rise } from "./parts";
import type { Strings } from "./strings";
import { useHomeLang } from "./useHomeLang";

// The Labs hub (/labs): every lab, grouped by subject. Each lab is a page of its own (its code: app/_lab, app/_electricity,
// app/_chemistry). To add a lab, add a tile to its subject here.
export default function LabsHub() {
  const { ready, s, dir, lang } = useHomeLang();
  const [choosing, setChoosing] = useState(false);
  if (!ready) return <div className="home" />;
  return (
    <div className="home" dir={dir} lang={lang}>
      <header className="home-bar home-rise" style={rise(0)}>
        <Link href="/" className="home-back">
          <BackArrow />
          {s.home}
        </Link>
        <div className="home-brand" style={{ marginInlineStart: "auto" }}>
          <Mark />
          Examor
        </div>
      </header>

      <main className="hub-main">
        <h1 className="home-title home-rise" style={rise(1)}>
          {s.labsTitle}
        </h1>
        <p className="home-sub home-rise" style={rise(2)}>
          {s.labsSub}
        </p>

        <div className="hub-row">
          <section className="hub-section home-rise" style={rise(3)}>
            <h2>{s.physics}</h2>
            <div className="hub-grid" style={{ "--n": 2 } as React.CSSProperties}>
              <Tile href="/lab" color="#2f6fe0" title={s.mechTitle} text={s.mechText} open={s.open} art={<MechArt />} />
              {/* Electricity has two benches (3D, and 2D to come): the tile asks which one */}
              <Tile onClick={() => setChoosing(true)} color="#d98a0b" title={s.elecTitle} text={s.elecCard} tag={s.elecTag} open={s.choose} art={<ElecArt />} />
            </div>
          </section>

          <section className="hub-section home-rise" style={rise(4)}>
            <h2>{s.chemistry}</h2>
            <div className="hub-grid">
              <Tile href="/chemistry" color="#119b78" title={s.chemTitle} text={s.chemText} open={s.open} art={<ChemArt />} />
            </div>
          </section>
        </div>

        <section className="hub-section home-rise" style={rise(5)}>
          <h2>{s.videos}</h2>
          <div className="hub-grid">
            <Soon title={s.videosTitle} text={s.videosText} soon={s.soon} art={<VideoArt />} />
          </div>
        </section>
      </main>
      {choosing && <ElecChooser s={s} onClose={() => setChoosing(false)} />}
    </div>
  );
}

// Which electricity bench: the 3D one, or the 2D diagrams (not made yet: make it a link like the 3D one when it is).
function ElecChooser({ s, onClose }: { s: Strings; onClose: () => void }) {
  const first = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    first.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <div className="hub-scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="elec-choose" className="hub-sheet" style={{ "--c": "#d98a0b" } as React.CSSProperties}>
        <div className="hub-sheet-head">
          <h2 id="elec-choose">{s.elecChoose}</h2>
          <button type="button" className="hub-x" aria-label={s.close} onClick={onClose}>
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
              <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="hub-options">
          <a ref={first} href="/electricity" className="hub-option">
            <span className="hub-option-art">
              <ElecArt />
            </span>
            <span className="hub-option-text">
              <strong>{s.elec3dTitle}</strong>
              <span>{s.elecText}</span>
            </span>
            <span className="hub-open">
              {s.open}
              <Arrow size={14} />
            </span>
          </a>
          <div className="hub-option hub-option--soon" aria-disabled="true">
            <span className="hub-option-art">
              <Elec2dArt />
            </span>
            <span className="hub-option-text">
              <strong>{s.elec2dTitle}</strong>
              <span>{s.elec2dText}</span>
            </span>
            <span className="hub-soon">{s.soon}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// A lab that is not made yet: no link, a dashed edge. With a colour it keeps its family's band.
function Soon(p: { title: string; text: string; soon: string; art: React.ReactNode; color?: string }) {
  return (
    <div className={`hub-card hub-card--soon${p.color ? " hub-card--tinted" : ""}`} aria-disabled="true" style={p.color ? ({ "--c": p.color } as React.CSSProperties) : undefined}>
      <div className="hub-band">{p.art}</div>
      <div className="hub-text">
        <h3>{p.title}</h3>
        <p>{p.text}</p>
        <span className="hub-soon">{p.soon}</span>
      </div>
    </div>
  );
}

function Tile(p: { href?: string; onClick?: () => void; color: string; title: string; text: string; tag?: string; open: string; art: React.ReactNode }) {
  const inner = (
    <>
      <div className="hub-band">{p.art}</div>
      <div className="hub-text">
        <h3>
          {p.title}
          {p.tag && <span className="hub-tag">{p.tag}</span>}
        </h3>
        <p>{p.text}</p>
        <span className="hub-open">
          {p.open}
          <Arrow size={14} />
        </span>
      </div>
    </>
  );
  const style = { "--c": p.color } as React.CSSProperties;
  return p.href ? (
    <a href={p.href} className="hub-card" style={style}>
      {inner}
    </a>
  ) : (
    <button type="button" onClick={p.onClick} aria-haspopup="dialog" className="hub-card" style={style}>
      {inner}
    </button>
  );
}

// A pendulum on a stand (it swings on hover) and the path of a thrown ball.
function MechArt() {
  return (
    <svg
      viewBox="0 0 120 96"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    >
      <path d="M8 88h104" strokeOpacity="0.4" />
      <path d="M30 88V10h40" />
      <g className="hub-swing" style={{ transformOrigin: "62px 10px" }}>
        <path d="M62 10v46" />
        <circle cx="62" cy="64" r="8" fill="currentColor" stroke="none" />
      </g>
      <path
        d="M78 86 Q 96 30 112 86"
        strokeDasharray="2 5"
        strokeOpacity="0.7"
      />
    </svg>
  );
}

// A battery, a switch and a bulb that lights on hover.
function ElecArt() {
  return (
    <svg
      viewBox="0 0 120 96"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M18 30v46h84V30" />
      <path d="M18 30h24M62 30h40" />
      <path d="M42 30l18-10" />
      <path d="M50 70v12M56 66v20" strokeWidth="3" />
      <circle
        className="hub-spark"
        cx="102"
        cy="22"
        r="16"
        fill="currentColor"
        stroke="none"
        style={{ filter: "blur(6px)" }}
      />
      <circle cx="102" cy="22" r="10" fill="var(--home-card)" />
      <path d="M97 23l2.5-3 2.5 3 2.5-3" />
    </svg>
  );
}

// A flask on a stand with bubbles (they rise on hover).
function ChemArt() {
  return (
    <svg
      viewBox="0 0 120 96"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M50 8h20M54 8v26L36 72a6 6 0 0 0 5 9h38a6 6 0 0 0 5-9L66 34V8" />
      <path
        d="M43 60h34l7 12a6 6 0 0 1-5 9H41a6 6 0 0 1-5-9z"
        fill="currentColor"
        fillOpacity="0.25"
        stroke="none"
      />
      <circle
        className="hub-bub"
        style={{ "--b": "0s" } as React.CSSProperties}
        cx="56"
        cy="68"
        r="2.5"
        fill="currentColor"
        stroke="none"
      />
      <circle
        className="hub-bub"
        style={{ "--b": "0.6s" } as React.CSSProperties}
        cx="64"
        cy="72"
        r="2"
        fill="currentColor"
        stroke="none"
      />
      <circle
        className="hub-bub"
        style={{ "--b": "1.1s" } as React.CSSProperties}
        cx="60"
        cy="64"
        r="1.6"
        fill="currentColor"
        stroke="none"
      />
      <path d="M22 90h76" strokeOpacity="0.4" />
    </svg>
  );
}

// A flat circuit diagram, and an arrow towards the 3D bench.
function Elec2dArt() {
  return (
    <svg viewBox="0 0 120 96" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 26h56v44H14z" strokeOpacity="0.9" />
      <path d="M30 22v8M36 18v16" strokeWidth="2.6" />
      <circle cx="70" cy="48" r="7" fill="var(--home-card)" />
      <path d="M65 43l10 10M75 43L65 53" strokeWidth="1.8" />
      <path d="M38 70l6-6" />
      <path d="M84 48h20M98 42l6 6-6 6" strokeDasharray="3 4" strokeOpacity="0.7" />
    </svg>
  );
}

function VideoArt() {
  return (
    <svg
      viewBox="0 0 120 96"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinejoin="round"
    >
      <rect x="18" y="18" width="84" height="56" rx="8" strokeDasharray="4 5" />
      <path d="M53 36v20l17-10z" fill="currentColor" fillOpacity="0.3" />
    </svg>
  );
}
