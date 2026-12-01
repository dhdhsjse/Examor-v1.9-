// True when running inside the Tauri desktop window (not a normal browser).
// Kept in its own file (it imports nothing): screens that only need this check, like the window buttons on the home screen and
// the Labs hub, must not pull in storage.ts, which brings the whole exam editor (Konva, TipTap) with it.
export const isTauri = () => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
