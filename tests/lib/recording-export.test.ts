import { beforeEach, describe, expect, it, vi } from "vitest";
import { readBlobAsArrayBuffer } from "../../lib/audio-encoding";
import { convertRecordingAudio } from "../../lib/audio-export";
import { ExportError, exportFolder, exportRecording } from "../../lib/recording-export";
import { clearAllData, initStorage, saveRecordingAudio } from "../../lib/storage";
import type { Recording, RecordingFolder } from "../../lib/types";

vi.mock("../../lib/audio-export", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../lib/audio-export")>();
  return { ...actual, convertRecordingAudio: vi.fn() };
});

const convertMock = vi.mocked(convertRecordingAudio);

const FOLDER: RecordingFolder = { id: 1, name: "Team / Notes", createdAt: 1 };

function recording(id: number, name: string): Recording {
  return {
    id,
    folderId: 1,
    name,
    createdAt: new Date(2026, 11, 11, 10, id).getTime(),
    durationMs: 1000,
    mimeType: "audio/webm",
    size: 3,
  };
}

async function storeAudio(id: number, ...values: number[]) {
  await saveRecordingAudio({
    id,
    mimeType: "audio/webm",
    data: new Uint8Array(values).buffer,
  });
}

async function zipText(blob: Blob): Promise<string> {
  return new TextDecoder("latin1").decode(await readBlobAsArrayBuffer(blob));
}

describe("recording-export", () => {
  beforeEach(async () => {
    await clearAllData();
    await initStorage();
    convertMock.mockReset();
    convertMock.mockImplementation(
      async (data) => new Blob([new Uint8Array(data)], { type: "audio/wav" }),
    );
  });

  describe("exportRecording", () => {
    it("converts the stored audio and names the file after the recording", async () => {
      await storeAudio(1, 7, 8, 9);
      const file = await exportRecording(recording(1, "Standup"));
      expect(file.fileName).toBe("Standup.wav");
      expect(file.blob.type).toBe("audio/wav");
      expect(Array.from(new Uint8Array(await readBlobAsArrayBuffer(file.blob)))).toEqual([
        7, 8, 9,
      ]);
      expect(Array.from(new Uint8Array(convertMock.mock.calls[0][0]))).toEqual([7, 8, 9]);
    });

    it("makes the file name safe", async () => {
      await storeAudio(1, 1);
      const file = await exportRecording(recording(1, "Recording 2026-12-11 22:49"));
      expect(file.fileName).toBe("Recording 2026-12-11 22-49.wav");
    });

    it("falls back to a plain name when the name is empty", async () => {
      await storeAudio(1, 1);
      expect((await exportRecording(recording(1, "..."))).fileName).toBe("Recording.wav");
    });

    it("fails when the audio is missing", async () => {
      await expect(exportRecording(recording(5, "Gone"))).rejects.toBeInstanceOf(
        ExportError,
      );
      expect(convertMock).not.toHaveBeenCalled();
    });

    it("passes on a conversion failure", async () => {
      await storeAudio(1, 1);
      convertMock.mockRejectedValueOnce(new Error("cannot decode"));
      await expect(exportRecording(recording(1, "Bad"))).rejects.toThrow("cannot decode");
    });
  });

  describe("exportFolder", () => {
    it("makes a zip named after the folder", async () => {
      await storeAudio(1, 1, 2);
      const file = await exportFolder(FOLDER, [recording(1, "First")]);
      expect(file.fileName).toBe("Team - Notes.zip");
      expect(file.blob.type).toBe("application/zip");
    });

    it("puts every recording in the zip as a wav file", async () => {
      await storeAudio(1, 1);
      await storeAudio(2, 2);
      const file = await exportFolder(FOLDER, [recording(2, "Second"), recording(1, "First")]);
      const content = await zipText(file.blob);
      expect(content).toContain("Second.wav");
      expect(content).toContain("First.wav");
      expect(convertMock).toHaveBeenCalledTimes(2);
    });

    it("keeps recordings with the same name apart", async () => {
      await storeAudio(1, 1);
      await storeAudio(2, 2);
      await storeAudio(3, 3);
      const file = await exportFolder(FOLDER, [
        recording(1, "Take"),
        recording(2, "Take"),
        recording(3, "take"),
      ]);
      const content = await zipText(file.blob);
      expect(content).toContain("Take.wav");
      expect(content).toContain("Take (2).wav");
      expect(content).toContain("take (3).wav");
    });

    it("keeps the converted audio of each recording", async () => {
      await storeAudio(1, 11, 12);
      const content = await zipText(
        (await exportFolder(FOLDER, [recording(1, "One")])).blob,
      );
      expect(content).toContain(String.fromCharCode(11, 12));
    });

    it("does not make an empty zip", async () => {
      await expect(exportFolder(FOLDER, [])).rejects.toBeInstanceOf(ExportError);
    });

    it("fails when any recording has no audio left", async () => {
      await storeAudio(1, 1);
      await expect(
        exportFolder(FOLDER, [recording(1, "Here"), recording(2, "Missing")]),
      ).rejects.toBeInstanceOf(ExportError);
    });

    it("falls back to a plain name for a folder without a usable name", async () => {
      await storeAudio(1, 1);
      const file = await exportFolder({ ...FOLDER, name: "///" }, [recording(1, "A")]);
      expect(file.fileName).toBe("---.zip");
      const blank = await exportFolder({ ...FOLDER, name: "  " }, [recording(1, "A")]);
      expect(blank.fileName).toBe("Recordings.zip");
    });
  });
});
