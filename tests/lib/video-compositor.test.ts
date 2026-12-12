import { describe, expect, it, vi } from "vitest";
import {
  computeBoxRect,
  computeCameraRect,
  computeCanvasSize,
  computeContainRect,
  computeCoverCrop,
  computeFillCrop,
  computeLogoRect,
  computeOutputSize,
  drawCameraBubble,
  drawComposite,
  drawLogo,
  drawTimer,
  placementFromCenter,
  type TimerOverlay,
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
    fill: record("fill"),
    fillText: record("fillText"),
    translate: record("translate"),
    scale: record("scale"),
    measureText: vi.fn(() => ({ width: 100 })),
    font: "",
    textAlign: "",
    textBaseline: "",
  };
  return { context: context as unknown as CanvasRenderingContext2D, raw: context, calls };
}

function timerOverlay(patch: Partial<TimerOverlay> = {}): TimerOverlay {
  return { text: "1:05", style: "pill", size: "medium", opacity: "100", ...patch };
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

  it("fits every source into full HD with even sizes", () => {
    expect(computeOutputSize(1280, 720)).toEqual({ width: 1920, height: 1080 });
    expect(computeOutputSize(3840, 2160)).toEqual({ width: 1920, height: 1080 });
    expect(computeOutputSize(1366, 768)).toEqual({ width: 1920, height: 1080 });
    expect(computeOutputSize(1920, 1200)).toEqual({ width: 1728, height: 1080 });
    expect(computeOutputSize(2560, 1080)).toEqual({ width: 1920, height: 810 });
    expect(computeOutputSize(1001, 563, 4000, 4000)).toEqual({ width: 4000, height: 2250 });
  });

  it("falls back to the full HD box without a source size", () => {
    expect(computeOutputSize(0, 0)).toEqual({ width: 1920, height: 1080 });
    expect(computeOutputSize(0, 0, 1280, 720)).toEqual({ width: 1280, height: 720 });
  });

  it("crops the largest centered square", () => {
    expect(computeCoverCrop(640, 480)).toEqual({ x: 80, y: 0, side: 480 });
    expect(computeCoverCrop(480, 640)).toEqual({ x: 0, y: 80, side: 480 });
  });

  it("places the camera in each corner with a margin", () => {
    const size = Math.round(720 * 0.26);
    const margin = Math.round(720 * 0.03);
    expect(computeCameraRect(1280, 720, { x: 0, y: 0 }, "medium")).toEqual({
      x: margin,
      y: margin,
      width: size,
      height: size,
    });
    expect(computeCameraRect(1280, 720, { x: 1, y: 1 }, "medium")).toEqual({
      x: 1280 - size - margin,
      y: 720 - size - margin,
      width: size,
      height: size,
    });
    expect(computeCameraRect(1280, 720, { x: 1, y: 0 }, "medium").x).toBe(
      1280 - size - margin,
    );
    expect(computeCameraRect(1280, 720, { x: 0, y: 1 }, "medium").y).toBe(
      720 - size - margin,
    );
  });

  it("places a box anywhere inside the margins", () => {
    const margin = Math.round(720 * 0.03);
    expect(computeBoxRect(1280, 720, { x: 0.5, y: 0.5 }, 100)).toEqual({
      x: margin + 0.5 * (1280 - 100 - margin * 2),
      y: margin + 0.5 * (720 - 100 - margin * 2),
      width: 100,
      height: 100,
    });
  });

  it("sizes the logo with its own ratios", () => {
    const small = computeLogoRect(1000, 1000, { x: 0, y: 0 }, "small").width;
    const medium = computeLogoRect(1000, 1000, { x: 0, y: 0 }, "medium").width;
    const large = computeLogoRect(1000, 1000, { x: 0, y: 0 }, "large").width;
    expect(small).toBeLessThan(medium);
    expect(medium).toBeLessThan(large);
    expect(medium).toBeLessThan(computeCameraRect(1000, 1000, { x: 0, y: 0 }, "medium").width);
  });

  it("turns a dragged center back into a placement", () => {
    const rect = computeBoxRect(1280, 720, { x: 0.25, y: 0.75 }, 187);
    const center = { x: rect.x + 187 / 2, y: rect.y + 187 / 2 };
    const placement = placementFromCenter(1280, 720, 187, center);
    expect(placement.x).toBeCloseTo(0.25, 5);
    expect(placement.y).toBeCloseTo(0.75, 5);
  });

  it("keeps a dragged placement inside the stage", () => {
    expect(placementFromCenter(1280, 720, 100, { x: -500, y: 9000 })).toEqual({ x: 0, y: 1 });
    expect(placementFromCenter(1280, 720, 100, { x: 9000, y: -500 })).toEqual({ x: 1, y: 0 });
    expect(placementFromCenter(100, 100, 100, { x: 50, y: 50 })).toEqual({ x: 0, y: 0 });
  });

  it("mirrors the camera bubble around its own center, like the preview", () => {
    const { context, raw, calls } = createContext();
    drawCameraBubble(context, frame(640, 480), { x: 10, y: 20, width: 100, height: 100 }, "circle");
    expect(raw.translate).toHaveBeenCalledWith(120, 0);
    expect(raw.scale).toHaveBeenCalledWith(-1, 1);
    expect(calls.indexOf("clip")).toBeLessThan(calls.indexOf("translate"));
    expect(calls.indexOf("scale")).toBeLessThan(calls.indexOf("drawImage"));
    expect(calls.indexOf("drawImage")).toBeLessThan(calls.indexOf("restore"));
  });

  it("scales the camera with its size setting", () => {
    const small = computeCameraRect(1000, 1000, { x: 0, y: 0 }, "small").width;
    const medium = computeCameraRect(1000, 1000, { x: 0, y: 0 }, "medium").width;
    const large = computeCameraRect(1000, 1000, { x: 0, y: 0 }, "large").width;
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
      cameraPlacement: { x: 0, y: 1 },
      cameraShape: "circle",
      cameraSize: "medium",
      logo: null,
      timer: null,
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
      cameraPlacement: { x: 0, y: 0 },
      cameraShape: "circle",
      cameraSize: "small",
      logo: null,
      timer: null,
    });
    expect(raw.drawImage).toHaveBeenCalledTimes(1);
    expect(raw.drawImage).toHaveBeenCalledWith(screen.element, 280, 0, 720, 720);
  });

  it("draws a logo inside its box keeping the aspect ratio", () => {
    const { context, raw } = createContext();
    const logo = frame(200, 100);
    drawLogo(context, logo, { x: 10, y: 20, width: 100, height: 100 });
    expect(raw.drawImage).toHaveBeenCalledWith(logo.element, 10, 45, 100, 50);
  });

  it("draws the timer as a pill centered above the bottom", () => {
    const { context, raw } = createContext();
    drawTimer(context, timerOverlay(), 1920, 1080);
    expect(raw.fillText).toHaveBeenCalledTimes(1);
    const [text, x, y] = raw.fillText.mock.calls[0];
    expect(text).toBe("1:05");
    expect(x).toBe(960);
    expect(y).toBeLessThan(1080 - 1080 * 0.06);
    expect(y).toBeGreaterThan(1080 * 0.8);
    expect(raw.textAlign).toBe("center");
    expect(raw.arcTo).toHaveBeenCalledTimes(4);
  });

  it("sizes the timer by its size setting", () => {
    const centers = (["small", "medium", "large"] as const).map((size) => {
      const { context, raw } = createContext();
      drawTimer(context, timerOverlay({ size }), 1920, 1080);
      return raw.fillText.mock.calls[0][2] as number;
    });
    expect(centers[0]).toBeGreaterThan(centers[1]);
    expect(centers[1]).toBeGreaterThan(centers[2]);
  });

  it("fades the timer with its opacity", () => {
    const alphas: number[] = [];
    for (const opacity of ["100", "75", "50", "25"] as const) {
      const { context, raw } = createContext();
      raw.fillText.mockImplementation(() => {
        alphas.push((raw as unknown as { globalAlpha: number }).globalAlpha);
      });
      drawTimer(context, timerOverlay({ opacity }), 1920, 1080);
    }
    expect(alphas).toEqual([1, 0.75, 0.5, 0.25]);
  });

  it("fills the pill, square and red timers", () => {
    for (const style of ["pill", "square", "red"] as const) {
      const { context, raw } = createContext();
      drawTimer(context, timerOverlay({ style }), 1920, 1080);
      expect(raw.fill).toHaveBeenCalledTimes(1);
      expect(raw.stroke).not.toHaveBeenCalled();
    }
  });

  it("rounds the square timer less than the pill", () => {
    const pill = createContext();
    drawTimer(pill.context, timerOverlay({ style: "pill" }), 1920, 1080);
    const square = createContext();
    drawTimer(square.context, timerOverlay({ style: "square" }), 1920, 1080);
    const radius = (raw: typeof pill.raw) => raw.arcTo.mock.calls[0][4] as number;
    expect(radius(square.raw)).toBeLessThan(radius(pill.raw));
  });

  it("only outlines the outline timer", () => {
    const { context, raw } = createContext();
    drawTimer(context, timerOverlay({ style: "outline" }), 1920, 1080);
    expect(raw.fill).not.toHaveBeenCalled();
    expect(raw.stroke).toHaveBeenCalledTimes(1);
    expect(raw.lineWidth).toBeGreaterThanOrEqual(2);
  });

  it("draws the text only timer without a box but with a shadow", () => {
    const { context, raw } = createContext();
    drawTimer(context, timerOverlay({ style: "text" }), 1920, 1080);
    expect(raw.arcTo).not.toHaveBeenCalled();
    expect(raw.fill).not.toHaveBeenCalled();
    expect(raw.stroke).not.toHaveBeenCalled();
    expect(raw.fillText).toHaveBeenCalledTimes(1);
    expect((raw as unknown as { shadowBlur: number }).shadowBlur).toBeGreaterThan(0);
  });

  it("uses a fixed canvas for landscape and portrait", () => {
    expect(computeCanvasSize(1366, 768, "landscape")).toEqual({ width: 1920, height: 1080 });
    expect(computeCanvasSize(1366, 768, "portrait")).toEqual({ width: 1080, height: 1920 });
  });

  it("follows the source shape in auto mode", () => {
    expect(computeCanvasSize(1366, 768, "auto")).toEqual({ width: 1920, height: 1080 });
    expect(computeCanvasSize(1080, 2400, "auto")).toEqual({ width: 864, height: 1920 });
    expect(computeCanvasSize(400, 800, "auto")).toEqual({ width: 960, height: 1920 });
    expect(computeCanvasSize(0, 0, "auto")).toEqual({ width: 1920, height: 1080 });
  });

  it("crops a source to fill a target of another shape", () => {
    expect(computeFillCrop(1920, 1080, 1080, 1920)).toEqual({
      x: 656.25,
      y: 0,
      width: 607.5,
      height: 1080,
    });
    expect(computeFillCrop(1000, 1000, 1000, 500)).toEqual({ x: 0, y: 250, width: 1000, height: 500 });
    expect(computeFillCrop(0, 0, 100, 100)).toEqual({ x: 0, y: 0, width: 0, height: 0 });
  });

  it("mirrors the base only when asked to and keeps the overlays upright", () => {
    const input = {
      canvasWidth: 1000,
      canvasHeight: 500,
      screen: frame(1000, 500),
      camera: null,
      cameraPlacement: { x: 0, y: 0 },
      cameraShape: "circle" as const,
      cameraSize: "medium" as const,
      logo: { ...frame(100, 100), placement: { x: 0, y: 0 }, size: "small" as const },
      timer: null,
    };
    const plain = createContext();
    drawComposite(plain.context, input);
    expect(plain.raw.scale).not.toHaveBeenCalled();
    const mirrored = createContext();
    drawComposite(mirrored.context, { ...input, mirrorScreen: true });
    expect(mirrored.raw.translate).toHaveBeenCalledWith(1000, 0);
    expect(mirrored.raw.scale).toHaveBeenCalledWith(-1, 1);
    const calls = mirrored.calls;
    expect(calls.indexOf("scale")).toBeLessThan(calls.indexOf("drawImage"));
    expect(calls.indexOf("restore")).toBeLessThan(calls.lastIndexOf("drawImage"));
  });

  it("fills the whole canvas with the base when asked to", () => {
    const { context, raw } = createContext();
    const base = frame(1920, 1080);
    drawComposite(context, {
      canvasWidth: 1080,
      canvasHeight: 1920,
      screen: base,
      camera: null,
      cameraPlacement: { x: 0, y: 1 },
      cameraShape: "circle",
      cameraSize: "medium",
      logo: null,
      timer: null,
      fillCanvas: true,
    });
    expect(raw.drawImage).toHaveBeenCalledWith(base.element, 656.25, 0, 607.5, 1080, 0, 0, 1080, 1920);
  });

  it("sizes the timer by the short side of a portrait canvas", () => {
    const portrait = createContext();
    drawTimer(portrait.context, timerOverlay(), 1080, 1920);
    const landscape = createContext();
    drawTimer(landscape.context, timerOverlay(), 1920, 1080);
    const radius = (raw: typeof portrait.raw) => raw.arcTo.mock.calls[0][4] as number;
    expect(radius(portrait.raw)).toBe(radius(landscape.raw));
  });

  it("makes the tiny logo smaller than the small one", () => {
    expect(computeLogoRect(1000, 1000, { x: 0, y: 0 }, "tiny").width).toBeLessThan(
      computeLogoRect(1000, 1000, { x: 0, y: 0 }, "small").width,
    );
  });

  it("draws the logo, the camera and the timer in that order", () => {
    const { context, raw, calls } = createContext();
    drawComposite(context, {
      canvasWidth: 1280,
      canvasHeight: 720,
      screen: frame(1280, 720),
      camera: frame(640, 480),
      cameraPlacement: { x: 0, y: 1 },
      cameraShape: "circle",
      cameraSize: "medium",
      logo: { ...frame(100, 100), placement: { x: 1, y: 0 }, size: "medium" },
      timer: { text: "0:07", style: "pill", size: "medium", opacity: "100" },
    });
    expect(raw.drawImage).toHaveBeenCalledTimes(3);
    expect(raw.fillText).toHaveBeenCalledWith("0:07", 640, expect.any(Number));
    expect(calls.indexOf("clip")).toBeGreaterThan(calls.indexOf("drawImage"));
    expect(calls.lastIndexOf("fillText")).toBeGreaterThan(calls.lastIndexOf("stroke"));
  });

  it("skips the logo until it has a size and the timer when there is no text", () => {
    const { context, raw } = createContext();
    drawComposite(context, {
      canvasWidth: 1280,
      canvasHeight: 720,
      screen: frame(1280, 720),
      camera: null,
      cameraPlacement: { x: 0, y: 1 },
      cameraShape: "circle",
      cameraSize: "medium",
      logo: { ...frame(0, 0), placement: { x: 1, y: 0 }, size: "medium" },
      timer: null,
    });
    expect(raw.drawImage).toHaveBeenCalledTimes(1);
    expect(raw.fillText).not.toHaveBeenCalled();
  });

  it("skips the camera until it has a frame size", () => {
    const { context, raw } = createContext();
    drawComposite(context, {
      canvasWidth: 1280,
      canvasHeight: 720,
      screen: frame(1280, 720),
      camera: frame(0, 0),
      cameraPlacement: { x: 0, y: 0 },
      cameraShape: "circle",
      cameraSize: "small",
      logo: null,
      timer: null,
    });
    expect(raw.drawImage).toHaveBeenCalledTimes(1);
  });

});
