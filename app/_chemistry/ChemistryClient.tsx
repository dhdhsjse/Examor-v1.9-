"use client";

import dynamic from "next/dynamic";

// The lab runs in the browser only (it reads its language and theme from the browser, and animation frames drive its clock),
// so it is never pre-rendered. While it loads: the lab's paper colour, nothing else.
const ChemistryApp = dynamic(() => import("./ChemistryApp"), {
  ssr: false,
  loading: () => <div className="h-screen" style={{ background: "#faf8f3" }} />,
});

export default function ChemistryClient({ mode = "2d" }: { mode?: "2d" | "3d" }) {
  return <ChemistryApp mode={mode} />;
}
