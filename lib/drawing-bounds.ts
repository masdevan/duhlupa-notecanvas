import type { DrawingBounds, DrawingPoint } from "./types";

export const CANVAS_BOUNDS: DrawingBounds = {
  minX: 0,
  minY: 0,
  maxX: 17888,
  maxY: 11180,
};

export const GRID_SIZE = 50;
export const GRID_MAJOR_EVERY = 5;
const GRID_FADE_START_ZOOM = 0.4;
const GRID_FADE_END_ZOOM = 0.8;

export function clampPoint(
  point: DrawingPoint,
  bounds: DrawingBounds = CANVAS_BOUNDS,
): DrawingPoint {
  return {
    x: Math.min(Math.max(point.x, bounds.minX), bounds.maxX),
    y: Math.min(Math.max(point.y, bounds.minY), bounds.maxY),
  };
}

function clampDelta(
  delta: number,
  shapeMin: number,
  shapeMax: number,
  limitMin: number,
  limitMax: number,
): number {
  const lower = Math.min(limitMin - shapeMin, 0);
  const upper = Math.max(limitMax - shapeMax, 0);
  return Math.min(Math.max(delta, lower), upper);
}

export function clampTranslation(
  shapeBounds: DrawingBounds,
  deltaX: number,
  deltaY: number,
  bounds: DrawingBounds = CANVAS_BOUNDS,
): DrawingPoint {
  return {
    x: clampDelta(deltaX, shapeBounds.minX, shapeBounds.maxX, bounds.minX, bounds.maxX),
    y: clampDelta(deltaY, shapeBounds.minY, shapeBounds.maxY, bounds.minY, bounds.maxY),
  };
}

export function getGridOpacity(zoom: number): number {
  const progress =
    (zoom - GRID_FADE_START_ZOOM) / (GRID_FADE_END_ZOOM - GRID_FADE_START_ZOOM);
  return Math.min(Math.max(progress, 0), 1);
}
