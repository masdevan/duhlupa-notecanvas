"use client";

import IconClose from "../icons/close";
import { useVideoSource } from "./use-video-source";
import { resolveUnknownDuration } from "../../lib/video-playback";
import type { VideoClip } from "../../lib/types";

type ClipPlayerModalProps = {
  clip: VideoClip;
  onClose: () => void;
};

export default function ClipPlayerModal({ clip, onClose }: ClipPlayerModalProps) {
  const source = useVideoSource(clip.id);

  return (
    <div
      onClick={onClose}
      className="modal-backdrop fixed inset-0 z-70 flex items-center justify-center bg-black/60 backdrop-blur-md"
    >
      <div
        role="dialog"
        aria-label={clip.name}
        onClick={(event) => event.stopPropagation()}
        className="modal-panel w-[calc(100%-1.5rem)] max-w-3xl rounded-sm border border-edge bg-raised p-3 shadow-2xl"
      >
        <div className="mb-2 flex items-center gap-2">
          <p className="min-w-0 flex-1 truncate font-mono text-xs text-foreground">
            {clip.name}
          </p>
          <button
            type="button"
            aria-label="Close player"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-sm text-foreground/50 transition-colors hover:bg-tab-active hover:text-foreground [@media(pointer:fine)]:h-8 [@media(pointer:fine)]:w-8"
          >
            <IconClose size={16} />
          </button>
        </div>
        {source.failed && (
          <p role="alert" className="py-8 text-center font-mono text-xs text-red-400">
            Video is not available
          </p>
        )}
        {!source.failed && !source.url && (
          <p className="py-8 text-center font-mono text-xs text-foreground/40">
            Loading...
          </p>
        )}
        {source.url && (
          <video
            aria-label="Video player"
            src={source.url}
            controls
            autoPlay
            playsInline
            onLoadedMetadata={(event) =>
              resolveUnknownDuration(event.currentTarget)
            }
            className="max-h-[70dvh] w-full rounded-sm bg-black"
          />
        )}
      </div>
    </div>
  );
}
