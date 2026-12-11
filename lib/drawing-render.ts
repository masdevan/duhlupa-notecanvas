import { getShapeOutline, getShapesBounds } from "./drawing";
import {
  CANVAS_BOUNDS,
  GRID_MAJOR_EVERY,
  GRID_SIZE,
  getGridOpacity,
} from "./drawing-bounds";
import {
  TEXT_FONT_FAMILY,
  getShapeFontSize,
  getTextLineHeight,
  getTextLines,
} from "./drawing-text";
import type { DrawingView } from "./drawing-view";
import type { DrawingBounds, DrawingPoint, DrawingShape } from "./types";

export const CANVAS_BACKGROUND = "#111111";

const OUTSIDE_BACKGROUND = "#080808";
const GRID_MINOR_COLOR = "rgba(255, 255, 255, 0.025)";
const GRID_MAJOR_COLOR = "rgba(255, 255, 255, 0.05)";
const GRID_LINE_WIDTH = 0.5;

const EXPORT_PADDING = 24;
const EXPORT_SCALE = 2;

function drawText(context: CanvasRenderingContext2D, shape: DrawingShape) {
  const fontSize = getShapeFontSize(shape);
  const lineHeight = getTextLineHeight(fontSize);
  const [anchor] = shape.points;
  context.font = `${fontSize}px ${TEXT_FONT_FAMILY}`;
  context.fillStyle = shape.color;
  context.textBaseline = "top";
  getTextLines(shape.text ?? "").forEach((line, index) => {
    context.fillText(line, anchor.x, anchor.y + index * lineHeight);
  });
}

export function syncCanvasSize(
  canvas: HTMLCanvasElement,
  cssWidth: number,
  cssHeight: number,
): number {
  const ratio = window.devicePixelRatio || 1;
  const width = Math.floor(cssWidth * ratio);
  const height = Math.floor(cssHeight * ratio);
  if (canvas.width !== width) {
    canvas.width = width;
  }
  if (canvas.height !== height) {
    canvas.height = height;
  }
  return ratio;
}

export function drawShape(
  context: CanvasRenderingContext2D,
  shape: DrawingShape,
) {
  if (shape.kind === "text") {
    drawText(context, shape);
    return;
  }
  const outline = getShapeOutline(shape);
  context.strokeStyle = shape.color;
  context.lineWidth = shape.width;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.beginPath();
  context.moveTo(outline[0].x, outline[0].y);
  if (outline.length === 1) {
    context.lineTo(outline[0].x, outline[0].y);
  } else if (shape.kind === "pen" && outline.length > 2) {
    for (let index = 1; index < outline.length - 1; index += 1) {
      const current = outline[index];
      const next = outline[index + 1];
      context.quadraticCurveTo(
        current.x,
        current.y,
        (current.x + next.x) / 2,
        (current.y + next.y) / 2,
      );
    }
    const last = outline[outline.length - 1];
    context.lineTo(last.x, last.y);
  } else {
    for (const point of outline.slice(1)) {
      context.lineTo(point.x, point.y);
    }
  }
  context.stroke();
}

export function drawShapes(
  context: CanvasRenderingContext2D,
  shapes: DrawingShape[],
) {
  for (const shape of shapes) {
    drawShape(context, shape);
  }
}

function drawGridLines(
  context: CanvasRenderingContext2D,
  view: DrawingView,
  area: DrawingBounds,
  major: boolean,
) {
  const step = GRID_SIZE;
  const first = Math.ceil(area.minX / step);
  const last = Math.floor(area.maxX / step);
  const firstRow = Math.ceil(area.minY / step);
  const lastRow = Math.floor(area.maxY / step);
  const top = (area.minY - view.offset.y) * view.zoom;
  const bottom = (area.maxY - view.offset.y) * view.zoom;
  const left = (area.minX - view.offset.x) * view.zoom;
  const right = (area.maxX - view.offset.x) * view.zoom;
  context.beginPath();
  for (let index = first; index <= last; index += 1) {
    if ((index % GRID_MAJOR_EVERY === 0) !== major) {
      continue;
    }
    const x = Math.round((index * step - view.offset.x) * view.zoom);
    context.moveTo(x, top);
    context.lineTo(x, bottom);
  }
  for (let index = firstRow; index <= lastRow; index += 1) {
    if ((index % GRID_MAJOR_EVERY === 0) !== major) {
      continue;
    }
    const y = Math.round((index * step - view.offset.y) * view.zoom);
    context.moveTo(left, y);
    context.lineTo(right, y);
  }
  context.stroke();
}

