"use client";

import { useEffect, useRef } from "react";
import { STAGE_MAX_HEIGHT_VH } from "./capture-preview";

type LivePreviewProps = {
  canvas: HTMLCanvasElement;
};

export default function LivePreview({ canvas }: LivePreviewProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const aspect = canvas.width / canvas.height;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) {
      return;
    }
    host.replaceChildren(canvas);
    return () => host.replaceChildren();
  }, [canvas]);

  return (
    <div
      ref={hostRef}
      role="img"
      aria-label="Live preview"
      style={{
        aspectRatio: String(aspect),
        maxWidth: `${STAGE_MAX_HEIGHT_VH * aspect}vh`,
      }}
      className="mx-auto w-full overflow-hidden rounded-sm border border-foreground/15 bg-black [&>canvas]:block [&>canvas]:h-full [&>canvas]:w-full"
    />
  );
}
