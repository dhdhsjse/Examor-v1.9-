"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import "./home.css";
import "./labArt.css";
import { BioArt, Chem3dArt, ChemArt, Elec2dArt, ElecArt, follow, MechArt, unfollow, VideoArt } from "./labArt";
import { LabLoading } from "./LabLoading";
import { Arrow, BackArrow, rise } from "./parts";
import type { Strings } from "./strings";
import { useHomeLang } from "./useHomeLang";
import { WindowButtons } from "./WindowButtons";

// The Labs hub (/labs): every lab, grouped by subject. Each lab is a page of its own (its code: app/_lab, app/_electricity,
// app/_chemistry, app/_biology, and the video lessons in app/_lessons). To add a lab, add a tile to its subject here.
export default function LabsHub() {
  const { ready, s, dir, lang } = useHomeLang();
  // a lab with two versions (3D, 2D) clicked: which one
  const [choosing, setChoosing] = useState<"elec" | "chem" | null>(null);
  // a 3D lab chosen: its page takes a few seconds to come, a loading screen (with this text) fills them
  const [opening, setOpening] = useState<string | null>(null);
  useEffect(() => {
    // back from the lab, the hub may come back as it was left (the browser's page cache): without the loading screen
    const back = (e: PageTransitionEvent) => {
      if (e.persisted) {
        setOpening(null);
        setChoosing(null);
      }
    };
    window.addEventListener("pageshow", back);
    return () => window.removeEventListener("pageshow", back);
  }, []);
  if (!ready) return <div className="home" />;
  return (
    <div className="home hub" dir={dir} lang={lang}>
      <HubBackdrop />
      <WindowButtons s={s} />
      <header className="home-bar home-rise" style={rise(0)}>
        <Link href="/" className="home-back">
          <BackArrow />
          {s.home}
        </Link>
      </header>

      <main className="hub-main">
        <h1 className="home-title home-rise" style={rise(1)}>
          {s.labsTitle}
        </h1>

        <div className="hub-row">
          <section className="hub-section home-rise" style={rise(3)}>
            <h2>{s.physics}</h2>
            <div className="hub-grid" style={{ "--n": 2 } as React.CSSProperties}>
              <Tile href="/lab" color="#2f6fe0" title={s.mechTitle} open={s.open} art={<MechArt />} />
              {/* Electricity has two benches (3D, and 2D to come): the tile asks which one */}
              <Tile onClick={() => setChoosing("elec")} color="#d98a0b" title={s.elecTitle} tag={s.elecTag} open={s.choose} art={<ElecArt />} />
            </div>
          </section>

          <section className="hub-section home-rise" style={rise(4)}>
            <h2>{s.chemistry}</h2>
            <div className="hub-grid">
              {/* Chemistry too: the 3D lab or the 2D one (diagrams) */}
              <Tile onClick={() => setChoosing("chem")} color="#119b78" title={s.chemTitle} open={s.chooseLab} art={<ChemArt />} />
            </div>
          </section>
        </div>

        <section className="hub-section home-rise" style={rise(5)}>
          <h2>{s.biology}</h2>
          <div className="hub-grid">
            <Tile href="/biology" loading={s.bioOpening} onOpen={setOpening} color="#d6457a" title={s.bioTitle} tag={s.bioTag} open={s.open} art={<BioArt />} />
          </div>
        </section>

        <section className="hub-section home-rise" style={rise(6)}>
          <h2>{s.videos}</h2>
          <div className="hub-grid">
            <Tile href="/lessons" soft color="#7a68d8" title={s.videosTitle} open={s.open} art={<VideoArt />} />
          </div>
        </section>
      </main>
      {choosing === "elec" && (
        <LabChooser
          id="elec-choose"
          title={s.elecChoose}
          color="#d98a0b"
          s={s}
          onClose={() => setChoosing(null)}
          onOpen={setOpening}
          options={[
            { href: "/electricity", title: s.elec3dTitle, art: <ElecArt />, loading: s.elecOpening },
            { href: "/circuits", title: s.elec2dTitle, art: <Elec2dArt /> },
          ]}
        />
      )}
      {choosing === "chem" && (
        <LabChooser
          id="chem-choose"
          title={s.chemChoose}
          color="#119b78"
          s={s}
          onClose={() => setChoosing(null)}
          onOpen={setOpening}
          options={[
            { href: "/chemistry/3d", title: s.chem3dTitle, art: <Chem3dArt />, loading: s.chemOpening },
            { href: "/chemistry", title: s.chem2dTitle, art: <ChemArt /> },
          ]}
        />
      )}
      {opening && <LabLoading text={opening} />}
    </div>
  );
}

interface Choice {
  href: string;
  title: string;
  art: React.ReactNode;
  /** opening it shows the loading screen with this text (the 3D labs take a few seconds to come) */
  loading?: string;
}

