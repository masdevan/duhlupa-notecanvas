import type { TimerOpacity, TimerSize, TimerStyle } from "./capture-settings";

export type TimerAppearance = {
  background: string | null;
  color: string;
  border: string | null;
  radius: number;
  shadow: boolean;
};

export const TIMER_BOTTOM_RATIO = 0.06;
export const TIMER_FONT_RATIO = 0.55;
export const TIMER_PADDING_RATIO = 0.9;
export const TIMER_BORDER_RATIO = 0.05;
export const TIMER_SHADOW_RATIO = 0.2;
export const TIMER_SHADOW_COLOR = "rgba(0, 0, 0, 0.7)";

export const TIMER_HEIGHT_RATIOS: Record<TimerSize, number> = {
  small: 0.045,
  medium: 0.06,
  large: 0.085,
};

export const TIMER_APPEARANCES: Record<TimerStyle, TimerAppearance> = {
  pill: {
    background: "rgba(0, 0, 0, 0.65)",
    color: "#ffffff",
    border: null,
    radius: 0.5,
    shadow: false,
  },
  square: {
    background: "rgba(0, 0, 0, 0.65)",
    color: "#ffffff",
    border: null,
    radius: 0.18,
    shadow: false,
  },
  red: {
    background: "#ef4444",
    color: "#ffffff",
    border: null,
    radius: 0.5,
    shadow: false,
  },
  outline: {
    background: null,
    color: "#ffffff",
    border: "#ffffff",
    radius: 0.5,
    shadow: false,
  },
  text: {
    background: null,
    color: "#ffffff",
    border: null,
    radius: 0,
    shadow: true,
  },
};

export function timerAlpha(opacity: TimerOpacity): number {
  return Number(opacity) / 100;
}
