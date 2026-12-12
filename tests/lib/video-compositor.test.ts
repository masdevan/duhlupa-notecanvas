import { describe, expect, it, vi } from "vitest";
import {
  computeCameraRect,
  computeContainRect,
  computeCoverCrop,
  computeOutputSize,
  drawCameraBubble,
  drawComposite,
  type VideoFrameSource,
} from "../../lib/video-compositor";

function createContext() {
  const calls: string[] = [];
  const record = (name: string) =>
    vi.fn().mockImplementation(() => {
      calls.push(name);
    });
  const context = {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 0,
    fillRect: record("fillRect"),
    drawImage: record("drawImage"),
    beginPath: record("beginPath"),
    closePath: record("closePath"),
    moveTo: record("moveTo"),
    arc: record("arc"),
    arcTo: record("arcTo"),
    clip: record("clip"),
    stroke: record("stroke"),
    save: record("save"),
    restore: record("restore"),
  };
  return { context: context as unknown as CanvasRenderingContext2D, raw: context, calls };
}

function frame(width: number, height: number): VideoFrameSource {
  return { element: {} as CanvasImageSource, width, height };
}

describe("video compositor", () => {
  it("fits a source inside a target and centers it", () => {
    expect(computeContainRect(1000, 500, 800, 800)).toEqual({
      x: 0,
      y: 200,
      width: 800,
      height: 400,
    });
    expect(computeContainRect(500, 1000, 800, 800)).toEqual({
      x: 200,
      y: 0,
      width: 400,
      height: 800,
    });
  });

  it("fills the target when the source size is unknown", () => {
    expect(computeContainRect(0, 0, 640, 360)).toEqual({
      x: 0,
      y: 0,
      width: 640,
      height: 360,
    });
  });

  it("keeps small outputs and scales large ones down to even sizes", () => {
    expect(computeOutputSize(1280, 720, 1920)).toEqual({ width: 1280, height: 720 });
    expect(computeOutputSize(3840, 2160, 1920)).toEqual({ width: 1920, height: 1080 });
    expect(computeOutputSize(1001, 563, 4000)).toEqual({ width: 1002, height: 564 });
  });

  it("falls back to a default output size", () => {
    expect(computeOutputSize(0, 0, 1920)).toEqual({ width: 1280, height: 720 });
  });

  it("crops the largest centered square", () => {
    expect(computeCoverCrop(640, 480)).toEqual({ x: 80, y: 0, side: 480 });
    expect(computeCoverCrop(480, 640)).toEqual({ x: 0, y: 80, side: 480 });
  });

  it("places the camera in each corner with a margin", () => {
    const size = Math.round(720 * 0.26);
    const margin = Math.round(720 * 0.03);
    expect(computeCameraRect(1280, 720, "top-left", "medium")).toEqual({
      x: margin,
      y: margin,
      width: size,
      height: size,
    });
    expect(computeCameraRect(1280, 720, "bottom-right", "medium")).toEqual({
      x: 1280 - size - margin,
      y: 720 - size - margin,
      width: size,
      height: size,
    });
    expect(computeCameraRect(1280, 720, "top-right", "medium").x).toBe(
      1280 - size - margin,
    );
    expect(computeCameraRect(1280, 720, "bottom-left", "medium").y).toBe(
      720 - size - margin,
    );
  });

  it("scales the camera with its size setting", () => {
    const small = computeCameraRect(1000, 1000, "top-left", "small").width;
    const medium = computeCameraRect(1000, 1000, "top-left", "medium").width;
    const large = computeCameraRect(1000, 1000, "top-left", "large").width;
    expect(small).toBeLessThan(medium);
    expect(medium).toBeLessThan(large);
  });

  it("draws a circular camera bubble clipped with a border", () => {
    const { context, raw, calls } = createContext();
    const camera = frame(640, 480);
    drawCameraBubble(context, camera, { x: 10, y: 20, width: 100, height: 100 }, "circle");
    expect(raw.arc).toHaveBeenCalledWith(60, 70, 50, 0, Math.PI * 2);
    expect(raw.arcTo).not.toHaveBeenCalled();
    expect(raw.drawImage).toHaveBeenCalledWith(
      camera.element,
      80,
      0,
      480,
      480,
      10,
      20,
      100,
      100,
    );
    expect(calls.indexOf("clip")).toBeLessThan(calls.indexOf("drawImage"));
    expect(calls.indexOf("drawImage")).toBeLessThan(calls.indexOf("stroke"));
    expect(raw.strokeStyle).toBe("#ffffff");
    expect(raw.save).toHaveBeenCalledTimes(2);
    expect(raw.restore).toHaveBeenCalledTimes(2);
  });

  it("draws a rounded camera bubble with four corners", () => {
    const { context, raw } = createContext();
    drawCameraBubble(
      context,
      frame(480, 480),
      { x: 0, y: 0, width: 100, height: 100 },
      "rounded",
    );
    expect(raw.arcTo).toHaveBeenCalledTimes(8);
    expect(raw.arc).not.toHaveBeenCalled();
  });

  it("draws the screen first and the camera on top", () => {
    const { context, raw, calls } = createContext();
    const screen = frame(1920, 1080);
    drawComposite(context, {
      canvasWidth: 1280,
      canvasHeight: 720,
      screen,
      camera: frame(640, 480),
      cameraPosition: "bottom-left",
      cameraShape: "circle",
      cameraSize: "medium",
    });
    expect(raw.fillRect).toHaveBeenCalledWith(0, 0, 1280, 720);
    expect(raw.drawImage.mock.calls[0]).toEqual([screen.element, 0, 0, 1280, 720]);
    expect(raw.drawImage).toHaveBeenCalledTimes(2);
    expect(calls.lastIndexOf("drawImage")).toBeGreaterThan(calls.indexOf("clip"));
  });

  it("letterboxes a screen with a different aspect ratio", () => {
    const { context, raw } = createContext();
    const screen = frame(1000, 1000);
    drawComposite(context, {
      canvasWidth: 1280,
      canvasHeight: 720,
      screen,
      camera: null,
      cameraPosition: "top-left",
      cameraShape: "circle",
      cameraSize: "small",
    });
    expect(raw.drawImage).toHaveBeenCalledTimes(1);
    expect(raw.drawImage).toHaveBeenCalledWith(screen.element, 280, 0, 720, 720);
  });

  it("skips the camera until it has a frame size", () => {
    const { context, raw } = createContext();
    drawComposite(context, {
      canvasWidth: 1280,
      canvasHeight: 720,
      screen: frame(1280, 720),
      camera: frame(0, 0),
      cameraPosition: "top-left",
      cameraShape: "circle",
      cameraSize: "small",
    });
    expect(raw.drawImage).toHaveBeenCalledTimes(1);
  });
});
