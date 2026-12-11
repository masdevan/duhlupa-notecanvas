import type { ComponentType } from "react";
import IconArrow from "../icons/arrow";
import IconCircle from "../icons/circle";
import IconDiamond from "../icons/diamond";
import IconEllipse from "../icons/ellipse";
import IconEraser from "../icons/eraser";
import IconHand from "../icons/hand";
import IconLine from "../icons/line";
import IconPen from "../icons/pen";
import IconRectangle from "../icons/rectangle";
import IconSelect from "../icons/select";
import IconText from "../icons/text";
import IconTriangle from "../icons/triangle";
import type { DrawingTool } from "../../lib/types";

type DrawToolGroup = "mode" | "shape";

type DrawToolEntry = {
  tool: DrawingTool;
  label: string;
  shortcut: string;
  group: DrawToolGroup;
  icon: ComponentType<{ size?: number }>;
};

export const DRAW_TOOLS: DrawToolEntry[] = [
  { tool: "select", label: "Select", shortcut: "v", group: "mode", icon: IconSelect },
  { tool: "hand", label: "Hand", shortcut: "h", group: "mode", icon: IconHand },
  { tool: "eraser", label: "Eraser", shortcut: "e", group: "mode", icon: IconEraser },
  { tool: "pen", label: "Pen", shortcut: "p", group: "shape", icon: IconPen },
  { tool: "line", label: "Line", shortcut: "l", group: "shape", icon: IconLine },
  { tool: "arrow", label: "Arrow", shortcut: "a", group: "shape", icon: IconArrow },
  { tool: "rectangle", label: "Rectangle", shortcut: "r", group: "shape", icon: IconRectangle },
  { tool: "diamond", label: "Diamond", shortcut: "d", group: "shape", icon: IconDiamond },
  { tool: "ellipse", label: "Ellipse", shortcut: "o", group: "shape", icon: IconEllipse },
  { tool: "circle", label: "Circle", shortcut: "c", group: "shape", icon: IconCircle },
  { tool: "triangle", label: "Triangle", shortcut: "g", group: "shape", icon: IconTriangle },
  { tool: "text", label: "Text", shortcut: "t", group: "shape", icon: IconText },
];

export const MODE_TOOLS = DRAW_TOOLS.filter((entry) => entry.group === "mode");

export const SHAPE_TOOLS = DRAW_TOOLS.filter((entry) => entry.group === "shape");

export function isModeTool(tool: DrawingTool): boolean {
  return MODE_TOOLS.some((entry) => entry.tool === tool);
}

export function isShapeTool(tool: DrawingTool): boolean {
  return SHAPE_TOOLS.some((entry) => entry.tool === tool);
}

export function findToolByShortcut(key: string): DrawToolEntry | undefined {
  return DRAW_TOOLS.find((entry) => entry.shortcut === key.toLowerCase());
}
