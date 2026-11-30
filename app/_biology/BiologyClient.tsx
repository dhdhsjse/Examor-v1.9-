"use client";

import dynamic from "next/dynamic";

// The lab runs in the browser only (it reads its language from the browser, and animation frames drive its clock), so it
// is never pre-rendered. While it loads: black, the lab's background.
const BiologyApp = dynamic(() => import("./BiologyApp"), {
  ssr: false,
  loading: () => <div className="h-screen" style={{ background: "#000000" }} />,
});

export default function BiologyClient() {
  return <BiologyApp />;
}
