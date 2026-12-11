import { describe, expect, it } from "vitest";
import {
  getShapeFontSize,
  getTextBox,
  getTextFontSize,
  getTextLineHeight,
  getTextLines,
} from "../../lib/drawing-text";
import type { DrawingShape } from "../../lib/types";

function textShape(text: string, width = 4): DrawingShape {
  return {
    id: 1,
    kind: "text",
    color: "#fff",
    width,
    points: [{ x: 10, y: 20 }],
    text,
  };
}

describe("drawing text", () => {
  it("grows the font size with the stroke width", () => {
    expect(getTextFontSize(2)).toBeLessThan(getTextFontSize(4));
    expect(getTextFontSize(4)).toBeLessThan(getTextFontSize(8));
  });

  it("prefers an explicit font size over the stroke derived one", () => {
    expect(getShapeFontSize(textShape("a"))).toBe(getTextFontSize(4));
    expect(getShapeFontSize({ ...textShape("a"), fontSize: 99 })).toBe(99);
  });

  it("splits text into lines", () => {
    expect(getTextLines("a\nb\n")).toEqual(["a", "b", ""]);
  });

  it("measures a box that starts at the anchor", () => {
    const box = getTextBox(textShape("hello"));
    expect(box.minX).toBe(10);
    expect(box.minY).toBe(20);
    expect(box.maxX).toBeGreaterThan(10);
  });

  it("makes the box taller for every extra line", () => {
    const fontSize = getTextFontSize(4);
    const one = getTextBox(textShape("a"));
    const three = getTextBox(textShape("a\nb\nc"));
    expect(one.maxY - one.minY).toBeCloseTo(getTextLineHeight(fontSize));
    expect(three.maxY - three.minY).toBeCloseTo(getTextLineHeight(fontSize) * 3);
  });

  it("makes the box wider for longer lines", () => {
    const short = getTextBox(textShape("ab"));
    const long = getTextBox(textShape("abcdefghij"));
    expect(long.maxX).toBeGreaterThan(short.maxX);
  });

  it("keeps a minimum width for empty text", () => {
    const box = getTextBox(textShape(""));
    expect(box.maxX).toBeGreaterThan(box.minX);
  });
});
