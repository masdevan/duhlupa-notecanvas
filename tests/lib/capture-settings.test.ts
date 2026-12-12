import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_CAPTURE_SETTINGS,
  clearCaptureSettings,
  describeCapture,
  loadCaptureSettings,
  normalizeCaptureSettings,
  saveCaptureSettings,
  usesCamera,
  type CaptureSettings,
} from "../../lib/capture-settings";

const custom: CaptureSettings = {
  source: "camera",
  camera: false,
  microphone: false,
  systemAudio: true,
  cameraPosition: "top-right",
  cameraShape: "rounded",
  cameraSize: "large",
};

describe("capture settings", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("defaults to screen with camera and microphone", () => {
    expect(DEFAULT_CAPTURE_SETTINGS).toMatchObject({
      source: "screen",
      camera: true,
      microphone: true,
      systemAudio: false,
    });
  });

  it("uses the camera for camera only or when the bubble is on", () => {
    expect(usesCamera({ ...custom, source: "camera", camera: false })).toBe(true);
    expect(usesCamera({ ...custom, source: "screen", camera: true })).toBe(true);
    expect(usesCamera({ ...custom, source: "screen", camera: false })).toBe(false);
  });

  it("describes what is being captured", () => {
    expect(describeCapture(DEFAULT_CAPTURE_SETTINGS)).toBe(
      "Screen + camera + microphone",
    );
    expect(
      describeCapture({
        ...DEFAULT_CAPTURE_SETTINGS,
        camera: false,
        systemAudio: true,
      }),
    ).toBe("Screen + system audio + microphone");
    expect(
      describeCapture({ ...DEFAULT_CAPTURE_SETTINGS, microphone: false }),
    ).toBe("Screen + camera + no microphone");
    expect(describeCapture({ ...custom, microphone: true })).toBe(
      "Camera + microphone",
    );
  });

  it("keeps valid values when normalizing", () => {
    expect(normalizeCaptureSettings(custom)).toEqual(custom);
  });

  it("falls back to defaults for missing or invalid values", () => {
    expect(normalizeCaptureSettings(null)).toEqual(DEFAULT_CAPTURE_SETTINGS);
    expect(normalizeCaptureSettings("text")).toEqual(DEFAULT_CAPTURE_SETTINGS);
    expect(
      normalizeCaptureSettings({
        source: "tablet",
        camera: "yes",
        cameraPosition: "middle",
        cameraShape: "star",
        cameraSize: "huge",
        microphone: false,
      }),
    ).toEqual({ ...DEFAULT_CAPTURE_SETTINGS, microphone: false });
  });

  it("round trips through local storage", () => {
    saveCaptureSettings(custom);
    expect(loadCaptureSettings()).toEqual(custom);
  });

  it("loads defaults when nothing is stored or the data is broken", () => {
    expect(loadCaptureSettings()).toEqual(DEFAULT_CAPTURE_SETTINGS);
    localStorage.setItem("duhlupa-capture-settings", "{broken");
    expect(loadCaptureSettings()).toEqual(DEFAULT_CAPTURE_SETTINGS);
  });

  it("clears stored settings", () => {
    saveCaptureSettings(custom);
    clearCaptureSettings();
    expect(loadCaptureSettings()).toEqual(DEFAULT_CAPTURE_SETTINGS);
  });
});
