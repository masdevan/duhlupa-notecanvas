import { getShapeFontSize, getTextBox } from "./drawing-text";
import type { DrawingBounds, DrawingPoint, DrawingShape } from "./types";

export type ResizeHandle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

export const CORNER_HANDLES: ResizeHandle[] = ["nw", "ne", "se", "sw"];
export const ALL_HANDLES: ResizeHandle[] = [
  ...CORNER_HANDLES,
  "n",
  "e",
  "s",
  "w",
];

const MIN_SCALE = 0.02;
const MIN_FONT_SIZE = 8;
const MAX_FONT_SIZE = 400;
const MIN_EXTENT = 0.0001;

export function getAvailableHandles(shapes: DrawingShape[]): ResizeHandle[] {
  const onlyText =
    shapes.length > 0 && shapes.every((shape) => shape.kind === "text");
  return onlyText ? CORNER_HANDLES : ALL_HANDLES;
}

export function getHandlePoints(
  bounds: DrawingBounds,
): Record<ResizeHandle, DrawingPoint> {
  const centerX = (bounds.minX + bounds.maxX) / 2;
  const centerY = (bounds.minY + bounds.maxY) / 2;
  return {
    nw: { x: bounds.minX, y: bounds.minY },
    n: { x: centerX, y: bounds.minY },
    ne: { x: bounds.maxX, y: bounds.minY },
    e: { x: bounds.maxX, y: centerY },
    se: { x: bounds.maxX, y: bounds.maxY },
    s: { x: centerX, y: bounds.maxY },
    sw: { x: bounds.minX, y: bounds.maxY },
    w: { x: bounds.minX, y: centerY },
  };
}

export function findHandleAt(
  bounds: DrawingBounds,
  point: DrawingPoint,
  radius: number,
  handles: ResizeHandle[],
): ResizeHandle | null {
  const points = getHandlePoints(bounds);
  let nearest: ResizeHandle | null = null;
  let nearestDistance = radius;
  for (const handle of handles) {
    const distance = Math.hypot(
      point.x - points[handle].x,
      point.y - points[handle].y,
    );
    if (distance <= nearestDistance) {
      nearest = handle;
      nearestDistance = distance;
    }
  }
  return nearest;
}

export function getHandleCursor(handle: ResizeHandle): string {
  if (handle === "n" || handle === "s") {
    return "cursor-ns-resize";
  }
  if (handle === "e" || handle === "w") {
    return "cursor-ew-resize";
  }
  return handle === "nw" || handle === "se"
    ? "cursor-nwse-resize"
    : "cursor-nesw-resize";
}

export function translateShapes(
  shapes: DrawingShape[],
  deltaX: number,
  deltaY: number,
): DrawingShape[] {
  return shapes.map((shape) => ({
    ...shape,
    points: shape.points.map((point) => ({
      x: point.x + deltaX,
      y: point.y + deltaY,
    })),
  }));
}

function clampScale(scale: number): number {
  if (Math.abs(scale) >= MIN_SCALE) {
    return scale;
  }
  return scale < 0 ? -MIN_SCALE : MIN_SCALE;
}

function resizeText(
  shape: DrawingShape,
  mapPoint: (point: DrawingPoint) => DrawingPoint,
  factor: number,
): DrawingShape {
  const box = getTextBox(shape);
  const first = mapPoint({ x: box.minX, y: box.minY });
  const second = mapPoint({ x: box.maxX, y: box.maxY });
  const fontSize = Math.min(
    Math.max(getShapeFontSize(shape) * factor, MIN_FONT_SIZE),
    MAX_FONT_SIZE,
  );
  return {
    ...shape,
    fontSize,
    points: [{ x: Math.min(first.x, second.x), y: Math.min(first.y, second.y) }],
  };
}

export function resizeShapes(
  shapes: DrawingShape[],
  bounds: DrawingBounds,
  handle: ResizeHandle,
  pointer: DrawingPoint,
  keepAspect: boolean,
): DrawingShape[] {
  const movesWest = handle.includes("w");
  const movesNorth = handle.includes("n");
  const horizontal = movesWest || handle.includes("e");
  const vertical = movesNorth || handle.includes("s");
  const anchor = {
    x: movesWest ? bounds.maxX : bounds.minX,
    y: movesNorth ? bounds.maxY : bounds.minY,
  };
  const width = bounds.maxX - bounds.minX;
  const height = bounds.maxY - bounds.minY;
  let scaleX =
    horizontal && width > MIN_EXTENT
      ? (movesWest ? anchor.x - pointer.x : pointer.x - anchor.x) / width
      : 1;
  let scaleY =
    vertical && height > MIN_EXTENT
      ? (movesNorth ? anchor.y - pointer.y : pointer.y - anchor.y) / height
      : 1;
  if (keepAspect && horizontal && vertical) {
    const uniform = Math.max(Math.abs(scaleX), Math.abs(scaleY));
    scaleX = (scaleX < 0 ? -1 : 1) * uniform;
    scaleY = (scaleY < 0 ? -1 : 1) * uniform;
  }
  scaleX = clampScale(scaleX);
  scaleY = clampScale(scaleY);
  const mapPoint = (point: DrawingPoint): DrawingPoint => ({
    x: anchor.x + (point.x - anchor.x) * scaleX,
    y: anchor.y + (point.y - anchor.y) * scaleY,
  });
  const factor = (Math.abs(scaleX) + Math.abs(scaleY)) / 2;
  return shapes.map((shape) =>
    shape.kind === "text"
      ? resizeText(shape, mapPoint, factor)
      : { ...shape, points: shape.points.map(mapPoint) },
  );
}
