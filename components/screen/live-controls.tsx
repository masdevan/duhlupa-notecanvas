"use client";

import { POSITION_OPTIONS, TIMER_STYLE_OPTIONS } from "./capture-options";
import FieldRow from "./field-row";
import SelectField from "./select-field";
import {
  PRESET_PLACEMENTS,
  findPositionPreset,
  type CaptureSettings,
} from "../../lib/capture-settings";
import type { LiveOverlayPatch } from "../../lib/video-recorder";

type LiveControlsProps = {
  settings: CaptureSettings;
  onChange: (patch: LiveOverlayPatch) => void;
};

export default function LiveControls({ settings, onChange }: LiveControlsProps) {
  const showCamera = settings.source === "screen" && settings.camera;
  const showLogo = settings.logo !== null;
  if (!showCamera && !showLogo && !settings.timer) {
    return null;
  }

  return (
    <FieldRow>
      {showCamera && (
        <SelectField
          label="Camera position"
          value={findPositionPreset(settings.cameraPlacement) ?? "custom"}
          options={POSITION_OPTIONS}
          onChange={(position) => {
            if (position !== "custom") {
              onChange({ cameraPlacement: PRESET_PLACEMENTS[position] });
            }
          }}
        />
      )}
      {showLogo && (
        <SelectField
          label="Logo position"
          value={findPositionPreset(settings.logoPlacement) ?? "custom"}
          options={POSITION_OPTIONS}
          onChange={(position) => {
            if (position !== "custom") {
              onChange({ logoPlacement: PRESET_PLACEMENTS[position] });
            }
          }}
        />
      )}
      {settings.timer && (
        <SelectField
          label="Timer style"
          value={settings.timerStyle}
          options={TIMER_STYLE_OPTIONS}
          onChange={(timerStyle) => onChange({ timerStyle })}
        />
      )}
    </FieldRow>
  );
}
