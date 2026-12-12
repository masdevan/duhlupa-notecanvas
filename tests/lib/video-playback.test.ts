import { describe, expect, it } from "vitest";
import { resolveUnknownDuration } from "../../lib/video-playback";

function createVideo(duration: number) {
  const video = document.createElement("video");
  Object.defineProperty(video, "duration", { value: duration, configurable: true });
  let currentTime = 0;
  Object.defineProperty(video, "currentTime", {
    get: () => currentTime,
    set: (value: number) => {
      currentTime = value;
    },
    configurable: true,
  });
  return video;
}

describe("video playback", () => {
  it("leaves videos with a known duration alone", () => {
    const video = createVideo(12);
    resolveUnknownDuration(video);
    expect(video.currentTime).toBe(0);
  });

  it("seeks far ahead to reveal an unknown duration and then rewinds", () => {
    const video = createVideo(Infinity);
    resolveUnknownDuration(video);
    expect(video.currentTime).toBe(Number.MAX_SAFE_INTEGER);
    video.dispatchEvent(new Event("timeupdate"));
    expect(video.currentTime).toBe(0);
  });

  it("rewinds only once", () => {
    const video = createVideo(Infinity);
    resolveUnknownDuration(video);
    video.dispatchEvent(new Event("timeupdate"));
    video.currentTime = 5;
    video.dispatchEvent(new Event("timeupdate"));
    expect(video.currentTime).toBe(5);
  });
});
