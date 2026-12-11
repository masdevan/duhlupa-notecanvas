import { describe, expect, it } from "vitest";
import {
  buildShape,
  constrainPoint,
  distanceBetween,
  findHitShapeIds,
  findShapeIdsInBounds,
  findTextShapeAt,
  findTopShapeAt,
  getBox,
  getGeometryBounds,
  getShapeOutline,
  getShapesBounds,
  getToolShapeKind,
  isShapeDrawable,
} from "../../lib/drawing";
import type { DrawingShape } from "../../lib/types";

function shape(overrides: Partial<DrawingShape>): DrawingShape {
  return {
    id: 1,
    kind: "line",
    color: "#ffffff",
    width: 2,
    points: [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ],
    ...overrides,
  };
}

describe("drawing geometry", () => {
  it("measures the distance between two points", () => {
    expect(distanceBetween({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
  });

  it("builds a pen shape with only its starting point", () => {
    const built = buildShape(
      "pen",
      7,
      "#fff",
      4,
      { x: 1, y: 2 },
      { x: 9, y: 9 },
    );
    expect(built.points).toEqual([{ x: 1, y: 2 }]);
    expect(built.id).toBe(7);
  });

  it("builds a two point shape for line, rectangle and ellipse", () => {
    const built = buildShape(
      "rectangle",
      1,
      "#fff",
      4,
      { x: 1, y: 2 },
      { x: 9, y: 9 },
    );
    expect(built.points).toHaveLength(2);
  });

  it("outlines a rectangle as a closed path", () => {
    const outline = getShapeOutline(
      shape({
        kind: "rectangle",
        points: [
          { x: 0, y: 0 },
          { x: 10, y: 20 },
        ],
      }),
    );
    expect(outline).toHaveLength(5);
    expect(outline[0]).toEqual(outline[4]);
    expect(outline[2]).toEqual({ x: 10, y: 20 });
  });

  it("outlines an ellipse within its bounding box", () => {
    const outline = getShapeOutline(
      shape({
        kind: "ellipse",
        points: [
          { x: 0, y: 0 },
          { x: 100, y: 50 },
        ],
      }),
    );
    const xs = outline.map((point) => point.x);
    const ys = outline.map((point) => point.y);
    expect(Math.min(...xs)).toBeCloseTo(0);
    expect(Math.max(...xs)).toBeCloseTo(100);
    expect(Math.min(...ys)).toBeCloseTo(0);
    expect(Math.max(...ys)).toBeCloseTo(50);
  });

  it("keeps pen points as the outline", () => {
    const points = [
      { x: 0, y: 0 },
      { x: 5, y: 5 },
      { x: 9, y: 2 },
    ];
    expect(getShapeOutline(shape({ kind: "pen", points }))).toEqual(points);
  });

  it("treats tiny non-pen shapes as not drawable", () => {
    expect(
      isShapeDrawable(
        shape({
          kind: "rectangle",
          points: [
            { x: 5, y: 5 },
            { x: 5.5, y: 5.5 },
          ],
        }),
      ),
    ).toBe(false);
    expect(isShapeDrawable(shape({}))).toBe(true);
  });

  it("treats a single pen dot as drawable", () => {
    expect(
      isShapeDrawable(shape({ kind: "pen", points: [{ x: 3, y: 3 }] })),
    ).toBe(true);
  });

  it("finds shapes near a point and ignores far ones", () => {
    const near = shape({ id: 1 });
    const far = shape({
      id: 2,
      points: [
        { x: 0, y: 200 },
        { x: 100, y: 200 },
      ],
    });
    expect(findHitShapeIds([near, far], { x: 50, y: 6 }, 10)).toEqual([1]);
    expect(findHitShapeIds([near, far], { x: 50, y: 100 }, 10)).toEqual([]);
  });

  it("hits a single pen dot", () => {
    const dot = shape({ id: 3, kind: "pen", points: [{ x: 10, y: 10 }] });
    expect(findHitShapeIds([dot], { x: 14, y: 10 }, 5)).toEqual([3]);
  });

  it("returns null bounds for an empty drawing", () => {
    expect(getShapesBounds([])).toBeNull();
  });

  it("includes stroke width in the bounds", () => {
    const bounds = getShapesBounds([shape({ width: 10 })]);
    expect(bounds).toEqual({ minX: -5, minY: -5, maxX: 105, maxY: 5 });
  });
});

describe("drawing shapes and tools", () => {
  const box = [
    { x: 0, y: 0 },
    { x: 100, y: 60 },
  ];

  it("outlines a triangle with an apex centered on top", () => {
    const outline = getShapeOutline(shape({ kind: "triangle", points: box }));
    expect(outline).toHaveLength(4);
    expect(outline[0]).toEqual({ x: 50, y: 0 });
    expect(outline[1]).toEqual({ x: 100, y: 60 });
    expect(outline[2]).toEqual({ x: 0, y: 60 });
    expect(outline[3]).toEqual(outline[0]);
  });

  it("outlines a diamond through the middle of each side", () => {
    const outline = getShapeOutline(shape({ kind: "diamond", points: box }));
    expect(outline.slice(0, 4)).toEqual([
      { x: 50, y: 0 },
      { x: 100, y: 30 },
      { x: 50, y: 60 },
      { x: 0, y: 30 },
    ]);
    expect(outline[4]).toEqual(outline[0]);
  });

  it("outlines an arrow with a head at its end", () => {
    const outline = getShapeOutline(
      shape({
        kind: "arrow",
        points: [
          { x: 0, y: 0 },
          { x: 100, y: 0 },
        ],
      }),
    );
    expect(outline).toHaveLength(5);
    expect(outline[1]).toEqual({ x: 100, y: 0 });
    expect(outline[3]).toEqual({ x: 100, y: 0 });
    expect(outline[2].x).toBeLessThan(100);
    expect(outline[4].x).toBeLessThan(100);
    expect(outline[2].y).toBeCloseTo(-outline[4].y);
  });

  it("outlines a zero length arrow without a head", () => {
    const outline = getShapeOutline(
      shape({ kind: "arrow", points: [{ x: 5, y: 5 }] }),
    );
    expect(outline).toHaveLength(2);
  });

  it("maps tools to shape kinds", () => {
    expect(getToolShapeKind("pen")).toBe("pen");
    expect(getToolShapeKind("circle")).toBe("ellipse");
    expect(getToolShapeKind("text")).toBe("text");
    expect(getToolShapeKind("eraser")).toBeNull();
    expect(getToolShapeKind("hand")).toBeNull();
  });

  it("squares box shapes when constrained", () => {
    const start = { x: 10, y: 10 };
    expect(constrainPoint("rectangle", start, { x: 60, y: 30 })).toEqual({
      x: 60,
      y: 60,
    });
    expect(constrainPoint("ellipse", start, { x: -20, y: 15 })).toEqual({
      x: -20,
      y: 40,
    });
  });

  it("snaps lines and arrows to 45 degree steps", () => {
    const start = { x: 0, y: 0 };
    const snapped = constrainPoint("line", start, { x: 100, y: 10 });
    expect(snapped.x).toBeCloseTo(Math.hypot(100, 10));
    expect(snapped.y).toBeCloseTo(0);
    const diagonal = constrainPoint("arrow", start, { x: 50, y: 60 });
    expect(diagonal.x).toBeCloseTo(diagonal.y);
  });

  it("leaves pen points untouched when constrained", () => {
    const point = { x: 7, y: 9 };
    expect(constrainPoint("pen", { x: 0, y: 0 }, point)).toBe(point);
  });

  it("treats empty text as not drawable", () => {
    const text = shape({ kind: "text", points: [{ x: 0, y: 0 }], text: " \n " });
    expect(isShapeDrawable(text)).toBe(false);
    expect(isShapeDrawable({ ...text, text: "hi" })).toBe(true);
  });

  it("hits text anywhere inside its box", () => {
    const text = shape({
      id: 4,
      kind: "text",
      width: 4,
      points: [{ x: 100, y: 100 }],
      text: "hello",
    });
    expect(findHitShapeIds([text], { x: 110, y: 110 }, 5)).toEqual([4]);
    expect(findHitShapeIds([text], { x: 500, y: 500 }, 5)).toEqual([]);
  });

  it("finds the topmost text shape at a point", () => {
    const first = shape({
      id: 1,
      kind: "text",
      points: [{ x: 0, y: 0 }],
      text: "first",
    });
    const second = { ...first, id: 2, text: "second" };
    expect(findTextShapeAt([first, second], { x: 5, y: 5 })?.id).toBe(2);
    expect(findTextShapeAt([first, second], { x: 900, y: 900 })).toBeNull();
    expect(findTextShapeAt([shape({})], { x: 5, y: 0 })).toBeNull();
  });

  it("includes text boxes in the bounds", () => {
    const text = shape({
      kind: "text",
      width: 4,
      points: [{ x: 10, y: 20 }],
      text: "ab",
    });
    const bounds = getShapesBounds([text]);
    expect(bounds?.minX).toBe(10);
    expect(bounds?.minY).toBe(20);
    expect(bounds!.maxX).toBeGreaterThan(10);
    expect(bounds!.maxY).toBeGreaterThan(20);
  });
});

describe("drawing selection helpers", () => {
  const line = (id: number, y: number): DrawingShape =>
    shape({
      id,
      points: [
        { x: 0, y },
        { x: 100, y },
      ],
    });

  it("returns geometry bounds without the stroke width", () => {
    expect(getGeometryBounds([shape({ width: 10 })])).toEqual({
      minX: 0,
      minY: 0,
      maxX: 100,
      maxY: 0,
    });
    expect(getGeometryBounds([])).toBeNull();
  });

  it("finds the topmost shape under a point", () => {
    const shapes = [line(1, 0), line(2, 0)];
    expect(findTopShapeAt(shapes, { x: 50, y: 3 }, 5)?.id).toBe(2);
    expect(findTopShapeAt(shapes, { x: 50, y: 80 }, 5)).toBeNull();
  });

  it("finds shapes whose bounds touch an area", () => {
    const shapes = [line(1, 0), line(2, 100), line(3, 500)];
    const area = { minX: -10, minY: -10, maxX: 50, maxY: 120 };
    expect(findShapeIdsInBounds(shapes, area)).toEqual([1, 2]);
  });

  it("orders the corners of a box", () => {
    expect(getBox({ x: 9, y: 2 }, { x: 3, y: 8 })).toEqual({
      minX: 3,
      minY: 2,
      maxX: 9,
      maxY: 8,
    });
  });

  it("does not map the select tool to a shape kind", () => {
    expect(getToolShapeKind("select")).toBeNull();
  });
});
