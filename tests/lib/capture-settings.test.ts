import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_CAPTURE_SETTINGS,
  PRESET_PLACEMENTS,
  clearCaptureSettings,
  describeCapture,
  getCountdownSeconds,
  findPositionPreset,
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
  aspect: "portrait",
  countdown: "15",
  cameraPlacement: { x: 0.25, y: 0.75 },
  cameraShape: "rounded",
  cameraSize: "large",
  timer: true,
  timerStyle: "outline",
  timerSize: "large",
  timerOpacity: "50",
  logo: "data:image/png;base64,AAAA",
  logoPlacement: { x: 0.5, y: 0.1 },
  logoSize: "tiny",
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
        cameraPlacement: { x: "left", y: 2 },
        timer: "yes",
        timerStyle: "neon",
        timerSize: "huge",
        timerOpacity: "10",
        logo: "not an image",
        logoPlacement: null,
        logoSize: "huge",
        cameraShape: "star",
        cameraSize: "huge",
        microphone: false,
      }),
    ).toEqual({ ...DEFAULT_CAPTURE_SETTINGS, microphone: false });
  });

  it("defaults to following the screen shape", () => {
    expect(DEFAULT_CAPTURE_SETTINGS.aspect).toBe("auto");
  });

  it("accepts every ratio and rejects unknown ones", () => {
    for (const aspect of ["auto", "landscape", "portrait"]) {
      expect(normalizeCaptureSettings({ aspect }).aspect).toBe(aspect);
    }
    expect(normalizeCaptureSettings({ aspect: "square" }).aspect).toBe("auto");
  });

  it("counts down five seconds by default", () => {
    expect(DEFAULT_CAPTURE_SETTINGS.countdown).toBe("5");
    expect(getCountdownSeconds(DEFAULT_CAPTURE_SETTINGS)).toBe(5);
  });

  it("accepts every countdown choice", () => {
    for (const countdown of ["0", "3", "5", "10", "15", "30"]) {
      const settings = normalizeCaptureSettings({ countdown });
      expect(settings.countdown).toBe(countdown);
      expect(getCountdownSeconds(settings)).toBe(Number(countdown));
    }
  });

  it("falls back to the default countdown for unknown values", () => {
    for (const countdown of ["7", 5, null, undefined, "abc"]) {
      expect(normalizeCaptureSettings({ countdown }).countdown).toBe("5");
    }
  });

  it("keeps settings saved before the countdown existed working", () => {
    const { countdown: _omitted, ...legacy } = custom;
    void _omitted;
    expect(normalizeCaptureSettings(legacy).countdown).toBe("5");
  });

  it("defaults to no timer, no logo and a bottom left camera", () => {
    expect(DEFAULT_CAPTURE_SETTINGS).toMatchObject({
      cameraPlacement: PRESET_PLACEMENTS["bottom-left"],
      timer: false,
      timerStyle: "pill",
      timerSize: "medium",
      timerOpacity: "100",
      logo: null,
      logoPlacement: PRESET_PLACEMENTS["top-right"],
      logoSize: "medium",
    });
  });

  it("clamps free placements into the stage", () => {
    const result = normalizeCaptureSettings({
      cameraPlacement: { x: -3, y: 9 },
      logoPlacement: { x: 0.4, y: Number.NaN },
    });
    expect(result.cameraPlacement).toEqual({ x: 0, y: 1 });
    expect(result.logoPlacement).toEqual(DEFAULT_CAPTURE_SETTINGS.logoPlacement);
  });

  it("migrates the old camera corner setting", () => {
    expect(
      normalizeCaptureSettings({ cameraPosition: "top-right" }).cameraPlacement,
    ).toEqual(PRESET_PLACEMENTS["top-right"]);
    expect(
      normalizeCaptureSettings({
        cameraPosition: "top-right",
        cameraPlacement: { x: 0.5, y: 0.5 },
      }).cameraPlacement,
    ).toEqual({ x: 0.5, y: 0.5 });
  });

  it("rejects logos that are not small image data urls", () => {
    expect(normalizeCaptureSettings({ logo: "https://example.com/a.png" }).logo).toBeNull();
    expect(normalizeCaptureSettings({ logo: 12 }).logo).toBeNull();
    const huge = `data:image/png;base64,${"A".repeat(1_600_000)}`;
    expect(normalizeCaptureSettings({ logo: huge }).logo).toBeNull();
    expect(
      normalizeCaptureSettings({ logo: "data:image/png;base64,AAAA" }).logo,
    ).toBe("data:image/png;base64,AAAA");
  });

  it("accepts every timer look and the tiny logo", () => {
    for (const timerStyle of ["pill", "square", "red", "outline", "text"]) {
      expect(normalizeCaptureSettings({ timerStyle }).timerStyle).toBe(timerStyle);
    }
    for (const timerOpacity of ["100", "75", "50", "25"]) {
      expect(normalizeCaptureSettings({ timerOpacity }).timerOpacity).toBe(timerOpacity);
    }
    expect(normalizeCaptureSettings({ logoSize: "tiny" }).logoSize).toBe("tiny");
    expect(normalizeCaptureSettings({ timerSize: "small" }).timerSize).toBe("small");
  });

  it("finds the preset a placement belongs to", () => {
    expect(findPositionPreset({ x: 1, y: 0 })).toBe("top-right");
    expect(findPositionPreset({ x: 0, y: 1 })).toBe("bottom-left");
    expect(findPositionPreset({ x: 0.5, y: 0 })).toBeNull();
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
