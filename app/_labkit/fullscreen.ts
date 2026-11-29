// Full screen for an element of a lab or a lesson (the Lessons player, the Lab bench, the Chemistry page), shared so each leaves
// the desktop window as it found it. The window has no native frame (tauri.conf.json: "decorations": false); when a page element
// goes full screen, WebView2 resizes the window itself, and on the way out it puts back the old rectangle without the frameless
// window's maximized fit: the window came back a little larger than the screen, its minimize / close buttons past the edge.
// So the window's state is noted on the way in and set again once full screen is left. In a plain browser: the element alone.

import { isDesktop } from "./files";

let wasMaximized: boolean | null = null; // null: no full screen of ours to repair
let watching = false;

async function repairWindow() {
  const maximized = wasMaximized;
  wasMaximized = null;
  if (maximized === null) return;
  // WebView2 restores the window just after the page hears that full screen ended: wait for that, then set the window again
  await new Promise((r) => window.setTimeout(r, 120));
  try {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    const win = getCurrentWindow();
    if (await win.isFullscreen()) await win.setFullscreen(false);
    await win.setDecorations(false); // recomputes the frame, which the restore left out
    if (maximized) {
      await win.unmaximize();
      await win.maximize();
    }
  } catch {
    // (not allowed or not there: the window stays as WebView2 left it)
  }
}

function watch() {
  if (watching) return;
  watching = true;
  document.addEventListener("fullscreenchange", () => {
    if (!document.fullscreenElement) void repairWindow();
  });
}

/** `el` full screen (the whole page when none is given). */
export async function enterFullscreen(el: Element | null = document.documentElement) {
  if (!el || document.fullscreenElement) return;
  if (isDesktop()) {
    watch();
    try {
      const { getCurrentWindow } = await import("@tauri-apps/api/window");
      wasMaximized = await getCurrentWindow().isMaximized();
    } catch {
      wasMaximized = true; // the window opens maximized
    }
  }
  try {
    await el.requestFullscreen();
  } catch {
    wasMaximized = null; // refused: nothing to repair
  }
}

/** Leaves full screen, if on. */
export async function exitFullscreen() {
  if (!document.fullscreenElement) return;
  try {
    await document.exitFullscreen();
  } catch {
    // (already left)
  }
}
