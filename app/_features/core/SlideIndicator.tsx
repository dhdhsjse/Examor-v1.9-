"use client";

import { useLayoutEffect, useRef } from "react";

// The knob of a segmented control (or the line under the open tab) that slides to the chosen button. Put it as the first child of a
// `relative` row of buttons: it finds the one marked pressed or selected (aria-pressed / aria-selected / aria-checked = true, at most
// two levels down), sits under it, and follows it when the choice, the row's size or its buttons change. The first place it takes is
// not animated. `data-tone` on the chosen button tints the knob (green: the correction mode). Styles: .ui-knob in globals.css.
export default function SlideIndicator({ variant = "knob", inset = 0 }: { variant?: "knob" | "line" | "accent"; inset?: number }) {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const knob = ref.current;
    const row = knob?.parentElement;
    if (!knob || !row) return;
    let placed = false;
    const place = () => {
      const on = row.querySelector<HTMLElement>(
        ':scope > :is([aria-pressed="true"], [aria-selected="true"], [aria-checked="true"]), :scope > * > :is([aria-pressed="true"], [aria-selected="true"], [aria-checked="true"])',
      );
      if (!on || on.offsetWidth === 0) {
        knob.style.opacity = "0";
        return;
      }
      const r = row.getBoundingClientRect();
      const b = on.getBoundingClientRect();
      // (in the row's own pixels: a scaled ancestor, like the zoomed page, would otherwise stretch it)
      const k = row.offsetWidth ? r.width / row.offsetWidth : 1;
      const left = (b.left - r.left) / k - row.clientLeft + row.scrollLeft;
      const top = (b.top - r.top) / k - row.clientTop;
      if (!placed) knob.setAttribute("data-instant", "");
      else knob.removeAttribute("data-instant");
      knob.style.opacity = "1";
      knob.style.left = `${left + inset}px`;
      knob.style.width = `${b.width / k - inset * 2}px`;
      if (variant === "line") {
        knob.style.top = "";
        knob.style.height = "";
      } else {
        knob.style.top = `${top + inset}px`;
        knob.style.height = `${b.height / k - inset * 2}px`;
      }
      // (only when it changes: the knob is inside the watched row, so writing it would wake the observer again)
      const tone = on.dataset.tone ?? null;
      if (knob.getAttribute("data-tone") !== tone) {
        if (tone) knob.setAttribute("data-tone", tone);
        else knob.removeAttribute("data-tone");
      }
      placed = true;
    };
    place();
    const mo = new MutationObserver(place);
    mo.observe(row, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-pressed", "aria-selected", "aria-checked", "data-tone"] });
    const ro = new ResizeObserver(place);
    ro.observe(row);
    for (const child of row.children) if (child !== knob) ro.observe(child);
    return () => {
      mo.disconnect();
      ro.disconnect();
    };
  }, [variant, inset]);

  return (
    <span
      ref={ref}
      aria-hidden
      data-variant={variant === "knob" ? undefined : variant}
      className={`ui-knob ${variant === "line" ? "bottom-0 h-0.5" : ""}`}
      style={{ opacity: 0 }}
    />
  );
}
