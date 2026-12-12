import { describe, expect, it } from "vitest";
import {
  LANDSCAPE_RATIO,
  PORTRAIT_RATIO,
  isPortraitOutput,
  resolveAspectRatio,
} from "../../lib/capture-aspect";

const desktop = { width: 1920, height: 1080 };
const phone = { width: 390, height: 844 };

describe("capture aspect", () => {
  it("always uses 16:9 for landscape and 9:16 for portrait", () => {
    expect(resolveAspectRatio("landscape", phone)).toBe(LANDSCAPE_RATIO);
    expect(resolveAspectRatio("portrait", desktop)).toBe(PORTRAIT_RATIO);
  });

  it("follows the shape of the screen in auto mode", () => {
    expect(resolveAspectRatio("auto", desktop)).toBeCloseTo(16 / 9, 5);
    expect(resolveAspectRatio("auto", phone)).toBeCloseTo(390 / 844, 5);
    expect(resolveAspectRatio("auto", { width: 1440, height: 900 })).toBeCloseTo(1.6, 5);
  });

  it("falls back to landscape when the screen size is unknown", () => {
    expect(resolveAspectRatio("auto", null)).toBe(LANDSCAPE_RATIO);
    expect(resolveAspectRatio("auto", { width: 0, height: 0 })).toBe(LANDSCAPE_RATIO);
  });

  it("knows when the output is portrait", () => {
    expect(isPortraitOutput("portrait", desktop)).toBe(true);
    expect(isPortraitOutput("landscape", phone)).toBe(false);
    expect(isPortraitOutput("auto", phone)).toBe(true);
    expect(isPortraitOutput("auto", desktop)).toBe(false);
    expect(isPortraitOutput("auto", null)).toBe(false);
  });
});
