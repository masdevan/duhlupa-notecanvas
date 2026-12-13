import {
  clearCaptureSettings,
  loadCaptureSettings,
  normalizeCaptureSettings,
  saveCaptureSettings,
  type CaptureSettings,
} from "./capture-settings";
import {
  clearCustomColors,
  isHexColor,
  loadCustomColors,
  normalizeCustomColors,
  saveCustomColors,
} from "./draw-colors";
import {
  arrayBufferToBase64,
  base64ToArrayBuffer,
  isArrayBuffer,
} from "./audio-encoding";
import { createDrawingState } from "./drawing-tabs";
import { createRecordingsState, isValidRecordingsState } from "./recordings";
import {
  createGalleryManifest,
  normalizeGalleryManifest,
  normalizeGalleryState,
} from "./gallery";
import { createKanbanState, normalizeKanbanState } from "./kanban";
import { createVideosState, normalizeVideosState } from "./videos";
import type {
  AppState,
  DrawingShape,
  DrawingState,
  DrawingTab,
  GalleryImage,
  GalleryManifest,
  GalleryState,
  KanbanState,
  RecordingsState,
  StoredAudio,
  StoredVideo,
  Tab,
  TablesState,
  TableTab,
  VideosState,
} from "./types";

const SETTINGS_KEY = "duhlupa-settings";
const DB_NAME = "duhlupa";
const STORE = "kv";
const TABS_KEY = "tabs";
const TABLES_KEY = "tables";
const WRAP_KEY = "wrap";
const IMAGES_KEY = "images";
const IMAGE_PREFIX = "image:";
const DRAWING_KEY = "drawing";
const RECORDINGS_KEY = "recordings";
const AUDIO_PREFIX = "recording-audio:";
const VIDEOS_KEY = "videos";
const KANBAN_KEY = "kanban";
const VIDEO_PREFIX = "video-data:";
const DRAWING_KINDS = [
  "pen",
  "line",
  "arrow",
  "rectangle",
  "diamond",
  "ellipse",
  "triangle",
  "text",
];

type TabsData = Pick<AppState, "tabs" | "activeId" | "counter" | "wrapWidth">;
type SettingsData = Pick<
  AppState,
  | "accentColor"
  | "textColor"
  | "fontFamily"
  | "letterSpacing"
  | "contentPosition"
>;

let tabsCache: TabsData | null = null;
let tablesCache: TablesState | null = null;
let galleryCache: GalleryManifest | null = null;
let wrapCache: boolean | null = null;
let drawingCache: DrawingState | null = null;
let recordingsCache: RecordingsState | null = null;
let videosCache: VideosState | null = null;
let kanbanCache: KanbanState | null = null;
let writeQueue: Promise<void> = Promise.resolve();
let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "key" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return dbPromise;
}

async function idbGet(key: string): Promise<unknown> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE, "readonly").objectStore(STORE).get(key);
    request.onsuccess = () => resolve(request.result?.value);
    request.onerror = () => reject(request.error);
  });
}

async function idbPut(key: string, value: unknown): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put({ key, value });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbDelete(key: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbGetMany(keys: string[]): Promise<unknown[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const store = db.transaction(STORE, "readonly").objectStore(STORE);
    const values = keys.map(
      (key) =>
        new Promise<unknown>((resolveOne, rejectOne) => {
          const request = store.get(key);
          request.onsuccess = () => resolveOne(request.result?.value);
          request.onerror = () => rejectOne(request.error);
        }),
    );
    Promise.all(values).then(resolve, reject);
  });
}

async function idbClear(): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function enqueueWrite(task: () => Promise<void>): Promise<void> {
  writeQueue = writeQueue.then(task, task);
  return writeQueue;
}

export function isValidState(value: unknown): value is AppState {
  if (!value || typeof value !== "object") {
    return false;
  }
  const s = value as Record<string, unknown>;
  return (
    Array.isArray(s.tabs) &&
    s.tabs.length > 0 &&
    s.tabs.every(
      (tab) =>
        typeof tab === "object" &&
        tab !== null &&
        typeof (tab as Tab).id === "number" &&
        typeof (tab as Tab).content === "string",
    ) &&
    typeof s.activeId === "number" &&
    typeof s.counter === "number" &&
    (typeof s.wrapWidth === "number" || s.wrapWidth === null) &&
    typeof s.accentColor === "string" &&
    typeof s.textColor === "string" &&
    typeof s.fontFamily === "string" &&
    typeof s.letterSpacing === "number" &&
    (s.contentPosition === "left" || s.contentPosition === "right")
  );
}

