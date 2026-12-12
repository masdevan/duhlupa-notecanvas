import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import DrawView from "../../../components/draw/draw-view";
import { CANVAS_BOUNDS } from "../../../lib/drawing-bounds";
import {
  clearAllData,
  initStorage,
  initialDrawingState,
  saveDrawingState,
} from "../../../lib/storage";

type Point = { x: number; y: number };

function drag(canvas: HTMLElement, from: Point, to: Point) {
  fireEvent.pointerDown(canvas, {
    pointerId: 1,
    pointerType: "mouse",
    button: 0,
    clientX: from.x,
    clientY: from.y,
  });
  fireEvent.pointerMove(canvas, {
    pointerId: 1,
    pointerType: "mouse",
    clientX: to.x,
    clientY: to.y,
  });
  fireEvent.pointerUp(canvas, {
    pointerId: 1,
    pointerType: "mouse",
    clientX: to.x,
    clientY: to.y,
  });
}

const MODE_TOOL_NAMES = ["Select", "Hand", "Eraser"];

function chooseTool(name: string) {
  const menu = MODE_TOOL_NAMES.includes(name) ? "Tools" : "Shapes";
  fireEvent.click(screen.getByLabelText(menu));
  fireEvent.click(
    screen.getByRole("menuitemradio", { name: new RegExp(`^${name}`) }),
  );
}

function pickCustomColor(hex: string) {
  fireEvent.click(screen.getByLabelText("Color"));
  fireEvent.change(
    screen.getByLabelText("Custom color", { selector: "input" }),
    { target: { value: hex } },
  );
}

function hasDrawing() {
  fireEvent.click(screen.getByLabelText("More"));
  const enabled = !screen
    .getByRole("menuitem", { name: "Clear canvas" })
    .hasAttribute("disabled");
  fireEvent.keyDown(window, { key: "Escape" });
  return enabled;
}

async function storedDrawings() {
  await act(async () => {
    await initStorage();
  });
  return initialDrawingState();
}

async function renderView() {
  render(<DrawView />);
  return screen.findByLabelText("Drawing canvas");
}

