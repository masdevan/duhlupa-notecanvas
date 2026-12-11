"use client";

import { useEffect, useRef, useState } from "react";
import { CANVAS_BOUNDS } from "../../lib/drawing-bounds";
import {
  getMinimapLayout,
  toMinimapPoint,
  toWorldPoint,
  type DrawingViewport,
} from "../../lib/drawing-minimap";
import { drawShapes, syncCanvasSize } from "../../lib/drawing-render";
import type { DrawingPoint, DrawingShape } from "../../lib/types";

const MAP_WIDTH = 128;
const MAP_HEIGHT = Math.round(
  (MAP_WIDTH * (CANVAS_BOUNDS.maxY - CANVAS_BOUNDS.minY)) /
    (CANVAS_BOUNDS.maxX - CANVAS_BOUNDS.minX),
);
const VIEWPORT_STROKE = "#39bff3";
const VIEWPORT_FILL = "rgba(57, 191, 243, 0.12)";
const MIN_LINE_WIDTH = 1.5;
const CANVAS_FILL = "#171717";
const LAYOUT = getMinimapLayout(MAP_WIDTH, MAP_HEIGHT);

type DrawMinimapProps = {
  shapes: DrawingShape[];
  viewport: DrawingViewport;
  onNavigate: (worldCenter: DrawingPoint) => void;
};

export default function DrawMinimap({
  shapes,
  viewport,
  onNavigate,
}: DrawMinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const ratio = syncCanvasSize(canvas, MAP_WIDTH, MAP_HEIGHT);
    const context = canvas.getContext("2d");
    if (!context) {
      return;
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, MAP_WIDTH, MAP_HEIGHT);
    const board = toMinimapPoint(
      { x: CANVAS_BOUNDS.minX, y: CANVAS_BOUNDS.minY },
      LAYOUT,
    );
    const boardWidth = (CANVAS_BOUNDS.maxX - CANVAS_BOUNDS.minX) * LAYOUT.scale;
    const boardHeight = (CANVAS_BOUNDS.maxY - CANVAS_BOUNDS.minY) * LAYOUT.scale;
    context.fillStyle = CANVAS_FILL;
    context.fillRect(board.x, board.y, boardWidth, boardHeight);
    context.save();
    context.beginPath();
    context.rect(board.x, board.y, boardWidth, boardHeight);
    context.clip();
    context.scale(LAYOUT.scale, LAYOUT.scale);
    context.translate(-LAYOUT.left, -LAYOUT.top);
    drawShapes(
      context,
      shapes.map((shape) =>
        shape.kind === "text"
          ? shape
          : {
              ...shape,
              width: Math.max(shape.width, MIN_LINE_WIDTH / LAYOUT.scale),
            },
      ),
    );
    context.restore();
    const origin = toMinimapPoint(viewport.offset, LAYOUT);
    const viewWidth = viewport.width * LAYOUT.scale;
    const viewHeight = viewport.height * LAYOUT.scale;
    context.fillStyle = VIEWPORT_FILL;
    context.strokeStyle = VIEWPORT_STROKE;
    context.lineWidth = 1;
    context.fillRect(origin.x, origin.y, viewWidth, viewHeight);
    context.strokeRect(origin.x, origin.y, viewWidth, viewHeight);
  }, [shapes, viewport]);

  function navigate(event: React.PointerEvent<HTMLCanvasElement>) {
    const target = event.currentTarget;
    const rect = target.getBoundingClientRect();
    onNavigate(
      toWorldPoint(
        {
          x: event.clientX - rect.left - target.clientLeft,
          y: event.clientY - rect.top - target.clientTop,
        },
        LAYOUT,
      ),
    );
  }

  function handlePointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {}
    setDragging(true);
    navigate(event);
  }

  function handlePointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    if (dragging) {
      navigate(event);
    }
  }

  function handlePointerEnd() {
    setDragging(false);
  }

  return (
    <canvas
      ref={canvasRef}
      aria-label="Minimap"
      role="img"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      style={{ width: MAP_WIDTH, height: MAP_HEIGHT }}
      className="absolute bottom-16 right-10 md:bottom-14 z-20 box-content cursor-pointer touch-none select-none rounded-sm border border-edge bg-raised/90 shadow-lg"
    />
  );
}
