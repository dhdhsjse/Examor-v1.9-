// Small pieces the start screen and the Labs hub share.

export function Mark() {
  // a sheet with its corner folded, and a tick on it
  return (
    <svg className="home-mark" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="var(--color-accent)" />
      <path
        d="M10 7.5h8.5l4.5 4.5v12a1 1 0 0 1-1 1H10a1 1 0 0 1-1-1v-15.5a1 1 0 0 1 1-1z"
        fill="#fff"
      />
      <path
        d="M18.5 7.5V12H23"
        fill="none"
        stroke="var(--color-accent)"
        strokeOpacity="0.35"
        strokeWidth="1.4"
      />
      <path
        d="M12.5 18.2l2.4 2.4 4.6-5"
        fill="none"
        stroke="var(--color-accent)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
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
  ({ "--d": `${n * 90}ms` }) as React.CSSProperties;
