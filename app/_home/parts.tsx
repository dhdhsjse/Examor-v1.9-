// Small pieces the start screen and the Labs hub share.

import { useId } from "react";

export function Mark() {
  // Examor = exam + lab. One white stroke: it starts as the tick of a marked answer and keeps going as the arc of a thrown ball,
  // which ends in the amber spark. The tile runs from the exam side's indigo to the lab side's teal, as the start screen does.
  const id = useId().replace(/:/g, "");
  return (
    <svg className="home-mark" viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}t`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5b4ff0" />
          <stop offset="0.55" stopColor="#2f6fe0" />
          <stop offset="1" stopColor="#119b8a" />
        </linearGradient>
        <radialGradient id={`${id}g`} cx="0.3" cy="0.12" r="0.75">
          <stop offset="0" stopColor="#fff" stopOpacity="0.32" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill={`url(#${id}t)`} />
      <rect width="32" height="32" rx="9" fill={`url(#${id}g)`} />
      <rect x="0.5" y="0.5" width="31" height="31" rx="8.5" fill="none" stroke="#fff" strokeOpacity="0.18" />
      {/* the rest of the flight: dots falling away down the other side of the arc */}
      <circle cx="24.6" cy="12.4" r="1.15" fill="#fff" fillOpacity="0.7" />
      <circle cx="26.4" cy="16.4" r="0.95" fill="#fff" fillOpacity="0.45" />
      <circle cx="27.5" cy="20.4" r="0.8" fill="#fff" fillOpacity="0.25" />
      <path
        className="home-mark-stroke"
        d="M6.6 17.2 L11.2 22 C 13.6 16.4, 16.2 11.6, 19.6 9.9"
        fill="none"
        stroke="#fff"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="21.4" cy="9.4" r="4.2" fill="#f5b544" opacity="0.45" style={{ filter: "blur(1.6px)" }} />
      <circle className="home-mark-spark" cx="21.4" cy="9.4" r="2.6" fill="#f7b944" />
    </svg>
  );
}

export function Arrow({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M3 8h10M9 4l4 4-4 4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BackArrow() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M13 8H3M7 4L3 8l4 4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** the delay of the n-th part of the entrance */
export const rise = (n: number) =>
  ({ "--d": `${n * 45}ms` }) as React.CSSProperties;
