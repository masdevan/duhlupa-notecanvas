"use client";

import IconCamera from "../icons/camera";
import IconMic from "../icons/mic";
import IconScreen from "../icons/screen";
import SelectField, { type Option } from "./select-field";
import ToggleRow from "./toggle-row";
import type {
  CameraPosition,
  CameraShape,
  CameraSize,
  CaptureSettings,
  CaptureSource,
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
const POSITION_OPTIONS: readonly Option<CameraPosition>[] = [
  { value: "top-left", label: "Top left" },
  { value: "top-right", label: "Top right" },
  { value: "bottom-left", label: "Bottom left" },
  { value: "bottom-right", label: "Bottom right" },
];
const SHAPE_OPTIONS: readonly Option<CameraShape>[] = [
  { value: "circle", label: "Circle" },
  { value: "rounded", label: "Rounded" },
];
const SIZE_OPTIONS: readonly Option<CameraSize>[] = [
  { value: "small", label: "Small" },
  { value: "medium", label: "Medium" },
  { value: "large", label: "Large" },
];

export default function CaptureSettingsForm({
  settings,
  screenSupported,
  disabled,
  onChange,
}: CaptureSettingsFormProps) {
  const screenSource = settings.source === "screen";
  const bubbleOptionsVisible = screenSource && settings.camera;
  const sourceOptions = screenSupported
    ? SOURCE_OPTIONS
    : SOURCE_OPTIONS.filter((option) => option.value === "camera");

  function update(patch: Partial<CaptureSettings>) {
    onChange({ ...settings, ...patch });
  }

  return (
    <div className="space-y-3 [@media(pointer:fine)]:space-y-2.5">
      <div className="grid gap-2 sm:grid-flow-col sm:auto-cols-fr">
        {screenSource && (
          <ToggleRow
            label="Camera"
            icon={<IconCamera size={14} />}
            checked={settings.camera}
            disabled={disabled}
            onChange={(camera) => update({ camera })}
          />
        )}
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
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <SelectField
          label="Source"
          value={settings.source}
          options={sourceOptions}
          disabled={disabled}
          onChange={(source) => update({ source })}
        />
        {bubbleOptionsVisible && (
          <>
            <SelectField
              label="Position"
              value={settings.cameraPosition}
              options={POSITION_OPTIONS}
              disabled={disabled}
              onChange={(cameraPosition) => update({ cameraPosition })}
            />
            <SelectField
              label="Shape"
              value={settings.cameraShape}
              options={SHAPE_OPTIONS}
              disabled={disabled}
              onChange={(cameraShape) => update({ cameraShape })}
            />
            <SelectField
              label="Size"
              value={settings.cameraSize}
              options={SIZE_OPTIONS}
              disabled={disabled}
              onChange={(cameraSize) => update({ cameraSize })}
            />
          </>
        )}
      </div>
    </div>
  );
}
