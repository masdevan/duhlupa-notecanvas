"use client";

import IconDownload from "../icons/download";
import IconPause from "../icons/pause";
import IconPlay from "../icons/play";
import IconTrash from "../icons/trash";
import {
  formatDuration,
  formatFileSize,
  formatRecordingDate,
} from "../../lib/recordings";
import type { Recording } from "../../lib/types";

type RecordingItemProps = {
  recording: Recording;
  active: boolean;
  playing: boolean;
  currentMs: number;
  failed: boolean;
  downloadDisabled: boolean;
  onToggle: () => void;
  onDownload: () => void;
  onDelete: () => void;
};

export default function RecordingItem({
  recording,
  active,
  playing,
  currentMs,
  failed,
  downloadDisabled,
  onToggle,
  onDownload,
  onDelete,
}: RecordingItemProps) {
  const progress = active
    ? Math.min(currentMs / Math.max(recording.durationMs, 1), 1)
    : 0;

  return (
    <li className="flex items-center gap-3 rounded-sm border border-foreground/15 bg-foreground/[0.05] px-3 py-2 [@media(pointer:fine)]:py-1.5">
      <button
        type="button"
        aria-label={`${playing ? "Pause" : "Play"} ${recording.name}`}
        onClick={onToggle}
        className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-accent text-base transition-colors hover:brightness-110 [@media(pointer:fine)]:h-8 [@media(pointer:fine)]:w-8"
      >
        {playing ? <IconPause size={14} /> : <IconPlay size={14} />}
      </button>
      <div className="min-w-0 flex-1">
        <p className="truncate font-mono text-xs text-foreground">
          {recording.name}
        </p>
        <p className="truncate font-mono text-[11px] text-foreground/40">
          {formatRecordingDate(recording.createdAt)} ·{" "}
          {active
            ? `${formatDuration(currentMs)} / ${formatDuration(recording.durationMs)}`
            : formatDuration(recording.durationMs)}{" "}
          · {formatFileSize(recording.size)}
        </p>
        <div
          role="progressbar"
          aria-label="Playback progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
          className="mt-2 h-1 w-full [@media(pointer:fine)]:mt-1.5 overflow-hidden rounded-full bg-foreground/15"
        >
          <div
            className="h-full rounded-full bg-accent"
            style={{ width: `${progress * 100}%` }}
          />
        </div>
        {failed && (
          <p role="alert" className="mt-1 font-mono text-[11px] text-red-400">
            Audio is not available
          </p>
        )}
      </div>
      <button
        type="button"
        aria-label={`Download ${recording.name}`}
        disabled={downloadDisabled}
        onClick={onDownload}
        className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-sm text-foreground/40 transition-colors hover:bg-foreground/10 hover:text-foreground disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent [@media(pointer:fine)]:h-8 [@media(pointer:fine)]:w-8"
      >
        <IconDownload size={16} />
      </button>
      <button
        type="button"
        aria-label={`Delete ${recording.name}`}
        onClick={onDelete}
        className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-sm text-foreground/40 transition-colors hover:bg-red-500/10 hover:text-red-400 [@media(pointer:fine)]:h-8 [@media(pointer:fine)]:w-8"
      >
        <IconTrash size={16} />
      </button>
    </li>
  );
}
