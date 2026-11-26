import type { Metadata } from "next";
import LabClient from "../_lab/LabClient";

// Examor Lab, preview page: open /lab. It lives apart from exam making (its code is all in app/_lab).
export const metadata: Metadata = {
  title: "Examor Lab",
  description: "Build a physics experiment, run it, and watch its data",
};

export default function LabPage() {
  return <LabClient />;
}
