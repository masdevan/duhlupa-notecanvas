import { describe, expect, it } from "vitest";
import {
  DRAW_TOOLS,
  MODE_TOOLS,
  SHAPE_TOOLS,
  findToolByShortcut,
  isModeTool,
  isShapeTool,
} from "../../../components/draw/draw-tools";

describe("draw tools", () => {
  it("gives every tool a unique single letter shortcut", () => {
    const shortcuts = DRAW_TOOLS.map((entry) => entry.shortcut);
    expect(new Set(shortcuts).size).toBe(shortcuts.length);
    expect(shortcuts.every((shortcut) => shortcut.length === 1)).toBe(true);
  });

  it("finds a tool by its shortcut regardless of case", () => {
    expect(findToolByShortcut("r")?.tool).toBe("rectangle");
    expect(findToolByShortcut("R")?.tool).toBe("rectangle");
    expect(findToolByShortcut("t")?.tool).toBe("text");
    expect(findToolByShortcut("c")?.tool).toBe("circle");
    expect(findToolByShortcut("v")?.tool).toBe("select");
  });

  it("keeps select, hand and eraser in their own group", () => {
    expect(MODE_TOOLS.map((entry) => entry.tool)).toEqual([
      "select",
      "hand",
      "eraser",
    ]);
  });

  it("puts every drawing tool in the shape group", () => {
    expect(SHAPE_TOOLS.map((entry) => entry.tool)).toEqual([
      "pen",
      "line",
      "arrow",
      "rectangle",
      "diamond",
      "ellipse",
      "circle",
      "triangle",
      "text",
    ]);
    expect(MODE_TOOLS.length + SHAPE_TOOLS.length).toBe(DRAW_TOOLS.length);
  });

  it("recognizes the mode tools", () => {
    expect(isModeTool("select")).toBe(true);
    expect(isModeTool("hand")).toBe(true);
    expect(isModeTool("eraser")).toBe(true);
    expect(isModeTool("pen")).toBe(false);
    expect(isModeTool("text")).toBe(false);
  });

  it("tells shape tools apart from mode tools", () => {
    expect(isShapeTool("pen")).toBe(true);
    expect(isShapeTool("text")).toBe(true);
    expect(isShapeTool("select")).toBe(false);
    expect(isShapeTool("hand")).toBe(false);
    expect(isShapeTool("eraser")).toBe(false);
  });

  it("returns nothing for an unknown shortcut", () => {
    expect(findToolByShortcut("9")).toBeUndefined();
  });
});
