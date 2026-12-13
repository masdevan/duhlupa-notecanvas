import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import IconCalendar from "../../components/icons/calendar";
import IconCheck from "../../components/icons/check";
import IconChevronDown from "../../components/icons/chevron-down";
import IconClose from "../../components/icons/close";
import IconArrow from "../../components/icons/arrow";
import IconArrowLeft from "../../components/icons/arrow-left";
import IconCopy from "../../components/icons/copy";
import IconCircle from "../../components/icons/circle";
import IconDiamond from "../../components/icons/diamond";
import IconDownload from "../../components/icons/download";
import IconDraw from "../../components/icons/draw";
import IconEllipse from "../../components/icons/ellipse";
import IconFolder from "../../components/icons/folder";
import IconEraser from "../../components/icons/eraser";
import IconExclamationCircle from "../../components/icons/exclamation-circle";
import IconHand from "../../components/icons/hand";
import IconImage from "../../components/icons/image";
import IconKanban from "../../components/icons/kanban";
import IconKeyboard from "../../components/icons/keyboard";
import IconLine from "../../components/icons/line";
import IconCamera from "../../components/icons/camera";
import IconMic from "../../components/icons/mic";
import IconScreen from "../../components/icons/screen";
import IconTimer from "../../components/icons/timer";
import IconMore from "../../components/icons/more";
import IconPause from "../../components/icons/pause";
import IconPlay from "../../components/icons/play";
import IconPen from "../../components/icons/pen";
import IconPlus from "../../components/icons/plus";
import IconRectangle from "../../components/icons/rectangle";
import IconRedo from "../../components/icons/redo";
import IconSelect from "../../components/icons/select";
import IconSettings from "../../components/icons/settings";
import IconTable from "../../components/icons/table";
import IconTrash from "../../components/icons/trash";
import IconStop from "../../components/icons/stop";
import IconText from "../../components/icons/text";
import IconTriangle from "../../components/icons/triangle";
import IconUndo from "../../components/icons/undo";
import IconWrite from "../../components/icons/write";

const icons = [
  ["arrow", IconArrow],
  ["arrow-left", IconArrowLeft],
  ["calendar", IconCalendar],
  ["check", IconCheck],
  ["chevron-down", IconChevronDown],
  ["circle", IconCircle],
  ["close", IconClose],
  ["copy", IconCopy],
  ["diamond", IconDiamond],
  ["download", IconDownload],
  ["draw", IconDraw],
  ["ellipse", IconEllipse],
  ["eraser", IconEraser],
  ["folder", IconFolder],
  ["exclamation-circle", IconExclamationCircle],
  ["hand", IconHand],
  ["image", IconImage],
  ["kanban", IconKanban],
  ["keyboard", IconKeyboard],
  ["line", IconLine],
  ["mic", IconMic],
  ["camera", IconCamera],
  ["screen", IconScreen],
  ["timer", IconTimer],
  ["more", IconMore],
  ["pause", IconPause],
  ["play", IconPlay],
  ["pen", IconPen],
  ["plus", IconPlus],
  ["rectangle", IconRectangle],
  ["redo", IconRedo],
  ["select", IconSelect],
  ["settings", IconSettings],
  ["table", IconTable],
  ["stop", IconStop],
  ["text", IconText],
  ["trash", IconTrash],
  ["triangle", IconTriangle],
  ["undo", IconUndo],
  ["write", IconWrite],
] as const;

describe("icons", () => {
  it.each(icons)("%s renders an svg with aria-hidden", (_name, Icon) => {
    const { container } = render(<Icon />);
    const svg = container.querySelector("svg");
    expect(svg).toBeInTheDocument();
    expect(svg).toHaveAttribute("aria-hidden", "true");
  });

  it.each(icons)("%s respects a custom size", (_name, Icon) => {
    const { container } = render(<Icon size={24} />);
    expect(container.querySelector("svg")).toHaveAttribute("width", "24");
    expect(container.querySelector("svg")).toHaveAttribute("height", "24");
  });
});
