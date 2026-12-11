import { CANVAS_BOUNDS } from "./drawing-bounds";
import type { DrawingBounds, DrawingPoint } from "./types";

export const MIN_ZOOM = 0.05;
export const MAX_ZOOM = 8;
export const ZOOM_STEP = 1.25;

export type DrawingView = {
  offset: DrawingPoint;
  zoom: number;
};

export const INITIAL_VIEW: DrawingView = { offset: { x: 0, y: 0 }, zoom: 1 };

export function clampZoom(zoom: number): number {
  return Math.min(Math.max(zoom, MIN_ZOOM), MAX_ZOOM);
}

export function screenToWorld(
  view: DrawingView,
  screenPoint: DrawingPoint,
): DrawingPoint {
  return {
    x: screenPoint.x / view.zoom + view.offset.x,
    y: screenPoint.y / view.zoom + view.offset.y,
  };
}

export function panView(
  view: DrawingView,
  screenDeltaX: number,
  screenDeltaY: number,
): DrawingView {
  return {
    ...view,
    offset: {
      x: view.offset.x + screenDeltaX / view.zoom,
      y: view.offset.y + screenDeltaY / view.zoom,
    },
  };
}

export function zoomViewAt(
  view: DrawingView,
  screenPoint: DrawingPoint,
  factor: number,
): DrawingView {
  const zoom = clampZoom(view.zoom * factor);
  const anchor = screenToWorld(view, screenPoint);
  return {
    zoom,
    offset: {
      x: anchor.x - screenPoint.x / zoom,
      y: anchor.y - screenPoint.y / zoom,
    },
  };
}

export function getMinZoom(
  screenWidth: number,
  screenHeight: number,
  bounds: DrawingBounds = CANVAS_BOUNDS,
): number {
  const fitZoom = Math.max(
    screenWidth / (bounds.maxX - bounds.minX),
    screenHeight / (bounds.maxY - bounds.minY),
  );
  return Math.min(Math.max(fitZoom, MIN_ZOOM), MAX_ZOOM);
}

function clampAxis(
  offset: number,
  visible: number,
  limitMin: number,
  limitMax: number,
): number {
  const lower = limitMin;
  const upper = limitMax - visible;
  if (lower > upper) {
    return (limitMin + limitMax) / 2 - visible / 2;
  }
  return Math.min(Math.max(offset, lower), upper);
}

export function clampView(
  view: DrawingView,
  screenWidth: number,
  screenHeight: number,
  bounds: DrawingBounds = CANVAS_BOUNDS,
): DrawingView {
  const minZoom = getMinZoom(screenWidth, screenHeight, bounds);
  let zoom = view.zoom;
  let offset = view.offset;
  if (zoom < minZoom) {
    const center = {
      x: offset.x + screenWidth / zoom / 2,
      y: offset.y + screenHeight / zoom / 2,
    };
    zoom = minZoom;
    offset = {
      x: center.x - screenWidth / zoom / 2,
      y: center.y - screenHeight / zoom / 2,
    };
  }
  return {
    zoom,
    offset: {
      x: clampAxis(offset.x, screenWidth / zoom, bounds.minX, bounds.maxX),
      y: clampAxis(offset.y, screenHeight / zoom, bounds.minY, bounds.maxY),
    },
  };
}

export function centerViewOn(
  view: DrawingView,
  worldPoint: DrawingPoint,
  screenWidth: number,
  screenHeight: number,
): DrawingView {
  return {
    ...view,
    offset: {
      x: worldPoint.x - screenWidth / view.zoom / 2,
      y: worldPoint.y - screenHeight / view.zoom / 2,
    },
  };
}
