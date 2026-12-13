import type { ComponentType } from "react";
import IconDraw from "../icons/draw";
import IconImage from "../icons/image";
import IconKanban from "../icons/kanban";
import IconMic from "../icons/mic";
import IconScreen from "../icons/screen";
import IconTable from "../icons/table";
import IconWrite from "../icons/write";

export type ToolId =
  | "kanban"
  | "write"
  | "table"
  | "draw"
  | "record"
  | "screen"
  | "gallery";

export type Tool = {
  id: ToolId;
  name: string;
  href: string;
  headline: string;
  text: string;
  highlights?: readonly string[];
  icon: ComponentType<{ size?: number; className?: string }>;
};

export const TOOLS: readonly Tool[] = [
  {
    id: "kanban",
    name: "Kanban",
    href: "/kanban",
    headline: "Boards that keep you moving",
    text: "Lists, cards, colors, due dates and checklists. Drag cards and lists across the board, search it, finish it",
    highlights: [
      "Drag and drop",
      "Custom card colors",
      "Due dates",
      "Checklists",
      "Search",
      "Unlimited boards",
    ],
    icon: IconKanban,
  },
  {
    id: "write",
    name: "Write",
    href: "/",
    headline: "Tabbed notes",
    text: "Open as many notes as you like, titles come from the first line",
    highlights: [
      "Unlimited tabs",
      "Auto titles",
      "Word wrap control",
      "Autosave",
    ],
    icon: IconWrite,
  },
  {
    id: "table",
    name: "Table",
    href: "/table",
    headline: "Spreadsheet-like tables",
    text: "Resize columns, add rows, import and export XLSX",
    highlights: [
      "XLSX import",
      "XLSX export",
      "Resizable columns",
      "Row and column delete",
    ],
    icon: IconTable,
  },
  {
    id: "draw",
    name: "Draw",
    href: "/draw",
    headline: "An endless canvas",
    text: "Pen, shapes, arrows and text on a canvas that never runs out",
    highlights: [
      "Pen",
      "Shapes",
      "Arrows",
      "Text",
      "Touch friendly",
    ],
    icon: IconDraw,
  },
  {
    id: "record",
    name: "Record",
    href: "/record",
    headline: "Voice memos in folders",
    text: "Record, replay and export your audio, neatly sorted",
    highlights: [
      "Folders",
      "Replay",
      "Export audio",
    ],
    icon: IconMic,
  },
  {
    id: "screen",
    name: "Screen",
    href: "/screen",
    headline: "Screen recorder with a face",
    text: "Screen, camera bubble and mic in one clip, with a countdown, a timer and your own logo",
    highlights: [
      "Camera bubble",
      "Mic audio",
      "Countdown",
      "Timer styles",
      "Your own logo",
      "Live preview",
    ],
    icon: IconScreen,
  },
  {
    id: "gallery",
    name: "Gallery",
    href: "/gallery",
    headline: "Images, organized",
    text: "Drop in or paste pictures and keep them in folders",
    highlights: [
      "Drop or paste",
      "Folders",
      "Zoom and pan",
      "Loads on demand",
    ],
    icon: IconImage,
  },
];

export type ToolShot = {
  src: string;
  width: number;
  height: number;
  alt: string;
};

export const TOOL_SHOTS: Record<ToolId, ToolShot> = {
  kanban: { src: "/landing/kanban.png", width: 900, height: 470, alt: "A kanban board with five lists and colored cards" },
  write: { src: "/landing/write.png", width: 900, height: 400, alt: "Notes in tabs with a launch checklist" },
  table: { src: "/landing/table.png", width: 900, height: 600, alt: "A budget spreadsheet with totals" },
  draw: { src: "/landing/draw.png", width: 900, height: 600, alt: "A flow diagram drawn on the canvas" },
  record: { src: "/landing/record.png", width: 900, height: 460, alt: "A folder of voice recordings" },
  screen: { src: "/landing/screen.png", width: 900, height: 470, alt: "The screen recorder with a camera bubble" },
  gallery: { src: "/landing/gallery.png", width: 900, height: 470, alt: "A gallery folder full of pictures" },
};