function isValidTabsData(value: unknown): value is TabsData {
  if (!value || typeof value !== "object") {
    return false;
  }
  const s = value as Record<string, unknown>;
  return (
    Array.isArray(s.tabs) &&
    s.tabs.length > 0 &&
    s.tabs.every(
      (tab) =>
        typeof tab === "object" &&
        tab !== null &&
        typeof (tab as Tab).id === "number" &&
        typeof (tab as Tab).content === "string",
    ) &&
    typeof s.activeId === "number" &&
    typeof s.counter === "number" &&
    (typeof s.wrapWidth === "number" || s.wrapWidth === null)
  );
}

function defaultTabsData(): TabsData {
  return {
    tabs: [{ id: 1, content: "" }],
    activeId: 1,
    counter: 1,
    wrapWidth: null,
  };
}

function defaultSettings(): SettingsData {
  return {
    accentColor: "#39bff3",
    textColor: "#f5f5f5",
    fontFamily: "mono",
    letterSpacing: -0.5,
    contentPosition: "left",
  };
}

function loadSettings(): SettingsData {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const s = JSON.parse(raw) as Record<string, unknown>;
      if (
        typeof s.accentColor === "string" &&
        typeof s.textColor === "string" &&
        typeof s.fontFamily === "string" &&
        typeof s.letterSpacing === "number" &&
        (s.contentPosition === "left" || s.contentPosition === "right")
      ) {
        return s as unknown as SettingsData;
      }
    }
  } catch {}
  return defaultSettings();
}

function saveSettings(settings: SettingsData) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {}
}

export function defaultState(): AppState {
  return { ...defaultTabsData(), ...defaultSettings() };
}

export function initialState(): AppState {
  return {
    ...(tabsCache ?? defaultTabsData()),
    ...loadSettings(),
  };
}

export function saveState(next: AppState): Promise<void> {
  tabsCache = {
    tabs: next.tabs,
    activeId: next.activeId,
    counter: next.counter,
    wrapWidth: next.wrapWidth,
  };
  saveSettings({
    accentColor: next.accentColor,
    textColor: next.textColor,
    fontFamily: next.fontFamily,
    letterSpacing: next.letterSpacing,
    contentPosition: next.contentPosition,
  });
  return enqueueWrite(() => idbPut(TABS_KEY, tabsCache));
}

function isValidTablesState(value: unknown): value is TablesState {
  if (!value || typeof value !== "object") {
    return false;
  }
  const s = value as Record<string, unknown>;
  return (
    Array.isArray(s.tables) &&
    s.tables.every((t) => {
      if (typeof t !== "object" || t === null) {
        return false;
      }
      const tab = t as Record<string, unknown>;
      return (
        typeof tab.id === "number" &&
        (typeof tab.name === "string" || tab.name === undefined) &&
        Array.isArray(tab.columns) &&
        (tab.colWidths === undefined ||
          (Array.isArray(tab.colWidths) &&
            tab.colWidths.every((w) => typeof w === "number"))) &&
        tab.columns.every((c) => typeof c === "string") &&
        Array.isArray(tab.rows) &&
        tab.rows.every(
          (row) =>
            Array.isArray(row) && row.every((cell) => typeof cell === "string"),
        )
      );
    }) &&
    typeof s.activeId === "number" &&
    typeof s.counter === "number"
  );
}

function normalizeTablesState(value: unknown): TablesState | null {
  if (!isValidTablesState(value)) {
    return null;
  }
  const state = value as TablesState;
  return {
    ...state,
    tables: state.tables.map((table) => ({
      ...table,
      name:
        typeof table.name === "string"
          ? table.name
          : (table.columns[0] ?? "Untitled"),
      colWidths: Array.isArray(table.colWidths)
        ? table.colWidths
        : table.columns.map(() => 200),
    })),
  };
}

