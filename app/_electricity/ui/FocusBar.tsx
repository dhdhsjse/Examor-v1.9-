"use client";
// Electricity Lab: while one part is looked at closely — the side it is seen from, zoom, and back to the bench.

import { ZoomIn, ZoomOut } from "lucide-react";
import { FOCUS_VIEWS, type FocusView } from "../view3d/camera";
import { S } from "../strings";
import { Button, IconButton, Segmented } from "./kit";

export function FocusBar({
  label,
  view,
  onView,
  onZoom,
  onClose,
}: {
  label: string;
  view: FocusView;
  onView: (v: FocusView) => void;
  onZoom: (k: number) => void;
  onClose: () => void;
}) {
  return (
    <div
      className="e-glass pointer-events-auto absolute left-4 top-4 flex items-center gap-1.5 rounded-full py-1.5 pe-1.5 ps-4"
      data-testid="focus-bar"
    >
      <span className="me-1 max-w-[110px] truncate text-[14px] font-semibold">{label}</span>
      <Segmented
        label={S.focus.focus}
        value={view}
        onChange={onView}
        options={FOCUS_VIEWS.map((v) => ({ value: v, label: S.focus[v], testid: `view-${v}` }))}
      />
      <IconButton title={S.focus.zoomOut} onClick={() => onZoom(1.35)}>
        <ZoomOut size={17} />
      </IconButton>
      <IconButton title={S.focus.zoomIn} onClick={() => onZoom(1 / 1.35)}>
        <ZoomIn size={17} />
      </IconButton>
      <Button variant="filled" onClick={onClose} title={S.focus.unfocus} testid="unfocus">
        {S.focus.unfocus}
      </Button>
    </div>
  );
}
