import { describe, expect, it } from "vitest";
import { CANVAS_BOUNDS } from "../../lib/drawing-bounds";
import {
  INITIAL_VIEW,
  MAX_ZOOM,
  MIN_ZOOM,
  centerViewOn,
  clampView,
  clampZoom,
  getMinZoom,
  panView,
  screenToWorld,
  zoomViewAt,
} from "../../lib/drawing-view";

describe("drawing view", () => {
  it("clamps the zoom between the limits", () => {
    expect(clampZoom(100)).toBe(MAX_ZOOM);
    expect(clampZoom(0.0001)).toBe(MIN_ZOOM);
    expect(clampZoom(1.5)).toBe(1.5);
  });

  it("converts screen points to world points", () => {
    const view = { offset: { x: 100, y: 50 }, zoom: 2 };
    expect(screenToWorld(view, { x: 40, y: 20 })).toEqual({ x: 120, y: 60 });
  });

  it("pans by screen pixels regardless of the zoom", () => {
    const view = { offset: { x: 0, y: 0 }, zoom: 2 };
    expect(panView(view, 40, 20).offset).toEqual({ x: 20, y: 10 });
  });

  it("keeps the point under the cursor fixed while zooming", () => {
    const view = { offset: { x: 30, y: 10 }, zoom: 1 };
    const anchor = { x: 200, y: 120 };
    const before = screenToWorld(view, anchor);
    const zoomed = zoomViewAt(view, anchor, 2);
    const after = screenToWorld(zoomed, anchor);
    expect(zoomed.zoom).toBe(2);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });

  it("does not zoom past the limits", () => {
    const zoomedIn = zoomViewAt(INITIAL_VIEW, { x: 0, y: 0 }, 1000);
    const zoomedOut = zoomViewAt(INITIAL_VIEW, { x: 0, y: 0 }, 0.00001);
    expect(zoomedIn.zoom).toBe(MAX_ZOOM);
    expect(zoomedOut.zoom).toBe(MIN_ZOOM);
  });

  it("centers the view on a world point", () => {
    const view = { offset: { x: 0, y: 0 }, zoom: 2 };
    const centered = centerViewOn(view, { x: 500, y: 300 }, 400, 200);
    expect(centered.offset).toEqual({ x: 400, y: 250 });
    expect(centered.zoom).toBe(2);
  });

  it("leaves a view that is inside the canvas untouched", () => {
    const view = { offset: { x: 500, y: 400 }, zoom: 1 };
    expect(clampView(view, 800, 600)).toEqual(view);
  });

  it("never shows anything past the top left corner", () => {
    const view = { offset: { x: -9999, y: -9999 }, zoom: 1 };
    expect(clampView(view, 800, 600).offset).toEqual({ x: 0, y: 0 });
  });

  it("never shows anything past the bottom right corner", () => {
    const view = { offset: { x: 99999, y: 99999 }, zoom: 1 };
    const clamped = clampView(view, 800, 600);
    expect(clamped.offset.x + 800).toBe(CANVAS_BOUNDS.maxX);
    expect(clamped.offset.y + 600).toBe(CANVAS_BOUNDS.maxY);
  });

  it("raises a zoom that would show the outside of the canvas", () => {
    const view = { offset: { x: 777, y: 333 }, zoom: 0.01 };
    const clamped = clampView(view, 976, 692);
    expect(clamped.zoom).toBe(getMinZoom(976, 692));
    const visibleWidth = 976 / clamped.zoom;
    const visibleHeight = 692 / clamped.zoom;
    expect(clamped.offset.x).toBeGreaterThanOrEqual(CANVAS_BOUNDS.minX);
    expect(clamped.offset.y).toBeGreaterThanOrEqual(CANVAS_BOUNDS.minY);
    expect(clamped.offset.x + visibleWidth).toBeLessThanOrEqual(
      CANVAS_BOUNDS.maxX + 0.001,
    );
    expect(clamped.offset.y + visibleHeight).toBeLessThanOrEqual(
      CANVAS_BOUNDS.maxY + 0.001,
    );
  });

  it("does not change the zoom when it already fits", () => {
    const view = { offset: { x: 100, y: 100 }, zoom: 2 };
    expect(clampView(view, 800, 600).zoom).toBe(2);
  });

  it("computes the smallest zoom that still fills the screen", () => {
    const width = CANVAS_BOUNDS.maxX - CANVAS_BOUNDS.minX;
    const height = CANVAS_BOUNDS.maxY - CANVAS_BOUNDS.minY;
    expect(getMinZoom(1600, 900)).toBeCloseTo(
      Math.max(1600 / width, 900 / height),
    );
  });

  it("never lets the minimum zoom drop below the absolute floor", () => {
    expect(getMinZoom(0, 0)).toBe(MIN_ZOOM);
    expect(getMinZoom(10, 10)).toBe(MIN_ZOOM);
  });

  it("never lets the minimum zoom exceed the maximum zoom", () => {
    expect(getMinZoom(999999, 999999)).toBe(MAX_ZOOM);
  });
});