describe("DrawView", () => {
  beforeEach(async () => {
    await clearAllData();
    localStorage.clear();
  });

  it("starts with an empty canvas and nothing to undo", async () => {
    await renderView();
    expect(screen.getByLabelText("Undo")).toBeDisabled();
    expect(hasDrawing()).toBe(false);
  });

  it("shows a minimap", async () => {
    await renderView();
    expect(screen.getByLabelText("Minimap")).toBeInTheDocument();
  });

  it("draws a pen stroke", async () => {
    const canvas = await renderView();
    drag(canvas, { x: 10, y: 10 }, { x: 60, y: 40 });
    expect(hasDrawing()).toBe(true);
    expect(screen.getByLabelText("Undo")).toBeEnabled();
  });

  it("draws a rectangle with the rectangle tool", async () => {
    const canvas = await renderView();
    chooseTool("Rectangle");
    drag(canvas, { x: 10, y: 10 }, { x: 80, y: 60 });
    const stored = await storedDrawings();
    expect(stored.drawings[0].shapes).toHaveLength(1);
    expect(stored.drawings[0].shapes[0].kind).toBe("rectangle");
    expect(stored.drawings[0].counter).toBe(1);
  });

  it("ignores a rectangle that was not dragged", async () => {
    const canvas = await renderView();
    chooseTool("Rectangle");
    drag(canvas, { x: 10, y: 10 }, { x: 10, y: 10 });
    expect(hasDrawing()).toBe(false);
  });

  it("uses the selected color and stroke width", async () => {
    const canvas = await renderView();
    fireEvent.click(screen.getByLabelText("Color"));
    fireEvent.click(screen.getByLabelText("Color #f87171"));
    fireEvent.click(screen.getByLabelText("Stroke"));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Thick" }));
    drag(canvas, { x: 10, y: 10 }, { x: 80, y: 60 });
    const [shape] = (await storedDrawings()).drawings[0].shapes;
    expect(shape.color).toBe("#f87171");
    expect(shape.width).toBe(8);
  });

  it("erases a shape the eraser touches", async () => {
    const canvas = await renderView();
    chooseTool("Line");
    drag(canvas, { x: 0, y: 50 }, { x: 100, y: 50 });
    chooseTool("Eraser");
    drag(canvas, { x: 50, y: 52 }, { x: 55, y: 52 });
    expect(hasDrawing()).toBe(false);
  });

  it("undoes and redoes with the toolbar", async () => {
    const canvas = await renderView();
    drag(canvas, { x: 10, y: 10 }, { x: 60, y: 40 });
    fireEvent.click(screen.getByLabelText("Undo"));
    expect(hasDrawing()).toBe(false);
    fireEvent.click(screen.getByLabelText("Redo"));
    expect(hasDrawing()).toBe(true);
  });

  it("undoes with the keyboard shortcut", async () => {
    const canvas = await renderView();
    drag(canvas, { x: 10, y: 10 }, { x: 60, y: 40 });
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    expect(hasDrawing()).toBe(false);
    fireEvent.keyDown(window, { key: "z", ctrlKey: true, shiftKey: true });
    expect(hasDrawing()).toBe(true);
  });

  it("asks for confirmation before clearing", async () => {
    const canvas = await renderView();
    drag(canvas, { x: 10, y: 10 }, { x: 60, y: 40 });
    fireEvent.click(screen.getByLabelText("More"));
    fireEvent.click(screen.getByRole("menuitem", { name: "Clear canvas" }));
    expect(screen.getByText("Clear the whole canvas?")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Cancel"));
    expect(hasDrawing()).toBe(true);
    fireEvent.click(screen.getByLabelText("More"));
    fireEvent.click(screen.getByRole("menuitem", { name: "Clear canvas" }));
    fireEvent.click(screen.getByText("Clear"));
    expect(hasDrawing()).toBe(false);
  });

  it("restores a stored drawing with its tab name", async () => {
    await saveDrawingState({
      drawings: [
        {
          id: 1,
          name: "Saved",
          shapes: [
            {
              id: 1,
              kind: "line",
              color: "#fff",
              width: 4,
              points: [
                { x: 0, y: 0 },
                { x: 50, y: 50 },
              ],
            },
          ],
          counter: 1,
        },
      ],
      activeId: 1,
      counter: 1,
    });
    await renderView();
    expect(screen.getByText("Saved")).toBeInTheDocument();
    expect(hasDrawing()).toBe(true);
  });

  it("keeps each tab's drawing separate", async () => {
    const canvas = await renderView();
    drag(canvas, { x: 10, y: 10 }, { x: 60, y: 40 });
    fireEvent.click(screen.getByLabelText("New tab"));
    expect(screen.getByText("Drawing 2")).toBeInTheDocument();
    expect(hasDrawing()).toBe(false);
    fireEvent.click(screen.getByText("Drawing 1"));
    expect(hasDrawing()).toBe(true);
  });

  it("renames a tab by double clicking it", async () => {
    await renderView();
    fireEvent.doubleClick(screen.getByText("Drawing 1"));
    const input = screen.getByDisplayValue("Drawing 1");
    fireEvent.change(input, { target: { value: "Sketch" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getByText("Sketch")).toBeInTheDocument();
  });

  it("asks for confirmation before closing a tab", async () => {
    await renderView();
    fireEvent.click(screen.getByLabelText("New tab"));
    fireEvent.click(screen.getAllByLabelText("Close tab")[0]);
    expect(screen.getByText('Delete "Drawing 1"?')).toBeInTheDocument();
    fireEvent.click(screen.getByText("Delete"));
    expect(screen.queryByText("Drawing 1")).not.toBeInTheDocument();
    expect(screen.getByText("Drawing 2")).toBeInTheDocument();
  });

  it("pans with the hand tool so new shapes land in world coordinates", async () => {
    const canvas = await renderView();
    chooseTool("Hand");
    drag(canvas, { x: 100, y: 100 }, { x: 60, y: 70 });
    chooseTool("Pen");
    drag(canvas, { x: 10, y: 10 }, { x: 50, y: 40 });
    const [shape] = (await storedDrawings()).drawings[0].shapes;
    expect(shape.points[0]).toEqual({ x: 50, y: 40 });
  });

  it("pans with the mouse wheel", async () => {
    const canvas = await renderView();
    fireEvent.wheel(canvas, { deltaX: 20, deltaY: 10 });
    drag(canvas, { x: 10, y: 10 }, { x: 50, y: 40 });
    const [shape] = (await storedDrawings()).drawings[0].shapes;
    expect(shape.points[0]).toEqual({ x: 30, y: 20 });
  });

  it("pans with the middle mouse button whatever the tool", async () => {
    const canvas = await renderView();
    fireEvent.pointerDown(canvas, {
      pointerId: 1,
      pointerType: "mouse",
      button: 1,
      clientX: 100,
      clientY: 100,
    });
    fireEvent.pointerMove(canvas, {
      pointerId: 1,
      pointerType: "mouse",
      clientX: 70,
      clientY: 80,
    });
    fireEvent.pointerUp(canvas, { pointerId: 1, pointerType: "mouse" });
    expect(hasDrawing()).toBe(false);
    drag(canvas, { x: 0, y: 0 }, { x: 20, y: 20 });
    const [shape] = (await storedDrawings()).drawings[0].shapes;
    expect(shape.points[0]).toEqual({ x: 30, y: 20 });
  });

  it("selects tools with letter shortcuts", async () => {
    const canvas = await renderView();
    fireEvent.keyDown(window, { key: "r" });
    drag(canvas, { x: 10, y: 10 }, { x: 80, y: 60 });
    fireEvent.keyDown(window, { key: "g" });
    drag(canvas, { x: 100, y: 10 }, { x: 160, y: 60 });
    const kinds = (await storedDrawings()).drawings[0].shapes.map(
      (shape) => shape.kind,
    );
    expect(kinds).toEqual(["rectangle", "triangle"]);
  });

  it("ignores tool shortcuts while a dialog is open", async () => {
    const canvas = await renderView();
    drag(canvas, { x: 10, y: 10 }, { x: 60, y: 40 });
    fireEvent.click(screen.getByLabelText("More"));
    fireEvent.click(screen.getByRole("menuitem", { name: "Clear canvas" }));
    fireEvent.keyDown(window, { key: "r" });
    fireEvent.click(screen.getByText("Cancel"));
    drag(canvas, { x: 100, y: 10 }, { x: 160, y: 60 });
    const kinds = (await storedDrawings()).drawings[0].shapes.map(
      (shape) => shape.kind,
    );
    expect(kinds).toEqual(["pen", "pen"]);
  });

  it("draws a perfect circle with the circle tool", async () => {
    const canvas = await renderView();
    chooseTool("Circle");
    drag(canvas, { x: 10, y: 10 }, { x: 70, y: 30 });
    const [shape] = (await storedDrawings()).drawings[0].shapes;
    expect(shape.kind).toBe("ellipse");
    expect(shape.points[1]).toEqual({ x: 70, y: 70 });
  });

  it("keeps a rectangle square while shift is held", async () => {
    const canvas = await renderView();
    chooseTool("Rectangle");
    fireEvent.pointerDown(canvas, {
      pointerId: 1,
      pointerType: "mouse",
      button: 0,
      clientX: 10,
      clientY: 10,
    });
    fireEvent.pointerMove(canvas, {
      pointerId: 1,
      pointerType: "mouse",
      clientX: 60,
      clientY: 30,
      shiftKey: true,
    });
    fireEvent.pointerUp(canvas, { pointerId: 1, pointerType: "mouse" });
    const [shape] = (await storedDrawings()).drawings[0].shapes;
    expect(shape.points[1]).toEqual({ x: 60, y: 60 });
  });

  it("draws an arrow and a diamond", async () => {
    const canvas = await renderView();
    chooseTool("Arrow");
    drag(canvas, { x: 10, y: 10 }, { x: 90, y: 10 });
    chooseTool("Diamond");
    drag(canvas, { x: 10, y: 40 }, { x: 90, y: 90 });
    const kinds = (await storedDrawings()).drawings[0].shapes.map(
      (shape) => shape.kind,
    );
    expect(kinds).toEqual(["arrow", "diamond"]);
  });

  it("writes text where the canvas is clicked", async () => {
    const canvas = await renderView();
    chooseTool("Text");
    drag(canvas, { x: 40, y: 50 }, { x: 40, y: 50 });
    const editor = screen.getByLabelText("Text editor") as HTMLTextAreaElement;
    editor.value = "hello";
    fireEvent.keyDown(editor, { key: "Enter", ctrlKey: true });
    expect(screen.queryByLabelText("Text editor")).not.toBeInTheDocument();
    const [shape] = (await storedDrawings()).drawings[0].shapes;
    expect(shape.kind).toBe("text");
    expect(shape.text).toBe("hello");
    expect(shape.points[0]).toEqual({ x: 40, y: 50 });
  });

  it("commits text on blur and finishes with Escape", async () => {
    const canvas = await renderView();
    chooseTool("Text");
    drag(canvas, { x: 40, y: 50 }, { x: 40, y: 50 });
    let editor = screen.getByLabelText("Text editor") as HTMLTextAreaElement;
    editor.value = "first";
    fireEvent.blur(editor);
    drag(canvas, { x: 300, y: 300 }, { x: 300, y: 300 });
    editor = screen.getByLabelText("Text editor") as HTMLTextAreaElement;
    editor.value = "second";
    fireEvent.keyDown(editor, { key: "Escape" });
    const texts = (await storedDrawings()).drawings[0].shapes.map(
      (shape) => shape.text,
    );
    expect(texts).toEqual(["first", "second"]);
  });

  it("discards empty text", async () => {
    const canvas = await renderView();
    chooseTool("Text");
    drag(canvas, { x: 40, y: 50 }, { x: 40, y: 50 });
    fireEvent.blur(screen.getByLabelText("Text editor"));
    expect(hasDrawing()).toBe(false);
  });

  it("edits existing text when it is clicked again", async () => {
    const canvas = await renderView();
    chooseTool("Text");
    drag(canvas, { x: 40, y: 50 }, { x: 40, y: 50 });
    let editor = screen.getByLabelText("Text editor") as HTMLTextAreaElement;
    editor.value = "hello";
    fireEvent.blur(editor);
    drag(canvas, { x: 42, y: 52 }, { x: 42, y: 52 });
    editor = screen.getByLabelText("Text editor") as HTMLTextAreaElement;
    expect(editor.value).toBe("hello");
    editor.value = "changed";
    fireEvent.blur(editor);
    const shapes = (await storedDrawings()).drawings[0].shapes;
    expect(shapes).toHaveLength(1);
    expect(shapes[0].text).toBe("changed");
  });

  it("removes text that is edited down to nothing", async () => {
    const canvas = await renderView();
    chooseTool("Text");
    drag(canvas, { x: 40, y: 50 }, { x: 40, y: 50 });
    let editor = screen.getByLabelText("Text editor") as HTMLTextAreaElement;
    editor.value = "hello";
    fireEvent.blur(editor);
    drag(canvas, { x: 42, y: 52 }, { x: 42, y: 52 });
    editor = screen.getByLabelText("Text editor") as HTMLTextAreaElement;
    editor.value = "";
    fireEvent.blur(editor);
    expect(hasDrawing()).toBe(false);
  });

  it("does not use tool shortcuts while typing text", async () => {
    const canvas = await renderView();
    chooseTool("Text");
    drag(canvas, { x: 40, y: 50 }, { x: 40, y: 50 });
    const editor = screen.getByLabelText("Text editor") as HTMLTextAreaElement;
    fireEvent.keyDown(editor, { key: "r" });
    editor.value = "r";
    fireEvent.blur(editor);
    drag(canvas, { x: 200, y: 200 }, { x: 200, y: 200 });
    expect(screen.getByLabelText("Text editor")).toBeInTheDocument();
  });

  it("erases text shapes with the eraser", async () => {
    const canvas = await renderView();
    chooseTool("Text");
    drag(canvas, { x: 40, y: 50 }, { x: 40, y: 50 });
    const editor = screen.getByLabelText("Text editor") as HTMLTextAreaElement;
    editor.value = "hello";
    fireEvent.blur(editor);
    chooseTool("Eraser");
    drag(canvas, { x: 45, y: 55 }, { x: 46, y: 56 });
    expect(hasDrawing()).toBe(false);
  });

  it("zooms with the zoom buttons and resets", async () => {
    await renderView();
    fireEvent.click(screen.getByLabelText("Zoom in"));
    expect(screen.getByLabelText("Reset zoom")).toHaveTextContent("125%");
    fireEvent.click(screen.getByLabelText("Zoom out"));
    fireEvent.click(screen.getByLabelText("Zoom out"));
    expect(screen.getByLabelText("Reset zoom")).toHaveTextContent("80%");
    fireEvent.click(screen.getByLabelText("Reset zoom"));
    expect(screen.getByLabelText("Reset zoom")).toHaveTextContent("100%");
  });

  it("zooms with ctrl and the mouse wheel", async () => {
    const canvas = await renderView();
    fireEvent.wheel(canvas, { ctrlKey: true, deltaY: -100 });
    expect(screen.getByLabelText("Reset zoom")).toHaveTextContent("122%");
    fireEvent.wheel(canvas, { ctrlKey: true, deltaY: 100 });
    expect(screen.getByLabelText("Reset zoom")).toHaveTextContent("100%");
  });

  it("zooms with ctrl plus, minus and zero", async () => {
    await renderView();
    fireEvent.keyDown(window, { key: "=", ctrlKey: true });
    expect(screen.getByLabelText("Reset zoom")).toHaveTextContent("125%");
    fireEvent.keyDown(window, { key: "-", ctrlKey: true });
    expect(screen.getByLabelText("Reset zoom")).toHaveTextContent("100%");
    fireEvent.keyDown(window, { key: "+", ctrlKey: true });
    fireEvent.keyDown(window, { key: "0", ctrlKey: true });
    expect(screen.getByLabelText("Reset zoom")).toHaveTextContent("100%");
  });

  it("draws in world coordinates while zoomed", async () => {
    const canvas = await renderView();
    fireEvent.click(screen.getByLabelText("Zoom in"));
    drag(canvas, { x: 125, y: 125 }, { x: 250, y: 250 });
    const [shape] = (await storedDrawings()).drawings[0].shapes;
    expect(shape.points[0].x).toBeCloseTo(100);
    expect(shape.points[0].y).toBeCloseTo(100);
  });

  it("pans while space is held and then returns to drawing", async () => {
    const canvas = await renderView();
    fireEvent.keyDown(window, { code: "Space", key: " " });
    drag(canvas, { x: 100, y: 100 }, { x: 60, y: 70 });
    expect(hasDrawing()).toBe(false);
    fireEvent.keyUp(window, { code: "Space", key: " " });
    drag(canvas, { x: 10, y: 10 }, { x: 50, y: 40 });
    const [shape] = (await storedDrawings()).drawings[0].shapes;
    expect(shape.points[0]).toEqual({ x: 50, y: 40 });
  });

  it("opens and closes the shortcuts help", async () => {
    await renderView();
    fireEvent.click(screen.getByLabelText("More"));
    fireEvent.click(screen.getByRole("menuitem", { name: "Shortcuts" }));
    expect(screen.getByRole("dialog", { name: "Shortcuts" })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  async function drawRectangleAndSelectTool(canvas: HTMLElement) {
    chooseTool("Rectangle");
    drag(canvas, { x: 10, y: 10 }, { x: 100, y: 60 });
    chooseTool("Select");
  }

  function click(canvas: HTMLElement, point: Point, shiftKey = false) {
    fireEvent.pointerDown(canvas, {
      pointerId: 1,
      pointerType: "mouse",
      button: 0,
      clientX: point.x,
      clientY: point.y,
      shiftKey,
    });
    fireEvent.pointerUp(canvas, { pointerId: 1, pointerType: "mouse" });
  }

  it("selects a shape and deletes it with the Delete key", async () => {
    const canvas = await renderView();
    await drawRectangleAndSelectTool(canvas);
    click(canvas, { x: 10, y: 35 });
    fireEvent.keyDown(window, { key: "Delete" });
    expect(hasDrawing()).toBe(false);
  });

  it("does nothing on Delete when nothing is selected", async () => {
    const canvas = await renderView();
    await drawRectangleAndSelectTool(canvas);
    fireEvent.keyDown(window, { key: "Delete" });
    expect(hasDrawing()).toBe(true);
  });

  it("deselects on Escape and when clicking empty space", async () => {
    const canvas = await renderView();
    await drawRectangleAndSelectTool(canvas);
    click(canvas, { x: 10, y: 35 });
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.keyDown(window, { key: "Delete" });
    expect(hasDrawing()).toBe(true);
    click(canvas, { x: 10, y: 35 });
    click(canvas, { x: 400, y: 400 });
    fireEvent.keyDown(window, { key: "Delete" });
    expect(hasDrawing()).toBe(true);
  });

  it("clears the selection when another tool is chosen", async () => {
    const canvas = await renderView();
    await drawRectangleAndSelectTool(canvas);
    click(canvas, { x: 10, y: 35 });
    chooseTool("Pen");
    chooseTool("Select");
    fireEvent.keyDown(window, { key: "Delete" });
    expect(hasDrawing()).toBe(true);
  });

  it("moves a selected shape by dragging it", async () => {
    const canvas = await renderView();
    await drawRectangleAndSelectTool(canvas);
    drag(canvas, { x: 50, y: 10 }, { x: 80, y: 40 });
    const [shape] = (await storedDrawings()).drawings[0].shapes;
    expect(shape.points[0]).toEqual({ x: 40, y: 40 });
    expect(shape.points[1]).toEqual({ x: 130, y: 90 });
  });

  it("resizes a selected shape with a corner handle", async () => {
    const canvas = await renderView();
    await drawRectangleAndSelectTool(canvas);
    click(canvas, { x: 10, y: 35 });
    drag(canvas, { x: 100, y: 60 }, { x: 200, y: 110 });
    const [shape] = (await storedDrawings()).drawings[0].shapes;
    expect(shape.points[0].x).toBeCloseTo(10);
    expect(shape.points[0].y).toBeCloseTo(10);
    expect(shape.points[1].x).toBeCloseTo(200);
    expect(shape.points[1].y).toBeCloseTo(110);
  });

  it("can undo a move", async () => {
    const canvas = await renderView();
    await drawRectangleAndSelectTool(canvas);
    drag(canvas, { x: 50, y: 10 }, { x: 80, y: 40 });
    fireEvent.click(screen.getByLabelText("Undo"));
    const [shape] = (await storedDrawings()).drawings[0].shapes;
    expect(shape.points[0]).toEqual({ x: 10, y: 10 });
  });

  it("selects several shapes with a marquee", async () => {
    const canvas = await renderView();
    chooseTool("Rectangle");
    drag(canvas, { x: 10, y: 10 }, { x: 60, y: 40 });
    drag(canvas, { x: 100, y: 10 }, { x: 150, y: 40 });
    chooseTool("Select");
    drag(canvas, { x: 0, y: 200 }, { x: 300, y: 0 });
    fireEvent.keyDown(window, { key: "Delete" });
    expect(hasDrawing()).toBe(false);
  });

  it("adds to the selection with shift click", async () => {
    const canvas = await renderView();
    chooseTool("Rectangle");
    drag(canvas, { x: 10, y: 10 }, { x: 60, y: 40 });
    drag(canvas, { x: 100, y: 10 }, { x: 150, y: 40 });
    chooseTool("Select");
    click(canvas, { x: 10, y: 25 });
    click(canvas, { x: 100, y: 25 }, true);
    fireEvent.keyDown(window, { key: "Delete" });
    expect(hasDrawing()).toBe(false);
  });

  it("removes a shape from the selection with shift click", async () => {
    const canvas = await renderView();
    chooseTool("Rectangle");
    drag(canvas, { x: 10, y: 10 }, { x: 60, y: 40 });
    drag(canvas, { x: 100, y: 10 }, { x: 150, y: 40 });
    chooseTool("Select");
    drag(canvas, { x: 0, y: 200 }, { x: 300, y: 0 });
    click(canvas, { x: 100, y: 25 }, true);
    fireEvent.keyDown(window, { key: "Delete" });
    const shapes = (await storedDrawings()).drawings[0].shapes;
    expect(shapes).toHaveLength(1);
    expect(shapes[0].points[0]).toEqual({ x: 100, y: 10 });
  });

  it("selects everything with Ctrl+A", async () => {
    const canvas = await renderView();
    chooseTool("Rectangle");
    drag(canvas, { x: 10, y: 10 }, { x: 60, y: 40 });
    drag(canvas, { x: 100, y: 10 }, { x: 150, y: 40 });
    fireEvent.keyDown(window, { key: "a", ctrlKey: true });
    fireEvent.keyDown(window, { key: "Delete" });
    expect(hasDrawing()).toBe(false);
  });

  it("duplicates the selection with Ctrl+D", async () => {
    const canvas = await renderView();
    await drawRectangleAndSelectTool(canvas);
    click(canvas, { x: 10, y: 35 });
    fireEvent.keyDown(window, { key: "d", ctrlKey: true });
    const drawing = (await storedDrawings()).drawings[0];
    expect(drawing.shapes).toHaveLength(2);
    expect(drawing.shapes[1].id).not.toBe(drawing.shapes[0].id);
    expect(drawing.shapes[1].points[0]).toEqual({ x: 26, y: 26 });
    expect(drawing.counter).toBe(2);
  });

  it("recolors the selected shapes", async () => {
    const canvas = await renderView();
    await drawRectangleAndSelectTool(canvas);
    click(canvas, { x: 10, y: 35 });
    fireEvent.click(screen.getByLabelText("Color"));
    fireEvent.click(screen.getByLabelText("Color #4ade80"));
    const [shape] = (await storedDrawings()).drawings[0].shapes;
    expect(shape.color).toBe("#4ade80");
  });

  it("changes the stroke of the selected shapes", async () => {
    const canvas = await renderView();
    await drawRectangleAndSelectTool(canvas);
    click(canvas, { x: 10, y: 35 });
    fireEvent.click(screen.getByLabelText("Stroke"));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Thick" }));
    const [shape] = (await storedDrawings()).drawings[0].shapes;
    expect(shape.width).toBe(8);
  });

  it("does not recolor shapes when nothing is selected", async () => {
    const canvas = await renderView();
    await drawRectangleAndSelectTool(canvas);
    fireEvent.click(screen.getByLabelText("Color"));
    fireEvent.click(screen.getByLabelText("Color #4ade80"));
    const [shape] = (await storedDrawings()).drawings[0].shapes;
    expect(shape.color).toBe("#f5f5f5");
  });

  it("edits text by double clicking it with the select tool", async () => {
    const canvas = await renderView();
    chooseTool("Text");
    drag(canvas, { x: 40, y: 50 }, { x: 40, y: 50 });
    const editor = screen.getByLabelText("Text editor") as HTMLTextAreaElement;
    editor.value = "hello";
    fireEvent.blur(editor);
    chooseTool("Select");
    fireEvent.doubleClick(canvas, { clientX: 45, clientY: 55 });
    expect(
      (screen.getByLabelText("Text editor") as HTMLTextAreaElement).value,
    ).toBe("hello");
  });

  it("ignores a double click on empty space", async () => {
    const canvas = await renderView();
    chooseTool("Select");
    fireEvent.doubleClick(canvas, { clientX: 300, clientY: 300 });
    expect(screen.queryByLabelText("Text editor")).not.toBeInTheDocument();
  });

  it("limits drawing to the canvas bounds", async () => {
    const canvas = await renderView();
    chooseTool("Line");
    drag(canvas, { x: -50, y: 100 }, { x: 99999, y: 100 });
    const [shape] = (await storedDrawings()).drawings[0].shapes;
    expect(shape.points[0]).toEqual({ x: 0, y: 100 });
    expect(shape.points[1]).toEqual({ x: CANVAS_BOUNDS.maxX, y: 100 });
  });

  it("keeps moved shapes inside the canvas", async () => {
    const canvas = await renderView();
    chooseTool("Rectangle");
    drag(canvas, { x: 10, y: 10 }, { x: 100, y: 60 });
    chooseTool("Select");
    drag(canvas, { x: 50, y: 10 }, { x: 0, y: 0 });
    const [shape] = (await storedDrawings()).drawings[0].shapes;
    expect(shape.points[0]).toEqual({ x: 0, y: 0 });
    expect(shape.points[1]).toEqual({ x: 90, y: 50 });
  });

  it("never pans the view past the edge of the canvas", async () => {
    const width = vi
      .spyOn(Element.prototype, "clientWidth", "get")
      .mockReturnValue(800);
    const height = vi
      .spyOn(Element.prototype, "clientHeight", "get")
      .mockReturnValue(600);
    const canvas = await renderView();
    fireEvent.wheel(canvas, { deltaX: -5000, deltaY: -5000 });
    drag(canvas, { x: 100, y: 100 }, { x: 120, y: 120 });
    const [shape] = (await storedDrawings()).drawings[0].shapes;
    expect(shape.points[0]).toEqual({ x: 100, y: 100 });
    width.mockRestore();
    height.mockRestore();
  });

  it("draws with a custom color", async () => {
    const canvas = await renderView();
    pickCustomColor("#336699");
    drag(canvas, { x: 10, y: 10 }, { x: 80, y: 60 });
    const [shape] = (await storedDrawings()).drawings[0].shapes;
    expect(shape.color).toBe("#336699");
  });

  it("keeps a picked custom color in the palette", async () => {
    await renderView();
    pickCustomColor("#336699");
    fireEvent.click(screen.getByLabelText("Color"));
    expect(screen.getByLabelText("Color #336699")).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });

  it("remembers custom colors after a reload", async () => {
    const { unmount } = render(<DrawView />);
    await screen.findByLabelText("Drawing canvas");
    pickCustomColor("#336699");
    unmount();
    await renderView();
    fireEvent.click(screen.getByLabelText("Color"));
    expect(screen.getByLabelText("Color #336699")).toBeInTheDocument();
  });

  it("does not store a preset color as a custom one", async () => {
    await renderView();
    pickCustomColor("#f87171");
    expect(localStorage.getItem("duhlupa-draw-colors")).toBe("[]");
  });

  it("recolors the selection with a custom color", async () => {
    const canvas = await renderView();
    chooseTool("Rectangle");
    drag(canvas, { x: 10, y: 10 }, { x: 100, y: 60 });
    chooseTool("Select");
    click(canvas, { x: 10, y: 35 });
    pickCustomColor("#336699");
    const [shape] = (await storedDrawings()).drawings[0].shapes;
    expect(shape.color).toBe("#336699");
  });

  it("switches tools with the mode buttons", async () => {
    const canvas = await renderView();
    chooseTool("Rectangle");
    drag(canvas, { x: 10, y: 10 }, { x: 100, y: 60 });
    chooseTool("Eraser");
    expect(screen.getByLabelText("Tools")).toHaveAttribute("data-active", "true");
    expect(screen.getByLabelText("Shapes")).toHaveAttribute("data-active", "false");
    drag(canvas, { x: 10, y: 35 }, { x: 12, y: 36 });
    expect(hasDrawing()).toBe(false);
  });

  it("moves the highlight between the tools and shapes buttons", async () => {
    await renderView();
    chooseTool("Hand");
    expect(screen.getByLabelText("Tools")).toHaveAttribute("data-active", "true");
    chooseTool("Rectangle");
    expect(screen.getByLabelText("Tools")).toHaveAttribute("data-active", "false");
    expect(screen.getByLabelText("Shapes")).toHaveAttribute("data-active", "true");
  });

  it("selects the mode tools with their letter shortcuts", async () => {
    await renderView();
    fireEvent.keyDown(window, { key: "e" });
    expect(screen.getByLabelText("Tools")).toHaveAttribute("data-active", "true");
    fireEvent.keyDown(window, { key: "v" });
    fireEvent.click(screen.getByLabelText("Tools"));
    expect(
      screen.getByRole("menuitemradio", { name: /^Select/ }),
    ).toHaveAttribute("aria-checked", "true");
  });

  it("remembers the last shape tool after using a mode tool", async () => {
    await renderView();
    chooseTool("Rectangle");
    chooseTool("Hand");
    expect(screen.getByLabelText("Shapes")).toHaveAttribute("data-active", "false");
    fireEvent.keyDown(window, { key: "r" });
    expect(screen.getByLabelText("Shapes")).toHaveAttribute("data-active", "true");
  });

  function rightClick(canvas: HTMLElement) {
    fireEvent.pointerDown(canvas, {
      pointerId: 1,
      pointerType: "mouse",
      button: 2,
      clientX: 50,
      clientY: 50,
    });
    fireEvent.pointerUp(canvas, { pointerId: 1, pointerType: "mouse" });
  }

  it("switches to the select tool on right click", async () => {
    const canvas = await renderView();
    chooseTool("Rectangle");
    rightClick(canvas);
    expect(screen.getByLabelText("Tools")).toHaveAttribute("data-active", "true");
    expect(screen.getByLabelText("Shapes")).toHaveAttribute(
      "data-active",
      "false",
    );
  });

  it("switches back to select from the eraser with a right click", async () => {
    const canvas = await renderView();
    chooseTool("Eraser");
    rightClick(canvas);
    fireEvent.click(screen.getByLabelText("Tools"));
    expect(
      screen.getByRole("menuitemradio", { name: /^Select/ }),
    ).toHaveAttribute("aria-checked", "true");
  });

  it("does not draw anything with a right click", async () => {
    const canvas = await renderView();
    rightClick(canvas);
    expect(hasDrawing()).toBe(false);
  });

  it("keeps working normally after a right click switched to select", async () => {
    const canvas = await renderView();
    chooseTool("Rectangle");
    drag(canvas, { x: 10, y: 10 }, { x: 100, y: 60 });
    rightClick(canvas);
    click(canvas, { x: 10, y: 35 });
    fireEvent.keyDown(window, { key: "Delete" });
    expect(hasDrawing()).toBe(false);
  });

  it("ignores a right click while another gesture is in progress", async () => {
    const canvas = await renderView();
    chooseTool("Rectangle");
    fireEvent.pointerDown(canvas, {
      pointerId: 1,
      pointerType: "mouse",
      button: 0,
      clientX: 10,
      clientY: 10,
    });
    fireEvent.pointerDown(canvas, {
      pointerId: 2,
      pointerType: "mouse",
      button: 2,
      clientX: 50,
      clientY: 50,
    });
    expect(screen.getByLabelText("Shapes")).toHaveAttribute(
      "data-active",
      "true",
    );
    fireEvent.pointerUp(canvas, { pointerId: 1, pointerType: "mouse" });
  });

  function touchTap(canvas: HTMLElement, point: Point, pointerId = 7) {
    fireEvent.pointerDown(canvas, {
      pointerId,
      pointerType: "touch",
      clientX: point.x,
      clientY: point.y,
    });
    fireEvent.pointerUp(canvas, { pointerId, pointerType: "touch" });
  }

  it("erases with a finger from further away than with a mouse", async () => {
    const canvas = await renderView();
    chooseTool("Line");
    drag(canvas, { x: 0, y: 50 }, { x: 100, y: 50 });
    chooseTool("Eraser");
    drag(canvas, { x: 50, y: 64 }, { x: 51, y: 64 });
    expect(hasDrawing()).toBe(true);
    touchTap(canvas, { x: 50, y: 64 });
    await waitFor(async () => {
      expect((await storedDrawings()).drawings[0].shapes).toHaveLength(0);
    });
  });

  it("selects with a finger from further away than with a mouse", async () => {
    const canvas = await renderView();
    chooseTool("Rectangle");
    drag(canvas, { x: 10, y: 10 }, { x: 100, y: 60 });
    chooseTool("Select");
    click(canvas, { x: 112, y: 35 });
    fireEvent.keyDown(window, { key: "Delete" });
    expect(hasDrawing()).toBe(true);
    touchTap(canvas, { x: 112, y: 35 });
    fireEvent.keyDown(window, { key: "Delete" });
    expect(hasDrawing()).toBe(false);
  });

  it("shows touch selection actions only while something is selected", async () => {
    const canvas = await renderView();
    expect(
      screen.queryByRole("toolbar", { name: "Selection actions" }),
    ).not.toBeInTheDocument();
    chooseTool("Rectangle");
    drag(canvas, { x: 10, y: 10 }, { x: 100, y: 60 });
    chooseTool("Select");
    expect(
      screen.queryByRole("toolbar", { name: "Selection actions" }),
    ).not.toBeInTheDocument();
    click(canvas, { x: 10, y: 35 });
    expect(
      screen.getByRole("toolbar", { name: "Selection actions" }),
    ).toBeInTheDocument();
  });

  it("deletes the selection with the touch action button", async () => {
    const canvas = await renderView();
    chooseTool("Rectangle");
    drag(canvas, { x: 10, y: 10 }, { x: 100, y: 60 });
    chooseTool("Select");
    click(canvas, { x: 10, y: 35 });
    fireEvent.click(screen.getByLabelText("Delete selection"));
    expect(hasDrawing()).toBe(false);
    expect(
      screen.queryByRole("toolbar", { name: "Selection actions" }),
    ).not.toBeInTheDocument();
  });

  it("duplicates the selection with the touch action button", async () => {
    const canvas = await renderView();
    chooseTool("Rectangle");
    drag(canvas, { x: 10, y: 10 }, { x: 100, y: 60 });
    chooseTool("Select");
    click(canvas, { x: 10, y: 35 });
    fireEvent.click(screen.getByLabelText("Duplicate selection"));
    const shapes = (await storedDrawings()).drawings[0].shapes;
    expect(shapes).toHaveLength(2);
    expect(shapes[1].points[0]).toEqual({ x: 26, y: 26 });
  });

  function touchDown(canvas: HTMLElement, point: Point, pointerId = 7) {
    fireEvent.pointerDown(canvas, {
      pointerId,
      pointerType: "touch",
      clientX: point.x,
      clientY: point.y,
    });
  }

  function touchMove(canvas: HTMLElement, point: Point, pointerId = 7) {
    fireEvent.pointerMove(canvas, {
      pointerId,
      pointerType: "touch",
      clientX: point.x,
      clientY: point.y,
    });
  }

  function touchUp(canvas: HTMLElement, pointerId = 7) {
    fireEvent.pointerUp(canvas, { pointerId, pointerType: "touch" });
  }

  function wait(ms: number) {
    return act(async () => {
      await new Promise((resolve) => setTimeout(resolve, ms));
    });
  }

  function toolsActive() {
    return screen.getByLabelText("Tools").getAttribute("data-active") === "true";
  }

  async function renderWithRectangleSelected() {
    const canvas = await renderView();
    chooseTool("Rectangle");
    drag(canvas, { x: 10, y: 10 }, { x: 100, y: 60 });
    chooseTool("Select");
    return canvas;
  }

  it("pans with one finger dragging empty space in the select tool", async () => {
    const canvas = await renderView();
    chooseTool("Rectangle");
    drag(canvas, { x: 300, y: 300 }, { x: 400, y: 350 });
    chooseTool("Select");
    touchTap(canvas, { x: 100, y: 325 });
    expect(
      screen.queryByRole("toolbar", { name: "Selection actions" }),
    ).not.toBeInTheDocument();
    touchDown(canvas, { x: 400, y: 500 });
    touchMove(canvas, { x: 200, y: 500 });
    touchUp(canvas);
    touchTap(canvas, { x: 100, y: 325 });
    expect(
      screen.getByRole("toolbar", { name: "Selection actions" }),
    ).toBeInTheDocument();
  });

  it("does not select anything when a finger only pans", async () => {
    const canvas = await renderWithRectangleSelected();
    touchDown(canvas, { x: 200, y: 200 });
    touchMove(canvas, { x: 5, y: 5 });
    touchUp(canvas);
    expect(
      screen.queryByRole("toolbar", { name: "Selection actions" }),
    ).not.toBeInTheDocument();
  });

  it("selects an area after a long press followed by a drag", async () => {
    const canvas = await renderWithRectangleSelected();
    touchDown(canvas, { x: 200, y: 200 });
    await wait(500);
    touchMove(canvas, { x: 5, y: 5 });
    touchUp(canvas);
    expect(
      screen.getByRole("toolbar", { name: "Selection actions" }),
    ).toBeInTheDocument();
  });

  it("cancels the long press when the finger moves first", async () => {
    const canvas = await renderWithRectangleSelected();
    touchDown(canvas, { x: 200, y: 200 });
    touchMove(canvas, { x: 150, y: 200 });
    await wait(500);
    touchMove(canvas, { x: 5, y: 5 });
    touchUp(canvas);
    expect(
      screen.queryByRole("toolbar", { name: "Selection actions" }),
    ).not.toBeInTheDocument();
  });

  it("tolerates a small finger wobble during a long press", async () => {
    const canvas = await renderWithRectangleSelected();
    touchDown(canvas, { x: 200, y: 200 });
    touchMove(canvas, { x: 204, y: 203 });
    await wait(500);
    touchMove(canvas, { x: 5, y: 5 });
    touchUp(canvas);
    expect(
      screen.getByRole("toolbar", { name: "Selection actions" }),
    ).toBeInTheDocument();
  });

  it("still moves a shape with one finger in the select tool", async () => {
    const canvas = await renderWithRectangleSelected();
    touchDown(canvas, { x: 10, y: 35 });
    touchMove(canvas, { x: 60, y: 35 });
    touchUp(canvas);
    await waitFor(async () => {
      const [shape] = (await storedDrawings()).drawings[0].shapes;
      expect(shape.points[0].x).toBe(60);
    });
  });

  it("keeps drawing with one finger in a drawing tool", async () => {
    const canvas = await renderView();
    chooseTool("Line");
    touchDown(canvas, { x: 10, y: 10 });
    touchMove(canvas, { x: 100, y: 60 });
    touchUp(canvas);
    expect(hasDrawing()).toBe(true);
    expect(toolsActive()).toBe(false);
  });

  it("switches to the select tool on a quick double tap", async () => {
    const canvas = await renderView();
    chooseTool("Pen");
    touchTap(canvas, { x: 100, y: 100 });
    touchTap(canvas, { x: 104, y: 102 });
    expect(toolsActive()).toBe(true);
    await wait(400);
    expect(hasDrawing()).toBe(false);
  });

  it("switches to the select tool after drawing then double tapping", async () => {
    const canvas = await renderView();
    chooseTool("Rectangle");
    touchDown(canvas, { x: 10, y: 10 });
    touchMove(canvas, { x: 100, y: 60 });
    touchUp(canvas);
    touchTap(canvas, { x: 200, y: 200 });
    touchTap(canvas, { x: 200, y: 200 });
    expect(toolsActive()).toBe(true);
    expect(hasDrawing()).toBe(true);
  });

  it("draws a dot on a single tap with the pen after a short delay", async () => {
    const canvas = await renderView();
    chooseTool("Pen");
    touchTap(canvas, { x: 100, y: 100 });
    expect(toolsActive()).toBe(false);
    await waitFor(async () => {
      expect((await storedDrawings()).drawings[0].shapes).toHaveLength(1);
    });
  });

  it("does not treat two distant taps as a double tap", async () => {
    const canvas = await renderView();
    chooseTool("Pen");
    touchTap(canvas, { x: 100, y: 100 });
    touchTap(canvas, { x: 300, y: 300 });
    expect(toolsActive()).toBe(false);
    await waitFor(async () => {
      expect((await storedDrawings()).drawings[0].shapes).toHaveLength(2);
    });
  });

  it("does not treat slow taps as a double tap", async () => {
    const canvas = await renderView();
    chooseTool("Pen");
    touchTap(canvas, { x: 100, y: 100 });
    await wait(400);
    touchTap(canvas, { x: 100, y: 100 });
    expect(toolsActive()).toBe(false);
  });

  it("does not switch tools when a mouse double clicks", async () => {
    const canvas = await renderView();
    chooseTool("Pen");
    click(canvas, { x: 100, y: 100 });
    click(canvas, { x: 100, y: 100 });
    expect(toolsActive()).toBe(false);
  });

  it("does not switch tools for a pinch right after a tap", async () => {
    const canvas = await renderView();
    chooseTool("Pen");
    touchTap(canvas, { x: 100, y: 100 });
    touchDown(canvas, { x: 300, y: 300 }, 8);
    touchDown(canvas, { x: 350, y: 300 }, 9);
    touchUp(canvas, 8);
    touchUp(canvas, 9);
    expect(toolsActive()).toBe(false);
  });

  it("zooms by pinching with two fingers", async () => {
    const canvas = await renderView();
    fireEvent.pointerDown(canvas, {
      pointerId: 1,
      pointerType: "touch",
      clientX: 100,
      clientY: 100,
    });
    fireEvent.pointerDown(canvas, {
      pointerId: 2,
      pointerType: "touch",
      clientX: 200,
      clientY: 100,
    });
    fireEvent.pointerMove(canvas, {
      pointerId: 1,
      pointerType: "touch",
      clientX: 50,
      clientY: 100,
    });
    fireEvent.pointerMove(canvas, {
      pointerId: 2,
      pointerType: "touch",
      clientX: 250,
      clientY: 100,
    });
    fireEvent.pointerUp(canvas, { pointerId: 1, pointerType: "touch" });
    fireEvent.pointerUp(canvas, { pointerId: 2, pointerType: "touch" });
    expect(screen.getByLabelText("Reset zoom")).toHaveTextContent("200%");
  });

  it("zooms out by pinching the fingers together", async () => {
    const canvas = await renderView();
    fireEvent.pointerDown(canvas, {
      pointerId: 1,
      pointerType: "touch",
      clientX: 50,
      clientY: 100,
    });
    fireEvent.pointerDown(canvas, {
      pointerId: 2,
      pointerType: "touch",
      clientX: 250,
      clientY: 100,
    });
    fireEvent.pointerMove(canvas, {
      pointerId: 1,
      pointerType: "touch",
      clientX: 100,
      clientY: 100,
    });
    fireEvent.pointerMove(canvas, {
      pointerId: 2,
      pointerType: "touch",
      clientX: 200,
      clientY: 100,
    });
    expect(screen.getByLabelText("Reset zoom")).toHaveTextContent("50%");
  });

  it("drops a stroke that was started when the second finger lands", async () => {
    const canvas = await renderView();
    fireEvent.pointerDown(canvas, {
      pointerId: 1,
      pointerType: "touch",
      clientX: 100,
      clientY: 100,
    });
    fireEvent.pointerMove(canvas, {
      pointerId: 1,
      pointerType: "touch",
      clientX: 120,
      clientY: 110,
    });
    fireEvent.pointerDown(canvas, {
      pointerId: 2,
      pointerType: "touch",
      clientX: 200,
      clientY: 100,
    });
    fireEvent.pointerUp(canvas, { pointerId: 1, pointerType: "touch" });
    fireEvent.pointerUp(canvas, { pointerId: 2, pointerType: "touch" });
    expect(hasDrawing()).toBe(false);
  });

  it("draws normally again after a pinch ended", async () => {
    const canvas = await renderView();
    fireEvent.pointerDown(canvas, {
      pointerId: 1,
      pointerType: "touch",
      clientX: 100,
      clientY: 100,
    });
    fireEvent.pointerDown(canvas, {
      pointerId: 2,
      pointerType: "touch",
      clientX: 200,
      clientY: 100,
    });
    fireEvent.pointerUp(canvas, { pointerId: 1, pointerType: "touch" });
    fireEvent.pointerUp(canvas, { pointerId: 2, pointerType: "touch" });
    drag(canvas, { x: 10, y: 10 }, { x: 60, y: 40 });
    expect(hasDrawing()).toBe(true);
  });

  it("keeps the text editor at a size that stops iOS from zooming the page", async () => {
    const canvas = await renderView();
    for (let step = 0; step < 5; step += 1) {
      fireEvent.click(screen.getByLabelText("Zoom out"));
    }
    chooseTool("Text");
    drag(canvas, { x: 40, y: 50 }, { x: 40, y: 50 });
    const editor = screen.getByLabelText("Text editor") as HTMLTextAreaElement;
    expect(parseFloat(editor.style.fontSize)).toBeGreaterThanOrEqual(16);
  });

  it("blocks the long press callout and browser gestures on the canvas", async () => {
    const canvas = await renderView();
    expect(canvas).toHaveClass("touch-none", "select-none");
    expect(canvas).toHaveClass("[-webkit-touch-callout:none]");
  });

  it("reloads the drawings when the data was changed elsewhere", async () => {
    await renderView();
    expect(screen.queryByText("Restored")).not.toBeInTheDocument();
    await saveDrawingState({
      drawings: [{ id: 1, name: "Restored", shapes: [], counter: 0 }],
      activeId: 1,
      counter: 1,
    });
    await act(async () => {
      window.dispatchEvent(new Event("duhlupa-data-changed"));
    });
    expect(await screen.findByText("Restored")).toBeInTheDocument();
  });

  it("reloads the custom colors when the data was changed elsewhere", async () => {
    await renderView();
    fireEvent.click(screen.getByLabelText("Color"));
    expect(screen.queryByLabelText("Color #336699")).not.toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    localStorage.setItem("duhlupa-draw-colors", JSON.stringify(["#336699"]));
    await act(async () => {
      window.dispatchEvent(new Event("duhlupa-data-changed"));
    });
    fireEvent.click(screen.getByLabelText("Color"));
    expect(await screen.findByLabelText("Color #336699")).toBeInTheDocument();
  });

  it("drops the custom colors when all data was cleared", async () => {
    localStorage.setItem("duhlupa-draw-colors", JSON.stringify(["#336699"]));
    await renderView();
    fireEvent.click(screen.getByLabelText("Color"));
    expect(screen.getByLabelText("Color #336699")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    await act(async () => {
      await clearAllData();
      window.dispatchEvent(new Event("duhlupa-data-changed"));
    });
    fireEvent.click(screen.getByLabelText("Color"));
    await waitFor(() =>
      expect(screen.queryByLabelText("Color #336699")).not.toBeInTheDocument(),
    );
  });

  it("shows an empty canvas after all data was cleared", async () => {
    const canvas = await renderView();
    drag(canvas, { x: 10, y: 10 }, { x: 60, y: 40 });
    expect(hasDrawing()).toBe(true);
    await act(async () => {
      await clearAllData();
      window.dispatchEvent(new Event("duhlupa-data-changed"));
    });
    await screen.findByText("Drawing 1");
    expect(hasDrawing()).toBe(false);
  });

  it("pans with two fingers instead of drawing", async () => {
    const canvas = await renderView();
    fireEvent.pointerDown(canvas, {
      pointerId: 1,
      pointerType: "touch",
      clientX: 100,
      clientY: 100,
    });
    fireEvent.pointerDown(canvas, {
      pointerId: 2,
      pointerType: "touch",
      clientX: 120,
      clientY: 100,
    });
    fireEvent.pointerMove(canvas, {
      pointerId: 1,
      pointerType: "touch",
      clientX: 80,
      clientY: 90,
    });
    fireEvent.pointerMove(canvas, {
      pointerId: 2,
      pointerType: "touch",
      clientX: 100,
      clientY: 90,
    });
    fireEvent.pointerUp(canvas, { pointerId: 1, pointerType: "touch" });
    fireEvent.pointerUp(canvas, { pointerId: 2, pointerType: "touch" });
    expect(hasDrawing()).toBe(false);
  });
});
