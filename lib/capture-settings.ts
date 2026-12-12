export const CAPTURE_SOURCES = ["screen", "camera"] as const;
export const CAMERA_POSITIONS = [
  "top-left",
  "top-right",
  "bottom-left",
  "bottom-right",
] as const;
export const CAMERA_SHAPES = ["circle", "rounded"] as const;
export const CAMERA_SIZES = ["small", "medium", "large"] as const;

export type CaptureSource = (typeof CAPTURE_SOURCES)[number];
export type CameraPosition = (typeof CAMERA_POSITIONS)[number];
export type CameraShape = (typeof CAMERA_SHAPES)[number];
export type CameraSize = (typeof CAMERA_SIZES)[number];

export type CaptureSettings = {
  source: CaptureSource;
  camera: boolean;
  microphone: boolean;
  systemAudio: boolean;
  cameraPosition: CameraPosition;
  cameraShape: CameraShape;
  cameraSize: CameraSize;
};

export const DEFAULT_CAPTURE_SETTINGS: CaptureSettings = {
  source: "screen",
  camera: true,
  microphone: true,
  systemAudio: false,
  cameraPosition: "bottom-left",
  cameraShape: "circle",
  cameraSize: "medium",
};

const STORAGE_KEY = "duhlupa-capture-settings";

function pickOption<T extends string>(
  value: unknown,
  options: readonly T[],
  fallback: T,
): T {
  return options.includes(value as T) ? (value as T) : fallback;
}

function pickFlag(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

export function usesCamera(settings: CaptureSettings): boolean {
  return settings.source === "camera" || settings.camera;
}

export function describeCapture(settings: CaptureSettings): string {
  const parts = [settings.source === "screen" ? "Screen" : "Camera"];
  if (settings.source === "screen" && settings.camera) {
    parts.push("camera");
  }
  if (settings.source === "screen" && settings.systemAudio) {
    parts.push("system audio");
  }
  parts.push(settings.microphone ? "microphone" : "no microphone");
  return parts.join(" + ");
}

export function normalizeCaptureSettings(value: unknown): CaptureSettings {
  const entry =
    value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const defaults = DEFAULT_CAPTURE_SETTINGS;
  return {
    source: pickOption(entry.source, CAPTURE_SOURCES, defaults.source),
    camera: pickFlag(entry.camera, defaults.camera),
    microphone: pickFlag(entry.microphone, defaults.microphone),
    systemAudio: pickFlag(entry.systemAudio, defaults.systemAudio),
    cameraPosition: pickOption(
      entry.cameraPosition,
      CAMERA_POSITIONS,
      defaults.cameraPosition,
    ),
    cameraShape: pickOption(
      entry.cameraShape,
      CAMERA_SHAPES,
      defaults.cameraShape,
    ),
    cameraSize: pickOption(entry.cameraSize, CAMERA_SIZES, defaults.cameraSize),
  };
}

export function loadCaptureSettings(): CaptureSettings {
  try {
    return normalizeCaptureSettings(
      JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null"),
    );
  } catch {
    return DEFAULT_CAPTURE_SETTINGS;
  }
}

export function saveCaptureSettings(settings: CaptureSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {}
}

export function clearCaptureSettings() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {}
}
