"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

const MARGIN = 8;

// The room a floating bar can be seen in: the window, cut by every box around it that hides what sticks out (the canvas area).
function roomOf(el: HTMLElement) {
  let left = 0;
  let top = 0;
  let right = window.innerWidth;
  let bottom = window.innerHeight;
  for (let p = el.parentElement; p; p = p.parentElement) {
    const s = getComputedStyle(p);
    if (s.overflowX === "visible" && s.overflowY === "visible") continue;
    const r = p.getBoundingClientRect();
    left = Math.max(left, r.left);
    top = Math.max(top, r.top);
    right = Math.min(right, r.right);
    bottom = Math.min(bottom, r.bottom);
  }
  return { left, top, right, bottom };
}

// Move `el` (by a translate in its own pixels) so that it is all inside the room it can be seen in. `shift`: how far it is moved now
// (screen pixels), updated.
function place(el: HTMLElement, shift: { x: number; y: number }) {
  const r = el.getBoundingClientRect();
  if (!r.width || !el.offsetWidth) return;
  const k = r.width / el.offsetWidth; // (its scale on the screen: the zoom of the page around it)
  // where it is without the shift
  const left = r.left - shift.x;
  const top = r.top - shift.y;
  const room = roomOf(el);
  let x = 0;
  if (left + r.width > room.right - MARGIN) x = room.right - MARGIN - (left + r.width);
  if (left + x < room.left + MARGIN) x = room.left + MARGIN - left; // (wider than the room: its start in sight)
  const y = top < room.top + MARGIN ? room.top + MARGIN - top : 0;
  if (Math.abs(x - shift.x) < 0.5 && Math.abs(y - shift.y) < 0.5) return;
  shift.x = x;
  shift.y = y;
  el.style.transform = x || y ? `translate(${x / k}px, ${y / k}px)` : "";
}

// What it holds (a format bar over the text being typed) always fully in sight: moved sideways, or down, back into the room it can be
// seen in when it would stick out of it (a text near the edge of the page, the page scrolled or zoomed).
export function KeepInView({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const shift = useRef({ x: 0, y: 0 });

  // placed again after each change of what it holds or of where its text is…
  useLayoutEffect(() => {
    if (ref.current) place(ref.current, shift.current);
  });

  // …and when the page scrolls, the window changes size, or it does
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    const soon = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => place(el, shift.current));
    };
    const seen = new ResizeObserver(soon);
    seen.observe(el);
    window.addEventListener("resize", soon);
    window.addEventListener("scroll", soon, true);
    return () => {
      cancelAnimationFrame(frame);
      seen.disconnect();
      window.removeEventListener("resize", soon);
      window.removeEventListener("scroll", soon, true);
    };
  }, []);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
