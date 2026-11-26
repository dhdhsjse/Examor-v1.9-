import type { Metadata } from "next";
import { Nunito } from "next/font/google";
import ElectricityClient from "../_electricity/ElectricityClient";

// Examor Lab · Electricity (3D prototype): open /electricity. Its code is all in app/_electricity and imports nothing
// from exam making or the other Labs.
const nunito = Nunito({ subsets: ["latin"], weight: ["400", "600", "700", "800"], variable: "--font-nunito", display: "swap" });

export const metadata: Metadata = {
  title: "Examor Lab · Electricity",
  description: "Build circuits on a 3D bench",
};

export default function ElectricityPage() {
  return (
    <div className={`${nunito.variable} h-full`}>
      <ElectricityClient />
    </div>
  );
}
