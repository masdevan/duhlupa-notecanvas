"use client";

import IconMic from "../icons/mic";
import IconScreen from "../icons/screen";
import CameraField from "./camera-field";
import FieldRow from "./field-row";
import LogoField from "./logo-field";
import SelectField, { type Option } from "./select-field";
import TimerField from "./timer-field";
import ToggleRow from "./toggle-row";
import {
  type AspectMode,
  type CameraSize,
  type CaptureSettings,
  type CaptureSource,
  type Countdown,
  type LogoSize,
  type PositionPreset,
} from "../../lib/capture-settings";

type CaptureSettingsFormProps = {
  settings: CaptureSettings;
  screenSupported: boolean;
  disabled: boolean;
  onChange: (settings: CaptureSettings) => void;
};

const SOURCE_OPTIONS: readonly Option<CaptureSource>[] = [
  { value: "screen", label: "Screen" },
  { value: "camera", label: "Camera only" },
];
const ASPECT_OPTIONS: readonly Option<AspectMode>[] = [
  { value: "auto", label: "Auto" },
  { value: "landscape", label: "Landscape 16:9" },
  { value: "portrait", label: "Portrait 9:16" },
];
const COUNTDOWN_OPTIONS: readonly Option<Countdown>[] = [
  { value: "0", label: "No countdown" },
  { value: "3", label: "3 seconds" },
  { value: "5", label: "5 seconds" },
  { value: "10", label: "10 seconds" },
  { value: "15", label: "15 seconds" },
  { value: "30", label: "30 seconds" },
];
const POSITION_OPTIONS: readonly Option<PositionPreset | "custom">[] = [
  { value: "top-left", label: "Top left" },
  { value: "top-right", label: "Top right" },
  { value: "bottom-left", label: "Bottom left" },
  { value: "bottom-right", label: "Bottom right" },
  { value: "custom", label: "Custom" },
];
const SIZE_OPTIONS: readonly Option<CameraSize>[] = [
  { value: "small", label: "Small" },
  { value: "medium", label: "Medium" },
  { value: "large", label: "Large" },
];

const LOGO_SIZE_OPTIONS: readonly Option<LogoSize>[] = [
  { value: "tiny", label: "Tiny" },
  ...SIZE_OPTIONS,
];

export default function CaptureSettingsForm({
  settings,
  screenSupported,
  disabled,
  onChange,
}: CaptureSettingsFormProps) {
  const screenSource = settings.source === "screen";
  const sourceOptions = screenSupported
    ? SOURCE_OPTIONS
    : SOURCE_OPTIONS.filter((option) => option.value === "camera");

  function update(patch: Partial<CaptureSettings>) {
    onChange({ ...settings, ...patch });
  }

  return (
    <div className="space-y-3 [@media(pointer:fine)]:space-y-2.5">
      <div className="grid gap-2 sm:grid-flow-col sm:auto-cols-fr">
        <ToggleRow
          label="Microphone"
          icon={<IconMic size={14} />}
          checked={settings.microphone}
          disabled={disabled}
          onChange={(microphone) => update({ microphone })}
        />
        {screenSource && (
          <ToggleRow
            label="System audio"
            icon={<IconScreen size={14} />}
            checked={settings.systemAudio}
            disabled={disabled}
            onChange={(systemAudio) => update({ systemAudio })}
          />
        )}
      </div>
      <FieldRow>
        <SelectField
          label="Source"
          value={settings.source}
          options={sourceOptions}
          disabled={disabled}
          onChange={(source) => update({ source })}
        />
        <SelectField
          label="Ratio"
          value={settings.aspect}
          options={ASPECT_OPTIONS}
          disabled={disabled}
          onChange={(aspect) => update({ aspect })}
        />
        <SelectField
          label="Countdown"
          value={settings.countdown}
          options={COUNTDOWN_OPTIONS}
          disabled={disabled}
          onChange={(countdown) => update({ countdown })}
        />
      </FieldRow>
      {screenSource && (
        <CameraField
          settings={settings}
          positionOptions={POSITION_OPTIONS}
          sizeOptions={SIZE_OPTIONS}
          disabled={disabled}
          onChange={onChange}
        />
      )}
      <TimerField settings={settings} disabled={disabled} onChange={onChange} />
      <LogoField
        settings={settings}
        disabled={disabled}
        positionOptions={POSITION_OPTIONS}
        sizeOptions={LOGO_SIZE_OPTIONS}
        onChange={onChange}
      />
    </div>
  );
}
