import { describe, expect, it } from "vitest";
import {
  LEGACY_FOLDER_NAME,
  addVideoClip,
  addVideoFolder,
  createVideoName,
  createVideosState,
  getVideoExtension,
  getVideoFolderClipIds,
  getVideoFolderClips,
  isValidVideosState,
  normalizeVideosState,
  removeVideoClip,
  removeVideoFolder,
} from "../../lib/videos";

const details = {
  durationMs: 4000,
  mimeType: "video/webm",
  size: 2048,
  createdAt: new Date(2026, 11, 11, 9, 5).getTime(),
};

function withFolder(name = "Work") {
  return addVideoFolder(createVideosState(), name, 50);
}

describe("videos", () => {
  it("starts empty", () => {
    expect(createVideosState()).toEqual({
      folders: [],
      clips: [],
      folderCounter: 0,
      counter: 0,
    });
  });

  it("names a clip after its creation time", () => {
    expect(createVideoName(details.createdAt)).toBe("Video 2026-12-11 09:05");
  });

  it("adds folders with increasing ids and a clean name", () => {
    const first = addVideoFolder(createVideosState(), "  Work  ", 10);
    const second = addVideoFolder(first, "", 20);
    expect(first.folders[0]).toEqual({ id: 1, name: "Work", createdAt: 10 });
    expect(second.folders.map((folder) => folder.name)).toEqual(["Work", "New folder"]);
    expect(second.folderCounter).toBe(2);
  });

  it("adds clips to a folder with increasing ids", () => {
    const first = addVideoClip(withFolder(), 1, details);
    const second = addVideoClip(first, 1, { ...details, size: 10 });
    expect(first.clips[0]).toMatchObject({
      id: 1,
      folderId: 1,
      name: "Video 2026-12-11 09:05",
      durationMs: 4000,
      mimeType: "video/webm",
      size: 2048,
    });
    expect(second.counter).toBe(2);
    expect(second.clips.map((clip) => clip.id)).toEqual([1, 2]);
  });

  it("removes a clip without reusing its id", () => {
    const state = addVideoClip(addVideoClip(withFolder(), 1, details), 1, details);
    const next = removeVideoClip(state, 1);
    expect(next.clips.map((clip) => clip.id)).toEqual([2]);
    expect(addVideoClip(next, 1, details).clips.at(-1)?.id).toBe(3);
  });

  it("lists the clips of a folder newest first and breaks ties by id", () => {
    let state = addVideoFolder(withFolder(), "Other", 60);
    state = addVideoClip(state, 1, { ...details, createdAt: 100 });
    state = addVideoClip(state, 1, { ...details, createdAt: 300 });
    state = addVideoClip(state, 2, { ...details, createdAt: 400 });
    state = addVideoClip(state, 1, { ...details, createdAt: 300 });
    state = addVideoClip(state, 1, { ...details, createdAt: 200 });
    expect(getVideoFolderClips(state, 1).map((clip) => clip.id)).toEqual([4, 2, 5, 1]);
    expect(getVideoFolderClips(state, 2).map((clip) => clip.id)).toEqual([3]);
    expect(state.clips.map((clip) => clip.id)).toEqual([1, 2, 3, 4, 5]);
  });

  it("lists the clip ids of a folder", () => {
    let state = addVideoFolder(withFolder(), "Other", 60);
    state = addVideoClip(state, 1, details);
    state = addVideoClip(state, 2, details);
    state = addVideoClip(state, 1, details);
    expect(getVideoFolderClipIds(state, 1)).toEqual([1, 3]);
    expect(getVideoFolderClipIds(state, 9)).toEqual([]);
  });

  it("removes a folder together with its clips", () => {
    let state = addVideoFolder(withFolder(), "Other", 60);
    state = addVideoClip(state, 1, details);
    state = addVideoClip(state, 2, details);
    const next = removeVideoFolder(state, 1);
    expect(next.folders.map((folder) => folder.id)).toEqual([2]);
    expect(next.clips.map((clip) => clip.id)).toEqual([2]);
    expect(addVideoFolder(next, "Again", 70).folders.at(-1)?.id).toBe(3);
  });

  it("picks the file extension from the mime type", () => {
    expect(getVideoExtension("video/webm;codecs=vp9,opus")).toBe("webm");
    expect(getVideoExtension("video/mp4")).toBe("mp4");
    expect(getVideoExtension("VIDEO/MP4;codecs=avc1")).toBe("mp4");
    expect(getVideoExtension("")).toBe("webm");
  });

  it("validates a stored state", () => {
    const state = addVideoClip(withFolder(), 1, details);
    expect(isValidVideosState(state)).toBe(true);
    expect(isValidVideosState(createVideosState())).toBe(true);
  });

  it("rejects malformed states", () => {
    const clip = addVideoClip(withFolder(), 1, details).clips[0];
    const base = createVideosState();
    expect(isValidVideosState(null)).toBe(false);
    expect(isValidVideosState("text")).toBe(false);
    expect(isValidVideosState({ ...base, counter: "1" })).toBe(false);
    expect(isValidVideosState({ ...base, folderCounter: "1" })).toBe(false);
    expect(isValidVideosState({ ...base, clips: "none" })).toBe(false);
    expect(isValidVideosState({ ...base, folders: "none" })).toBe(false);
    expect(isValidVideosState({ ...base, clips: [null] })).toBe(false);
    expect(isValidVideosState({ ...base, folders: [null] })).toBe(false);
    expect(isValidVideosState({ ...base, folders: [{ id: 1, name: "a" }] })).toBe(false);
    expect(isValidVideosState({ ...base, clips: [{ id: 1, name: "a" }] })).toBe(false);
    expect(isValidVideosState({ ...base, clips: [{ ...clip, size: Number.NaN }] })).toBe(false);
    expect(isValidVideosState({ ...base, clips: [{ ...clip, folderId: "1" }] })).toBe(false);
  });

  it("keeps a valid state as it is when normalizing", () => {
    const state = addVideoClip(withFolder(), 1, details);
    expect(normalizeVideosState(state)).toBe(state);
  });

  it("moves old clips without folders into one folder", () => {
    const legacy = {
      clips: [
        { id: 1, name: "a", createdAt: 300, durationMs: 1, mimeType: "video/webm", size: 1 },
        { id: 2, name: "b", createdAt: 200, durationMs: 1, mimeType: "video/webm", size: 1 },
      ],
      counter: 2,
    };
    const state = normalizeVideosState(legacy);
    expect(state?.folders).toEqual([{ id: 1, name: LEGACY_FOLDER_NAME, createdAt: 200 }]);
    expect(state?.clips.map((clip) => clip.folderId)).toEqual([1, 1]);
    expect(state?.folderCounter).toBe(1);
    expect(state?.counter).toBe(2);
    expect(isValidVideosState(state)).toBe(true);
  });

  it("migrates an old empty state without creating a folder", () => {
    expect(normalizeVideosState({ clips: [], counter: 4 })).toEqual({
      folders: [],
      clips: [],
      folderCounter: 0,
      counter: 4,
    });
  });

  it("rejects what cannot be normalized", () => {
    expect(normalizeVideosState(null)).toBeNull();
    expect(normalizeVideosState("text")).toBeNull();
    expect(normalizeVideosState({ clips: [{ id: "x" }], counter: 1 })).toBeNull();
    expect(normalizeVideosState({ clips: [], counter: "1" })).toBeNull();
    expect(normalizeVideosState({ clips: "none", counter: 1 })).toBeNull();
  });
});
