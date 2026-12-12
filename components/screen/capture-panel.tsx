"use client";

import CapturePreview from "./capture-preview";
import CaptureSettingsForm from "./capture-settings-form";
import RecordControls, { type CaptureStatus } from "./record-controls";
import { useCameraPreview } from "./use-camera-preview";
import {
  describeCapture,
  usesCamera,
  type CaptureSettings,
} from "../../lib/capture-settings";

type CapturePanelProps = {
  settings: CaptureSettings;
  status: CaptureStatus;
  elapsedMs: number;
  error: string | null;
  supported: boolean;
  screenSupported: boolean;
  onSettingsChange: (settings: CaptureSettings) => void;
  onStart: () => void;
  onStop: () => void;
};

export default function CapturePanel({
  settings,
  status,
  elapsedMs,
  error,
  supported,
  screenSupported,
  onSettingsChange,
  onStart,
  onStop,
}: CapturePanelProps) {
  const idle = status === "idle";
  const preview = useCameraPreview(idle && supported && usesCamera(settings));

  const controls = (
    <RecordControls
      status={status}
      elapsedMs={elapsedMs}
      summary={describeCapture(settings)}
      error={error}
      supported={supported}
      onStart={onStart}
      onStop={onStop}
    />
  );

  return (
    <div className="shrink-0 p-3 md:p-4 [@media(pointer:fine)]:p-3">
      <div className="mx-auto w-full max-w-xl space-y-4 [@media(pointer:fine)]:space-y-3">
        {idle && (
          <CapturePreview
            settings={settings}
            stream={preview.stream}
            cameraFailed={preview.failed}
            onPlacementChange={(patch) => onSettingsChange({ ...settings, ...patch })}
          />
        )}
        {controls}
        {idle && (
          <CaptureSettingsForm
            settings={settings}
            screenSupported={screenSupported}
            disabled={!supported}
            onChange={onSettingsChange}
          />
        )}
      </div>
    </div>
  );
}
