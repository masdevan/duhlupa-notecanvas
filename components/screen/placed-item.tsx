"use client";

import { useRef, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import type { Placement } from "../../lib/capture-settings";
import {
  CAMERA_MARGIN_RATIO,
  placementFromCenter,
} from "../../lib/video-compositor";

type PlacedItemProps = {
  placement: Placement;
  ratio: number;
  aspect?: number;
  label: string;
  onMove?: (placement: Placement) => void;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
};

const DEFAULT_ASPECT = 16 / 9;
const KEY_STEP = 0.04;

function clampUnit(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function toPercent(
  placement: Placement,
  ratio: number,
  aspect: number,
): CSSProperties {
  const shortSide = Math.min(1, aspect);
  const sideHeight = ratio * shortSide * 100;
  const sideWidth = sideHeight / aspect;
  const marginHeight = CAMERA_MARGIN_RATIO * shortSide * 100;
  const marginWidth = marginHeight / aspect;
  return {
    height: `${sideHeight}%`,
    aspectRatio: "1",
    left: `${marginWidth + placement.x * (100 - sideWidth - marginWidth * 2)}%`,
    top: `${marginHeight + placement.y * (100 - sideHeight - marginHeight * 2)}%`,
  };
}

const KEY_DELTAS: Record<string, Placement> = {
  ArrowLeft: { x: -KEY_STEP, y: 0 },
  ArrowRight: { x: KEY_STEP, y: 0 },
  ArrowUp: { x: 0, y: -KEY_STEP },
  ArrowDown: { x: 0, y: KEY_STEP },
};

export default function PlacedItem({
  placement,
  ratio,
  aspect = DEFAULT_ASPECT,
  label,
  onMove,
  className = "",
  style,
  children,
}: PlacedItemProps) {
  const grabRef = useRef<{ x: number; y: number } | null>(null);
  const draggable = onMove !== undefined;

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!draggable) {
      return;
    }
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    grabRef.current = {
      x: event.clientX - (rect.left + rect.width / 2),
      y: event.clientY - (rect.top + rect.height / 2),
    };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {}
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const grab = grabRef.current;
    const stage = event.currentTarget.parentElement;
    if (!grab || !stage || !onMove) {
      return;
    }
    const rect = stage.getBoundingClientRect();
    onMove(
      placementFromCenter(
        rect.width,
        rect.height,
        ratio * Math.min(rect.width, rect.height),
        {
          x: event.clientX - rect.left - grab.x,
          y: event.clientY - rect.top - grab.y,
        },
      ),
    );
  }

  function handlePointerEnd() {
    grabRef.current = null;
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const delta = KEY_DELTAS[event.key];
    if (!delta || !onMove) {
      return;
    }
    event.preventDefault();
    onMove({
      x: clampUnit(placement.x + delta.x),
      y: clampUnit(placement.y + delta.y),
    });
  }

  return (
    <div
      role={draggable ? "button" : "img"}
      aria-label={label}
      aria-roledescription={draggable ? "draggable" : undefined}
      tabIndex={draggable ? 0 : undefined}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onKeyDown={handleKeyDown}
      className={`absolute ${
        draggable ? "cursor-grab touch-none select-none active:cursor-grabbing" : ""
      } ${className}`}
      style={{ ...toPercent(placement, ratio, aspect), ...style }}
    >
      {children}
    </div>
  );
}
