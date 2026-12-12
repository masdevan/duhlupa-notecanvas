import type { VideoClip, VideosState } from "./types";

type NewVideoDetails = {
  durationMs: number;
  mimeType: string;
  size: number;
  createdAt: number;
};

export function createVideosState(): VideosState {
  return { clips: [], counter: 0 };
}

export function createVideoName(createdAt: number): string {
  const date = new Date(createdAt);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `Video ${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function addVideoClip(
  state: VideosState,
  details: NewVideoDetails,
): VideosState {
  const id = state.counter + 1;
  const clip: VideoClip = {
    id,
    name: createVideoName(details.createdAt),
    createdAt: details.createdAt,
    durationMs: details.durationMs,
    mimeType: details.mimeType,
    size: details.size,
  };
  return { clips: [...state.clips, clip], counter: id };
}

export function removeVideoClip(
  state: VideosState,
  clipId: number,
): VideosState {
  return {
    ...state,
    clips: state.clips.filter((clip) => clip.id !== clipId),
  };
}

export function getSortedClips(state: VideosState): VideoClip[] {
  return [...state.clips].sort(
    (a, b) => b.createdAt - a.createdAt || b.id - a.id,
  );
}

export function getVideoExtension(mimeType: string): string {
  return mimeType.toLowerCase().includes("mp4") ? "mp4" : "webm";
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isValidClip(value: unknown): value is VideoClip {
  if (!value || typeof value !== "object") {
    return false;
  }
  const clip = value as Record<string, unknown>;
  return (
    isNumber(clip.id) &&
    typeof clip.name === "string" &&
    isNumber(clip.createdAt) &&
    isNumber(clip.durationMs) &&
    typeof clip.mimeType === "string" &&
    isNumber(clip.size)
  );
}

export function isValidVideosState(value: unknown): value is VideosState {
  if (!value || typeof value !== "object") {
    return false;
  }
  const state = value as Record<string, unknown>;
  return (
    Array.isArray(state.clips) &&
    state.clips.every(isValidClip) &&
    isNumber(state.counter)
  );
}
