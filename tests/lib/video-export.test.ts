import { beforeEach, describe, expect, it } from "vitest";
import {
  VideoExportError,
  exportVideo,
  exportVideoFolder,
} from "../../lib/video-export";
import { clearAllData, saveVideoData } from "../../lib/storage";
import type { VideoClip, VideoFolder } from "../../lib/types";

function clip(patch: Partial<VideoClip> = {}): VideoClip {
  return {
    id: 1,
    folderId: 1,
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

  describe("exportVideoFolder", () => {
    const folder: VideoFolder = { id: 1, name: "Work/Tutorials", createdAt: 1 };

    async function zipNames(blob: Blob): Promise<string[]> {
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const view = new DataView(bytes.buffer);
      const names: string[] = [];
      let offset = 0;
      while (offset + 30 <= bytes.length && view.getUint32(offset, true) === 0x04034b50) {
        const size = view.getUint32(offset + 18, true);
        const nameLength = view.getUint16(offset + 26, true);
        const extraLength = view.getUint16(offset + 28, true);
        names.push(
          new TextDecoder().decode(bytes.slice(offset + 30, offset + 30 + nameLength)),
        );
        offset += 30 + nameLength + extraLength + size;
      }
      return names;
    }

    it("zips every video of the folder with its own extension", async () => {
      await saveVideoData({ id: 1, mimeType: "video/mp4", data: new Uint8Array([1, 2]).buffer });
      await saveVideoData({ id: 2, mimeType: "video/webm", data: new Uint8Array([3]).buffer });
      const file = await exportVideoFolder(folder, [
        clip({ id: 1, name: "Intro" }),
        clip({ id: 2, name: "Outro" }),
      ]);
      expect(file.fileName).toBe("Work-Tutorials.zip");
      expect(file.blob.type).toBe("application/zip");
      expect(await zipNames(file.blob)).toEqual(["Intro.mp4", "Outro.webm"]);
    });

    it("numbers videos that share a name", async () => {
      await saveVideoData({ id: 1, mimeType: "video/mp4", data: new Uint8Array([1]).buffer });
      await saveVideoData({ id: 2, mimeType: "video/mp4", data: new Uint8Array([2]).buffer });
      const file = await exportVideoFolder(folder, [
        clip({ id: 1, name: "Take" }),
        clip({ id: 2, name: "Take" }),
      ]);
      expect(await zipNames(file.blob)).toEqual(["Take.mp4", "Take (2).mp4"]);
    });

    it("falls back to a generic name for an empty folder name", async () => {
      await saveVideoData({ id: 1, mimeType: "video/mp4", data: new Uint8Array([1]).buffer });
      const file = await exportVideoFolder({ ...folder, name: "  " }, [clip({ id: 1 })]);
      expect(file.fileName).toBe("Videos.zip");
    });

    it("fails for a folder without videos", async () => {
      await expect(exportVideoFolder(folder, [])).rejects.toBeInstanceOf(VideoExportError);
    });

    it("fails when the data of a video is missing", async () => {
      await saveVideoData({ id: 1, mimeType: "video/mp4", data: new Uint8Array([1]).buffer });
      await expect(
        exportVideoFolder(folder, [clip({ id: 1 }), clip({ id: 99 })]),
      ).rejects.toBeInstanceOf(VideoExportError);
    });
  });
});
