"use client";

import { ClipboardList, Pin, PinOff, X } from "lucide-react";
import SlideIndicator from "@/app/_features/core/SlideIndicator";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type PointerEvent } from "react";
import {
  clearRecentEquations,
  clipboardSnapshot,
  pinEquation,
  removeEquation,
  serverClipboard,
  subscribeClipboard,
  unpinEquation,
} from "@/app/_lib/keyboard/equationClipboard";
import { hasActiveMathfield, mathCommand, subscribeActiveMathfield, whenMathfield } from "@/app/_lib/activeMathfield";
import { keyboardTabsOf, KEYBOARD_LAYOUTS } from "@/app/_lib/keyboard/layouts";
import { keyLabel, type KeyButton } from "@/app/_lib/keyboard/keys";
import { plainFromLatex } from "@/app/_lib/keyboard/plainText";
import { svgUrl } from "@/app/_lib/library";
import { renderEquation } from "@/app/_lib/math";
import { useT } from "@/app/_lib/uiLang";
import {
  caretToEnd,
  commandInField,
  fieldFlavor,
  fieldIsRtl,
  fieldSelection,
  insertFormulaInField,
  moveInField,
  typeInField,
  useFieldFlavor,
  useFieldTakesFormulas,
  whenField,
} from "./fieldTarget";
import { chooseKeyboardLayout, setKeyboardPos, useKeyboardStore, type Point } from "./keyboardStore";

const TAB_KEY = "examBuilder.mathTab";
const CLIPBOARD_TAB = "clipboard";
const GROUP_KEY = "examBuilder.mathGroup";
const LRI = "⁦"; // left-to-right isolate…
const PDI = "⁩"; // …and its end
const labelCache = new Map<string, string>();

const EDGE = 8; // the window stays this far from the edge of the screen...
const TOP = 56; // ...and under the top bar of the page or of a studio

const clampTo = (v: number, min: number, max: number) => Math.min(Math.max(v, min), Math.max(min, max));
const keepOnScreen = (p: Point, width: number, height: number): Point => ({
  x: clampTo(p.x, EDGE, window.innerWidth - EDGE - width),
  y: clampTo(p.y, TOP, window.innerHeight - EDGE - height),
});

