import { describe, expect, it } from "vitest";
import {
  TIMER_APPEARANCES,
  TIMER_HEIGHT_RATIOS,
  timerAlpha,
} from "../../lib/timer-style";
import {
  TIMER_OPACITIES,
  TIMER_SIZES,
  TIMER_STYLES,
} from "../../lib/capture-settings";

describe("timer style", () => {
  it("describes every timer style", () => {
    TIMER_STYLES.forEach((style) => {
      expect(TIMER_APPEARANCES[style].color).toBeTruthy();
    });
  });

  it("only the outline style has a border and only the text style has a shadow", () => {
    expect(TIMER_STYLES.filter((style) => TIMER_APPEARANCES[style].border)).toEqual([
      "outline",
    ]);
    expect(TIMER_STYLES.filter((style) => TIMER_APPEARANCES[style].shadow)).toEqual([
      "text",
    ]);
  });

  it("gives the boxed styles a background and the others none", () => {
    expect(TIMER_APPEARANCES.pill.background).toBeTruthy();
    expect(TIMER_APPEARANCES.square.background).toBeTruthy();
    expect(TIMER_APPEARANCES.red.background).toBeTruthy();
    expect(TIMER_APPEARANCES.outline.background).toBeNull();
    expect(TIMER_APPEARANCES.text.background).toBeNull();
  });

  it("grows with the size", () => {
    const [small, medium, large] = TIMER_SIZES.map((size) => TIMER_HEIGHT_RATIOS[size]);
    expect(small).toBeLessThan(medium);
    expect(medium).toBeLessThan(large);
  });

  it("turns the opacity choice into an alpha value", () => {
    expect(TIMER_OPACITIES.map(timerAlpha)).toEqual([1, 0.75, 0.5, 0.25]);
  });
});
