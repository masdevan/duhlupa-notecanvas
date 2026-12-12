import type { AspectMode } from "./capture-settings";

export type DeviceScreen = {
  width: number;
  height: number;
};

export const LANDSCAPE_RATIO = 16 / 9;
export const PORTRAIT_RATIO = 9 / 16;

function hasSize(device: DeviceScreen | null): device is DeviceScreen {
  return device !== null && device.width > 0 && device.height > 0;
}

export function resolveAspectRatio(
  mode: AspectMode,
  device: DeviceScreen | null,
): number {
  if (mode === "landscape") {
    return LANDSCAPE_RATIO;
  }
  if (mode === "portrait") {
    return PORTRAIT_RATIO;
  }
  return hasSize(device) ? device.width / device.height : LANDSCAPE_RATIO;
}

export function isPortraitOutput(
  mode: AspectMode,
  device: DeviceScreen | null,
): boolean {
  return resolveAspectRatio(mode, device) < 1;
}
