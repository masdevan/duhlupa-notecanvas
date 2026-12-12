export const CAPTURE_SOURCES = ["screen", "camera"] as const;
export const POSITION_PRESETS = [
  "top-left",
  "top-right",
  "bottom-left",
  "bottom-right",
] as const;
export const ASPECT_MODES = ["auto", "landscape", "portrait"] as const;
export const CAMERA_SHAPES = ["circle", "rounded"] as const;
export const CAMERA_SIZES = ["small", "medium", "large"] as const;
export const LOGO_SIZES = ["tiny", "small", "medium", "large"] as const;
export const TIMER_STYLES = ["pill", "square", "red", "outline", "text"] as const;
export const TIMER_SIZES = ["small", "medium", "large"] as const;
export const TIMER_OPACITIES = ["100", "75", "50", "25"] as const;
export const COUNTDOWNS = ["0", "3", "5", "10", "15", "30"] as const;

export type CaptureSource = (typeof CAPTURE_SOURCES)[number];
export type PositionPreset = (typeof POSITION_PRESETS)[number];
export type AspectMode = (typeof ASPECT_MODES)[number];
export type Placement = { x: number; y: number };
export type CameraShape = (typeof CAMERA_SHAPES)[number];
export type CameraSize = (typeof CAMERA_SIZES)[number];
export type LogoSize = (typeof LOGO_SIZES)[number];
export type TimerStyle = (typeof TIMER_STYLES)[number];
export type TimerSize = (typeof TIMER_SIZES)[number];
export type TimerOpacity = (typeof TIMER_OPACITIES)[number];
export type Countdown = (typeof COUNTDOWNS)[number];

export type CaptureSettings = {
  source: CaptureSource;
  camera: boolean;
  microphone: boolean;
  systemAudio: boolean;
  aspect: AspectMode;
  countdown: Countdown;
  cameraPlacement: Placement;
  cameraShape: CameraShape;
  cameraSize: CameraSize;
  timer: boolean;
  timerStyle: TimerStyle;
  timerSize: TimerSize;
  timerOpacity: TimerOpacity;
  logo: string | null;
  logoPlacement: Placement;
  logoSize: LogoSize;
};

export const PRESET_PLACEMENTS: Record<PositionPreset, Placement> = {
  "top-left": { x: 0, y: 0 },
  "top-right": { x: 1, y: 0 },
  "bottom-left": { x: 0, y: 1 },
  "bottom-right": { x: 1, y: 1 },
};

export const DEFAULT_CAPTURE_SETTINGS: CaptureSettings = {
  source: "screen",
  camera: true,
  microphone: true,
  systemAudio: false,
  aspect: "auto",
  countdown: "5",
  cameraPlacement: PRESET_PLACEMENTS["bottom-left"],
  cameraShape: "circle",
  cameraSize: "medium",
  timer: false,
  timerStyle: "pill",
  timerSize: "medium",
  timerOpacity: "100",
  logo: null,
  logoPlacement: PRESET_PLACEMENTS["top-right"],
  logoSize: "medium",
};

const MAX_LOGO_LENGTH = 1_500_000;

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

function clampUnit(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function pickPlacement(value: unknown, fallback: Placement): Placement {
  if (!value || typeof value !== "object") {
    return fallback;
  }
  const { x, y } = value as Record<string, unknown>;
  if (
    typeof x !== "number" ||
    typeof y !== "number" ||
    !Number.isFinite(x) ||
    !Number.isFinite(y)
  ) {
    return fallback;
  }
  return { x: clampUnit(x), y: clampUnit(y) };
}

function pickLogo(value: unknown): string | null {
  return typeof value === "string" &&
    value.startsWith("data:image/") &&
    value.length <= MAX_LOGO_LENGTH
    ? value
    : null;
}

export function findPositionPreset(placement: Placement): PositionPreset | null {
  return (
    POSITION_PRESETS.find((preset) => {
      const target = PRESET_PLACEMENTS[preset];
      return target.x === placement.x && target.y === placement.y;
    }) ?? null
  );
}

export function getCountdownSeconds(settings: CaptureSettings): number {
  return Number(settings.countdown);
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
    aspect: pickOption(entry.aspect, ASPECT_MODES, defaults.aspect),
    countdown: pickOption(entry.countdown, COUNTDOWNS, defaults.countdown),
    cameraPlacement: pickPlacement(
      entry.cameraPlacement,
      PRESET_PLACEMENTS[
        pickOption(
          entry.cameraPosition,
          POSITION_PRESETS,
          "bottom-left",
        )
      ],
    ),
    cameraShape: pickOption(
      entry.cameraShape,
      CAMERA_SHAPES,
      defaults.cameraShape,
    ),
    cameraSize: pickOption(entry.cameraSize, CAMERA_SIZES, defaults.cameraSize),
    timer: pickFlag(entry.timer, defaults.timer),
    timerStyle: pickOption(entry.timerStyle, TIMER_STYLES, defaults.timerStyle),
    timerSize: pickOption(entry.timerSize, TIMER_SIZES, defaults.timerSize),
    timerOpacity: pickOption(
      entry.timerOpacity,
      TIMER_OPACITIES,
      defaults.timerOpacity,
    ),
    logo: pickLogo(entry.logo),
    logoPlacement: pickPlacement(entry.logoPlacement, defaults.logoPlacement),
    logoSize: pickOption(entry.logoSize, LOGO_SIZES, defaults.logoSize),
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
