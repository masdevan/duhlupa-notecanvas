import { describe, expect, it } from "vitest";
import {
  DEFAULT_FOLDER_NAME,
  addFolder,
  addRecording,
  createRecordingName,
  createRecordingsState,
  formatDuration,
  formatFileSize,
  formatRecordingDate,
  getFolderRecordingIds,
  getFolderRecordings,
  isValidRecordingsState,
  normalizeFolderName,
  removeFolder,
  removeRecording,
} from "../../lib/recordings";

const DETAILS = { durationMs: 4200, mimeType: "audio/webm", size: 1000 };

function at(hour: number, minute: number) {
  return new Date(2026, 11, 11, hour, minute).getTime();
}

describe("recordings", () => {
  it("starts empty", () => {
    expect(createRecordingsState()).toEqual({
      folders: [],
      recordings: [],
      folderCounter: 0,
      recordingCounter: 0,
    });
  });

  it("trims folder names and falls back to a default", () => {
    expect(normalizeFolderName("  Meetings  ")).toBe("Meetings");
    expect(normalizeFolderName("   ")).toBe(DEFAULT_FOLDER_NAME);
    expect(normalizeFolderName("")).toBe(DEFAULT_FOLDER_NAME);
  });

  it("limits the folder name length", () => {
    expect(normalizeFolderName("a".repeat(200))).toHaveLength(60);
  });

  it("adds folders with increasing ids", () => {
    const first = addFolder(createRecordingsState(), "Ideas", 1);
    const second = addFolder(first, "Calls", 2);
    expect(second.folders.map((folder) => folder.id)).toEqual([1, 2]);
    expect(second.folders[1]).toEqual({ id: 2, name: "Calls", createdAt: 2 });
    expect(second.folderCounter).toBe(2);
  });

  it("does not reuse the id of a deleted folder", () => {
    const state = addFolder(addFolder(createRecordingsState(), "A", 1), "B", 2);
    const without = removeFolder(state, 2);
    expect(addFolder(without, "C", 3).folders.at(-1)?.id).toBe(3);
  });

  it("adds a recording to a folder with a generated name", () => {
    const state = addFolder(createRecordingsState(), "Ideas", 1);
    const next = addRecording(state, 1, { ...DETAILS, createdAt: at(9, 5) });
    expect(next.recordings).toEqual([
      {
        id: 1,
        folderId: 1,
        name: "Recording 2026-12-11 09:05",
        createdAt: at(9, 5),
        durationMs: 4200,
        mimeType: "audio/webm",
        size: 1000,
      },
    ]);
    expect(next.recordingCounter).toBe(1);
  });

  it("lists a folder's recordings newest first", () => {
    let state = addFolder(createRecordingsState(), "A", 1);
    state = addRecording(state, 1, { ...DETAILS, createdAt: at(9, 0) });
    state = addRecording(state, 1, { ...DETAILS, createdAt: at(11, 0) });
    state = addRecording(state, 1, { ...DETAILS, createdAt: at(10, 0) });
    expect(getFolderRecordings(state, 1).map((entry) => entry.id)).toEqual([
      2, 3, 1,
    ]);
  });

  it("breaks ties between recordings made at the same time by id", () => {
    let state = addFolder(createRecordingsState(), "A", 1);
    state = addRecording(state, 1, { ...DETAILS, createdAt: at(9, 0) });
    state = addRecording(state, 1, { ...DETAILS, createdAt: at(9, 0) });
    expect(getFolderRecordings(state, 1).map((entry) => entry.id)).toEqual([2, 1]);
  });

  it("only lists the recordings of the asked folder", () => {
    let state = addFolder(addFolder(createRecordingsState(), "A", 1), "B", 2);
    state = addRecording(state, 1, { ...DETAILS, createdAt: 1 });
    state = addRecording(state, 2, { ...DETAILS, createdAt: 2 });
    expect(getFolderRecordings(state, 1)).toHaveLength(1);
    expect(getFolderRecordingIds(state, 2)).toEqual([2]);
    expect(getFolderRecordings(state, 99)).toEqual([]);
  });

  it("removes a recording", () => {
    let state = addFolder(createRecordingsState(), "A", 1);
    state = addRecording(state, 1, { ...DETAILS, createdAt: 1 });
    state = addRecording(state, 1, { ...DETAILS, createdAt: 2 });
    const next = removeRecording(state, 1);
    expect(next.recordings.map((entry) => entry.id)).toEqual([2]);
    expect(next.recordingCounter).toBe(2);
  });

  it("removes a folder together with its recordings only", () => {
    let state = addFolder(addFolder(createRecordingsState(), "A", 1), "B", 2);
    state = addRecording(state, 1, { ...DETAILS, createdAt: 1 });
    state = addRecording(state, 2, { ...DETAILS, createdAt: 2 });
    const next = removeFolder(state, 1);
    expect(next.folders.map((folder) => folder.id)).toEqual([2]);
    expect(next.recordings.map((entry) => entry.folderId)).toEqual([2]);
  });

  it("does not change the original state", () => {
    const state = addFolder(createRecordingsState(), "A", 1);
    addRecording(state, 1, { ...DETAILS, createdAt: 1 });
    removeFolder(state, 1);
    expect(state.recordings).toEqual([]);
    expect(state.folders).toHaveLength(1);
  });

  it("names a recording after its local date and time", () => {
    expect(createRecordingName(at(23, 59))).toBe("Recording 2026-12-11 23:59");
    expect(createRecordingName(new Date(2026, 0, 2, 3, 4).getTime())).toBe(
      "Recording 2026-01-02 03:04",
    );
  });

  it("formats durations", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(999)).toBe("0:00");
    expect(formatDuration(5000)).toBe("0:05");
    expect(formatDuration(65_000)).toBe("1:05");
    expect(formatDuration(600_000)).toBe("10:00");
    expect(formatDuration(3_725_000)).toBe("1:02:05");
    expect(formatDuration(-500)).toBe("0:00");
  });

  it("formats file sizes", () => {
    expect(formatFileSize(512)).toBe("512 B");
    expect(formatFileSize(1536)).toBe("1.5 KB");
    expect(formatFileSize(5 * 1024 * 1024)).toBe("5.0 MB");
    expect(formatFileSize(0)).toBe("0 B");
  });

  it("formats the recording date", () => {
    expect(formatRecordingDate(at(9, 5))).toBe("11 Dec 2026, 09:05");
    expect(formatRecordingDate(new Date(2026, 0, 2, 13, 4).getTime())).toBe(
      "2 Jan 2026, 13:04",
    );
  });

  it("accepts a valid state", () => {
    let state = addFolder(createRecordingsState(), "A", 1);
    state = addRecording(state, 1, { ...DETAILS, createdAt: 1 });
    expect(isValidRecordingsState(state)).toBe(true);
    expect(isValidRecordingsState(createRecordingsState())).toBe(true);
  });

  it("still accepts recordings saved with a waveform by an earlier version", () => {
    const base = addRecording(addFolder(createRecordingsState(), "A", 1), 1, {
      ...DETAILS,
      createdAt: 1,
    });
    const legacy = {
      ...base,
      recordings: [{ ...base.recordings[0], peaks: [0.1, 0.2] }],
    };
    expect(isValidRecordingsState(legacy)).toBe(true);
  });

  it("rejects an invalid state", () => {
    expect(isValidRecordingsState(null)).toBe(false);
    expect(isValidRecordingsState("x")).toBe(false);
    expect(isValidRecordingsState({})).toBe(false);
    expect(
      isValidRecordingsState({ ...createRecordingsState(), folders: [{ id: "1" }] }),
    ).toBe(false);
    expect(
      isValidRecordingsState({
        ...createRecordingsState(),
        recordings: [{ id: 1, folderId: 1 }],
      }),
    ).toBe(false);
    expect(
      isValidRecordingsState({ ...createRecordingsState(), folderCounter: "1" }),
    ).toBe(false);
    expect(
      isValidRecordingsState({ ...createRecordingsState(), recordingCounter: NaN }),
    ).toBe(false);
  });
});
