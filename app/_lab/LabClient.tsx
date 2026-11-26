"use client";

import dynamic from "next/dynamic";

// The Lab uses the browser only (its storage, the pointer, animation frames), so it is never pre-rendered.
const LabApp = dynamic(() => import("./LabApp"), {
  ssr: false,
  loading: () => <div className="grid h-screen place-items-center text-sm text-muted">Loading Examor Lab…</div>,
});

export default function LabClient() {
  return <LabApp />;
}
