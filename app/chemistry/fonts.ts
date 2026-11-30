import { Caveat, Nunito } from "next/font/google";

// The chemistry labs' fonts (the 2D lab at /chemistry, the 3D lab at /chemistry/3d), served with the app (downloaded at
// build time, so the desktop app needs no internet): Nunito for the interface, Caveat for the hand-drawn look's labels.
// Arabic falls back to the system's Arabic font.
const nunito = Nunito({ subsets: ["latin"], weight: ["400", "600", "700", "800"], variable: "--font-nunito", display: "swap" });
const caveat = Caveat({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-caveat", display: "swap" });

export const chemistryFonts = `${nunito.variable} ${caveat.variable}`;
