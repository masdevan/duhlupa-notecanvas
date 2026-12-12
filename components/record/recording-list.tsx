"use client";

import RecordingItem from "./recording-item";
import type { AudioPlayer } from "./use-audio-player";
import type { Recording } from "../../lib/types";

type RecordingListProps = {
  recordings: Recording[];
  player: Pick<AudioPlayer, "activeId" | "playing" | "currentMs" | "failedId">;
  downloadDisabled: boolean;
  onToggle: (recording: Recording) => void;
  onDownload: (recording: Recording) => void;
  onDelete: (recording: Recording) => void;
};

export default function RecordingList({
  recordings,
  player,
  downloadDisabled,
  onToggle,
  onDownload,
  onDelete,
}: RecordingListProps) {
  if (recordings.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center bg-card px-6 text-center">
        <p className="font-mono text-xs text-foreground/40">No recordings yet</p>
      </div>
    );
  }

  return (
    <div className="editor-scroll min-h-0 flex-1 overflow-y-auto bg-card p-3 pb-16 md:p-4 md:pb-16 [@media(pointer:fine)]:p-3 [@media(pointer:fine)]:pb-16">
      <ul className="space-y-2">
        {recordings.map((recording) => {
          const active = player.activeId === recording.id;
          return (
            <RecordingItem
              key={recording.id}
              recording={recording}
              active={active}
              playing={active && player.playing}
              currentMs={active ? player.currentMs : 0}
              failed={player.failedId === recording.id}
              downloadDisabled={downloadDisabled}
              onToggle={() => onToggle(recording)}
              onDownload={() => onDownload(recording)}
              onDelete={() => onDelete(recording)}
            />
          );
        })}
      </ul>
    </div>
  );
}
