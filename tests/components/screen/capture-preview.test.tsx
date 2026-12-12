import { describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import CapturePreview, {
  type PlacementPatch,
} from "../../../components/screen/capture-preview";
import {
  DEFAULT_CAPTURE_SETTINGS,
  type CaptureSettings,
} from "../../../lib/capture-settings";

const stream = { id: "camera" } as unknown as MediaStream;
const LOGO = "data:image/png;base64,AAAA";

function renderPreview(
  patch: Partial<CaptureSettings> = {},
  props: {
    stream?: MediaStream | null;
    cameraFailed?: boolean;
    elapsedMs?: number;
    onPlacementChange?: (patch: PlacementPatch) => void;
  } = {},
) {
  render(
    <CapturePreview
      settings={{ ...DEFAULT_CAPTURE_SETTINGS, ...patch }}
      stream={props.stream === undefined ? null : props.stream}
      cameraFailed={props.cameraFailed ?? false}
      elapsedMs={props.elapsedMs}
      onPlacementChange={props.onPlacementChange}
    />,
  );
}

describe("CapturePreview", () => {
  it("shows a screen placeholder for screen recording", () => {
    renderPreview();
    expect(screen.getByText("Your screen")).toBeInTheDocument();
    expect(screen.queryByLabelText("Camera preview")).not.toBeInTheDocument();
  });

  it("shows a camera placeholder for camera only recording without a stream", () => {
    renderPreview({ source: "camera" });
    expect(screen.getByText("Your camera")).toBeInTheDocument();
  });

  it("places the camera bubble over the screen", () => {
    renderPreview({ cameraShape: "circle" }, { stream });
    const video = screen.getByLabelText("Camera preview") as HTMLVideoElement;
    const bubble = screen.getByLabelText("Camera bubble");
    expect(video.srcObject).toBe(stream);
    expect(bubble).toContainElement(video);
    expect(bubble.style.borderRadius).toBe("9999px");
    expect(screen.getByText("Your screen")).toBeInTheDocument();
  });

  it("anchors the bubble by its placement", () => {
    renderPreview({ cameraPlacement: { x: 0, y: 1 } }, { stream });
    const left = screen.getByLabelText("Camera bubble");
    const leftValue = parseFloat(left.style.left);
    const topValue = parseFloat(left.style.top);
    expect(leftValue).toBeGreaterThan(0);
    expect(leftValue).toBeLessThan(5);
    expect(topValue).toBeGreaterThan(60);
  });

  it("moves the bubble across the stage with its placement", () => {
    renderPreview({ cameraPlacement: { x: 1, y: 0 } }, { stream });
    const bubble = screen.getByLabelText("Camera bubble");
    expect(parseFloat(bubble.style.left)).toBeGreaterThan(70);
    expect(parseFloat(bubble.style.top)).toBeLessThan(5);
  });

  it("rounds the bubble corners for the rounded shape", () => {
    renderPreview({ cameraShape: "rounded" }, { stream });
    expect(screen.getByLabelText("Camera bubble").style.borderRadius).toBe("22%");
  });

  it("sizes the bubble by the chosen size", () => {
    renderPreview({ cameraSize: "large" }, { stream });
    expect(screen.getByLabelText("Camera bubble").style.height).toBe("36%");
  });

  it("hides the bubble when the camera is off", () => {
    renderPreview({ camera: false }, { stream });
    expect(screen.queryByLabelText("Camera preview")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Camera bubble")).not.toBeInTheDocument();
  });

  it("fills the preview with the camera for camera only recording", () => {
    renderPreview({ source: "camera" }, { stream });
    const video = screen.getByLabelText("Camera preview") as HTMLVideoElement;
    expect(video.srcObject).toBe(stream);
    expect(video.className).toContain("h-full");
    expect(screen.queryByText("Your camera")).not.toBeInTheDocument();
    expect(screen.queryByText("Your screen")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Camera bubble")).not.toBeInTheDocument();
  });

  it("warns when the camera is not available", () => {
    renderPreview({}, { cameraFailed: true });
    expect(screen.getByRole("alert")).toHaveTextContent("Camera is not available");
  });

  it("shows the logo only when there is one", () => {
    renderPreview();
    expect(screen.queryByLabelText("Logo")).not.toBeInTheDocument();
  });

  it("places the logo by its placement and size", () => {
    renderPreview({ logo: LOGO, logoPlacement: { x: 1, y: 0 }, logoSize: "large" });
    const logo = screen.getByLabelText("Logo");
    expect(logo.style.height).toBe("24%");
    expect(parseFloat(logo.style.left)).toBeGreaterThan(70);
    expect(logo.querySelector("img")).toHaveAttribute("src", LOGO);
  });

  it("shows the logo for camera only recording too", () => {
    renderPreview({ source: "camera", logo: LOGO }, { stream });
    expect(screen.getByLabelText("Logo")).toBeInTheDocument();
  });

  it("hides the timer unless it is on", () => {
    renderPreview();
    expect(screen.queryByLabelText("Timer preview")).not.toBeInTheDocument();
  });

  it("shows the timer centered above the bottom edge", () => {
    renderPreview({ timer: true }, { elapsedMs: 65_000 });
    const timer = screen.getByLabelText("Timer preview");
    expect(timer).toHaveTextContent("1:05");
    expect(timer.style.bottom).toBe("6%");
    expect(timer.className).toContain("left-1/2");
  });

  it("sizes the timer by its size setting", () => {
    renderPreview({ timer: true, timerSize: "large" });
    expect(screen.getByLabelText("Timer preview").style.height).toBe("8.5%");
    cleanup();
    renderPreview({ timer: true, timerSize: "small" });
    expect(screen.getByLabelText("Timer preview").style.height).toBe("4.5%");
  });

  it("fades the timer with its opacity", () => {
    renderPreview({ timer: true, timerOpacity: "50" });
    expect(screen.getByLabelText("Timer preview").style.opacity).toBe("0.5");
  });

  it("draws the pill and red timers with a background", () => {
    renderPreview({ timer: true, timerStyle: "pill" });
    const pill = screen.getByLabelText("Timer preview");
    expect(pill.style.background).not.toBe("");
    cleanup();
    renderPreview({ timer: true, timerStyle: "red" });
    expect(screen.getByLabelText("Timer preview").style.background).toContain("239, 68, 68");
  });

  it("rounds the square timer less than the pill", () => {
    renderPreview({ timer: true, timerStyle: "pill" });
    const pill = parseFloat(screen.getByLabelText("Timer preview").style.borderRadius);
    cleanup();
    renderPreview({ timer: true, timerStyle: "square" });
    const square = parseFloat(screen.getByLabelText("Timer preview").style.borderRadius);
    expect(square).toBeLessThan(pill);
  });

  it("outlines the outline timer without a background", () => {
    renderPreview({ timer: true, timerStyle: "outline" });
    const timer = screen.getByLabelText("Timer preview");
    expect(timer.style.border).toContain("solid");
    expect(timer.style.background).toBe("");
  });

  it("shows the text only timer with a shadow and no box", () => {
    renderPreview({ timer: true, timerStyle: "text" });
    const timer = screen.getByLabelText("Timer preview");
    expect(timer.style.textShadow).not.toBe("");
    expect(timer.style.background).toBe("");
    expect(timer.style.border).toBe("");
  });

  it("makes the tiny logo smaller than the small one", () => {
    renderPreview({ logo: LOGO, logoSize: "tiny" });
    expect(screen.getByLabelText("Logo").style.height).toBe("4.5%");
  });

  it("is 16:9 for landscape", () => {
    renderPreview({ aspect: "landscape" });
    expect(parseFloat(screen.getByRole("group").style.aspectRatio)).toBeCloseTo(16 / 9, 4);
  });

  it("is 9:16 for portrait and never taller than the window allows", () => {
    renderPreview({ aspect: "portrait" });
    const stage = screen.getByRole("group");
    expect(parseFloat(stage.style.aspectRatio)).toBeCloseTo(9 / 16, 4);
    expect(stage.style.maxWidth).toContain("vh");
  });

  it("follows the shape of the screen in auto mode", () => {
    const original = { width: window.screen.width, height: window.screen.height };
    Object.defineProperty(window.screen, "width", { value: 390, configurable: true });
    Object.defineProperty(window.screen, "height", { value: 844, configurable: true });
    renderPreview({ aspect: "auto" });
    expect(parseFloat(screen.getByRole("group").style.aspectRatio)).toBeCloseTo(390 / 844, 4);
    Object.defineProperty(window.screen, "width", { value: original.width, configurable: true });
    Object.defineProperty(window.screen, "height", { value: original.height, configurable: true });
  });

  it("sizes the bubble by the short side of a portrait stage", () => {
    renderPreview({ aspect: "portrait", cameraSize: "large" }, { stream });
    expect(parseFloat(screen.getByLabelText("Camera bubble").style.height)).toBeCloseTo(36 * (9 / 16), 3);
  });

  it("sizes the logo by the short side of a portrait stage", () => {
    renderPreview({ aspect: "portrait", logo: LOGO, logoSize: "large" });
    expect(parseFloat(screen.getByLabelText("Logo").style.height)).toBeCloseTo(24 * (9 / 16), 3);
  });

  it("sizes the timer by the short side of a portrait stage", () => {
    renderPreview({ aspect: "portrait", timer: true, timerSize: "medium" });
    expect(parseFloat(screen.getByLabelText("Timer preview").style.height)).toBeCloseTo(6 * (9 / 16), 3);
  });

  it("starts the timer at zero", () => {
    renderPreview({ timer: true });
    expect(screen.getByLabelText("Timer preview")).toHaveTextContent("0:00");
  });

  it("is not draggable without a change handler", () => {
    renderPreview({ logo: LOGO }, { stream });
    expect(screen.getByLabelText("Camera bubble")).not.toHaveAttribute("tabindex");
    expect(screen.getByLabelText("Logo")).not.toHaveAttribute("tabindex");
  });

  it("makes the bubble and logo draggable with a change handler", () => {
    renderPreview({ logo: LOGO }, { stream, onPlacementChange: vi.fn() });
    expect(screen.getByRole("button", { name: "Camera bubble" })).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("button", { name: "Logo" })).toHaveAttribute("tabindex", "0");
  });
});