// Which version of a lab: its 3D one or its 2D one (Electricity: the 3D bench or the 2D circuits; Chemistry: the 3D lab
// or the 2D lab with its diagrams). One window for every lab that has two.
function LabChooser(p: {
  id: string;
  title: string;
  color: string;
  s: Strings;
  options: Choice[];
  onClose: () => void;
  onOpen: (loading: string) => void;
}) {
  const { onClose } = p;
  const first = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    first.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <div className="hub-scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={p.id}
        className="hub-sheet"
        style={{ "--c": p.color } as React.CSSProperties}
        data-testid={p.id}
      >
        <div className="hub-sheet-head">
          <h2 id={p.id}>{p.title}</h2>
          <button type="button" className="hub-x" aria-label={p.s.close} onClick={onClose}>
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
              <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="hub-options">
          {p.options.map((o, k) => (
            <a
              key={o.href}
              ref={k === 0 ? first : undefined}
              href={o.href}
              className="hub-option"
              // a plain click opens the lab here (a new tab or window leaves this page as it is)
              onClick={(e) => o.loading && e.button === 0 && !(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) && p.onOpen(o.loading)}
            >
              <span className="hub-option-art">{o.art}</span>
              <span className="hub-option-text">
                <strong>{o.title}</strong>
              </span>
              <span className="hub-open">
                {p.s.open}
                <Arrow size={14} />
              </span>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}

function Tile(p: {
  href?: string;
  /** opened without reloading the page (a light page, like the video lessons); the labs themselves are opened with a full load */
  soft?: boolean;
  onClick?: () => void;
  color: string;
  title: string;
  tag?: string;
  open: string;
  art: React.ReactNode;
  /** a 3D lab: a plain click shows the loading screen with this text while its page comes */
  loading?: string;
  onOpen?: (loading: string) => void;
}) {
  const inner = (
    <>
      <div className="hub-band">{p.art}</div>
      <div className="hub-text">
        <h3>
          {p.title}
          {p.tag && <span className="hub-tag">{p.tag}</span>}
        </h3>
        <span className="hub-open">
          {p.open}
          <Arrow size={14} />
        </span>
      </div>
    </>
  );
  const style = { "--c": p.color } as React.CSSProperties;
  if (p.href && p.soft)
    return (
      <Link href={p.href} className="hub-card" style={style} onPointerMove={follow} onPointerLeave={unfollow}>
        {inner}
      </Link>
    );
  return p.href ? (
    <a
      href={p.href}
      className="hub-card"
      style={style}
      onPointerMove={follow}
      onPointerLeave={unfollow}
      onClick={(e) => p.loading && e.button === 0 && !(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) && p.onOpen?.(p.loading)}
    >
      {inner}
    </a>
  ) : (
    <button
      type="button"
      onClick={p.onClick}
      aria-haspopup="dialog"
      className="hub-card"
      style={style}
      onPointerMove={follow}
      onPointerLeave={unfollow}
    >
      {inner}
    </button>
  );
}

// The page behind the cards: soft washes of the subjects' colours, faint graph paper, and a few thin line drawings of what the
// labs do (an orbit, a throw, a resistor, a wave, a ring of carbons) kept to the edges, so the cards stay the thing to read.
function HubBackdrop() {
  const throwAt = (t: number) => [1170 + 260 * t, 300 - 480 * t * (1 - t)];
  return (
    <div className="hub-backdrop" aria-hidden="true">
      <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <g className="hb hb--blue" transform="translate(78 122)">
          <ellipse rx="72" ry="25" />
          <ellipse rx="72" ry="25" transform="rotate(60)" />
          <ellipse rx="72" ry="25" transform="rotate(-60)" />
          <circle r="6" className="hb-dot" />
        </g>
        <g className="hb hb--amber">
          <path d="M1170 300 Q 1300 60 1430 300" strokeDasharray="2 12" />
          <path d="M1140 300 H 1440" />
          {[0.14, 0.32, 0.5, 0.68, 0.86].map((t) => {
            const [x, y] = throwAt(t);
            return <circle key={t} cx={x} cy={y} r="5" className="hb-dot" />;
          })}
        </g>
        <g className="hb hb--amber" transform="translate(36 500)">
          <path d="M0 0 H 40 L 48 -12 L 60 12 L 72 -12 L 84 12 L 96 -12 L 104 0 H 150" />
          <circle r="4" className="hb-dot" />
          <circle cx="150" r="4" className="hb-dot" />
        </g>
        <g className="hb hb--violet">
          <path d="M-20 790 C 40 730, 100 730, 160 790 S 280 850, 340 790 S 460 730, 520 790" />
          <path d="M-20 826 C 40 796, 100 796, 160 826 S 280 856, 340 826 S 460 796, 520 826" opacity="0.55" />
        </g>
        <g className="hb hb--teal" transform="translate(1210 730)">
          <path d="M0 -54 L47 -27 L47 27 L0 54 L-47 27 L-47 -27 Z" />
          <path d="M6 -40 L33 -24 M33 24 L6 40 M-35 20 L-35 -20" />
          <path d="M47 -27 L94 -54 L141 -27 L141 27 L94 54 L47 27" />
          <path d="M141 -27 L180 -50 M141 27 L180 50" />
        </g>
      </svg>
    </div>
  );
}
