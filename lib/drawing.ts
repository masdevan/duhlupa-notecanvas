import { getTextBox } from "./drawing-text";
import type {
  DrawingBounds,
  DrawingPoint,
  DrawingShape,
  DrawingShapeKind,
  DrawingTool,
} from "./types";

const ELLIPSE_SEGMENTS = 64;
const MIN_SHAPE_SIZE = 2;
const ARROW_HEAD_ANGLE = Math.PI / 6;
const ARROW_HEAD_MIN_LENGTH = 14;
const ARROW_HEAD_PER_STROKE = 4;
const SNAP_ANGLE_STEP = Math.PI / 4;
const BOX_KINDS: DrawingShapeKind[] = [
  "rectangle",
  "ellipse",
  "triangle",
  "diamond",
];

export function distanceBetween(a: DrawingPoint, b: DrawingPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function distanceToSegment(
  point: DrawingPoint,
  start: DrawingPoint,
  end: DrawingPoint,
): number {
  const segmentX = end.x - start.x;
  const segmentY = end.y - start.y;
  const lengthSquared = segmentX * segmentX + segmentY * segmentY;
  if (lengthSquared === 0) {
    return distanceBetween(point, start);
  }
  const projection =
    ((point.x - start.x) * segmentX + (point.y - start.y) * segmentY) /
    lengthSquared;
  const clamped = Math.min(Math.max(projection, 0), 1);
  return distanceBetween(point, {
    x: start.x + clamped * segmentX,
    y: start.y + clamped * segmentY,
  });
}

function distanceToOutline(
  point: DrawingPoint,
  outline: DrawingPoint[],
): number {
  if (outline.length === 1) {
    return distanceBetween(point, outline[0]);
  }
  let nearest = Infinity;
  for (let index = 1; index < outline.length; index += 1) {
    nearest = Math.min(
      nearest,
      distanceToSegment(point, outline[index - 1], outline[index]),
    );
  }
  return nearest;
}

export function getBox(start: DrawingPoint, end: DrawingPoint): DrawingBounds {
  return {
    minX: Math.min(start.x, end.x),
    minY: Math.min(start.y, end.y),
    maxX: Math.max(start.x, end.x),
    maxY: Math.max(start.y, end.y),
  };
}

function getArrowOutline(
  start: DrawingPoint,
  end: DrawingPoint,
  strokeWidth: number,
): DrawingPoint[] {
  const length = distanceBetween(start, end);
  if (length === 0) {
    return [start, end];
  }
  const headLength = Math.min(
    Math.max(ARROW_HEAD_MIN_LENGTH, strokeWidth * ARROW_HEAD_PER_STROKE),
    length / 2,
  );
  const backAngle = Math.atan2(start.y - end.y, start.x - end.x);
  const wing = (offset: number): DrawingPoint => ({
    x: end.x + Math.cos(backAngle + offset) * headLength,
    y: end.y + Math.sin(backAngle + offset) * headLength,
  });
  return [start, end, wing(ARROW_HEAD_ANGLE), end, wing(-ARROW_HEAD_ANGLE)];
}

function getBoundsOutline(bounds: DrawingBounds): DrawingPoint[] {
  return [
    { x: bounds.minX, y: bounds.minY },
    { x: bounds.maxX, y: bounds.minY },
    { x: bounds.maxX, y: bounds.maxY },
    { x: bounds.minX, y: bounds.maxY },
    { x: bounds.minX, y: bounds.minY },
  ];
}

function getEllipseOutline(bounds: DrawingBounds): DrawingPoint[] {
  const centerX = (bounds.minX + bounds.maxX) / 2;
  const centerY = (bounds.minY + bounds.maxY) / 2;
  const radiusX = (bounds.maxX - bounds.minX) / 2;
  const radiusY = (bounds.maxY - bounds.minY) / 2;
  return Array.from({ length: ELLIPSE_SEGMENTS + 1 }, (_, index) => {
    const angle = (index / ELLIPSE_SEGMENTS) * Math.PI * 2;
    return {
      x: centerX + Math.cos(angle) * radiusX,
      y: centerY + Math.sin(angle) * radiusY,
    };
  });
}

function getTriangleOutline(bounds: DrawingBounds): DrawingPoint[] {
  const top = { x: (bounds.minX + bounds.maxX) / 2, y: bounds.minY };
  return [
    top,
    { x: bounds.maxX, y: bounds.maxY },
    { x: bounds.minX, y: bounds.maxY },
    top,
  ];
}

function getDiamondOutline(bounds: DrawingBounds): DrawingPoint[] {
  const centerX = (bounds.minX + bounds.maxX) / 2;
  const centerY = (bounds.minY + bounds.maxY) / 2;
  const top = { x: centerX, y: bounds.minY };
  return [
    top,
    { x: bounds.maxX, y: centerY },
    { x: centerX, y: bounds.maxY },
    { x: bounds.minX, y: centerY },
    top,
  ];
}

export function getShapeOutline(shape: DrawingShape): DrawingPoint[] {
  const [start, end = start] = shape.points;
  switch (shape.kind) {
    case "line":
      return [start, end];
    case "arrow":
      return getArrowOutline(start, end, shape.width);
    case "rectangle":
      return getBoundsOutline(getBox(start, end));
    case "ellipse":
      return getEllipseOutline(getBox(start, end));
    case "triangle":
      return getTriangleOutline(getBox(start, end));
    case "diamond":
      return getDiamondOutline(getBox(start, end));
    case "text":
      return getBoundsOutline(getTextBox(shape));
    default:
      return shape.points;
  }
}

export function getToolShapeKind(tool: DrawingTool): DrawingShapeKind | null {
  if (tool === "eraser" || tool === "hand" || tool === "select") {
    return null;
  }
  return tool === "circle" ? "ellipse" : tool;
}

export function constrainPoint(
  kind: DrawingShapeKind,
  start: DrawingPoint,
  point: DrawingPoint,
): DrawingPoint {
  const deltaX = point.x - start.x;
  const deltaY = point.y - start.y;
  if (kind === "line" || kind === "arrow") {
    const length = Math.hypot(deltaX, deltaY);
    const angle =
      Math.round(Math.atan2(deltaY, deltaX) / SNAP_ANGLE_STEP) *
      SNAP_ANGLE_STEP;
    return {
      x: start.x + Math.cos(angle) * length,
      y: start.y + Math.sin(angle) * length,
    };
  }
  if (BOX_KINDS.includes(kind)) {
    const size = Math.max(Math.abs(deltaX), Math.abs(deltaY));
    return {
      x: start.x + (deltaX < 0 ? -size : size),
      y: start.y + (deltaY < 0 ? -size : size),
    };
  }
  return point;
}

export function buildShape(
  kind: DrawingShapeKind,
  id: number,
  color: string,
  width: number,
  start: DrawingPoint,
  end: DrawingPoint,
): DrawingShape {
  return {
    id,
    kind,
    color,
    width,
    points: kind === "pen" ? [start] : [start, end],
  };
}

export function isShapeDrawable(shape: DrawingShape): boolean {
  if (shape.kind === "text") {
    return (shape.text ?? "").trim() !== "";
  }
  if (shape.kind === "pen") {
    return shape.points.length > 0;
  }
  const [start, end = start] = shape.points;
  return distanceBetween(start, end) >= MIN_SHAPE_SIZE;
}

function isPointInBounds(
  point: DrawingPoint,
  bounds: DrawingBounds,
  margin: number,
): boolean {
  return (
    point.x >= bounds.minX - margin &&
    point.x <= bounds.maxX + margin &&
    point.y >= bounds.minY - margin &&
    point.y <= bounds.maxY + margin
  );
}

function isShapeHit(
  shape: DrawingShape,
  point: DrawingPoint,
  radius: number,
): boolean {
  if (shape.kind === "text") {
    return isPointInBounds(point, getTextBox(shape), radius);
  }
  return (
    distanceToOutline(point, getShapeOutline(shape)) <= radius + shape.width / 2
  );
}

export function findHitShapeIds(
  shapes: DrawingShape[],
  point: DrawingPoint,
  radius: number,
): number[] {
  return shapes
    .filter((shape) => isShapeHit(shape, point, radius))
    .map((shape) => shape.id);
}

export function findTextShapeAt(
  shapes: DrawingShape[],
  point: DrawingPoint,
): DrawingShape | null {
  const texts = shapes.filter((shape) => shape.kind === "text");
  for (let index = texts.length - 1; index >= 0; index -= 1) {
    if (isShapeHit(texts[index], point, 0)) {
      return texts[index];
    }
  }
  return null;
}

function computeBounds(
  shapes: DrawingShape[],
  includeStroke: boolean,
): DrawingBounds | null {
  if (shapes.length === 0) {
    return null;
  }
  const bounds: DrawingBounds = {
    minX: Infinity,
    minY: Infinity,
    maxX: -Infinity,
    maxY: -Infinity,
  };
  for (const shape of shapes) {
    const reach = includeStroke && shape.kind !== "text" ? shape.width / 2 : 0;
    for (const point of getShapeOutline(shape)) {
      bounds.minX = Math.min(bounds.minX, point.x - reach);
      bounds.minY = Math.min(bounds.minY, point.y - reach);
      bounds.maxX = Math.max(bounds.maxX, point.x + reach);
      bounds.maxY = Math.max(bounds.maxY, point.y + reach);
    }
  }
  return bounds;
}

export function getShapesBounds(shapes: DrawingShape[]): DrawingBounds | null {
  return computeBounds(shapes, true);
}

export function getGeometryBounds(
  shapes: DrawingShape[],
): DrawingBounds | null {
  return computeBounds(shapes, false);
}

export function findTopShapeAt(
  shapes: DrawingShape[],
  point: DrawingPoint,
  radius: number,
): DrawingShape | null {
  for (let index = shapes.length - 1; index >= 0; index -= 1) {
    if (isShapeHit(shapes[index], point, radius)) {
      return shapes[index];
    }
  }
  return null;
}

export function findShapeIdsInBounds(
  shapes: DrawingShape[],
  area: DrawingBounds,
): number[] {
  return shapes
    .filter((shape) => {
      const bounds = getGeometryBounds([shape]);
      return (
        bounds !== null &&
        bounds.minX <= area.maxX &&
        bounds.maxX >= area.minX &&
        bounds.minY <= area.maxY &&
        bounds.maxY >= area.minY
      );
    })
    .map((shape) => shape.id);
}
