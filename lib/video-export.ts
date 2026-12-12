import { sanitizeFileName } from "./download";
import { loadVideoData } from "./storage";
import { getVideoExtension } from "./videos";
import type { VideoClip } from "./types";

export class VideoExportError extends Error {
  constructor() {
    super("video-unavailable");
  }
}

export type ExportedVideo = {
  blob: Blob;
  fileName: string;
};

export async function exportVideo(clip: VideoClip): Promise<ExportedVideo> {
  const stored = await loadVideoData(clip.id);
  if (!stored) {
    throw new VideoExportError();
  }
  return {
    blob: new Blob([stored.data], { type: stored.mimeType }),
    fileName: `${sanitizeFileName(clip.name, "video")}.${getVideoExtension(
      stored.mimeType,
    )}`,
  };
}
