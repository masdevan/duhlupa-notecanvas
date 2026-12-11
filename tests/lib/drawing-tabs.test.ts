import { describe, expect, it } from "vitest";
import {
  addDrawing,
  closeDrawing,
  createDrawingState,
  getActiveDrawing,
  renameDrawing,
  reorderDrawings,
  selectDrawing,
  updateDrawingShapes,
} from "../../lib/drawing-tabs";
import type { DrawingShape } from "../../lib/types";

const shape: DrawingShape = {
  id: 1,
  kind: "pen",
  color: "#fff",
  width: 2,
  points: [{ x: 0, y: 0 }],
};

describe("drawing tabs", () => {
  it("starts with one empty drawing", () => {
    const state = createDrawingState();
    expect(state.drawings).toHaveLength(1);
    expect(state.drawings[0].name).toBe("Drawing 1");
    expect(state.activeId).toBe(1);
  });

  it("adds a drawing and makes it active", () => {
    const state = addDrawing(createDrawingState());
    expect(state.drawings.map((drawing) => drawing.id)).toEqual([1, 2]);
    expect(state.activeId).toBe(2);
    expect(state.counter).toBe(2);
    expect(getActiveDrawing(state).name).toBe("Drawing 2");
  });

  it("falls back to the first drawing when the active id is unknown", () => {
    const state = { ...createDrawingState(), activeId: 99 };
    expect(getActiveDrawing(state).id).toBe(1);
  });

  it("selects a drawing", () => {
    const state = selectDrawing(addDrawing(createDrawingState()), 1);
    expect(state.activeId).toBe(1);
  });

  it("closes the active drawing and activates a neighbour", () => {
    const state = closeDrawing(addDrawing(createDrawingState()), 2);
    expect(state.drawings.map((drawing) => drawing.id)).toEqual([1]);
    expect(state.activeId).toBe(1);
  });

  it("keeps the active drawing when closing another one", () => {
    const state = closeDrawing(addDrawing(createDrawingState()), 1);
    expect(state.activeId).toBe(2);
  });

  it("replaces the last drawing with a fresh one", () => {
    const state = closeDrawing(createDrawingState(), 1);
    expect(state.drawings).toHaveLength(1);
    expect(state.drawings[0].id).toBe(2);
    expect(state.activeId).toBe(2);
  });

  it("renames a drawing and ignores blank names", () => {
    const state = createDrawingState();
    expect(renameDrawing(state, 1, "  Sketch ").drawings[0].name).toBe("Sketch");
    expect(renameDrawing(state, 1, "   ")).toBe(state);
  });

  it("reorders drawings", () => {
    const state = addDrawing(createDrawingState());
    const reordered = reorderDrawings(state, [2, 1]);
    expect(reordered.drawings.map((drawing) => drawing.id)).toEqual([2, 1]);
  });

  it("ignores an incomplete reorder", () => {
    const state = addDrawing(createDrawingState());
    expect(reorderDrawings(state, [2])).toBe(state);
  });

  it("updates the shapes of one drawing only", () => {
    const state = addDrawing(createDrawingState());
    const updated = updateDrawingShapes(state, 1, [shape], 1);
    expect(updated.drawings[0].shapes).toEqual([shape]);
    expect(updated.drawings[0].counter).toBe(1);
    expect(updated.drawings[1].shapes).toEqual([]);
  });
});
