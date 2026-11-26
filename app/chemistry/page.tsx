import type { Metadata } from "next";
import { Caveat, Nunito } from "next/font/google";
import ChemistryClient from "../_chemistry/ChemistryClient";

// Examor Lab · Chemistry: open /chemistry. It lives apart from exam making and from the physics Lab (its code is all in
// app/_chemistry and imports nothing from them).

// The lab's fonts, served with the app (downloaded at build time, so the desktop app needs no internet): Nunito for the
// interface, Caveat for the hand-drawn look's labels. Arabic falls back to the system's Arabic font.
const nunito = Nunito({ subsets: ["latin"], weight: ["400", "600", "700", "800"], variable: "--font-nunito", display: "swap" });
const caveat = Caveat({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-caveat", display: "swap" });

export const metadata: Metadata = {
  title: "Examor Lab · Chemistry",
  description: "A chemistry lab bench: build an experiment, run it, measure it",
};

export default function ChemistryPage() {
  return (
    <div className={`${nunito.variable} ${caveat.variable} h-full`}>
      <ChemistryClient />
    </div>
  );
}
