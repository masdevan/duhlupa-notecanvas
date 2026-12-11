import { describe, expect, it } from "vitest";
import {
  CANVAS_BOUNDS,
  GRID_SIZE,
  clampPoint,
  clampTranslation,
  getGridOpacity,
} from "../../lib/drawing-bounds";

describe("drawing bounds", () => {
  it("has a finite canvas that starts at the origin", () => {
    expect(CANVAS_BOUNDS.minX).toBe(0);
    expect(CANVAS_BOUNDS.minY).toBe(0);
    expect(CANVAS_BOUNDS.maxX).toBeGreaterThan(0);
    expect(CANVAS_BOUNDS.maxY).toBeGreaterThan(0);
  });

  it("is five times larger in area than the original 8000 by 5000 canvas", () => {
    const width = CANVAS_BOUNDS.maxX - CANVAS_BOUNDS.minX;
    const height = CANVAS_BOUNDS.maxY - CANVAS_BOUNDS.minY;
    expect((width * height) / (8000 * 5000)).toBeCloseTo(5, 1);
    expect(width / height).toBeCloseTo(8000 / 5000, 2);
  });

  it("keeps points that are inside the canvas", () => {
    expect(clampPoint({ x: 120, y: 80 })).toEqual({ x: 120, y: 80 });
  });

  it("clamps points outside the canvas to its edges", () => {
    expect(clampPoint({ x: -50, y: -10 })).toEqual({ x: 0, y: 0 });
    expect(clampPoint({ x: 99999, y: 99999 })).toEqual({
      x: CANVAS_BOUNDS.maxX,
      y: CANVAS_BOUNDS.maxY,
    });
  });

  it("clamps to custom bounds", () => {
    const bounds = { minX: 10, minY: 10, maxX: 20, maxY: 20 };
    expect(clampPoint({ x: 0, y: 30 }, bounds)).toEqual({ x: 10, y: 20 });
  });

  it("allows a translation that stays inside", () => {
    const shape = { minX: 100, minY: 100, maxX: 200, maxY: 150 };
    expect(clampTranslation(shape, 30, -20)).toEqual({ x: 30, y: -20 });
  });

  it("stops a translation at the canvas edges", () => {
    const shape = { minX: 100, minY: 100, maxX: 200, maxY: 150 };
    expect(clampTranslation(shape, -500, -500)).toEqual({ x: -100, y: -100 });
    expect(clampTranslation(shape, 99999, 99999)).toEqual({
      x: CANVAS_BOUNDS.maxX - 200,
      y: CANVAS_BOUNDS.maxY - 150,
    });
  });

  it("lets a shape that is already outside move back inside", () => {
    const outside = { minX: -100, minY: 10, maxX: -50, maxY: 60 };
    expect(clampTranslation(outside, 80, 0)).toEqual({ x: 80, y: 0 });
    expect(clampTranslation(outside, -80, 0)).toEqual({ x: 0, y: 0 });
  });

  it("has a fixed grid size", () => {
    expect(GRID_SIZE).toBeGreaterThan(0);
  });

  it("shows the grid fully when zoomed in", () => {
    expect(getGridOpacity(1)).toBe(1);
    expect(getGridOpacity(4)).toBe(1);
  });

  it("hides the grid when zoomed out", () => {
    expect(getGridOpacity(0.1)).toBe(0);
    expect(getGridOpacity(0.4)).toBe(0);
  });

  it("fades the grid in between the two zoom limits", () => {
    const partial = getGridOpacity(0.6);
    expect(partial).toBeGreaterThan(0);
    expect(partial).toBeLessThan(1);
    expect(getGridOpacity(0.7)).toBeGreaterThan(partial);
  });
});
