"use client";

import ClipItem from "./clip-item";
import type { VideoClip } from "../../lib/types";

type ClipListProps = {
  clips: VideoClip[];
  downloadDisabled: boolean;
  onPlay: (clip: VideoClip) => void;
  onDownload: (clip: VideoClip) => void;
  onDelete: (clip: VideoClip) => void;
};

export default function ClipList({
  clips,
  downloadDisabled,
  onPlay,
  onDownload,
  onDelete,
}: ClipListProps) {
  if (clips.length === 0) {
    return (
      <div className="flex min-h-40 flex-1 items-center justify-center bg-card px-6 text-center">
        <p className="font-mono text-xs text-foreground/40">No videos yet</p>
      </div>
    );
  }

  return (
    <div className="bg-card p-3 md:p-4 [@media(pointer:fine)]:p-3">
      <ul className="space-y-2">
        {clips.map((clip) => (
          <ClipItem
            key={clip.id}
            clip={clip}
            downloadDisabled={downloadDisabled}
            onPlay={() => onPlay(clip)}
            onDownload={() => onDownload(clip)}
            onDelete={() => onDelete(clip)}
          />
        ))}
      </ul>
    </div>
  );
}