// The key's formula drawn by MathJax (same look as on the page).
function KeyFace({ latex, className = "max-h-7" }: { latex: string; className?: string }) {
  const [src, setSrc] = useState(() => labelCache.get(latex) ?? null);
  useEffect(() => {
    if (src) return;
    let alive = true;
    renderEquation(latex)
      .then((r) => {
        const url = svgUrl(r.svg);
        labelCache.set(latex, url);
        if (alive) setSrc(url);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [latex, src]);
  // eslint-disable-next-line @next/next/no-img-element -- small local svg
  return src ? <img src={src} alt="" className={`kb-glyph pointer-events-none max-w-full object-contain ${className}`} draggable={false} /> : <span className="text-faint">…</span>;
}

interface Props {
  /** Where the keys type: on the page, the text field last clicked in (a text box, a question…) or else the equation open in the
   *  Properties panel; in a studio, the text field last clicked in. */
  where: "page" | "studio";
  onClose: () => void;
  /** A key pressed with nowhere to type: open somewhere (the selected text or equation, or a new equation) and say what opens. The key
   *  is typed there as soon as it is ready. Without it (a studio), such a key does nothing. */
  openTarget?: () => OpenedTarget;
}

/** What `openTarget` opened: a text field, the selected equation, a new equation (whose starting formula the key replaces), or nothing. */
export type OpenedTarget = "field" | "equation" | "new-equation" | null;

/** The height of the keyboard while it is docked at the bottom of the screen (0 otherwise): the tool bar of the page sits on it. */
export const DOCKED_HEIGHT_VAR = "--math-keyboard-docked";

// The math keyboard, a window over the page or over a studio: drag it by its title bar anywhere on the screen (double-click the bar to
// dock it again at the bottom), pick Math or Physics keys by hand, "×" closes it. Its keys are the LaTeX of the layout; they type that in
// the equation field, or its text form (plainText.ts) in any other text field.
export default function FloatingKeyboard({ where, onClose, openTarget }: Props) {
  const t = useT();
  const { layout, pos: savedPos } = useKeyboardStore();
  const tabs = keyboardTabsOf(layout);
  const mathOpen = useSyncExternalStore(subscribeActiveMathfield, hasActiveMathfield, () => false);
  const flavor = useFieldFlavor();
  // A text field clicked in comes first; with none, the equation field (on the page only).
  const target: "equation" | "field" = where === "page" && flavor === null ? "equation" : "field";
  // False when there is nowhere to type: no text field clicked yet, and no equation field open. A key would do nothing.
  const typing = target === "equation" ? mathOpen : flavor !== null;

  const [tabId, setTabId] = useState(() => {
    try {
      return localStorage.getItem(TAB_KEY) ?? tabs[0].id;
    } catch {
      return tabs[0].id;
    }
  });
  // The tab picked before may not exist in the other layout: the first one is shown then.
  const onClipboard = tabId === CLIPBOARD_TAB;
  const tab = tabs.find((x) => x.id === tabId) ?? tabs[0];
  const clipboard = useSyncExternalStore(subscribeClipboard, clipboardSnapshot, serverClipboard);
  const saved = clipboard.pinned.length + clipboard.recent.length;
  // A tab cut into groups (Formulas: Mechanics, Electricity…) shows one group at a time, picked by the chips under the tabs.
  const [groupId, setGroupId] = useState(() => {
    try {
      return localStorage.getItem(GROUP_KEY);
    } catch {
      return null;
    }
  });
  const group = tab.groups ? (tab.groups.find((g) => g.id === groupId) ?? tab.groups[0]) : null;
  const keys = group ? group.buttons : tab.buttons;

  const pickTab = (id: string) => {
    setTabId(id);
    try {
      localStorage.setItem(TAB_KEY, id);
    } catch {}
  };
  const pickGroup = (id: string) => {
    setGroupId(id);
    try {
      localStorage.setItem(GROUP_KEY, id);
    } catch {}
  };

  // Buttons never take the focus away from the field being typed in.
  const keep = (e: React.MouseEvent) => e.preventDefault();

  // In a text field a key may have no text form (a matrix…): it is greyed out there.
  // (Not in a text box: it takes the key as a formula, whatever it is.)
  const formulas = useFieldTakesFormulas();
  const textForms = useMemo(
    () => (target === "field" && flavor && !formulas ? keys.map((key) => plainFromLatex(key.latex, flavor)) : null),
    [target, flavor, formulas, keys],
  );
  const hasNoText = (latex: string) => target === "field" && !!flavor && !formulas && plainFromLatex(latex, flavor) === null;

  const typeKey = (key: KeyButton, into: "equation" | "field") => {
    if (into === "equation") return mathCommand(["insert", key.latex, { selectionMode: "placeholder" }]);
    // A text box: a real formula with the key in it.
    if (insertFormulaInField(key.latex)) return;
    const kind = fieldFlavor();
    const text = kind && plainFromLatex(key.latex, kind, fieldSelection());
    if (!text) return;
    // In a right-to-left text the math stays left to right (between the invisible marks LRI … PDI): else ∈ shows as ∋, ⊂ as ⊃,
    // "x<3" as "3>x".
    if (kind !== "formula" && fieldIsRtl()) typeInField(`${LRI}${text.text}${PDI}`, text.caret + 1);
    else typeInField(text.text, text.caret);
  };
  const press = (key: KeyButton) => {
    if (typing) return typeKey(key, target);
    // Nowhere to type yet: the page opens somewhere, and the key goes there once it is ready.
    const opened = openTarget?.();
    if (opened === "field")
      whenField(() => {
        caretToEnd();
        // A text box's editor (ProseMirror) takes in a moved cursor on the next "selectionchange": typed after it, the key and the ones
        // after it go where the cursor shows.
        requestAnimationFrame(() => typeKey(key, "field"));
      });
    else if (opened === "equation") whenMathfield(() => typeKey(key, "equation"));
    else if (opened === "new-equation")
      whenMathfield(() => {
        mathCommand("selectAll"); // the starting formula of a new equation is replaced by the key
        typeKey(key, "equation");
      });
  };
  // On the page a key always does something (it opens a text or an equation when none is open), so it never looks off there.
  const keysOn = typing || !!openTarget;
  const edit = {
    left: () => (target === "equation" ? mathCommand("moveToPreviousChar") : moveInField(-1)),
    right: () => (target === "equation" ? mathCommand("moveToNextChar") : moveInField(1)),
    delete: () => (target === "equation" ? mathCommand("deleteBackward") : commandInField("delete")),
    undo: () => (target === "equation" ? mathCommand("undo") : commandInField("undo")),
  };

  // ---- Moving the window ----
  const boxRef = useRef<HTMLDivElement>(null);
  const grab = useRef<{ x: number; y: number; from: Point; width: number; height: number; last: Point | null } | null>(null);
  // null = docked at the bottom, centred. Kept here while it is dragged; stored when the drag ends.
  const [pos, setPos] = useState<Point | null>(savedPos);

  // A smaller window (or a place saved on a bigger one), or a keyboard that grows with a longer tab, must not leave it off the screen.
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const fit = () =>
      setPos((cur) => {
        if (!cur) return cur;
        const { width, height } = box.getBoundingClientRect();
        const next = keepOnScreen(cur, width, height);
        return next.x === cur.x && next.y === cur.y ? cur : next;
      });
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(box);
    window.addEventListener("resize", fit);
    return () => {
      watch.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, []);

  const startDrag = (e: PointerEvent<HTMLDivElement>) => {
    const box = boxRef.current;
    if (e.button !== 0 || !box || (e.target as HTMLElement).closest("button")) return;
    const r = box.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    grab.current = { x: e.clientX, y: e.clientY, from: { x: r.left, y: r.top }, width: r.width, height: r.height, last: null };
  };
  const drag = (e: PointerEvent<HTMLDivElement>) => {
    const g = grab.current;
    if (!g) return;
    g.last = keepOnScreen({ x: g.from.x + e.clientX - g.x, y: g.from.y + e.clientY - g.y }, g.width, g.height);
    setPos(g.last);
  };
  const endDrag = () => {
    const g = grab.current;
    grab.current = null;
    if (g?.last) setKeyboardPos(g.last);
  };
  const dock = () => {
    setPos(null);
    setKeyboardPos(null);
  };

  // Docked, it says how tall it is, so the tool bar of the page sits right on it instead of under it.
  const docked = pos === null;
  useEffect(() => {
    const box = boxRef.current;
    const root = document.documentElement.style;
    if (!box || !docked) return root.setProperty(DOCKED_HEIGHT_VAR, "0px");
    const tell = () => root.setProperty(DOCKED_HEIGHT_VAR, `${box.getBoundingClientRect().height}px`);
    tell();
    const watch = new ResizeObserver(tell);
    watch.observe(box);
    return () => {
      watch.disconnect();
      root.setProperty(DOCKED_HEIGHT_VAR, "0px");
    };
  }, [docked]);

  return (
    <div
      ref={boxRef}
      // The keyboard window is not a field: clicking in it does not change where the keys type (fieldTarget.ts), and it keeps the
      // text being typed in on the page open (data-text-format).
      data-math-keyboard=""
      data-text-format=""
      className="pointer-events-auto fixed z-40 w-[min(720px,calc(100vw-8rem))]"
      // Docked: on the bottom edge of the screen, no gap under it.
      style={pos ? { left: pos.x, top: pos.y } : { left: "50%", bottom: 0, transform: "translateX(-50%)" }}
      onMouseDown={keep}
    >
      <div
        role="group"
        aria-label={t("Math keyboard")}
        data-testid="math-keyboard"
        className={`keyboard-rise ui-menu flex max-h-[46vh] flex-col overflow-hidden ${
          docked ? "rounded-t-[14px]" : "rounded-[14px]"
        }`}
      >
        {/* Title bar: drag it to move the window. Math / Physics and close. */}
        <div
          title={t("Drag to move · double-click to put it back")}
          data-testid="math-keyboard-bar"
          onPointerDown={startDrag}
          onPointerMove={drag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onDoubleClick={dock}
          className="flex cursor-grab touch-none select-none items-center gap-2 border-b border-line px-2 py-1 active:cursor-grabbing"
        >
          <svg width="10" height="14" viewBox="0 0 10 14" fill="currentColor" className="shrink-0 text-faint" aria-hidden>
            {[2, 7, 12].flatMap((y) => [2.5, 7.5].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.2" />))}
          </svg>
          <span className="truncate text-xs font-semibold text-ink">{t("Math keyboard")}</span>

          {/* Which keys: chosen by hand, whatever the subject of the exam. */}
          <div role="group" aria-label={t("Keyboard keys")} data-testid="keyboard-layout" className="relative ms-auto flex shrink-0 rounded-[9px] bg-track p-0.5">
            <SlideIndicator />
            {KEYBOARD_LAYOUTS.map((l) => (
              <button
                key={l}
                aria-pressed={l === layout}
                data-layout={l}
                onClick={() => chooseKeyboardLayout(l)}
                title={l === "math" ? t("Math keys: fractions, trigonometry, limits, sets…") : t("Physics keys: vectors, units, constants, chemistry…")}
                className={`relative z-10 cursor-pointer rounded-[7px] px-2.5 py-0.5 text-xs font-medium transition-colors duration-200 ${l === layout ? "text-ink" : "text-muted hover:text-ink"}`}
              >
                {l === "math" ? t("Math") : t("Physics")}
              </button>
            ))}
          </div>
          <button onClick={onClose} title={t("Close the keyboard")} aria-label={t("Close the keyboard")} className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-full bg-track text-muted transition hover:bg-red-50 hover:text-red-700 active:scale-90">
            <svg width="11" height="11" viewBox="0 0 10 10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
              <path d="M2 2l6 6M8 2L2 8" />
            </svg>
          </button>
        </div>

        {/* The tabs wrap onto a second row rather than scroll: a tab hidden off to the side would not be found. */}
        <div className="flex flex-wrap gap-0.5 border-b border-line px-2 py-1">
          <button
            aria-pressed={onClipboard}
            data-testid="keyboard-clipboard-tab"
            onClick={() => pickTab(CLIPBOARD_TAB)}
            title={t("Your recent and pinned equations")}
            className={`flex items-center gap-1.5 rounded-[8px] px-2.5 py-1 text-xs font-medium transition ${
              onClipboard ? "bg-accent-soft text-accent-strong" : "text-muted hover:bg-hover hover:text-ink"
            }`}
          >
            <ClipboardList size={13} strokeWidth={2} aria-hidden />
            {t("Clipboard")}
            {saved > 0 && <span className="rounded-full bg-indigo-100 px-1.5 text-[10px] font-semibold leading-4 text-indigo-700">{saved}</span>}
          </button>
          <span className="mx-0.5 my-1 w-px bg-line" aria-hidden />
          {tabs.map((x) => (
            <button
              key={x.id}
              aria-pressed={!onClipboard && x.id === tab.id}
              onClick={() => pickTab(x.id)}
              className={`rounded-[8px] px-2.5 py-1 text-xs font-medium transition ${
                !onClipboard && x.id === tab.id ? "bg-accent-soft text-accent-strong" : "text-muted hover:bg-hover hover:text-ink"
              }`}
            >
              {t(x.label)}
            </button>
          ))}
        </div>

        {/* Keys, or the saved equations */}
        {onClipboard ? (
          <ClipboardPanel
            pinned={clipboard.pinned}
            recent={clipboard.recent}
            off={!keysOn}
            noText={hasNoText}
            onPick={(latex) => press({ latex, title: t("Saved equation") })}
          />
        ) : (
        <>
        {group && tab.groups && (
          <div role="group" aria-label={t(tab.label)} data-testid="keyboard-groups" className="flex flex-wrap gap-1 border-b border-line px-2 py-1">
            {tab.groups.map((g) => (
              <button
                key={g.id}
                aria-pressed={g.id === group.id}
                onClick={() => pickGroup(g.id)}
                className={`rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                  g.id === group.id ? "bg-accent text-white shadow-sm" : "bg-track text-muted hover:bg-track-hover hover:text-ink"
                }`}
              >
                {t(g.label)}
                <span className={`ms-1.5 ${g.id === group.id ? "text-indigo-200" : "text-faint"}`}>{g.buttons.length}</span>
              </button>
            ))}
          </div>
        )}
        <div key={`${layout}-${tab.id}-${group?.id ?? ""}`} className="ui-panel-in grid min-h-0 grid-cols-[repeat(auto-fill,minmax(52px,1fr))] gap-1 overflow-y-auto p-2" dir="ltr">
          {keys.map((key, i) => {
            const noText = textForms !== null && textForms[i] === null;
            const off = !keysOn || noText;
            return (
              <button
                key={key.latex + key.title}
                title={noText ? `${t(key.title)} — ${t("no text form in this field")}` : t(key.title)}
                aria-label={t(key.title)}
                aria-disabled={off}
                onMouseDown={keep}
                onClick={() => !noText && press(key)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-[9px] bg-white px-1.5 shadow-[var(--ui-card)] transition hover:-translate-y-px hover:bg-accent-soft hover:shadow-[var(--ui-card-hover)] active:translate-y-0 active:scale-95 ${
                  key.wide ? "col-span-3 h-14" : "h-9"
                } ${noText ? "opacity-30" : keysOn ? "" : "opacity-60"}`}
              >
                <KeyFace latex={keyLabel(key)} />
                {/* A formula says what it is: easier to find than by its letters. */}
                {key.wide && <span className="max-w-full truncate text-[10px] leading-3 text-faint">{t(key.title)}</span>}
              </button>
            );
          })}
        </div>
        </>
        )}

        {/* Editing keys */}
        <div className="flex items-center gap-1 border-t border-line px-2 py-1 text-xs">
          <EditKey title={t("Move left")} onClick={edit.left}>◀</EditKey>
          <EditKey title={t("Move right")} onClick={edit.right}>▶</EditKey>
          <EditKey title={t("Delete")} onClick={edit.delete}>⌫ {t("Delete")}</EditKey>
          <EditKey title={t("Undo")} onClick={edit.undo}>↶ {t("Undo")}</EditKey>
          <span className={`ms-auto text-[11px] ${keysOn ? "text-faint" : "font-medium text-amber-700"}`}>
            {target === "equation"
              ? typing
                ? t("Tip: you can also type — x^2, sqrt, pi, lim…")
                : t("Press a key: it types in the selected text, or in a new equation.")
              : typing
                ? t("The keys type in the field you last clicked.")
                : t("Click a text field to type in it.")}
          </span>
        </div>
      </div>
    </div>
  );
}

function EditKey({ title, onClick, children }: { title: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      title={title}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className="rounded-md border border-line bg-white px-2.5 py-1 font-medium text-ink hover:border-indigo-300 hover:bg-indigo-50"
    >
      {children}
    </button>
  );
}

// The keyboard's clipboard: the equations pinned for good, then the last ones finished (equationClipboard.ts). A click puts one in
// where the keys type; the small buttons on each pin, unpin or forget it.
function ClipboardPanel({
  pinned,
  recent,
  off,
  noText,
  onPick,
}: {
  pinned: string[];
  recent: string[];
  off: boolean;
  noText: (latex: string) => boolean;
  onPick: (latex: string) => void;
}) {
  const t = useT();
  if (!pinned.length && !recent.length)
    return (
      <div data-testid="keyboard-clipboard" className="flex flex-col items-center gap-1.5 px-6 py-7 text-center">
        <ClipboardList size={22} strokeWidth={1.5} className="text-faint" aria-hidden />
        <p className="text-xs font-medium text-ink">{t("No saved equations yet")}</p>
        <p className="max-w-sm text-[11px] text-muted">
          {t("Every equation you finish writing shows up here, ready to use again. Pin the ones you want to keep for good.")}
        </p>
      </div>
    );
  const item = (latex: string, isPinned: boolean) => {
    const blocked = noText(latex);
    return (
      <div key={latex} className="group relative">
        <button
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => !blocked && onPick(latex)}
          aria-disabled={off || blocked}
          title={blocked ? t("no text form in this field") : t("Put this equation in")}
          className={`flex h-14 w-full items-center justify-center rounded-lg border bg-white px-3 transition hover:-translate-y-px hover:border-indigo-300 hover:bg-indigo-50/60 hover:shadow-sm active:translate-y-0 ${
            isPinned ? "border-indigo-200" : "border-line"
          } ${blocked ? "opacity-30" : off ? "opacity-60" : ""}`}
        >
          <KeyFace latex={latex} className="max-h-10" />
        </button>
        <div className="absolute end-1 top-1 flex gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
          <MiniButton
            label={isPinned ? t("Unpin") : t("Pin (keep for good)")}
            onClick={() => (isPinned ? unpinEquation(latex) : pinEquation(latex))}
            active={isPinned}
          >
            {isPinned ? <PinOff size={11} aria-hidden /> : <Pin size={11} aria-hidden />}
          </MiniButton>
          <MiniButton label={t("Remove")} onClick={() => removeEquation(latex)} danger>
            <X size={11} aria-hidden />
          </MiniButton>
        </div>
        {isPinned && (
          <Pin size={10} className="pointer-events-none absolute start-1.5 top-1.5 fill-indigo-500 text-indigo-500 group-hover:opacity-0" aria-hidden />
        )}
      </div>
    );
  };
  return (
    <div data-testid="keyboard-clipboard" className="min-h-0 space-y-2.5 overflow-y-auto p-2.5" dir="ltr">
      {pinned.length > 0 && (
        <section>
          <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-faint">{t("Pinned")}</h3>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-1.5">{pinned.map((l) => item(l, true))}</div>
        </section>
      )}
      {recent.length > 0 && (
        <section>
          <div className="mb-1.5 flex items-center">
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-faint">{t("Recent")}</h3>
            <button
              onMouseDown={(e) => e.preventDefault()}
              onClick={clearRecentEquations}
              className="ms-auto rounded px-1.5 py-0.5 text-[11px] font-medium text-muted hover:bg-red-50 hover:text-red-700"
            >
              {t("Clear recent")}
            </button>
          </div>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-1.5">{recent.map((l) => item(l, false))}</div>
        </section>
      )}
    </div>
  );
}

function MiniButton({
  label,
  onClick,
  active,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  active?: boolean;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      title={label}
      aria-label={label}
      onMouseDown={(e) => e.preventDefault()}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`grid size-5 place-items-center rounded border bg-white shadow-sm ${
        danger
          ? "border-line text-muted hover:border-red-200 hover:bg-red-50 hover:text-red-700"
          : active
            ? "border-indigo-200 text-indigo-700 hover:bg-indigo-50"
            : "border-line text-muted hover:border-indigo-200 hover:text-indigo-700"
      }`}
    >
      {children}
    </button>
  );
}
