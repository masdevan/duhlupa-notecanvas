import { describe, expect, it } from "vitest";
import {
  addVideoClip,
  createVideoName,
  createVideosState,
  getSortedClips,
  getVideoExtension,
  isValidVideosState,
  removeVideoClip,
} from "../../lib/videos";

const details = {
  durationMs: 4000,
  mimeType: "video/webm",
  size: 2048,
  createdAt: new Date(2026, 11, 11, 9, 5).getTime(),
};

describe("videos", () => {
  it("starts empty", () => {
    expect(createVideosState()).toEqual({ clips: [], counter: 0 });
  });

  it("names a clip after its creation time", () => {
    expect(createVideoName(details.createdAt)).toBe("Video 2026-12-11 09:05");
  });

  it("adds clips with increasing ids", () => {
    const first = addVideoClip(createVideosState(), details);
    const second = addVideoClip(first, { ...details, size: 10 });
    expect(first.clips[0]).toMatchObject({
      id: 1,
      name: "Video 2026-12-11 09:05",
      durationMs: 4000,
      mimeType: "video/webm",
      size: 2048,
    });
    expect(second.counter).toBe(2);
    expect(second.clips.map((clip) => clip.id)).toEqual([1, 2]);
  });

  it("removes a clip without reusing its id", () => {
    const state = addVideoClip(addVideoClip(createVideosState(), details), details);
    const next = removeVideoClip(state, 1);
    expect(next.clips.map((clip) => clip.id)).toEqual([2]);
    expect(addVideoClip(next, details).clips.at(-1)?.id).toBe(3);
  });

  it("sorts clips newest first and breaks ties by id", () => {
    let state = addVideoClip(createVideosState(), { ...details, createdAt: 100 });
    state = addVideoClip(state, { ...details, createdAt: 300 });
    state = addVideoClip(state, { ...details, createdAt: 300 });
    state = addVideoClip(state, { ...details, createdAt: 200 });
    expect(getSortedClips(state).map((clip) => clip.id)).toEqual([3, 2, 4, 1]);
    expect(state.clips.map((clip) => clip.id)).toEqual([1, 2, 3, 4]);
  });

  it("picks the file extension from the mime type", () => {
    expect(getVideoExtension("video/webm;codecs=vp9,opus")).toBe("webm");
    expect(getVideoExtension("video/mp4")).toBe("mp4");
    expect(getVideoExtension("VIDEO/MP4;codecs=avc1")).toBe("mp4");
    expect(getVideoExtension("")).toBe("webm");
  });

  it("validates a stored state", () => {
    const state = addVideoClip(createVideosState(), details);
    expect(isValidVideosState(state)).toBe(true);
    expect(isValidVideosState(createVideosState())).toBe(true);
  });

  it("rejects malformed states", () => {
    expect(isValidVideosState(null)).toBe(false);
    expect(isValidVideosState("text")).toBe(false);
    expect(isValidVideosState({ clips: [], counter: "1" })).toBe(false);
    expect(isValidVideosState({ clips: "none", counter: 0 })).toBe(false);
    expect(isValidVideosState({ clips: [null], counter: 0 })).toBe(false);
    expect(
      isValidVideosState({ clips: [{ id: 1, name: "a" }], counter: 1 }),
    ).toBe(false);
    expect(
      isValidVideosState({
        clips: [{ ...addVideoClip(createVideosState(), details).clips[0], size: Number.NaN }],
        counter: 1,
      }),
    ).toBe(false);
  });
});
