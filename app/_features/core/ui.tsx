// Small presentational pieces shared by the top bar, the right panel and the overlays.
// The Labs' look: 28px icon buttons with 8px corners, a soft grey hover, a press that gives a little, a 16px icon (ui-icon,
// globals.css) and a visible focus ring. What is on is tinted with the accent.

const focusRing = 'outline-none focus-visible:ring-2 focus-visible:ring-accent';

export const iconBtn =
  `ui-icon grid size-7 place-items-center rounded-[8px] text-muted transition hover:bg-hover hover:text-ink active:scale-90 disabled:opacity-35 disabled:hover:bg-transparent disabled:active:scale-100 ${focusRing}`;

// An icon button that stays pressed while what it controls is on (e.g. an open side panel): tinted with the accent, like the Labs'.
export const toggleBtn = (on: boolean) =>
  `ui-icon grid size-7 place-items-center rounded-[8px] transition active:scale-90 ${focusRing} ${on ? 'bg-accent-soft text-accent-strong' : 'text-muted hover:bg-hover hover:text-ink'}`;

// One choice of a segmented control (Exam / Correction): the raised knob behind the chosen one slides to it (SlideIndicator in the
// group around them); the correction mode tints it green.
export function ModeTab({ text, correction, active, onClick }: { text: string; correction: boolean; active: boolean; onClick: () => void }) {
  const on = correction ? 'font-semibold text-white' : 'font-semibold text-ink';
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      data-tone={correction && active ? 'green' : undefined}
      className={`relative z-10 h-6 whitespace-nowrap rounded-[7px] px-2.5 text-xs transition-colors duration-200 ${focusRing} ${active ? on : 'text-muted hover:text-ink'}`}
    >
      {text}
    </button>
  );
}

// A panel tab (Properties / Library): one choice of a segmented control that fills the panel's width; the knob slides under the open one.
export function TabButton({ text, active, onClick }: { text: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`relative z-10 h-6 min-w-0 flex-1 truncate whitespace-nowrap rounded-[7px] px-2 text-xs font-medium transition-colors duration-200 ${focusRing} ${active ? 'text-ink' : 'text-muted hover:text-ink'}`}
    >
      {text}
    </button>
  );
}
