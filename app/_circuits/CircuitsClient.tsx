"use client";

import dynamic from "next/dynamic";

// The page reads the browser's storage (language, the drawing kept last time) before it shows, so it is never pre-rendered.
const CircuitsPage = dynamic(() => import("./CircuitsPage"), { ssr: false });

export default function CircuitsClient() {
  return <CircuitsPage />;
}
