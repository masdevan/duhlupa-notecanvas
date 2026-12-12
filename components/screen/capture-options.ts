import type { Option } from "./select-field";
import type { PositionPreset, TimerStyle } from "../../lib/capture-settings";

export const POSITION_OPTIONS: readonly Option<PositionPreset | "custom">[] = [
  { value: "top-left", label: "Top left" },
  { value: "top-right", label: "Top right" },
  { value: "bottom-left", label: "Bottom left" },
  { value: "bottom-right", label: "Bottom right" },
  { value: "custom", label: "Custom" },
];

export const TIMER_STYLE_OPTIONS: readonly Option<TimerStyle>[] = [
  { value: "pill", label: "Pill" },
  { value: "square", label: "Square" },
  { value: "red", label: "Red" },
  { value: "outline", label: "Outline" },
  { value: "text", label: "Text only" },
];
