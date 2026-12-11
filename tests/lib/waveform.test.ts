import { describe, expect, it } from "vitest";
import {
  LIVE_BAR_COUNT,
  MIN_BAR,
  levelFromSamples,
  toLiveBars,
} from "../../lib/waveform";

describe("waveform", () => {
  describe("levelFromSamples", () => {
    it("is silent for samples at the centre", () => {
      expect(levelFromSamples(new Uint8Array(64).fill(128))).toBe(0);
    });

    it("is silent for no samples", () => {
      expect(levelFromSamples(new Uint8Array(0))).toBe(0);
    });

    it("is full for a full scale square wave", () => {
      const samples = new Uint8Array(64).map((_, index) => (index % 2 ? 255 : 0));
      expect(levelFromSamples(samples)).toBeGreaterThan(0.99);
    });

    it("grows with the amplitude", () => {
      const quiet = new Uint8Array(64).map((_, index) => (index % 2 ? 138 : 118));
      const loud = new Uint8Array(64).map((_, index) => (index % 2 ? 198 : 58));
      expect(levelFromSamples(loud)).toBeGreaterThan(levelFromSamples(quiet));
    });

    it("never goes above one", () => {
      expect(levelFromSamples(new Uint8Array(8).fill(0))).toBeLessThanOrEqual(1);
    });
  });

  describe("toLiveBars", () => {
    it("always returns the requested number of bars", () => {
      expect(toLiveBars([])).toHaveLength(LIVE_BAR_COUNT);
      expect(toLiveBars(Array(500).fill(0.2))).toHaveLength(LIVE_BAR_COUNT);
      expect(toLiveBars([0.5], 10)).toHaveLength(10);
    });

    it("pads the start with minimum bars while the recording is young", () => {
      const bars = toLiveBars([0.3, 0.3], 5);
      expect(bars.slice(0, 3)).toEqual([MIN_BAR, MIN_BAR, MIN_BAR]);
      expect(bars[3]).toBeGreaterThan(MIN_BAR);
    });

    it("shows the most recent levels at the end", () => {
      const bars = toLiveBars([0.01, 0.01, 0.01, 0.2, 0.1], 2);
      expect(bars[0]).toBeGreaterThan(bars[1]);
    });

    it("boosts quiet input so it is visible", () => {
      expect(toLiveBars([0.1], 1)[0]).toBeGreaterThan(0.1);
    });

    it("never goes above one", () => {
      expect(toLiveBars([5, 1, 0.9], 3).every((bar) => bar <= 1)).toBe(true);
    });
  });
});
