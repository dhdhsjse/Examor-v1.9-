// The lab's light or dark look. Its own choice; the first time, it follows the exam app's (data-theme on <html>).

export type Theme = "light" | "dark";
const KEY = "examor.chemistry.theme";

export function loadTheme(): Theme {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "light" || v === "dark") return v;
    return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function saveTheme(t: Theme) {
  try {
    localStorage.setItem(KEY, t);
  } catch {}
}
