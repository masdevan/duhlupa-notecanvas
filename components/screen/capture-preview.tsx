"use client";

import type { CSSProperties } from "react";
import IconCamera from "../icons/camera";
import IconScreen from "../icons/screen";
import CameraVideo from "./camera-video";
import PlacedItem from "./placed-item";
import { useDeviceScreen } from "./use-device-screen";
import { resolveAspectRatio } from "../../lib/capture-aspect";
import type { CaptureSettings } from "../../lib/capture-settings";
import { formatDuration } from "../../lib/recordings";
import {
  CAMERA_ROUNDED_RADIUS_RATIO,
  CAMERA_SIZE_RATIOS,
  LOGO_SIZE_RATIOS,
} from "../../lib/video-compositor";
import {
  TIMER_APPEARANCES,
  TIMER_BORDER_RATIO,
  TIMER_BOTTOM_RATIO,
  TIMER_FONT_RATIO,
  TIMER_HEIGHT_RATIOS,
  TIMER_PADDING_RATIO,
  TIMER_SHADOW_COLOR,
  TIMER_SHADOW_RATIO,
  timerAlpha,
} from "../../lib/timer-style";

export const STAGE_MAX_HEIGHT_VH = 60;

function timerStyleFor(
  settings: CaptureSettings,
  aspect: number,
): CSSProperties {
  const look = TIMER_APPEARANCES[settings.timerStyle];
  const shortSide = Math.min(1, aspect);
  const heightRatio = TIMER_HEIGHT_RATIOS[settings.timerSize] * shortSide;
  const emPerHeight = 1 / TIMER_FONT_RATIO;
  return {
    bottom: `${TIMER_BOTTOM_RATIO * 100}%`,
    height: `${heightRatio * 100}%`,
    fontSize: `${(heightRatio * TIMER_FONT_RATIO * 100) / aspect}cqw`,
    paddingInline: `${(TIMER_PADDING_RATIO / 2) * emPerHeight}em`,
    opacity: timerAlpha(settings.timerOpacity),
    color: look.color,
    background: look.background ?? undefined,
    border: look.border
      ? `${TIMER_BORDER_RATIO * emPerHeight}em solid ${look.border}`
      : undefined,
    borderRadius: `${look.radius * emPerHeight}em`,
    textShadow: look.shadow
      ? `0 0 ${TIMER_SHADOW_RATIO * emPerHeight}em ${TIMER_SHADOW_COLOR}`
      : undefined,
  };
}

export type PlacementPatch = Partial<
  Pick<CaptureSettings, "cameraPlacement" | "logoPlacement">
>;

type CapturePreviewProps = {
  settings: CaptureSettings;
  stream: MediaStream | null;
  cameraFailed: boolean;
  elapsedMs?: number;
  onPlacementChange?: (patch: PlacementPatch) => void;
};

export default function CapturePreview({
  settings,
  stream,
  cameraFailed,
  elapsedMs = 0,
  onPlacementChange,
}: CapturePreviewProps) {
  const device = useDeviceScreen();
  const aspect = resolveAspectRatio(settings.aspect, device);
  const screenSource = settings.source === "screen";
  const showCamera = stream !== null && (!screenSource || settings.camera);
  const radius =
    settings.cameraShape === "circle"
      ? "9999px"
      : `${CAMERA_ROUNDED_RADIUS_RATIO * 100}%`;

  return (
    <div
      role="group"
      aria-label="Recording preview"
      style={{
        aspectRatio: String(aspect),
        maxWidth: `${STAGE_MAX_HEIGHT_VH * aspect}vh`,
      }}
      className="relative mx-auto w-full overflow-hidden rounded-sm border border-foreground/15 bg-black [container-type:inline-size]"
    >
      {screenSource ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-foreground/30">
          <IconScreen size={28} />
          <span className="font-mono text-[11px]">Your screen</span>
        </div>
      ) : (
        !showCamera && (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-foreground/30">
            <IconCamera size={28} />
            <span className="font-mono text-[11px]">Your camera</span>
          </div>
        )
      )}
      {showCamera && !screenSource && (
        <CameraVideo
          stream={stream}
          className="h-full w-full -scale-x-100 object-cover"
        />
      )}
      {settings.logo && (
        <PlacedItem
          label="Logo"
          placement={settings.logoPlacement}
          ratio={LOGO_SIZE_RATIOS[settings.logoSize]}
          aspect={aspect}
          onMove={
            onPlacementChange
              ? (logoPlacement) => onPlacementChange({ logoPlacement })
              : undefined
          }
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={settings.logo}
            alt=""
            draggable={false}
            className="pointer-events-none h-full w-full object-contain"
          />
        </PlacedItem>
      )}
      {showCamera && screenSource && (
        <PlacedItem
          label="Camera bubble"
          placement={settings.cameraPlacement}
          ratio={CAMERA_SIZE_RATIOS[settings.cameraSize]}
          aspect={aspect}
          onMove={
            onPlacementChange
              ? (cameraPlacement) => onPlacementChange({ cameraPlacement })
              : undefined
          }
          className="overflow-hidden border border-white/80"
          style={{ borderRadius: radius }}
        >
          <CameraVideo
            stream={stream}
            className="pointer-events-none h-full w-full -scale-x-100 object-cover"
          />
        </PlacedItem>
      )}
      {settings.timer && (
        <span
          aria-label="Timer preview"
          style={timerStyleFor(settings, aspect)}
          className="pointer-events-none absolute left-1/2 flex -translate-x-1/2 items-center whitespace-nowrap font-mono tabular-nums"
        >
          {formatDuration(elapsedMs)}
        </span>
      )}
      {cameraFailed && (
        <p
          role="alert"
          className="absolute inset-x-2 bottom-2 rounded-sm bg-black/70 px-2 py-1 font-mono text-[11px] text-red-400"
        >
          Camera is not available
        </p>
      )}
    </div>
  );
}
