"use client";

import type Konva from "konva";
import { useState } from "react";
import { Circle, Group, Rect } from "react-konva";

/** What is shrunk of the exam on a page of a correction sheet (scale.ts): it moves as one piece by its handle. On the stage, in px. */
export interface Piece {
  pageId: string;
  /** The blocks that move with it: the shrunk blocks, and the marks of its questions */
  ids: string[];
  x: number;
  y: number;
  width: number;
  height: number;
}

const ACCENT = "#0071e3";
const W = 18; // the handle, in screen px
const H = 30;
const GAP = 14; // between the piece and its handle

const setCursor = (e: Konva.KonvaEventObject<MouseEvent>, cursor: string) => {
  const stage = e.target.getStage();
  if (stage) stage.container().style.cursor = cursor;
};

/**
 * The handle of a shrunk page of the exam, beside its top, on the outer side of the answers (right in Arabic, left otherwise). Pressed, it selects the whole
 * piece; dragged, the piece goes with it (`onMove` while dragging, `onDrop` when released: how far, in stage px). While it is hovered or dragged the piece is
 * outlined.
 */
export default function PageGrip({ piece, rtl, zoom, onPress, onStart, onMove, onDrop }: {
  piece: Piece;
  rtl: boolean;
  zoom: number;
  onPress: () => void;
  onStart: () => void;
  onMove: (dx: number, dy: number) => void;
  onDrop: (dx: number, dy: number) => void;
}) {
  const [hover, setHover] = useState(false);
  const [moved, setMoved] = useState<{ dx: number; dy: number } | null>(null);
  const w = W / zoom;
  const h = H / zoom;
  const gx = rtl ? piece.x + piece.width + GAP / zoom : piece.x - GAP / zoom - w;
  const gy = piece.y;
  const on = hover || !!moved;
  const dots = [0, 1, 2].flatMap((r) => [0, 1].map((c) => ({ x: w / 2 + (c - 0.5) * (6 / zoom), y: h / 2 + (r - 1) * (6 / zoom) })));
  return (
    <>
      {on && (
        <Rect
          x={piece.x + (moved?.dx ?? 0) - 3 / zoom}
          y={piece.y + (moved?.dy ?? 0) - 3 / zoom}
          width={piece.width + 6 / zoom}
          height={piece.height + 6 / zoom}
          stroke={ACCENT}
          strokeWidth={1.2 / zoom}
          dash={[6 / zoom, 4 / zoom]}
          cornerRadius={4 / zoom}
          listening={false}
        />
      )}
      <Group
        name="page-grip"
        x={gx}
        y={gy}
        draggable
        onMouseDown={(e) => {
          e.cancelBubble = true; // (not a click on the paper: the selection is the piece)
          onPress();
        }}
        onDragStart={() => {
          setMoved({ dx: 0, dy: 0 });
          onStart();
        }}
        onDragMove={(e) => {
          const d = { dx: e.target.x() - gx, dy: e.target.y() - gy };
          setMoved(d);
          onMove(d.dx, d.dy);
        }}
        onDragEnd={(e) => {
          const d = { dx: e.target.x() - gx, dy: e.target.y() - gy };
          e.target.position({ x: gx, y: gy }); // (the page puts the handle where the piece lands)
          setMoved(null);
          onDrop(d.dx, d.dy);
        }}
        onMouseEnter={(e) => {
          setHover(true);
          setCursor(e, "grab");
        }}
        onMouseLeave={(e) => {
          setHover(false);
          setCursor(e, "");
        }}
      >
        <Rect width={w} height={h} cornerRadius={5 / zoom} fill={on ? ACCENT : "#ffffff"} stroke={ACCENT} strokeWidth={1 / zoom} shadowColor="#000" shadowOpacity={0.15} shadowBlur={4 / zoom} shadowOffsetY={1 / zoom} />
        {dots.map((d, i) => (
          <Circle key={i} x={d.x} y={d.y} radius={1.4 / zoom} fill={on ? "#ffffff" : ACCENT} listening={false} />
        ))}
      </Group>
    </>
  );
}
