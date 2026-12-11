import type { DrawingBounds, DrawingShape } from "./types";

export const TEXT_FONT_FAMILY =
  "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

export const TEXT_LINE_HEIGHT = 1.25;
const ESTIMATED_CHAR_WIDTH = 0.6;
const BASE_FONT_SIZE = 12;
const FONT_SIZE_PER_STROKE = 4;

let measureContext: CanvasRenderingContext2D | null | undefined;

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (measureContext === undefined) {
    measureContext =
      typeof document === "undefined"
        ? null
        : document.createElement("canvas").getContext("2d");
  }
  return measureContext;
}

function measureLine(line: string, fontSize: number): number {
  const context = getMeasureContext();
  if (!context) {
    return line.length * fontSize * ESTIMATED_CHAR_WIDTH;
  }
  context.font = `${fontSize}px ${TEXT_FONT_FAMILY}`;
  return context.measureText(line).width;
}

export function getTextFontSize(strokeWidth: number): number {
  return BASE_FONT_SIZE + strokeWidth * FONT_SIZE_PER_STROKE;
}

export function getShapeFontSize(shape: DrawingShape): number {
  return shape.fontSize ?? getTextFontSize(shape.width);
}

export function getTextLineHeight(fontSize: number): number {
  return fontSize * TEXT_LINE_HEIGHT;
}

export function getTextLines(text: string): string[] {
  return text.split("\n");
}

export function getTextBox(shape: DrawingShape): DrawingBounds {
  const fontSize = getShapeFontSize(shape);
  const lines = getTextLines(shape.text ?? "");
  const widest = Math.max(
    fontSize * ESTIMATED_CHAR_WIDTH,
    ...lines.map((line) => measureLine(line, fontSize)),
  );
  const [anchor] = shape.points;
  return {
    minX: anchor.x,
    minY: anchor.y,
    maxX: anchor.x + widest,
    maxY: anchor.y + lines.length * getTextLineHeight(fontSize),
  };
}
