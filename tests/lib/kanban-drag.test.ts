import { describe, expect, it } from "vitest";
import {
  AUTO_SCROLL_EDGE,
  AUTO_SCROLL_MAX_SPEED,
  arrangeColumns,
  findColumnIndex,
  findDropTarget,
  getAutoScrollSpeed,
  type DropColumn,
} from "../../lib/kanban-drag";

const columns: DropColumn[] = [
  {
    id: 1,
    left: 0,
    right: 100,
    cards: [
      { id: 10, top: 0, bottom: 40 },
      { id: 11, top: 50, bottom: 90 },
    ],
  },
  { id: 2, left: 120, right: 220, cards: [] },
  {
    id: 3,
    left: 240,
    right: 340,
    cards: [{ id: 30, top: 0, bottom: 40 }],
  },
];

describe("findColumnIndex", () => {
  const slots = [
    { id: 1, left: 0, right: 100 },
    { id: 2, left: 120, right: 220 },
    { id: 3, left: 240, right: 340 },
  ];

  it("counts the other lists whose middle is left of the pointer", () => {
    expect(findColumnIndex(slots, 1, 10)).toBe(0);
    expect(findColumnIndex(slots, 1, 200)).toBe(1);
    expect(findColumnIndex(slots, 1, 900)).toBe(2);
    expect(findColumnIndex(slots, 3, 10)).toBe(0);
    expect(findColumnIndex(slots, 3, 900)).toBe(2);
  });

  it("returns 0 without lists", () => {
    expect(findColumnIndex([], 1, 50)).toBe(0);
  });
});

describe("arrangeColumns", () => {
  const items = [{ id: 1 }, { id: 2 }, { id: 3 }];

  it("takes the dragged list out and leaves a gap at the index", () => {
    expect(arrangeColumns(items, 1, 1)).toEqual([{ id: 2 }, null, { id: 3 }]);
    expect(arrangeColumns(items, 3, 0)).toEqual([null, { id: 1 }, { id: 2 }]);
  });

  it("keeps the gap inside the row", () => {
    expect(arrangeColumns(items, 1, 99)).toEqual([{ id: 2 }, { id: 3 }, null]);
    expect(arrangeColumns(items, 1, -4)).toEqual([null, { id: 2 }, { id: 3 }]);
  });
});

describe("findDropTarget", () => {
  it("returns nothing when there are no columns", () => {
    expect(findDropTarget([], 1, 10, 10)).toBeNull();
  });

  it("drops at the top above the first card", () => {
    expect(findDropTarget(columns, 99, 50, 5)).toEqual({ columnId: 1, index: 0 });
  });

  it("drops between cards by their middle", () => {
    expect(findDropTarget(columns, 99, 50, 45)).toEqual({ columnId: 1, index: 1 });
  });

  it("drops at the end below every card", () => {
    expect(findDropTarget(columns, 99, 50, 500)).toEqual({ columnId: 1, index: 2 });
  });

  it("ignores the dragged card when counting", () => {
    expect(findDropTarget(columns, 10, 50, 500)).toEqual({ columnId: 1, index: 1 });
    expect(findDropTarget(columns, 11, 50, 45)).toEqual({ columnId: 1, index: 1 });
  });

  it("drops into an empty column", () => {
    expect(findDropTarget(columns, 10, 170, 300)).toEqual({ columnId: 2, index: 0 });
  });

  it("picks the nearest column in the gap between two", () => {
    expect(findDropTarget(columns, 99, 108, 10)?.columnId).toBe(1);
    expect(findDropTarget(columns, 99, 114, 10)?.columnId).toBe(2);
  });

  it("clamps to the first and last column outside the board", () => {
    expect(findDropTarget(columns, 99, -300, 10)?.columnId).toBe(1);
    expect(findDropTarget(columns, 99, 900, 10)?.columnId).toBe(3);
  });
});

describe("getAutoScrollSpeed", () => {
  it("does not scroll in the middle", () => {
    expect(getAutoScrollSpeed(500, 0, 1000)).toBe(0);
  });

  it("scrolls back near the start edge", () => {
    expect(getAutoScrollSpeed(AUTO_SCROLL_EDGE - 1, 0, 1000)).toBeLessThan(0);
  });

  it("scrolls forward near the end edge", () => {
    expect(getAutoScrollSpeed(1000 - AUTO_SCROLL_EDGE + 1, 0, 1000)).toBeGreaterThan(0);
  });

  it("scrolls faster the closer it gets and tops out", () => {
    const slow = Math.abs(getAutoScrollSpeed(40, 0, 1000));
    const fast = Math.abs(getAutoScrollSpeed(5, 0, 1000));
    expect(fast).toBeGreaterThan(slow);
    expect(getAutoScrollSpeed(-50, 0, 1000)).toBe(-AUTO_SCROLL_MAX_SPEED);
    expect(getAutoScrollSpeed(1100, 0, 1000)).toBe(AUTO_SCROLL_MAX_SPEED);
  });
});