export function defaultTablesState(): TablesState {
  return {
    tables: [
      {
        id: 1,
        name: "Untitled",
        columns: ["Column 1"],
        colWidths: [200],
        rows: [[""]],
      },
    ],
    activeId: 1,
    counter: 1,
  };
}

export function initialTablesState(): TablesState {
  return tablesCache ?? defaultTablesState();
}

export function saveTablesState(next: TablesState): Promise<void> {
  tablesCache = next;
  return enqueueWrite(() => idbPut(TABLES_KEY, next));
}

function isValidDrawingShape(value: unknown): value is DrawingShape {
  if (!value || typeof value !== "object") {
    return false;
  }
  const shape = value as Record<string, unknown>;
  return (
    typeof shape.id === "number" &&
    typeof shape.kind === "string" &&
    DRAWING_KINDS.includes(shape.kind) &&
    typeof shape.color === "string" &&
    typeof shape.width === "number" &&
    (shape.text === undefined || typeof shape.text === "string") &&
    (shape.fontSize === undefined || typeof shape.fontSize === "number") &&
    (shape.kind !== "text" || typeof shape.text === "string") &&
    Array.isArray(shape.points) &&
    shape.points.length > 0 &&
    shape.points.every((point) => {
      if (!point || typeof point !== "object") {
        return false;
      }
      const { x, y } = point as Record<string, unknown>;
      return typeof x === "number" && typeof y === "number";
    })
  );
}

function isValidDrawingTab(value: unknown): value is DrawingTab {
  if (!value || typeof value !== "object") {
    return false;
  }
  const tab = value as Record<string, unknown>;
  return (
    typeof tab.id === "number" &&
    typeof tab.name === "string" &&
    typeof tab.counter === "number" &&
    Array.isArray(tab.shapes) &&
    tab.shapes.every(isValidDrawingShape)
  );
}

function isValidDrawingState(value: unknown): value is DrawingState {
  if (!value || typeof value !== "object") {
    return false;
  }
  const state = value as Record<string, unknown>;
  return (
    Array.isArray(state.drawings) &&
    state.drawings.length > 0 &&
    state.drawings.every(isValidDrawingTab) &&
    typeof state.activeId === "number" &&
    typeof state.counter === "number"
  );
}

function audioKey(id: number) {
  return `${AUDIO_PREFIX}${id}`;
}

function isValidStoredAudio(value: unknown): value is StoredAudio {
  if (!value || typeof value !== "object") {
    return false;
  }
  const audio = value as Record<string, unknown>;
  return (
    typeof audio.id === "number" &&
    typeof audio.mimeType === "string" &&
    isArrayBuffer(audio.data)
  );
}

export function defaultRecordingsState(): RecordingsState {
  return createRecordingsState();
}

export function initialRecordingsState(): RecordingsState {
  return recordingsCache ?? defaultRecordingsState();
}

export function saveRecordingsState(next: RecordingsState): Promise<void> {
  recordingsCache = next;
  return enqueueWrite(() => idbPut(RECORDINGS_KEY, next));
}

export function saveRecordingAudio(audio: StoredAudio): Promise<void> {
  return enqueueWrite(() => idbPut(audioKey(audio.id), audio));
}

export async function loadRecordingAudio(
  id: number,
): Promise<StoredAudio | null> {
  await writeQueue;
  const value = await idbGet(audioKey(id));
  return isValidStoredAudio(value) ? value : null;
}

