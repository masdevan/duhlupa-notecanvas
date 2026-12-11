"use client";

import IconClose from "../icons/close";
import IconMic from "../icons/mic";
import IconStop from "../icons/stop";
import Waveform from "./waveform";
import { formatDuration } from "../../lib/recordings";
import { toLiveBars } from "../../lib/waveform";

export type RecorderStatus = "idle" | "starting" | "recording" | "saving";

type RecorderPanelProps = {
  status: RecorderStatus;
  elapsedMs: number;
  levels: number[];
  error: string | null;
  supported: boolean;
  onStart: () => void;
  onStop: () => void;
  onCancel: () => void;
};

const STATUS_TEXT: Record<RecorderStatus, string> = {
  idle: "Tap to record",
  starting: "Starting...",
  recording: "Recording...",
  saving: "Saving...",
};

export default function RecorderPanel({
  status,
  elapsedMs,
  levels,
  error,
  supported,
  onStart,
  onStop,
  onCancel,
}: RecorderPanelProps) {
  const recording = status === "recording";
  const busy = status === "starting" || status === "saving";

  return (
    <div className="shrink-0 border-b border-foreground/15 bg-card p-3 md:p-4 [@media(pointer:fine)]:p-3">
      <div className="flex items-center gap-4 [@media(pointer:fine)]:gap-3">
        <button
          type="button"
          aria-label={recording ? "Stop recording" : "Start recording"}
          disabled={!supported || busy}
          onClick={recording ? onStop : onStart}
          className={`flex h-14 w-14 shrink-0 cursor-pointer items-center justify-center rounded-full text-white [@media(pointer:fine)]:h-10 [@media(pointer:fine)]:w-10 transition-colors disabled:cursor-default disabled:opacity-40 ${
            recording
              ? "animate-pulse bg-red-500 ring-4 ring-red-500/30 [@media(pointer:fine)]:ring-2"
              : "bg-red-500 hover:bg-red-400"
          }`}
        >
          {recording ? <IconStop size={18} /> : <IconMic size={18} />}
        </button>
        <div className="min-w-0 flex-1">
          <p
            aria-label="Elapsed time"
            className="font-mono text-2xl tabular-nums text-foreground [@media(pointer:fine)]:text-lg"
          >
            {formatDuration(elapsedMs)}
          </p>
          <p className="font-mono text-[11px] text-foreground/40">
            {supported ? STATUS_TEXT[status] : "Not supported in this browser"}
          </p>
        </div>
        {recording && (
          <button
            type="button"
            aria-label="Cancel recording"
            onClick={onCancel}
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-sm text-foreground/50 transition-colors hover:bg-tab-active hover:text-foreground [@media(pointer:fine)]:h-8 [@media(pointer:fine)]:w-8"
          >
            <IconClose size={16} />
          </button>
        )}
      </div>
      {recording && (
        <div className="mt-3 [@media(pointer:fine)]:mt-2">
          <Waveform bars={toLiveBars(levels)} label="Live input level" />
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 font-mono text-xs text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
