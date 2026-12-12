import { normalizeFolderName } from "./recordings";
import type { VideoClip, VideoFolder, VideosState } from "./types";

export const LEGACY_FOLDER_NAME = "Videos";

type NewVideoDetails = {
  durationMs: number;
  mimeType: string;
  size: number;
  createdAt: number;
};

export function createVideosState(): VideosState {
  return { folders: [], clips: [], folderCounter: 0, counter: 0 };
}

export function createVideoName(createdAt: number): string {
  const date = new Date(createdAt);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `Video ${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function addVideoFolder(
  state: VideosState,
  name: string,
  createdAt: number,
): VideosState {
  const id = state.folderCounter + 1;
  const folder: VideoFolder = {
    id,
    name: normalizeFolderName(name),
    createdAt,
  };
  return { ...state, folders: [...state.folders, folder], folderCounter: id };
}

export function removeVideoFolder(
  state: VideosState,
  folderId: number,
): VideosState {
  return {
    ...state,
    folders: state.folders.filter((folder) => folder.id !== folderId),
    clips: state.clips.filter((clip) => clip.folderId !== folderId),
  };
}

export function getVideoFolderClips(
  state: VideosState,
  folderId: number,
): VideoClip[] {
  return state.clips
    .filter((clip) => clip.folderId === folderId)
    .sort((a, b) => b.createdAt - a.createdAt || b.id - a.id);
}

export function getVideoFolderClipIds(
  state: VideosState,
  folderId: number,
): number[] {
  return state.clips
    .filter((clip) => clip.folderId === folderId)
    .map((clip) => clip.id);
}

export function addVideoClip(
  state: VideosState,
  folderId: number,
  details: NewVideoDetails,
): VideosState {
  const id = state.counter + 1;
  const clip: VideoClip = {
    id,
    folderId,
    name: createVideoName(details.createdAt),
    createdAt: details.createdAt,
    durationMs: details.durationMs,
    mimeType: details.mimeType,
    size: details.size,
  };
  return { ...state, clips: [...state.clips, clip], counter: id };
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

export function getVideoExtension(mimeType: string): string {
  return mimeType.toLowerCase().includes("mp4") ? "mp4" : "webm";
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isValidFolder(value: unknown): value is VideoFolder {
  if (!value || typeof value !== "object") {
    return false;
  }
  const folder = value as Record<string, unknown>;
  return (
    isNumber(folder.id) &&
    typeof folder.name === "string" &&
    isNumber(folder.createdAt)
  );
}

function hasClipDetails(value: unknown): value is Omit<VideoClip, "folderId"> {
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

function isValidClip(value: unknown): value is VideoClip {
  return (
    hasClipDetails(value) &&
    isNumber((value as Record<string, unknown>).folderId)
  );
}

export function isValidVideosState(value: unknown): value is VideosState {
  if (!value || typeof value !== "object") {
    return false;
  }
  const state = value as Record<string, unknown>;
  return (
    Array.isArray(state.folders) &&
    state.folders.every(isValidFolder) &&
    Array.isArray(state.clips) &&
    state.clips.every(isValidClip) &&
    isNumber(state.folderCounter) &&
    isNumber(state.counter)
  );
}

function migrateLegacyState(value: unknown): VideosState | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const state = value as Record<string, unknown>;
  if (
    !Array.isArray(state.clips) ||
    !state.clips.every(hasClipDetails) ||
    !isNumber(state.counter)
  ) {
    return null;
  }
  if (state.clips.length === 0) {
    return { ...createVideosState(), counter: state.counter };
  }
  const folder: VideoFolder = {
    id: 1,
    name: LEGACY_FOLDER_NAME,
    createdAt: Math.min(...state.clips.map((clip) => clip.createdAt)),
  };
  return {
    folders: [folder],
    clips: state.clips.map((clip) => ({ ...clip, folderId: folder.id })),
    folderCounter: folder.id,
    counter: state.counter,
  };
}

export function normalizeVideosState(value: unknown): VideosState | null {
  return isValidVideosState(value) ? value : migrateLegacyState(value);
}
