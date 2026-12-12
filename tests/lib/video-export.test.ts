import { beforeEach, describe, expect, it } from "vitest";
import { VideoExportError, exportVideo } from "../../lib/video-export";
import { clearAllData, saveVideoData } from "../../lib/storage";
import type { VideoClip } from "../../lib/types";

function clip(patch: Partial<VideoClip> = {}): VideoClip {
  return {
    id: 1,
    name: "Video 2026-12-11 09:05",
    createdAt: 1,
    durationMs: 3000,
    mimeType: "video/webm",
    size: 3,
    ...patch,
  };
}

describe("video export", () => {
  beforeEach(async () => {
    await clearAllData();
  });

  it("exports the stored video with a safe file name", async () => {
    await saveVideoData({
      id: 1,
      mimeType: "video/webm;codecs=vp9,opus",
      data: new Uint8Array([1, 2, 3]).buffer,
    });
    const file = await exportVideo(clip());
    expect(file.fileName).toBe("Video 2026-12-11 09-05.webm");
    expect(file.blob.size).toBe(3);
    expect(file.blob.type).toBe("video/webm;codecs=vp9,opus");
  });

  it("uses the mp4 extension for mp4 videos", async () => {
    await saveVideoData({
      id: 2,
      mimeType: "video/mp4",
      data: new Uint8Array([1]).buffer,
    });
    const file = await exportVideo(clip({ id: 2 }));
    expect(file.fileName.endsWith(".mp4")).toBe(true);
  });

  it("falls back to a generic name for an empty clip name", async () => {
    await saveVideoData({
      id: 3,
      mimeType: "video/webm",
      data: new Uint8Array([1]).buffer,
    });
    expect((await exportVideo(clip({ id: 3, name: "  " }))).fileName).toBe(
      "video.webm",
    );
  });

  it("fails when the video data is missing", async () => {
    await expect(exportVideo(clip({ id: 99 }))).rejects.toBeInstanceOf(
      VideoExportError,
    );
  });
});
