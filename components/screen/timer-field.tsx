"use client";

import IconTimer from "../icons/timer";
import FieldRow from "./field-row";
import SelectField, { type Option } from "./select-field";
import ToggleField from "./toggle-field";
import type {
  CaptureSettings,
  TimerOpacity,
  TimerSize,
  TimerStyle,
} from "../../lib/capture-settings";

type TimerFieldProps = {
  settings: CaptureSettings;
  disabled: boolean;
  onChange: (settings: CaptureSettings) => void;
};

const STYLE_OPTIONS: readonly Option<TimerStyle>[] = [
  { value: "pill", label: "Pill" },
  { value: "square", label: "Square" },
  { value: "red", label: "Red" },
  { value: "outline", label: "Outline" },
  { value: "text", label: "Text only" },
];
const SIZE_OPTIONS: readonly Option<TimerSize>[] = [
  { value: "small", label: "Small" },
  { value: "medium", label: "Medium" },
  { value: "large", label: "Large" },
];
const OPACITY_OPTIONS: readonly Option<TimerOpacity>[] = [
  { value: "100", label: "100%" },
  { value: "75", label: "75%" },
  { value: "50", label: "50%" },
  { value: "25", label: "25%" },
];

export default function TimerField({
  settings,
  disabled,
  onChange,
}: TimerFieldProps) {
  return (
    <FieldRow>
      <ToggleField
        caption="Show"
        label="Timer"
        icon={<IconTimer size={14} />}
        checked={settings.timer}
        disabled={disabled}
        onChange={(timer) => onChange({ ...settings, timer })}
      />
      {settings.timer && (
        <>
          <SelectField
            label="Timer style"
            value={settings.timerStyle}
            options={STYLE_OPTIONS}
            disabled={disabled}
            onChange={(timerStyle) => onChange({ ...settings, timerStyle })}
          />
          <SelectField
            label="Timer size"
            value={settings.timerSize}
            options={SIZE_OPTIONS}
            disabled={disabled}
            onChange={(timerSize) => onChange({ ...settings, timerSize })}
          />
          <SelectField
            label="Timer opacity"
            value={settings.timerOpacity}
            options={OPACITY_OPTIONS}
            disabled={disabled}
            onChange={(timerOpacity) => onChange({ ...settings, timerOpacity })}
          />
        </>
      )}
    </FieldRow>
  );
}