export function drawCanvasBackground(
  context: CanvasRenderingContext2D,
  view: DrawingView,
  screenWidth: number,
  screenHeight: number,
) {
  const topLeft = toScreen({ x: CANVAS_BOUNDS.minX, y: CANVAS_BOUNDS.minY }, view);
  const bottomRight = toScreen(
    { x: CANVAS_BOUNDS.maxX, y: CANVAS_BOUNDS.maxY },
    view,
  );
  context.fillStyle = OUTSIDE_BACKGROUND;
  context.fillRect(0, 0, screenWidth, screenHeight);
  context.fillStyle = CANVAS_BACKGROUND;
  context.fillRect(
    topLeft.x,
    topLeft.y,
    bottomRight.x - topLeft.x,
    bottomRight.y - topLeft.y,
  );
  const visible: DrawingBounds = {
    minX: Math.max(CANVAS_BOUNDS.minX, view.offset.x),
    minY: Math.max(CANVAS_BOUNDS.minY, view.offset.y),
    maxX: Math.min(CANVAS_BOUNDS.maxX, view.offset.x + screenWidth / view.zoom),
    maxY: Math.min(CANVAS_BOUNDS.maxY, view.offset.y + screenHeight / view.zoom),
  };
  const gridOpacity = getGridOpacity(view.zoom);
  if (gridOpacity > 0) {
    context.lineWidth = GRID_LINE_WIDTH;
    context.globalAlpha = gridOpacity;
    context.strokeStyle = GRID_MINOR_COLOR;
    drawGridLines(context, view, visible, false);
    context.strokeStyle = GRID_MAJOR_COLOR;
    drawGridLines(context, view, visible, true);
    context.globalAlpha = 1;
  }
}

const SELECTION_COLOR = "#39bff3";
const SELECTION_FILL = "rgba(57, 191, 243, 0.1)";

function toScreen(point: DrawingPoint, view: DrawingView): DrawingPoint {
  return {
    x: (point.x - view.offset.x) * view.zoom,
    y: (point.y - view.offset.y) * view.zoom,
  };
}

export function drawSelectionOverlay(
  context: CanvasRenderingContext2D,
  bounds: DrawingBounds,
  view: DrawingView,
  handlePoints: DrawingPoint[],
  handleSize: number,
) {
  const min = toScreen({ x: bounds.minX, y: bounds.minY }, view);
  const max = toScreen({ x: bounds.maxX, y: bounds.maxY }, view);
  context.strokeStyle = SELECTION_COLOR;
  context.lineWidth = 1;
  context.strokeRect(min.x, min.y, max.x - min.x, max.y - min.y);
  context.fillStyle = CANVAS_BACKGROUND;
  for (const handlePoint of handlePoints) {
    const screen = toScreen(handlePoint, view);
    context.fillRect(
      screen.x - handleSize / 2,
      screen.y - handleSize / 2,
      handleSize,
      handleSize,
    );
    context.strokeRect(
      screen.x - handleSize / 2,
      screen.y - handleSize / 2,
      handleSize,
      handleSize,
    );
  }
}

export function drawMarquee(
  context: CanvasRenderingContext2D,
  area: DrawingBounds,
  view: DrawingView,
) {
  const min = toScreen({ x: area.minX, y: area.minY }, view);
  const max = toScreen({ x: area.maxX, y: area.maxY }, view);
  context.fillStyle = SELECTION_FILL;
  context.strokeStyle = SELECTION_COLOR;
  context.lineWidth = 1;
  context.fillRect(min.x, min.y, max.x - min.x, max.y - min.y);
  context.strokeRect(min.x, min.y, max.x - min.x, max.y - min.y);
}

export function createExportCanvas(
  shapes: DrawingShape[],
): HTMLCanvasElement | null {
  const bounds = getShapesBounds(shapes);
  if (!bounds) {
    return null;
  }
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) {
    return null;
  }
  const width = bounds.maxX - bounds.minX + EXPORT_PADDING * 2;
  const height = bounds.maxY - bounds.minY + EXPORT_PADDING * 2;
  canvas.width = Math.ceil(width * EXPORT_SCALE);
  canvas.height = Math.ceil(height * EXPORT_SCALE);
  context.fillStyle = CANVAS_BACKGROUND;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.scale(EXPORT_SCALE, EXPORT_SCALE);
  context.translate(EXPORT_PADDING - bounds.minX, EXPORT_PADDING - bounds.minY);
  drawShapes(context, shapes);
  return canvas;
}
