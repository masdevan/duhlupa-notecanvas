"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import IconCamera from "../icons/camera";
import IconScreen from "../icons/screen";
import type { CaptureSettings } from "../../lib/capture-settings";
import {
  CAMERA_MARGIN_RATIO,
  CAMERA_ROUNDED_RADIUS_RATIO,
  CAMERA_SIZE_RATIOS,
} from "../../lib/video-compositor";

type CapturePreviewProps = {
  settings: CaptureSettings;
  stream: MediaStream | null;
  cameraFailed: boolean;
};

const ASPECT_RATIO = 16 / 9;

function CameraVideo({
  stream,
  className,
  style,
}: {
  stream: MediaStream;
  className: string;
  style?: CSSProperties;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (video) {
      video.srcObject = stream;
    }
  }, [stream]);

  return (
    <video
      ref={videoRef}
      aria-label="Camera preview"
      autoPlay
      muted
      playsInline
      className={className}
      style={style}
    />
  );
}

function bubbleStyle(settings: CaptureSettings): CSSProperties {
  const margin = CAMERA_MARGIN_RATIO * 100;
  const horizontalMargin = margin / ASPECT_RATIO;
  const diameter = CAMERA_SIZE_RATIOS[settings.cameraSize] * 100;
  return {
    height: `${diameter}%`,
    aspectRatio: "1",
    borderRadius:
      settings.cameraShape === "circle"
        ? "9999px"
        : `${CAMERA_ROUNDED_RADIUS_RATIO * 100}%`,
    [settings.cameraPosition.startsWith("top") ? "top" : "bottom"]:
      `${margin}%`,
    [settings.cameraPosition.endsWith("left") ? "left" : "right"]:
      `${horizontalMargin}%`,
  };
}

export default function CapturePreview({
  settings,
  stream,
  cameraFailed,
}: CapturePreviewProps) {
  const screenSource = settings.source === "screen";
  const showCamera = stream !== null && (!screenSource || settings.camera);

  return (
    <div
      role="group"
      aria-label="Recording preview"
      className="relative aspect-video w-full overflow-hidden rounded-sm border border-foreground/15 bg-black"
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
      {showCamera && screenSource && (
        <CameraVideo
          stream={stream}
          className="absolute -scale-x-100 border border-white/80 object-cover"
          style={bubbleStyle(settings)}
        />
      )}
      {showCamera && !screenSource && (
        <CameraVideo
          stream={stream}
          className="h-full w-full -scale-x-100 object-cover"
        />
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
