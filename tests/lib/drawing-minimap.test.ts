import { describe, expect, it } from "vitest";
import { CANVAS_BOUNDS } from "../../lib/drawing-bounds";
import {
  getMinimapLayout,
  toMinimapPoint,
  toWorldPoint,
} from "../../lib/drawing-minimap";

const MAP_WIDTH = 128;
const MAP_HEIGHT = 88;

describe("drawing minimap", () => {
  it("fits the whole canvas inside the minimap", () => {
    const layout = getMinimapLayout(MAP_WIDTH, MAP_HEIGHT);
    const origin = toMinimapPoint(
      { x: CANVAS_BOUNDS.minX, y: CANVAS_BOUNDS.minY },
      layout,
    );
    const corner = toMinimapPoint(
      { x: CANVAS_BOUNDS.maxX, y: CANVAS_BOUNDS.maxY },
      layout,
    );
    expect(origin.x).toBeGreaterThanOrEqual(0);
    expect(origin.y).toBeGreaterThanOrEqual(0);
    expect(corner.x).toBeLessThanOrEqual(MAP_WIDTH);
    expect(corner.y).toBeLessThanOrEqual(MAP_HEIGHT);
  });

  it("centers the canvas in the minimap", () => {
    const layout = getMinimapLayout(MAP_WIDTH, MAP_HEIGHT);
    const origin = toMinimapPoint(
      { x: CANVAS_BOUNDS.minX, y: CANVAS_BOUNDS.minY },
      layout,
    );
    const corner = toMinimapPoint(
      { x: CANVAS_BOUNDS.maxX, y: CANVAS_BOUNDS.maxY },
      layout,
    );
    expect(origin.x).toBeCloseTo(MAP_WIDTH - corner.x);
    expect(origin.y).toBeCloseTo(MAP_HEIGHT - corner.y);
  });

  it("fills a minimap with the same aspect ratio without any padding", () => {
    const layout = getMinimapLayout(128, 80);
    const origin = toMinimapPoint(
      { x: CANVAS_BOUNDS.minX, y: CANVAS_BOUNDS.minY },
      layout,
    );
    const corner = toMinimapPoint(
      { x: CANVAS_BOUNDS.maxX, y: CANVAS_BOUNDS.maxY },
      layout,
    );
    expect(origin.x).toBeCloseTo(0);
    expect(origin.y).toBeCloseTo(0);
    expect(corner.x).toBeCloseTo(128);
    expect(corner.y).toBeCloseTo(80);
  });

  it("keeps the aspect ratio of the canvas", () => {
    const layout = getMinimapLayout(MAP_WIDTH, MAP_HEIGHT);
    const width = (CANVAS_BOUNDS.maxX - CANVAS_BOUNDS.minX) * layout.scale;
    const height = (CANVAS_BOUNDS.maxY - CANVAS_BOUNDS.minY) * layout.scale;
    expect(width / height).toBeCloseTo(
      (CANVAS_BOUNDS.maxX - CANVAS_BOUNDS.minX) /
        (CANVAS_BOUNDS.maxY - CANVAS_BOUNDS.minY),
    );
  });

  it("uses a layout that only depends on the minimap size", () => {
    expect(getMinimapLayout(MAP_WIDTH, MAP_HEIGHT)).toEqual(
      getMinimapLayout(MAP_WIDTH, MAP_HEIGHT),
    );
    expect(getMinimapLayout(256, 176).scale).toBeGreaterThan(
      getMinimapLayout(MAP_WIDTH, MAP_HEIGHT).scale,
    );
  });

  it("converts between minimap and world points", () => {
    const layout = getMinimapLayout(MAP_WIDTH, MAP_HEIGHT);
    const world = { x: 3210, y: 1230 };
    const roundTrip = toWorldPoint(toMinimapPoint(world, layout), layout);
    expect(roundTrip.x).toBeCloseTo(world.x);
    expect(roundTrip.y).toBeCloseTo(world.y);
  });

  it("maps the middle of the minimap to the middle of the canvas", () => {
    const layout = getMinimapLayout(MAP_WIDTH, MAP_HEIGHT);
    const center = toWorldPoint({ x: MAP_WIDTH / 2, y: MAP_HEIGHT / 2 }, layout);
    expect(center.x).toBeCloseTo((CANVAS_BOUNDS.minX + CANVAS_BOUNDS.maxX) / 2);
    expect(center.y).toBeCloseTo((CANVAS_BOUNDS.minY + CANVAS_BOUNDS.maxY) / 2);
  });
});
