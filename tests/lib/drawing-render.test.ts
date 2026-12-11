import { afterEach, describe, expect, it, vi } from "vitest";
import { drawSelectionOverlay, syncCanvasSize } from "../../lib/drawing-render";

function setPixelRatio(value: number) {
  Object.defineProperty(window, "devicePixelRatio", {
    value,
    configurable: true,
  });
}

describe("syncCanvasSize", () => {
  afterEach(() => {
    setPixelRatio(1);
  });

  it("sizes the bitmap to the css size times the pixel ratio", () => {
    setPixelRatio(2);
    const canvas = document.createElement("canvas");
    const ratio = syncCanvasSize(canvas, 128, 88);
    expect(ratio).toBe(2);
    expect(canvas.width).toBe(256);
    expect(canvas.height).toBe(176);
  });

  it("follows a pixel ratio that changes after the first call", () => {
    const canvas = document.createElement("canvas");
    setPixelRatio(1);
    syncCanvasSize(canvas, 128, 88);
    expect(canvas.width).toBe(128);
    setPixelRatio(1.5);
    syncCanvasSize(canvas, 128, 88);
    expect(canvas.width).toBe(192);
    expect(canvas.height).toBe(132);
  });

  it("follows a css size that changes", () => {
    const canvas = document.createElement("canvas");
    syncCanvasSize(canvas, 100, 50);
    syncCanvasSize(canvas, 200, 80);
    expect(canvas.width).toBe(200);
    expect(canvas.height).toBe(80);
  });

  it("rounds fractional sizes down", () => {
    setPixelRatio(1.25);
    const canvas = document.createElement("canvas");
    syncCanvasSize(canvas, 101, 51);
    expect(canvas.width).toBe(126);
    expect(canvas.height).toBe(63);
  });

  it("falls back to a ratio of one", () => {
    setPixelRatio(0);
    const canvas = document.createElement("canvas");
    expect(syncCanvasSize(canvas, 40, 20)).toBe(1);
    expect(canvas.width).toBe(40);
  });

  it("draws every resize handle at the requested size", () => {
    const fillRect = vi.fn();
    const context = {
      fillRect,
      strokeRect: vi.fn(),
      strokeStyle: "",
      fillStyle: "",
      lineWidth: 0,
    } as unknown as CanvasRenderingContext2D;
    const bounds = { minX: 0, minY: 0, maxX: 100, maxY: 50 };
    const points = [
      { x: 0, y: 0 },
      { x: 100, y: 50 },
    ];
    drawSelectionOverlay(
      context,
      bounds,
      { offset: { x: 0, y: 0 }, zoom: 1 },
      points,
      14,
    );
    expect(fillRect).toHaveBeenCalledWith(-7, -7, 14, 14);
    expect(fillRect).toHaveBeenCalledWith(93, 43, 14, 14);
  });
});
