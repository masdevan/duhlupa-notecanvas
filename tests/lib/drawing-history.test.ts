import { describe, expect, it } from "vitest";
import {
  commitHistory,
  createHistory,
  redoHistory,
  undoHistory,
} from "../../lib/drawing-history";
import type { DrawingShape } from "../../lib/types";

function shape(id: number): DrawingShape {
  return {
    id,
    kind: "pen",
    color: "#fff",
    width: 2,
    points: [{ x: id, y: id }],
  };
}

describe("drawing history", () => {
  it("starts with the given shapes and no past or future", () => {
    const history = createHistory([shape(1)]);
    expect(history.present).toEqual([shape(1)]);
    expect(history.past).toEqual([]);
    expect(history.future).toEqual([]);
  });

  it("commits a new present and records the previous one", () => {
    const next = commitHistory(createHistory([]), [shape(1)]);
    expect(next.present).toEqual([shape(1)]);
    expect(next.past).toEqual([[]]);
  });

  it("undoes and redoes a commit", () => {
    const committed = commitHistory(createHistory([]), [shape(1)]);
    const undone = undoHistory(committed);
    expect(undone.present).toEqual([]);
    expect(undone.future).toEqual([[shape(1)]]);
    const redone = redoHistory(undone);
    expect(redone.present).toEqual([shape(1)]);
    expect(redone.future).toEqual([]);
  });

  it("returns the same history when there is nothing to undo or redo", () => {
    const history = createHistory([]);
    expect(undoHistory(history)).toBe(history);
    expect(redoHistory(history)).toBe(history);
  });

  it("clears the future after a new commit", () => {
    const committed = commitHistory(createHistory([]), [shape(1)]);
    const undone = undoHistory(committed);
    const branched = commitHistory(undone, [shape(2)]);
    expect(branched.future).toEqual([]);
    expect(branched.present).toEqual([shape(2)]);
  });

  it("limits how many steps are kept", () => {
    let history = createHistory([]);
    for (let id = 1; id <= 150; id += 1) {
      history = commitHistory(history, [shape(id)]);
    }
    expect(history.past).toHaveLength(100);
  });
});
