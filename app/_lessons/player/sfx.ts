import type gsap from "gsap";

// A scene's sound effects (its `sounds`: a file and a moment), put on its timeline as callbacks by the player. The player seeks
// `quietly`, so a sound is heard only when its moment plays, never when the student scrubs or jumps over it. Sounds are chosen per
// scene by whoever writes the lesson, and heard before they are used (app/_lessons/styles/: few, real CC0 recordings); there is no
// sound by default. A lesson can turn them all off (settings.sounds).

const loaded = new Map<string, HTMLAudioElement>();
let on = true;
let hushed = false;
// the copies sounding now, so closing the lesson, leaving the scene, seeking or pausing can reach them
const active = new Set<HTMLAudioElement>();
let paused = false;

export function soundsOn(value: boolean) {
  on = value;
}

function load(src: string): HTMLAudioElement | null {
  if (typeof Audio === "undefined") return null;
  let a = loaded.get(src);
  if (!a) {
    a = new Audio(src);
    a.preload = "auto";
    loaded.set(src, a);
  }
  return a;
}

/** fetch a scene's sounds ahead of their moments */
export function preload(srcs: readonly string[]) {
  srcs.forEach(load);
}

/** run `jump` (a seek) with every sound it passes over kept silent */
export function quietly(jump: () => void) {
  hushed = true;
  stopAll();
  try {
    jump();
  } finally {
    hushed = false;
  }
}

export function play(src: string, volume = 0.6) {
  if (!on || hushed) return;
  const a = load(src);
  if (!a) return;
  // a copy, so the same sound can overlap itself
  const c = a.cloneNode() as HTMLAudioElement;
  c.volume = Math.max(0, Math.min(1, volume));
  const done = () => {
    active.delete(c);
    c.removeAttribute("src");
  };
  c.onended = c.onerror = done;
  active.add(c);
  if (!paused) c.play().catch(done);
}

/** silence every sound effect now sounding (a scene left, a seek, the lesson closed) */
export function stopAll() {
  for (const c of active) {
    c.onended = c.onerror = null;
    c.pause();
    c.removeAttribute("src");
  }
  active.clear();
}

/** pause or resume the sound effects with the lesson */
export function hold(value: boolean) {
  paused = value;
  for (const c of active) {
    if (value) c.pause();
    else c.play().catch(() => active.delete(c));
  }
}

/** the scene's sounds on its timeline */
export function cueAll(tl: gsap.core.Timeline, sounds: readonly { src: string; at: number; volume?: number }[]) {
  for (const s of sounds) tl.call(play, [s.src, s.volume], Math.max(0.02, s.at));
}
