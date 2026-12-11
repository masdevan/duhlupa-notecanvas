"use client";

import { MAX_ZOOM } from "../../lib/drawing-view";

type DrawZoomControlsProps = {
  zoom: number;
  minZoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
};

const BUTTON_CLASS =
  "flex h-10 min-w-10 cursor-pointer items-center justify-center px-2 font-mono text-xs text-foreground/70 transition-colors hover:bg-tab-active hover:text-foreground disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent md:h-8 md:min-w-8";

export default function DrawZoomControls({
  zoom,
  minZoom,
  onZoomIn,
  onZoomOut,
  onReset,
}: DrawZoomControlsProps) {
  return (
    <div className="absolute bottom-3 right-10 z-20 flex items-center divide-x divide-edge overflow-hidden rounded-sm border border-edge bg-raised/90 shadow-lg">
      <button
        type="button"
        aria-label="Zoom out"
        disabled={zoom <= minZoom}
        onClick={onZoomOut}
        className={BUTTON_CLASS}
      >
        −
      </button>
      <button
        type="button"
        aria-label="Reset zoom"
        onClick={onReset}
        className={`${BUTTON_CLASS} w-14`}
      >
        {Math.round(zoom * 100)}%
      </button>
      <button
        type="button"
        aria-label="Zoom in"
        disabled={zoom >= MAX_ZOOM}
        onClick={onZoomIn}
        className={BUTTON_CLASS}
      >
        +
      </button>
    </div>
  );
}
