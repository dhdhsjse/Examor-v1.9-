"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import "./home.css";
import "./labArt.css";
import { ChemArt, Elec2dArt, ElecArt, follow, MechArt, unfollow, VideoArt } from "./labArt";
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

// Which electricity bench: the 3D one, or the 2D diagrams (/circuits: drawn there, then converted to the 3D bench).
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
          <a href="/circuits" className="hub-option">
            <span className="hub-option-art">
              <Elec2dArt />
            </span>
            <span className="hub-option-text">
              <strong>{s.elec2dTitle}</strong>
              <span>{s.elec2dText}</span>
            </span>
            <span className="hub-open">
              {s.open}
              <Arrow size={14} />
            </span>
          </a>
        </div>
      </div>
    </div>
  );
}

// A lab that is not made yet: no link, a dashed edge. With a colour it keeps its family's band.
function Soon(p: { title: string; text: string; soon: string; art: React.ReactNode; color?: string }) {
  return (
    <div className={`hub-card hub-card--soon${p.color ? " hub-card--tinted" : ""}`} aria-disabled="true" onPointerMove={follow} onPointerLeave={unfollow} style={p.color ? ({ "--c": p.color } as React.CSSProperties) : undefined}>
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
    <a href={p.href} className="hub-card" style={style} onPointerMove={follow} onPointerLeave={unfollow}>
      {inner}
    </a>
  ) : (
    <button type="button" onClick={p.onClick} aria-haspopup="dialog" className="hub-card" style={style} onPointerMove={follow} onPointerLeave={unfollow}>
      {inner}
    </button>
  );
}
