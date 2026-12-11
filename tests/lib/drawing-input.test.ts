import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MIN_EDITOR_FONT_PX,
  getHandleSize,
  getHitRadii,
  isCoarsePointer,
} from "../../lib/drawing-input";

describe("drawing input", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    Object.defineProperty(window, "matchMedia", {
      value: undefined,
      configurable: true,
    });
  });

  it("uses larger hit radii for touch than for a mouse", () => {
    const touch = getHitRadii("touch");
    const mouse = getHitRadii("mouse");
    expect(touch.eraser).toBeGreaterThan(mouse.eraser);
    expect(touch.select).toBeGreaterThan(mouse.select);
    expect(touch.handle).toBeGreaterThan(mouse.handle);
  });

  it("treats a stylus as a precise pointer", () => {
    expect(getHitRadii("pen")).toEqual(getHitRadii("mouse"));
  });

  it("keeps touch radii large enough for a fingertip", () => {
    const { eraser, select, handle } = getHitRadii("touch");
    expect(eraser).toBeGreaterThanOrEqual(16);
    expect(select).toBeGreaterThanOrEqual(14);
    expect(handle).toBeGreaterThanOrEqual(20);
  });

  it("draws bigger resize handles on coarse pointers", () => {
    expect(getHandleSize(true)).toBeGreaterThan(getHandleSize(false));
    expect(getHandleSize(true)).toBeGreaterThanOrEqual(12);
  });

  it("never lets the text editor drop below the size that stops iOS zooming", () => {
    expect(MIN_EDITOR_FONT_PX).toBeGreaterThanOrEqual(16);
  });

  it("is not coarse when matchMedia is unavailable", () => {
    expect(isCoarsePointer()).toBe(false);
  });

  it("reads the pointer media query", () => {
    Object.defineProperty(window, "matchMedia", {
      value: (query: string) => ({ matches: query === "(pointer: coarse)" }),
      configurable: true,
    });
    expect(isCoarsePointer()).toBe(true);
    Object.defineProperty(window, "matchMedia", {
      value: () => ({ matches: false }),
      configurable: true,
    });
    expect(isCoarsePointer()).toBe(false);
  });
});