function removeKeys(keys: string[]): Promise<void> {
  if (keys.length === 0) {
    return Promise.resolve();
  }
  return enqueueWrite(async () => {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      const store = tx.objectStore(STORE);
      for (const key of keys) {
        store.delete(key);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  });
}

export function removeRecordingAudio(ids: number[]): Promise<void> {
  return removeKeys(ids.map(audioKey));
}

export type BackupAudio = {
  id: number;
  mimeType: string;
  data: string;
};

export type RecordingsBackup = {
  state: RecordingsState;
  audio: BackupAudio[];
};

function isValidRecordingsBackup(value: unknown): value is RecordingsBackup {
  if (!value || typeof value !== "object") {
    return false;
  }
  const backup = value as Record<string, unknown>;
  return (
    isValidRecordingsState(backup.state) &&
    Array.isArray(backup.audio) &&
    backup.audio.every((entry) => {
      if (!entry || typeof entry !== "object") {
        return false;
      }
      const audio = entry as Record<string, unknown>;
      return (
        typeof audio.id === "number" &&
        typeof audio.mimeType === "string" &&
        typeof audio.data === "string"
      );
    })
  );
}

async function buildRecordingsBackup(): Promise<RecordingsBackup> {
  const state = initialRecordingsState();
  const stored = await Promise.all(
    state.recordings.map((recording) => loadRecordingAudio(recording.id)),
  );
  const audio = stored
    .filter((entry): entry is StoredAudio => entry !== null)
    .map((entry) => ({
      id: entry.id,
      mimeType: entry.mimeType,
      data: arrayBufferToBase64(entry.data),
    }));
  return { state, audio };
}

async function restoreRecordings(backup: RecordingsBackup): Promise<void> {
  await removeRecordingAudio(
    initialRecordingsState().recordings.map((recording) => recording.id),
  );
  for (const entry of backup.audio) {
    await saveRecordingAudio({
      id: entry.id,
      mimeType: entry.mimeType,
      data: base64ToArrayBuffer(entry.data),
    });
  }
  await saveRecordingsState(backup.state);
}

function videoKey(id: number) {
  return `${VIDEO_PREFIX}${id}`;
}

function isValidStoredVideo(value: unknown): value is StoredVideo {
  if (!value || typeof value !== "object") {
    return false;
  }
  const video = value as Record<string, unknown>;
  return (
    typeof video.id === "number" &&
    typeof video.mimeType === "string" &&
    isArrayBuffer(video.data)
  );
}

export function defaultVideosState(): VideosState {
  return createVideosState();
}

export function initialVideosState(): VideosState {
  return videosCache ?? defaultVideosState();
}

export function saveVideosState(next: VideosState): Promise<void> {
  videosCache = next;
  return enqueueWrite(() => idbPut(VIDEOS_KEY, next));
}

export function saveVideoData(video: StoredVideo): Promise<void> {
  return enqueueWrite(() => idbPut(videoKey(video.id), video));
}

export async function loadVideoData(id: number): Promise<StoredVideo | null> {
  await writeQueue;
  const value = await idbGet(videoKey(id));
  return isValidStoredVideo(value) ? value : null;
}

export function removeVideoData(ids: number[]): Promise<void> {
  return removeKeys(ids.map(videoKey));
}

export type BackupVideo = {
  id: number;
  mimeType: string;
  data: string;
};

export type VideosBackup = {
  state: VideosState;
  video: BackupVideo[];
};

function isValidVideosBackup(value: unknown): value is VideosBackup {
  if (!value || typeof value !== "object") {
    return false;
  }
  const backup = value as Record<string, unknown>;
  return (
    normalizeVideosState(backup.state) !== null &&
    Array.isArray(backup.video) &&
    backup.video.every((entry) => {
      if (!entry || typeof entry !== "object") {
        return false;
      }
      const video = entry as Record<string, unknown>;
      return (
        typeof video.id === "number" &&
        typeof video.mimeType === "string" &&
        typeof video.data === "string"
      );
    })
  );
}

async function buildVideosBackup(): Promise<VideosBackup> {
  const state = initialVideosState();
  const stored = await Promise.all(
    state.clips.map((clip) => loadVideoData(clip.id)),
  );
  const video = stored
    .filter((entry): entry is StoredVideo => entry !== null)
    .map((entry) => ({
      id: entry.id,
      mimeType: entry.mimeType,
      data: arrayBufferToBase64(entry.data),
    }));
  return { state, video };
}

async function restoreVideos(backup: VideosBackup): Promise<void> {
  await removeVideoData(initialVideosState().clips.map((clip) => clip.id));
  for (const entry of backup.video) {
    await saveVideoData({
      id: entry.id,
      mimeType: entry.mimeType,
      data: base64ToArrayBuffer(entry.data),
    });
  }
  await saveVideosState(normalizeVideosState(backup.state) ?? createVideosState());
}

export function defaultDrawingState(): DrawingState {
  return createDrawingState();
}

export function initialDrawingState(): DrawingState {
  return drawingCache ?? defaultDrawingState();
}

export function saveDrawingState(next: DrawingState): Promise<void> {
  drawingCache = next;
  return enqueueWrite(() => idbPut(DRAWING_KEY, next));
}

function isValidGalleryState(value: unknown): value is GalleryState {
  if (!value || typeof value !== "object") {
    return false;
  }
  const s = value as Record<string, unknown>;
  return (
    Array.isArray(s.images) &&
    s.images.every(
      (image) =>
        typeof image === "object" &&
        image !== null &&
        typeof (image as GalleryState["images"][number]).id === "number" &&
        typeof (image as GalleryState["images"][number]).dataUrl === "string",
    ) &&
    typeof s.counter === "number" &&
    (s.folders === undefined || Array.isArray(s.folders)) &&
    (s.folderCounter === undefined || typeof s.folderCounter === "number")
  );
}

function imageKey(id: number) {
  return `${IMAGE_PREFIX}${id}`;
}

export function defaultGalleryManifest(): GalleryManifest {
  return createGalleryManifest();
}

export function initialGalleryManifest(): GalleryManifest {
  return galleryCache ?? defaultGalleryManifest();
}

export function countGalleryImages(): number {
  return initialGalleryManifest().entries.length;
}

export async function loadGalleryImages(ids: number[]): Promise<GalleryImage[]> {
  if (ids.length === 0) {
    return [];
  }
  const values = await idbGetMany(ids.map(imageKey));
  return values.filter((value): value is GalleryImage => isValidImage(value));
}

function isValidImage(value: unknown): value is GalleryImage {
  if (!value || typeof value !== "object") {
    return false;
  }
  const s = value as Record<string, unknown>;
  return (
    typeof s.id === "number" &&
    typeof s.dataUrl === "string" &&
    typeof s.name === "string" &&
    typeof s.type === "string"
  );
}

async function loadAllGalleryImages(): Promise<GalleryState["images"]> {
  const { entries } = initialGalleryManifest();
  const folderOf = new Map(entries.map((entry) => [entry.id, entry.folderId]));
  const images = await loadGalleryImages(entries.map((entry) => entry.id));
  return images.map((image) => ({ ...image, folderId: folderOf.get(image.id) }));
}

export function saveGallery(
  next: GalleryManifest,
  added: GalleryImage[] = [],
  removedIds: number[] = [],
): Promise<void> {
  galleryCache = next;
  return enqueueWrite(async () => {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      const store = tx.objectStore(STORE);
      for (const image of added) {
        store.put({ key: imageKey(image.id), value: image });
      }
      for (const id of removedIds) {
        store.delete(imageKey(id));
      }
      store.put({ key: IMAGES_KEY, value: next });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  });
}

function restoreGallery(state: GalleryState): Promise<void> {
  const { manifest, images } = normalizeGalleryState(state);
  const kept = new Set(manifest.entries.map((entry) => entry.id));
  const stale = initialGalleryManifest()
    .entries.map((entry) => entry.id)
    .filter((id) => !kept.has(id));
  return saveGallery(manifest, images, stale);
}

export function loadWrapPreference(): boolean {
  return wrapCache ?? false;
}

export function defaultKanbanState(): KanbanState {
  return createKanbanState();
}

export function initialKanbanState(): KanbanState {
  return kanbanCache ?? defaultKanbanState();
}

export function saveKanbanState(next: KanbanState): Promise<void> {
  kanbanCache = next;
  return enqueueWrite(() => idbPut(KANBAN_KEY, next));
}

export function saveWrapPreference(enabled: boolean): Promise<void> {
  wrapCache = enabled;
  return enqueueWrite(() => idbPut(WRAP_KEY, enabled));
}

export type BackupData = {
  app: AppState;
  tables: TablesState;
  wrap: boolean;
  images?: GalleryState;
  drawing?: DrawingState;
  drawColors?: string[];
  recordings?: RecordingsBackup;
  videos?: VideosBackup;
  kanban?: KanbanState;
  captureSettings?: CaptureSettings;
};

export async function buildBackup(): Promise<BackupData> {
  return {
    app: initialState(),
    tables: initialTablesState(),
    wrap: loadWrapPreference(),
    images: {
      images: await loadAllGalleryImages(),
      counter: initialGalleryManifest().counter,
      folders: initialGalleryManifest().folders,
      folderCounter: initialGalleryManifest().folderCounter,
    },
    drawing: initialDrawingState(),
    drawColors: loadCustomColors(),
    recordings: await buildRecordingsBackup(),
    videos: await buildVideosBackup(),
    kanban: initialKanbanState(),
    captureSettings: loadCaptureSettings(),
  };
}

export function isValidBackup(value: unknown): boolean {
  if (isValidState(value)) {
    return true;
  }
  if (!value || typeof value !== "object") {
    return false;
  }
  const backup = value as Record<string, unknown>;
  return (
    isValidState(backup.app) &&
    isValidTablesState(backup.tables) &&
    typeof backup.wrap === "boolean" &&
    (backup.images === undefined || isValidGalleryState(backup.images)) &&
    (backup.drawing === undefined || isValidDrawingState(backup.drawing)) &&
    (backup.drawColors === undefined ||
      (Array.isArray(backup.drawColors) &&
        backup.drawColors.every(isHexColor))) &&
    (backup.recordings === undefined ||
      isValidRecordingsBackup(backup.recordings)) &&
    (backup.videos === undefined || isValidVideosBackup(backup.videos)) &&
    (backup.kanban === undefined || normalizeKanbanState(backup.kanban) !== null) &&
    (backup.captureSettings === undefined ||
      (typeof backup.captureSettings === "object" &&
        backup.captureSettings !== null))
  );
}

export async function importBackup(value: unknown): Promise<AppState | null> {
  if (isValidState(value)) {
    await saveState(value);
    return value;
  }
  if (!isValidBackup(value)) {
    return null;
  }
  const backup = value as BackupData;
  await saveState(backup.app);
  const tables = normalizeTablesState(backup.tables);
  if (tables) {
    await saveTablesState(tables);
  }
  await saveWrapPreference(backup.wrap);
  if (isValidGalleryState(backup.images)) {
    await restoreGallery(backup.images);
  }
  if (isValidDrawingState(backup.drawing)) {
    await saveDrawingState(backup.drawing);
  }
  if (Array.isArray(backup.drawColors)) {
    saveCustomColors(normalizeCustomColors(backup.drawColors));
  }
  if (isValidRecordingsBackup(backup.recordings)) {
    await restoreRecordings(backup.recordings);
  }
  if (isValidVideosBackup(backup.videos)) {
    await restoreVideos(backup.videos);
  }
  const kanban = normalizeKanbanState(backup.kanban);
  if (kanban) {
    await saveKanbanState(kanban);
  }
  if (backup.captureSettings) {
    saveCaptureSettings(normalizeCaptureSettings(backup.captureSettings));
  }
  return backup.app;
}

export async function initStorage() {
  await writeQueue;
  const [tabs, tables, wrap, images, drawing, recordings, videos, kanban] =
    await Promise.all([
      idbGet(TABS_KEY),
      idbGet(TABLES_KEY),
      idbGet(WRAP_KEY),
      idbGet(IMAGES_KEY),
      idbGet(DRAWING_KEY),
      idbGet(RECORDINGS_KEY),
      idbGet(VIDEOS_KEY),
      idbGet(KANBAN_KEY),
    ]);
  tabsCache = isValidTabsData(tabs) ? tabs : null;
  tablesCache = normalizeTablesState(tables);
  wrapCache = typeof wrap === "boolean" ? wrap : null;
  drawingCache = isValidDrawingState(drawing) ? drawing : null;
  recordingsCache = isValidRecordingsState(recordings) ? recordings : null;
  videosCache = normalizeVideosState(videos);
  kanbanCache = normalizeKanbanState(kanban);
  const manifest = normalizeGalleryManifest(images);
  if (manifest) {
    galleryCache = manifest;
    return;
  }
  galleryCache = null;
  if (isValidGalleryState(images)) {
    await restoreGallery(images);
  }
}

export async function clearAllData() {
  tabsCache = null;
  tablesCache = null;
  galleryCache = null;
  wrapCache = null;
  drawingCache = null;
  recordingsCache = null;
  videosCache = null;
  kanbanCache = null;
  try {
    localStorage.removeItem(SETTINGS_KEY);
  } catch {}
  clearCustomColors();
  clearCaptureSettings();
  await enqueueWrite(idbClear);
}

export type { TableTab };
