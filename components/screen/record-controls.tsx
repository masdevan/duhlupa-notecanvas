"use client";

import IconCamera from "../icons/camera";
import IconClose from "../icons/close";
import IconStop from "../icons/stop";
import { formatDuration } from "../../lib/recordings";

export type CaptureStatus = "idle" | "starting" | "recording" | "saving";

type RecordControlsProps = {
  status: CaptureStatus;
  elapsedMs: number;
  summary: string;
  error: string | null;
  supported: boolean;
  onStart: () => void;
  onStop: () => void;
  onCancel: () => void;
};

const STATUS_TEXT: Record<CaptureStatus, string> = {
  idle: "Ready to record",
  starting: "Starting...",
  recording: "Recording...",
  saving: "Saving...",
};

export default function RecordControls({
  status,
  elapsedMs,
  summary,
  error,
  supported,
  onStart,
  onStop,
  onCancel,
}: RecordControlsProps) {
  const recording = status === "recording";
  const busy = status === "starting" || status === "saving";

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={recording ? "Stop recording" : "Start recording"}
          disabled={!supported || busy}
          onClick={recording ? onStop : onStart}
          className={`flex h-12 min-w-0 flex-1 cursor-pointer items-center justify-center gap-2.5 rounded-full bg-red-500 px-5 font-mono text-sm text-white shadow-lg shadow-red-500/20 transition-colors hover:bg-red-400 disabled:cursor-default disabled:opacity-40 disabled:hover:bg-red-500 [@media(pointer:fine)]:h-10 [@media(pointer:fine)]:text-xs ${
            recording ? "ring-4 ring-red-500/30 [@media(pointer:fine)]:ring-2" : ""
          }`}
        >
          {recording ? (
            <IconStop size={16} />
          ) : (
            <IconCamera size={18} />
          )}
          <span>{recording ? "Stop" : "Start recording"}</span>
          {(recording || status === "saving") && (
            <span aria-label="Elapsed time" className="tabular-nums opacity-90">
              {formatDuration(elapsedMs)}
            </span>
          )}
        </button>
        {recording && (
          <button
            type="button"
            aria-label="Cancel recording"
            onClick={onCancel}
            className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full border border-foreground/15 text-foreground/60 transition-colors hover:bg-tab-active hover:text-foreground [@media(pointer:fine)]:h-10 [@media(pointer:fine)]:w-10"
          >
            <IconClose size={16} />
          </button>
        )}
      </div>
      <p className="truncate text-center font-mono text-[11px] text-foreground/40">
        {supported ? STATUS_TEXT[status] : "Not supported in this browser"}
        {" · "}
        {summary}
      </p>
      {error && (
        <p role="alert" className="text-center font-mono text-xs text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
