import { makeUniqueFileNames, sanitizeFileName } from "./download";
import { loadVideoData } from "./storage";
import { getVideoExtension } from "./videos";
import type { StoredVideo, VideoClip, VideoFolder } from "./types";
import { createZip } from "./zip";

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

export async function exportVideoFolder(
  folder: VideoFolder,
  clips: VideoClip[],
): Promise<ExportedVideo> {
  if (clips.length === 0) {
    throw new VideoExportError();
  }
  const stored: StoredVideo[] = [];
  for (const clip of clips) {
    const data = await loadVideoData(clip.id);
    if (!data) {
      throw new VideoExportError();
    }
    stored.push(data);
  }
  const fileNames = makeUniqueFileNames(
    clips.map((clip) => clip.name),
    stored.map((data) => getVideoExtension(data.mimeType)),
  );
  return {
    blob: createZip(
      clips.map((clip, index) => ({
        name: fileNames[index],
        data: new Uint8Array(stored[index].data),
        modifiedAt: clip.createdAt,
      })),
    ),
    fileName: `${sanitizeFileName(folder.name, "Videos")}.zip`,
  };
}
