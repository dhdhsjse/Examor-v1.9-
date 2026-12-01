"use client";

import dynamic from "next/dynamic";

// The lessons run in the browser only (their language and progress are kept there, and animation frames drive them), so they are never
// pre-rendered. While they load: an outline of the courses page (its paper, the top bar's two buttons, the title and three course
// cards, softly pulsing), so the switch from the Labs hub shows the page coming instead of an empty screen.
// Its styles are here (courses.css comes with the lessons' code, which is what is loading); sizes and colors follow courses.css.
const SKELETON_CSS = `
.crl{--crl-bg:#e7e3db;--crl-block:rgb(30 30 40 / .07);height:100vh;overflow:hidden;
background:radial-gradient(60% 55% at 0% 0%,color-mix(in srgb,#5b4ff0 9%,transparent),transparent 70%),
radial-gradient(50% 50% at 100% 8%,color-mix(in srgb,#b7791f 9%,transparent),transparent 70%),
radial-gradient(55% 55% at 100% 100%,color-mix(in srgb,#1d8fb5 9%,transparent),transparent 70%),var(--crl-bg)}
[data-theme="dark"] .crl{--crl-bg:#0d1220;--crl-block:rgb(200 215 240 / .07)}
.crl-in{max-width:1160px;margin:0 auto;padding:22px 32px 0}
.crl-bar{display:flex;justify-content:space-between}
.crl-b{background:var(--crl-block);animation:crl-pulse 1.4s ease-in-out infinite}
.crl-pill{height:34px;border-radius:999px}
.crl-title{width:min(340px,70%);height:40px;border-radius:10px;margin-top:28px}
.crl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:18px;margin-top:28px}
.crl-card{height:222px;margin-top:12px;border-radius:16px}
@keyframes crl-pulse{50%{opacity:.55}}
@media (prefers-reduced-motion:reduce){.crl-b{animation:none}}
@media (max-width:760px){.crl-grid{grid-template-columns:1fr}}
`;

function LessonsSkeleton() {
  return (
    <div className="crl" role="status" aria-label="Loading…">
      <style>{SKELETON_CSS}</style>
      <div className="crl-in">
        <div className="crl-bar">
          <div className="crl-b crl-pill" style={{ width: 96 }} />
          <div className="crl-b crl-pill" style={{ width: 140 }} />
        </div>
        <div className="crl-b crl-title" />
        <div className="crl-grid">
          <div className="crl-b crl-card" />
          <div className="crl-b crl-card" />
          <div className="crl-b crl-card" />
        </div>
      </div>
    </div>
  );
}

const LessonsApp = dynamic(() => import("./LessonsApp"), {
  ssr: false,
  loading: LessonsSkeleton,
});

export default function LessonsClient() {
  return <LessonsApp />;
}
