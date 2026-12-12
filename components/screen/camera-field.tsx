"use client";

import IconCamera from "../icons/camera";
import FieldRow from "./field-row";
import SelectField, { type Option } from "./select-field";
import ToggleField from "./toggle-field";
import {
  PRESET_PLACEMENTS,
  findPositionPreset,
  type CameraShape,
  type CameraSize,
  type CaptureSettings,
  type PositionPreset,
} from "../../lib/capture-settings";

type CameraFieldProps = {
  settings: CaptureSettings;
  positionOptions: readonly Option<PositionPreset | "custom">[];
  sizeOptions: readonly Option<CameraSize>[];
  disabled: boolean;
  onChange: (settings: CaptureSettings) => void;
};

const SHAPE_OPTIONS: readonly Option<CameraShape>[] = [
  { value: "circle", label: "Circle" },
  { value: "rounded", label: "Rounded" },
];

export default function CameraField({
  settings,
  positionOptions,
  sizeOptions,
  disabled,
  onChange,
}: CameraFieldProps) {
  return (
    <FieldRow>
      <ToggleField
        caption="Show"
        label="Camera"
        icon={<IconCamera size={14} />}
        checked={settings.camera}
        disabled={disabled}
        onChange={(camera) => onChange({ ...settings, camera })}
      />
      {settings.camera && (
        <>
          <SelectField
            label="Position"
            value={findPositionPreset(settings.cameraPlacement) ?? "custom"}
            options={positionOptions}
            disabled={disabled}
            onChange={(position) => {
              if (position !== "custom") {
                onChange({
                  ...settings,
                  cameraPlacement: PRESET_PLACEMENTS[position],
                });
              }
            }}
          />
          <SelectField
            label="Shape"
            value={settings.cameraShape}
            options={SHAPE_OPTIONS}
            disabled={disabled}
            onChange={(cameraShape) => onChange({ ...settings, cameraShape })}
          />
          <SelectField
            label="Size"
            value={settings.cameraSize}
            options={sizeOptions}
            disabled={disabled}
            onChange={(cameraSize) => onChange({ ...settings, cameraSize })}
          />
        </>
      )}
    </FieldRow>
  );
}
