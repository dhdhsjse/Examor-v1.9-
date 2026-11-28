"use client";

import dynamic from "next/dynamic";

// The lessons run in the browser only (their language and progress are kept there, and animation frames drive them), so they are never
// pre-rendered. While they load: the page's paper, nothing else.
const LessonsApp = dynamic(() => import("./LessonsApp"), {
  ssr: false,
  loading: () => <div className="h-screen" style={{ background: "var(--color-canvas)" }} />,
});

export default function LessonsClient() {
  return <LessonsApp />;
}
