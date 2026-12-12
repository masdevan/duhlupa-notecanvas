"use client";

import IconDownload from "../icons/download";
import IconPlay from "../icons/play";
import IconTrash from "../icons/trash";
import {
  formatDuration,
  formatFileSize,
  formatRecordingDate,
} from "../../lib/recordings";
import type { VideoClip } from "../../lib/types";

type ClipItemProps = {
  clip: VideoClip;
  downloadDisabled: boolean;
  onPlay: () => void;
  onDownload: () => void;
  onDelete: () => void;
};

export default function ClipItem({
  clip,
  downloadDisabled,
  onPlay,
  onDownload,
  onDelete,
}: ClipItemProps) {
  return (
    <li className="flex items-center gap-3 rounded-sm border border-foreground/15 bg-foreground/[0.05] px-3 py-2 [@media(pointer:fine)]:py-1.5">
      <button
        type="button"
        aria-label={`Play ${clip.name}`}
        onClick={onPlay}
        className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-accent text-base transition-colors hover:brightness-110 [@media(pointer:fine)]:h-8 [@media(pointer:fine)]:w-8"
      >
        <IconPlay size={14} />
      </button>
      <div className="min-w-0 flex-1">
        <p className="truncate font-mono text-xs text-foreground">{clip.name}</p>
        <p className="truncate font-mono text-[11px] text-foreground/40">
          {formatRecordingDate(clip.createdAt)} · {formatDuration(clip.durationMs)}{" "}
          · {formatFileSize(clip.size)}
        </p>
      </div>
      <button
        type="button"
        aria-label={`Download ${clip.name}`}
        disabled={downloadDisabled}
        onClick={onDownload}
        className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-sm text-foreground/40 transition-colors hover:bg-foreground/10 hover:text-foreground disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent [@media(pointer:fine)]:h-8 [@media(pointer:fine)]:w-8"
      >
        <IconDownload size={16} />
      </button>
      <button
        type="button"
        aria-label={`Delete ${clip.name}`}
        onClick={onDelete}
        className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-sm text-foreground/40 transition-colors hover:bg-red-500/10 hover:text-red-400 [@media(pointer:fine)]:h-8 [@media(pointer:fine)]:w-8"
      >
        <IconTrash size={16} />
      </button>
    </li>
  );
}
