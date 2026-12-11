import { describe, expect, it } from "vitest";
import {
  ALL_HANDLES,
  CORNER_HANDLES,
  findHandleAt,
  getAvailableHandles,
  getHandleCursor,
  getHandlePoints,
  resizeShapes,
  translateShapes,
} from "../../lib/drawing-transform";
import { getShapeFontSize } from "../../lib/drawing-text";
import type { DrawingBounds, DrawingShape } from "../../lib/types";

const bounds: DrawingBounds = { minX: 10, minY: 20, maxX: 110, maxY: 70 };

function rectangle(id = 1): DrawingShape {
  return {
    id,
    kind: "rectangle",
    color: "#fff",
    width: 2,
    points: [
      { x: 10, y: 20 },
      { x: 110, y: 70 },
    ],
  };
}

function textShape(): DrawingShape {
  return {
    id: 2,
    kind: "text",
    color: "#fff",
    width: 4,
    points: [{ x: 10, y: 20 }],
    text: "hello",
  };
}

describe("drawing transform", () => {
  it("offers all handles for shapes and only corners for text", () => {
    expect(getAvailableHandles([rectangle()])).toEqual(ALL_HANDLES);
    expect(getAvailableHandles([textShape()])).toEqual(CORNER_HANDLES);
    expect(getAvailableHandles([textShape(), rectangle()])).toEqual(ALL_HANDLES);
  });

  it("places handles on the corners and edge centers", () => {
    const points = getHandlePoints(bounds);
    expect(points.nw).toEqual({ x: 10, y: 20 });
    expect(points.se).toEqual({ x: 110, y: 70 });
    expect(points.n).toEqual({ x: 60, y: 20 });
    expect(points.w).toEqual({ x: 10, y: 45 });
  });

  it("finds the handle under a point", () => {
    expect(findHandleAt(bounds, { x: 111, y: 69 }, 6, ALL_HANDLES)).toBe("se");
    expect(findHandleAt(bounds, { x: 60, y: 21 }, 6, ALL_HANDLES)).toBe("n");
    expect(findHandleAt(bounds, { x: 60, y: 45 }, 6, ALL_HANDLES)).toBeNull();
  });

  it("ignores handles that are not available", () => {
    expect(findHandleAt(bounds, { x: 60, y: 21 }, 6, CORNER_HANDLES)).toBeNull();
  });

  it("maps handles to resize cursors", () => {
    expect(getHandleCursor("n")).toBe("cursor-ns-resize");
    expect(getHandleCursor("w")).toBe("cursor-ew-resize");
    expect(getHandleCursor("nw")).toBe("cursor-nwse-resize");
    expect(getHandleCursor("ne")).toBe("cursor-nesw-resize");
  });

  it("translates every point", () => {
    const [moved] = translateShapes([rectangle()], 5, -5);
    expect(moved.points).toEqual([
      { x: 15, y: 15 },
      { x: 115, y: 65 },
    ]);
  });

  it("does not change the original shapes when translating", () => {
    const original = rectangle();
    translateShapes([original], 5, 5);
    expect(original.points[0]).toEqual({ x: 10, y: 20 });
  });

  it("resizes from the bottom right corner keeping the top left fixed", () => {
    const [resized] = resizeShapes(
      [rectangle()],
      bounds,
      "se",
      { x: 210, y: 120 },
      false,
    );
    expect(resized.points).toEqual([
      { x: 10, y: 20 },
      { x: 210, y: 120 },
    ]);
  });

  it("resizes from the top left corner keeping the bottom right fixed", () => {
    const [resized] = resizeShapes(
      [rectangle()],
      bounds,
      "nw",
      { x: -90, y: -30 },
      false,
    );
    expect(resized.points[0]).toEqual({ x: -90, y: -30 });
    expect(resized.points[1]).toEqual({ x: 110, y: 70 });
  });

  it("only changes one axis with an edge handle", () => {
    const [resized] = resizeShapes(
      [rectangle()],
      bounds,
      "e",
      { x: 210, y: 500 },
      false,
    );
    expect(resized.points[1]).toEqual({ x: 210, y: 70 });
  });

  it("keeps the aspect ratio when asked to", () => {
    const [resized] = resizeShapes(
      [rectangle()],
      bounds,
      "se",
      { x: 210, y: 30 },
      true,
    );
    const [start, end] = resized.points;
    expect((end.x - start.x) / (end.y - start.y)).toBeCloseTo(2);
  });

  it("flips a shape dragged past its opposite side", () => {
    const [resized] = resizeShapes(
      [rectangle()],
      bounds,
      "e",
      { x: -90, y: 0 },
      false,
    );
    expect(resized.points[1].x).toBeLessThan(resized.points[0].x);
  });

  it("never collapses a shape to nothing", () => {
    const [resized] = resizeShapes(
      [rectangle()],
      bounds,
      "e",
      { x: 10, y: 0 },
      false,
    );
    expect(resized.points[1].x).not.toBe(resized.points[0].x);
  });

  it("does not scale an axis that has no extent", () => {
    const flat: DrawingShape = {
      ...rectangle(),
      kind: "line",
      points: [
        { x: 0, y: 50 },
        { x: 100, y: 50 },
      ],
    };
    const flatBounds = { minX: 0, minY: 50, maxX: 100, maxY: 50 };
    const [resized] = resizeShapes([flat], flatBounds, "se", { x: 200, y: 90 }, false);
    expect(resized.points[1].y).toBe(50);
    expect(resized.points[1].x).toBe(200);
  });

  it("resizes several shapes around the shared anchor", () => {
    const [first, second] = resizeShapes(
      [rectangle(1), { ...rectangle(2), points: [{ x: 60, y: 45 }, { x: 110, y: 70 }] }],
      bounds,
      "se",
      { x: 210, y: 120 },
      false,
    );
    expect(first.points[1]).toEqual({ x: 210, y: 120 });
    expect(second.points[0]).toEqual({ x: 110, y: 70 });
  });

  it("scales text by changing its font size", () => {
    const text = textShape();
    const baseSize = getShapeFontSize(text);
    const textBounds = { minX: 10, minY: 20, maxX: 10 + 40, maxY: 20 + 35 };
    const [resized] = resizeShapes(
      [text],
      textBounds,
      "se",
      { x: 10 + 80, y: 20 + 70 },
      true,
    );
    expect(resized.fontSize).toBeCloseTo(baseSize * 2);
    expect(resized.points[0]).toEqual({ x: 10, y: 20 });
  });

  it("keeps text font size within sane limits", () => {
    const text = textShape();
    const textBounds = { minX: 10, minY: 20, maxX: 50, maxY: 55 };
    const [tiny] = resizeShapes([text], textBounds, "se", { x: 10.5, y: 20.5 }, true);
    const [huge] = resizeShapes([text], textBounds, "se", { x: 90000, y: 90000 }, true);
    expect(tiny.fontSize).toBe(8);
    expect(huge.fontSize).toBe(400);
  });
});
