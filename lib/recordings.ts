import type {
  Recording,
  RecordingFolder,
  RecordingsState,
} from "./types";

export const DEFAULT_FOLDER_NAME = "New folder";

const MAX_FOLDER_NAME_LENGTH = 60;
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

type NewRecordingDetails = {
  durationMs: number;
  mimeType: string;
  size: number;
  createdAt: number;
};

export function createRecordingsState(): RecordingsState {
  return { folders: [], recordings: [], folderCounter: 0, recordingCounter: 0 };
}

export function normalizeFolderName(name: string): string {
  const trimmed = name.trim().slice(0, MAX_FOLDER_NAME_LENGTH).trim();
  return trimmed || DEFAULT_FOLDER_NAME;
}

export function addFolder(
  state: RecordingsState,
  name: string,
  createdAt: number,
): RecordingsState {
  const id = state.folderCounter + 1;
  const folder: RecordingFolder = {
    id,
    name: normalizeFolderName(name),
    createdAt,
  };
  return { ...state, folders: [...state.folders, folder], folderCounter: id };
}

export function getFolderRecordings(
  state: RecordingsState,
  folderId: number,
): Recording[] {
  return state.recordings
    .filter((recording) => recording.folderId === folderId)
    .sort((a, b) => b.createdAt - a.createdAt || b.id - a.id);
}

export function getFolderRecordingIds(
  state: RecordingsState,
  folderId: number,
): number[] {
  return state.recordings
    .filter((recording) => recording.folderId === folderId)
    .map((recording) => recording.id);
}

export function removeFolder(
  state: RecordingsState,
  folderId: number,
): RecordingsState {
  return {
    ...state,
    folders: state.folders.filter((folder) => folder.id !== folderId),
    recordings: state.recordings.filter(
      (recording) => recording.folderId !== folderId,
    ),
  };
}

export function createRecordingName(createdAt: number): string {
  const date = new Date(createdAt);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `Recording ${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function addRecording(
  state: RecordingsState,
  folderId: number,
  details: NewRecordingDetails,
): RecordingsState {
  const id = state.recordingCounter + 1;
  const recording: Recording = {
    id,
    folderId,
    name: createRecordingName(details.createdAt),
    createdAt: details.createdAt,
    durationMs: details.durationMs,
    mimeType: details.mimeType,
    size: details.size,
  };
  return {
    ...state,
    recordings: [...state.recordings, recording],
    recordingCounter: id,
  };
}

export function removeRecording(
  state: RecordingsState,
  recordingId: number,
): RecordingsState {
  return {
    ...state,
    recordings: state.recordings.filter(
      (recording) => recording.id !== recordingId,
    ),
  };
}

export function formatDuration(durationMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(durationMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const paddedSeconds = String(seconds).padStart(2, "0");
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${paddedSeconds}`;
  }
  return `${minutes}:${paddedSeconds}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatRecordingDate(timestamp: number): string {
  const date = new Date(timestamp);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}, ${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isValidFolder(value: unknown): value is RecordingFolder {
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

function isValidRecording(value: unknown): value is Recording {
  if (!value || typeof value !== "object") {
    return false;
  }
  const recording = value as Record<string, unknown>;
  return (
    isNumber(recording.id) &&
    isNumber(recording.folderId) &&
    typeof recording.name === "string" &&
    isNumber(recording.createdAt) &&
    isNumber(recording.durationMs) &&
    typeof recording.mimeType === "string" &&
    isNumber(recording.size)
  );
}

export function isValidRecordingsState(
  value: unknown,
): value is RecordingsState {
  if (!value || typeof value !== "object") {
    return false;
  }
  const state = value as Record<string, unknown>;
  return (
    Array.isArray(state.folders) &&
    state.folders.every(isValidFolder) &&
    Array.isArray(state.recordings) &&
    state.recordings.every(isValidRecording) &&
    isNumber(state.folderCounter) &&
    isNumber(state.recordingCounter)
  );
}
