"use client";

import { useEffect, useRef, type CSSProperties } from "react";

type CameraVideoProps = {
  stream: MediaStream;
  className: string;
  style?: CSSProperties;
};

export default function CameraVideo({
  stream,
  className,
  style,
}: CameraVideoProps) {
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
