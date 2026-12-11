import { CANVAS_BOUNDS } from "./drawing-bounds";
import type { DrawingPoint } from "./types";

export type DrawingViewport = {
  offset: DrawingPoint;
  width: number;
  height: number;
};

export type MinimapLayout = {
  scale: number;
  left: number;
  top: number;
};

export function getMinimapLayout(
  mapWidth: number,
  mapHeight: number,
): MinimapLayout {
  const worldWidth = CANVAS_BOUNDS.maxX - CANVAS_BOUNDS.minX;
  const worldHeight = CANVAS_BOUNDS.maxY - CANVAS_BOUNDS.minY;
  const scale = Math.min(mapWidth / worldWidth, mapHeight / worldHeight);
  return {
    scale,
    left: CANVAS_BOUNDS.minX - (mapWidth / scale - worldWidth) / 2,
    top: CANVAS_BOUNDS.minY - (mapHeight / scale - worldHeight) / 2,
  };
}

export function toMinimapPoint(
  point: DrawingPoint,
  layout: MinimapLayout,
): DrawingPoint {
  return {
    x: (point.x - layout.left) * layout.scale,
    y: (point.y - layout.top) * layout.scale,
  };
}

export function toWorldPoint(
  point: DrawingPoint,
  layout: MinimapLayout,
): DrawingPoint {
  return {
    x: point.x / layout.scale + layout.left,
    y: point.y / layout.scale + layout.top,
  };
}
