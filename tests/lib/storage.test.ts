import { beforeEach, describe, expect, it } from "vitest";
import {
  addGalleryEntries,
  addGalleryFolder,
  createGalleryManifest,
  removeGalleryEntries,
} from "../../lib/gallery";
import {
  buildBackup,
  clearAllData,
  countGalleryImages,
  defaultDrawingState,
  defaultKanbanState,
  defaultRecordingsState,
  defaultGalleryManifest,
  defaultState,
  defaultTablesState,
  defaultVideosState,
  importBackup,
  initStorage,
  initialDrawingState,
  initialKanbanState,
  initialRecordingsState,
  initialGalleryManifest,
  initialState,
  initialTablesState,
  initialVideosState,
  isValidBackup,
  isValidState,
  loadGalleryImages,
  loadRecordingAudio,
  loadVideoData,
  loadWrapPreference,
  removeRecordingAudio,
  removeVideoData,
  saveDrawingState,
  saveGallery,
  saveKanbanState,
  saveRecordingAudio,
  saveRecordingsState,
  saveState,
  saveTablesState,
  saveVideoData,
  saveVideosState,
  saveWrapPreference,
} from "../../lib/storage";
import { arrayBufferToBase64 } from "../../lib/audio-encoding";
import { loadCaptureSettings, saveCaptureSettings } from "../../lib/capture-settings";
import { loadCustomColors, saveCustomColors } from "../../lib/draw-colors";
import { addFolder, addRecording, createRecordingsState } from "../../lib/recordings";
import { addBoard, addCard, createKanbanState, setColumnColor, updateCard } from "../../lib/kanban";
import { addVideoClip, addVideoFolder, createVideosState } from "../../lib/videos";
import type { AppState, DrawingState, VideosState } from "../../lib/types";

function sampleVideos() {
  return addVideoClip(addVideoFolder(createVideosState(), "Work", 1), 1, {
    durationMs: 3000,
    mimeType: "video/webm",
    size: 1,
    createdAt: 1,
  });
}

function sampleDrawingState(kind: "pen" | "rectangle"): DrawingState {
  return {
    drawings: [
      {
        id: 1,
        name: "Sketch",
        shapes: [
          {
            id: 1,
            kind,
            color: "#fff",
            width: 4,
            points: [
              { x: 0, y: 0 },
              { x: 10, y: 10 },
            ],
          },
        ],
        counter: 1,
      },
    ],
    activeId: 1,
    counter: 1,
  };
}

function bytes(...values: number[]): ArrayBuffer {
  return new Uint8Array(values).buffer;
}

function sampleRecordings() {
  let state = addFolder(createRecordingsState(), "Meetings", 1);
  state = addRecording(state, 1, {
    durationMs: 2000,
    mimeType: "audio/webm",
    size: 3,
    createdAt: 10,
  });
  return state;
}

function putRaw(key: string, value: unknown) {
  return new Promise<void>((resolve, reject) => {
    const request = indexedDB.open("duhlupa", 1);
    request.onsuccess = () => {
      const tx = request.result.transaction("kv", "readwrite");
      tx.objectStore("kv").put({ key, value });
      tx.oncomplete = () => {
        request.result.close();
        resolve();
      };
      tx.onerror = () => reject(tx.error);
    };
    request.onerror = () => reject(request.error);
  });
}

function readRaw(key: string) {
  return new Promise<unknown>((resolve, reject) => {
    const request = indexedDB.open("duhlupa", 1);
    request.onsuccess = () => {
      const tx = request.result.transaction("kv", "readonly");
      const get = tx.objectStore("kv").get(key);
      get.onsuccess = () => {
        request.result.close();
        resolve(get.result?.value);
      };
      get.onerror = () => reject(get.error);
    };
    request.onerror = () => reject(request.error);
  });
}

describe("isValidState", () => {
  it("accepts a valid state", () => {
    expect(isValidState(defaultState())).toBe(true);
  });

  it("rejects null, non-objects, and missing fields", () => {
    expect(isValidState(null)).toBe(false);
    expect(isValidState("text")).toBe(false);
    expect(isValidState({})).toBe(false);
  });

  it("rejects empty tabs and invalid contentPosition", () => {
    const malformed = JSON.parse(
      JSON.stringify(defaultState()),
    ) as Record<string, unknown>;
    malformed.tabs = [];
    expect(isValidState(malformed)).toBe(false);
    malformed.tabs = [{ id: 1, content: "" }];
    malformed.contentPosition = "top";
    expect(isValidState(malformed)).toBe(false);
  });
});

type SeedImage = { id: number; name: string; type: string; dataUrl: string };

async function seedGallery(images: SeedImage[]) {
  const manifest = addGalleryEntries(
    addGalleryFolder(createGalleryManifest(), "Default", 1),
    1,
    images.map((image) => image.id),
  );
  await saveGallery(manifest, images);
}

describe("indexeddb storage", () => {
  beforeEach(async () => {
    await clearAllData();
  });

  it("falls back to defaults when storage is empty", async () => {
    await initStorage();
    expect(initialState()).toEqual(defaultState());
    expect(initialTablesState()).toEqual(defaultTablesState());
    expect(loadWrapPreference()).toBe(false);
  });

  it("persists and reloads tabs state", async () => {
    const state: AppState = {
      ...defaultState(),
      tabs: [
        { id: 1, content: "hello" },
        { id: 2, content: "world" },
      ],
      activeId: 2,
      counter: 2,
    };
    await saveState(state);
    await initStorage();
    expect(initialState().tabs).toEqual(state.tabs);
    expect(initialState().activeId).toBe(2);
  });

  it("persists settings fields to localStorage", async () => {
    await saveState({ ...defaultState(), accentColor: "#ff0000" });
    const settings = JSON.parse(localStorage.getItem("duhlupa-settings")!);
    expect(settings.accentColor).toBe("#ff0000");
  });

  it("merges settings from localStorage with tabs from indexeddb", async () => {
    await saveState({ ...defaultState(), tabs: [{ id: 1, content: "note" }] });
    localStorage.setItem(
      "duhlupa-settings",
      JSON.stringify({
        accentColor: "#123456",
        textColor: "#f5f5f5",
        fontFamily: "mono",
        letterSpacing: -0.5,
        contentPosition: "right",
      }),
    );
    await initStorage();
    expect(initialState().accentColor).toBe("#123456");
    expect(initialState().contentPosition).toBe("right");
    expect(initialState().tabs[0].content).toBe("note");
  });

  it("persists tables state", async () => {
    await saveTablesState({
      tables: [
        { id: 1, name: "Sales", columns: ["A"], colWidths: [300], rows: [["x"]] },
      ],
      activeId: 1,
      counter: 1,
    });
    await initStorage();
    expect(initialTablesState().tables[0].name).toBe("Sales");
  });

  it("normalizes legacy tables missing name and colWidths", async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("duhlupa", 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("kv", "readwrite");
      tx.objectStore("kv").put({
        key: "tables",
        value: {
          tables: [{ id: 1, columns: ["A"], rows: [["x"]] }],
          activeId: 1,
          counter: 1,
        },
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    await initStorage();
    const state = initialTablesState();
    expect(state.tables[0].name).toBe("A");
    expect(state.tables[0].colWidths).toEqual([200]);
  });

  it("persists gallery images one record per image", async () => {
    await seedGallery([
      { id: 1, name: "shot.png", type: "image/png", dataUrl: "data:AAA" },
      { id: 2, name: "two.png", type: "image/png", dataUrl: "data:BBB" },
    ]);
    await initStorage();
    expect(initialGalleryManifest().entries.map((entry) => entry.id)).toEqual([1, 2]);
    expect(countGalleryImages()).toBe(2);
    const loaded = await loadGalleryImages([1, 2]);
    expect(loaded.map((image) => image.dataUrl)).toEqual([
      "data:AAA",
      "data:BBB",
    ]);
  });

  it("loads only the requested page of images", async () => {
    await seedGallery([
      { id: 1, name: "a.png", type: "image/png", dataUrl: "data:A" },
      { id: 2, name: "b.png", type: "image/png", dataUrl: "data:B" },
      { id: 3, name: "c.png", type: "image/png", dataUrl: "data:C" },
    ]);
    await initStorage();
    const firstPage = await loadGalleryImages([1]);
    expect(firstPage).toHaveLength(1);
    expect(firstPage[0].id).toBe(1);
  });

  it("removes an image and updates the manifest", async () => {
    await seedGallery([
      { id: 1, name: "a.png", type: "image/png", dataUrl: "data:A" },
      { id: 2, name: "b.png", type: "image/png", dataUrl: "data:B" },
    ]);
    await saveGallery(
      removeGalleryEntries(initialGalleryManifest(), [1]),
      [],
      [1],
    );
    await initStorage();
    expect(initialGalleryManifest().entries).toEqual([{ id: 2, folderId: 1 }]);
    expect(await loadGalleryImages([1])).toHaveLength(0);
    expect(await loadGalleryImages([2])).toHaveLength(1);
  });

  it("keeps folders and remembers which folder holds an image", async () => {
    await saveGallery(
      addGalleryEntries(
        addGalleryFolder(
          addGalleryFolder(createGalleryManifest(), "One", 1),
          "Two",
          2,
        ),
        2,
        [5],
      ),
      [{ id: 5, name: "e.png", type: "image/png", dataUrl: "data:E" }],
    );
    await initStorage();
    const manifest = initialGalleryManifest();
    expect(manifest.folders.map((folder) => folder.name)).toEqual(["One", "Two"]);
    expect(manifest.entries).toEqual([{ id: 5, folderId: 2 }]);
    expect(manifest.counter).toBe(5);
  });

  it("migrates a manifest without folders into a Default folder", async () => {
    await putRaw("images", { ids: [3, 4], counter: 4 });
    await initStorage();
    const manifest = initialGalleryManifest();
    expect(manifest.folders.map((folder) => folder.name)).toEqual(["Default"]);
    expect(manifest.entries).toEqual([
      { id: 3, folderId: 1 },
      { id: 4, folderId: 1 },
    ]);
    expect(manifest.counter).toBe(4);
  });

  it("does not create a Default folder when the old gallery was empty", async () => {
    await putRaw("images", { ids: [], counter: 0 });
    await initStorage();
    expect(initialGalleryManifest().folders).toEqual([]);
  });

  it("migrates a legacy single record gallery", async () => {
    await putRaw("images", {
      images: [
        { id: 7, name: "old.png", type: "image/png", dataUrl: "data:OLD" },
      ],
      counter: 7,
    });
    await initStorage();
    const manifest = initialGalleryManifest();
    expect(manifest.folders.map((folder) => folder.name)).toEqual(["Default"]);
    expect(manifest.entries).toEqual([{ id: 7, folderId: 1 }]);
    const loaded = await loadGalleryImages([7]);
    expect(loaded[0].dataUrl).toBe("data:OLD");
    expect(await readRaw("images")).toMatchObject({
      entries: [{ id: 7, folderId: 1 }],
      counter: 7,
    });
  });

  it("falls back to an empty gallery", async () => {
    await initStorage();
    expect(initialGalleryManifest()).toEqual(defaultGalleryManifest());
    expect(countGalleryImages()).toBe(0);
  });

  it("persists the wrap preference", async () => {
    await saveWrapPreference(true);
    await initStorage();
    expect(loadWrapPreference()).toBe(true);
  });

  it("clearAllData resets everything", async () => {
    await saveState({ ...defaultState(), tabs: [{ id: 1, content: "x" }] });
    await seedGallery([
      { id: 1, name: "a.png", type: "image/png", dataUrl: "data:A" },
    ]);
    await clearAllData();
    await initStorage();
    expect(initialState()).toEqual(defaultState());
    expect(initialTablesState()).toEqual(defaultTablesState());
    expect(initialGalleryManifest()).toEqual(defaultGalleryManifest());
    expect(await loadGalleryImages([1])).toHaveLength(0);
  });
});

describe("backup", () => {
  beforeEach(async () => {
    await clearAllData();
  });

  it("builds a backup containing tabs, tables, and wrap", async () => {
    await saveState({ ...defaultState(), tabs: [{ id: 1, content: "note" }] });
    await saveTablesState({
      tables: [
        { id: 1, name: "Sales", columns: ["A"], colWidths: [200], rows: [["1"]] },
      ],
      activeId: 1,
      counter: 1,
    });
    await seedGallery([
      { id: 1, name: "a.png", type: "image/png", dataUrl: "data:A" },
    ]);
    await saveWrapPreference(true);
    const backup = await buildBackup();
    expect(backup.app.tabs[0].content).toBe("note");
    expect(backup.tables.tables[0].name).toBe("Sales");
    expect(backup.wrap).toBe(true);
    expect(backup.images?.images).toHaveLength(1);
    expect(backup.images?.images[0].dataUrl).toBe("data:A");
    expect(backup.images?.images[0].folderId).toBe(1);
    expect(backup.images?.folders?.map((folder) => folder.name)).toEqual(["Default"]);
    expect(backup.images?.folderCounter).toBe(1);
  });

  it("restores everything from a backup", async () => {
    const backup = {
      app: { ...defaultState(), tabs: [{ id: 1, content: "restored" }] },
      tables: {
        tables: [
          { id: 1, name: "Stock", columns: ["B"], colWidths: [250], rows: [["2"]] },
        ],
        activeId: 1,
        counter: 1,
      },
      wrap: true,
      images: {
        images: [{ id: 1, name: "b.png", type: "image/png", dataUrl: "data:," }],
        counter: 1,
      },
    };
    expect(isValidBackup(backup)).toBe(true);
    expect(await importBackup(backup)).toEqual(backup.app);
    await initStorage();
    expect(initialState().tabs[0].content).toBe("restored");
    expect(initialTablesState().tables[0].name).toBe("Stock");
    expect(loadWrapPreference()).toBe(true);
    expect(initialGalleryManifest().entries).toEqual([{ id: 1, folderId: 1 }]);
    expect(initialGalleryManifest().folders.map((folder) => folder.name)).toEqual(["Default"]);
    expect((await loadGalleryImages([1]))[0].name).toBe("b.png");
  });

  it("restores the folders of a backup", async () => {
    const backup = {
      app: defaultState(),
      tables: defaultTablesState(),
      wrap: false,
      images: {
        images: [
          { id: 1, name: "a.png", type: "image/png", dataUrl: "data:A", folderId: 2 },
          { id: 2, name: "b.png", type: "image/png", dataUrl: "data:B", folderId: 1 },
        ],
        counter: 2,
        folders: [
          { id: 1, name: "Trips", createdAt: 1 },
          { id: 2, name: "Work", createdAt: 2 },
        ],
        folderCounter: 2,
      },
    };
    expect(isValidBackup(backup)).toBe(true);
    await importBackup(backup);
    await initStorage();
    const manifest = initialGalleryManifest();
    expect(manifest.folders.map((folder) => folder.name)).toEqual(["Trips", "Work"]);
    expect(manifest.entries).toEqual([
      { id: 1, folderId: 2 },
      { id: 2, folderId: 1 },
    ]);
  });

  it("replaces the current images when restoring a backup", async () => {
    await seedGallery([{ id: 9, name: "old.png", type: "image/png", dataUrl: "data:O" }]);
    await importBackup({
      app: defaultState(),
      tables: defaultTablesState(),
      wrap: false,
      images: {
        images: [{ id: 1, name: "n.png", type: "image/png", dataUrl: "data:N" }],
        counter: 1,
      },
    });
    await initStorage();
    expect(initialGalleryManifest().entries.map((entry) => entry.id)).toEqual([1]);
    expect(await loadGalleryImages([9])).toEqual([]);
  });

  it("accepts backups without an images key", () => {
    const legacy = {
      app: defaultState(),
      tables: defaultTablesState(),
      wrap: false,
    };
    expect(isValidBackup(legacy)).toBe(true);
  });

  it("accepts legacy plain AppState backups", async () => {
    const legacy = { ...defaultState(), tabs: [{ id: 1, content: "old" }] };
    expect(isValidBackup(legacy)).toBe(true);
    await importBackup(legacy);
    await initStorage();
    expect(initialState().tabs[0].content).toBe("old");
  });

  it("rejects invalid backups", async () => {
    expect(isValidBackup(null)).toBe(false);
    expect(isValidBackup({ app: {}, tables: {}, wrap: "yes" })).toBe(false);
    expect(await importBackup({ nope: true })).toBeNull();
  });

  it("persists the drawings and reloads them", async () => {
    const drawing = sampleDrawingState("rectangle");
    expect(initialDrawingState()).toEqual(defaultDrawingState());
    await saveDrawingState(drawing);
    await initStorage();
    expect(initialDrawingState()).toEqual(drawing);
  });

  it("ignores a corrupt stored drawing", async () => {
    await putRaw("drawing", { shapes: [{ id: "x" }], counter: 1 });
    await initStorage();
    expect(initialDrawingState()).toEqual(defaultDrawingState());
  });

  it("ignores a stored drawing without any tab", async () => {
    await putRaw("drawing", { drawings: [], activeId: 1, counter: 1 });
    await initStorage();
    expect(initialDrawingState()).toEqual(defaultDrawingState());
  });

  it("includes the drawings in a backup and restores them", async () => {
    const drawing = sampleDrawingState("pen");
    await saveDrawingState(drawing);
    const backup = await buildBackup();
    expect(backup.drawing).toEqual(drawing);
    await clearAllData();
    await importBackup(backup);
    await initStorage();
    expect(initialDrawingState()).toEqual(drawing);
  });

  it("clears the drawings together with all other data", async () => {
    await saveDrawingState(sampleDrawingState("pen"));
    await initStorage();
    expect(initialDrawingState().drawings[0].name).toBe("Sketch");
    await clearAllData();
    expect(initialDrawingState()).toEqual(defaultDrawingState());
    await initStorage();
    expect(initialDrawingState()).toEqual(defaultDrawingState());
  });

  it("keeps the current drawing when a backup has no drawing key", async () => {
    const drawing = sampleDrawingState("pen");
    await saveDrawingState(drawing);
    await importBackup({
      app: defaultState(),
      tables: defaultTablesState(),
      wrap: false,
    });
    await initStorage();
    expect(initialDrawingState()).toEqual(drawing);
  });

  it("includes the custom draw colors in a backup and restores them", async () => {
    saveCustomColors(["#123456", "#abcdef"]);
    const backup = await buildBackup();
    expect(backup.drawColors).toEqual(["#123456", "#abcdef"]);
    await clearAllData();
    expect(loadCustomColors()).toEqual([]);
    await importBackup(backup);
    expect(loadCustomColors()).toEqual(["#123456", "#abcdef"]);
  });

  it("exports an empty color list when no custom colors were saved", async () => {
    const backup = await buildBackup();
    expect(backup.drawColors).toEqual([]);
  });

  it("clears the custom draw colors together with all other data", async () => {
    saveCustomColors(["#123456"]);
    await clearAllData();
    expect(loadCustomColors()).toEqual([]);
  });

  it("keeps the current custom colors when a backup has no color key", async () => {
    saveCustomColors(["#123456"]);
    await importBackup({
      app: defaultState(),
      tables: defaultTablesState(),
      wrap: false,
    });
    expect(loadCustomColors()).toEqual(["#123456"]);
  });

  it("replaces the custom colors with the ones from the backup", async () => {
    saveCustomColors(["#111111"]);
    await importBackup({
      app: defaultState(),
      tables: defaultTablesState(),
      wrap: false,
      drawColors: ["#ABCDEF"],
    });
    expect(loadCustomColors()).toEqual(["#abcdef"]);
  });

  it("rejects backups with malformed custom colors", () => {
    const base = {
      app: defaultState(),
      tables: defaultTablesState(),
      wrap: false,
    };
    expect(isValidBackup({ ...base, drawColors: ["#123456", "red"] })).toBe(false);
    expect(isValidBackup({ ...base, drawColors: "#123456" })).toBe(false);
    expect(isValidBackup({ ...base, drawColors: [] })).toBe(true);
  });

  it("starts with no folders or recordings", () => {
    expect(initialRecordingsState()).toEqual(defaultRecordingsState());
    expect(initialRecordingsState().folders).toEqual([]);
  });

  it("persists the folders and recordings and reloads them", async () => {
    const state = sampleRecordings();
    await saveRecordingsState(state);
    await initStorage();
    expect(initialRecordingsState()).toEqual(state);
  });

  it("ignores a corrupt stored recordings state", async () => {
    await putRaw("recordings", { folders: [{ id: "x" }] });
    await initStorage();
    expect(initialRecordingsState()).toEqual(defaultRecordingsState());
  });

  it("saves and loads the audio of a recording", async () => {
    await saveRecordingAudio({ id: 1, mimeType: "audio/webm", data: bytes(1, 2, 3) });
    const audio = await loadRecordingAudio(1);
    expect(audio?.mimeType).toBe("audio/webm");
    expect(Array.from(new Uint8Array(audio!.data))).toEqual([1, 2, 3]);
  });

  it("keeps the audio of different recordings apart", async () => {
    await saveRecordingAudio({ id: 1, mimeType: "audio/webm", data: bytes(1) });
    await saveRecordingAudio({ id: 2, mimeType: "audio/mp4", data: bytes(2, 2) });
    expect((await loadRecordingAudio(1))?.mimeType).toBe("audio/webm");
    expect((await loadRecordingAudio(2))?.data.byteLength).toBe(2);
  });

  it("loads nothing for a recording that has no audio", async () => {
    expect(await loadRecordingAudio(404)).toBeNull();
  });

  it("ignores stored audio that is malformed", async () => {
    await putRaw("recording-audio:7", { id: 7, mimeType: "audio/webm", data: "text" });
    expect(await loadRecordingAudio(7)).toBeNull();
  });

  it("removes the audio of the given recordings only", async () => {
    await saveRecordingAudio({ id: 1, mimeType: "audio/webm", data: bytes(1) });
    await saveRecordingAudio({ id: 2, mimeType: "audio/webm", data: bytes(2) });
    await removeRecordingAudio([1]);
    expect(await loadRecordingAudio(1)).toBeNull();
    expect(await loadRecordingAudio(2)).not.toBeNull();
  });

  it("removes nothing when no ids are given", async () => {
    await saveRecordingAudio({ id: 1, mimeType: "audio/webm", data: bytes(1) });
    await removeRecordingAudio([]);
    expect(await loadRecordingAudio(1)).not.toBeNull();
  });

  it("clears the recordings and their audio together with all other data", async () => {
    await saveRecordingsState(sampleRecordings());
    await saveRecordingAudio({ id: 1, mimeType: "audio/webm", data: bytes(1) });
    await clearAllData();
    expect(initialRecordingsState()).toEqual(defaultRecordingsState());
    expect(await loadRecordingAudio(1)).toBeNull();
    await initStorage();
    expect(initialRecordingsState()).toEqual(defaultRecordingsState());
  });

  it("includes the recordings and their audio in a backup", async () => {
    await saveRecordingsState(sampleRecordings());
    await saveRecordingAudio({ id: 1, mimeType: "audio/webm", data: bytes(1, 2, 3) });
    const backup = await buildBackup();
    expect(backup.recordings?.state).toEqual(sampleRecordings());
    expect(backup.recordings?.audio).toEqual([
      { id: 1, mimeType: "audio/webm", data: arrayBufferToBase64(bytes(1, 2, 3)) },
    ]);
  });

  it("leaves out recordings whose audio is missing from the backup audio", async () => {
    await saveRecordingsState(sampleRecordings());
    const backup = await buildBackup();
    expect(backup.recordings?.state.recordings).toHaveLength(1);
    expect(backup.recordings?.audio).toEqual([]);
  });

  it("restores the recordings and audio from a backup", async () => {
    await saveRecordingsState(sampleRecordings());
    await saveRecordingAudio({ id: 1, mimeType: "audio/webm", data: bytes(1, 2, 3) });
    const backup = await buildBackup();
    await clearAllData();
    await importBackup(backup);
    await initStorage();
    expect(initialRecordingsState()).toEqual(sampleRecordings());
    const audio = await loadRecordingAudio(1);
    expect(Array.from(new Uint8Array(audio!.data))).toEqual([1, 2, 3]);
  });

  it("removes the audio of recordings that the backup replaces", async () => {
    await saveRecordingsState(sampleRecordings());
    await saveRecordingAudio({ id: 1, mimeType: "audio/webm", data: bytes(9) });
    await importBackup({
      app: defaultState(),
      tables: defaultTablesState(),
      wrap: false,
      recordings: { state: createRecordingsState(), audio: [] },
    });
    expect(initialRecordingsState().recordings).toEqual([]);
    expect(await loadRecordingAudio(1)).toBeNull();
  });

  it("keeps the current recordings when a backup has no recordings key", async () => {
    await saveRecordingsState(sampleRecordings());
    await saveRecordingAudio({ id: 1, mimeType: "audio/webm", data: bytes(1) });
    await importBackup({ app: defaultState(), tables: defaultTablesState(), wrap: false });
    await initStorage();
    expect(initialRecordingsState()).toEqual(sampleRecordings());
    expect(await loadRecordingAudio(1)).not.toBeNull();
  });

  it("rejects backups with malformed recordings", () => {
    const base = { app: defaultState(), tables: defaultTablesState(), wrap: false };
    expect(isValidBackup({ ...base, recordings: "x" })).toBe(false);
    expect(isValidBackup({ ...base, recordings: { state: {}, audio: [] } })).toBe(false);
    expect(
      isValidBackup({ ...base, recordings: { state: createRecordingsState(), audio: "x" } }),
    ).toBe(false);
    expect(
      isValidBackup({
        ...base,
        recordings: { state: createRecordingsState(), audio: [{ id: 1, mimeType: "a" }] },
      }),
    ).toBe(false);
    expect(
      isValidBackup({
        ...base,
        recordings: { state: createRecordingsState(), audio: [null] },
      }),
    ).toBe(false);
    expect(
      isValidBackup({
        ...base,
        recordings: { state: createRecordingsState(), audio: [] },
      }),
    ).toBe(true);
  });

  it("starts with no videos", () => {
    expect(initialVideosState()).toEqual(defaultVideosState());
    expect(initialVideosState().clips).toEqual([]);
  });

  it("persists the videos and reloads them", async () => {
    const state = sampleVideos();
    await saveVideosState(state);
    await initStorage();
    expect(initialVideosState()).toEqual(state);
  });

  it("moves videos saved before folders existed into a folder", async () => {
    await putRaw("videos", {
      clips: [
        { id: 1, name: "a", createdAt: 5, durationMs: 1, mimeType: "video/webm", size: 1 },
      ],
      counter: 1,
    });
    await initStorage();
    expect(initialVideosState().folders).toEqual([{ id: 1, name: "Videos", createdAt: 5 }]);
    expect(initialVideosState().clips[0].folderId).toBe(1);
  });

  it("restores an old backup of videos into a folder", async () => {
    await importBackup({
      app: defaultState(),
      tables: defaultTablesState(),
      wrap: false,
      videos: {
        state: {
          clips: [
            { id: 1, name: "a", createdAt: 5, durationMs: 1, mimeType: "video/webm", size: 1 },
          ],
          counter: 1,
        } as unknown as VideosState,
        video: [],
      },
    });
    expect(initialVideosState().clips[0].folderId).toBe(1);
    expect(initialVideosState().folders).toHaveLength(1);
  });

  it("ignores a corrupt stored videos state", async () => {
    await putRaw("videos", { clips: [{ id: "x" }] });
    await initStorage();
    expect(initialVideosState()).toEqual(defaultVideosState());
  });

  it("saves and loads the data of a video", async () => {
    await saveVideoData({ id: 1, mimeType: "video/webm", data: bytes(4, 5, 6) });
    const video = await loadVideoData(1);
    expect(video?.mimeType).toBe("video/webm");
    expect(Array.from(new Uint8Array(video!.data))).toEqual([4, 5, 6]);
  });

  it("keeps video data apart from recording audio", async () => {
    await saveVideoData({ id: 1, mimeType: "video/webm", data: bytes(1) });
    await saveRecordingAudio({ id: 1, mimeType: "audio/webm", data: bytes(2, 2) });
    expect((await loadVideoData(1))?.data.byteLength).toBe(1);
    expect((await loadRecordingAudio(1))?.data.byteLength).toBe(2);
  });

  it("loads nothing for a video that has no data", async () => {
    expect(await loadVideoData(404)).toBeNull();
  });

  it("ignores stored video data that is malformed", async () => {
    await putRaw("video-data:7", { id: 7, mimeType: "video/webm", data: "text" });
    expect(await loadVideoData(7)).toBeNull();
  });

  it("removes the data of the given videos only", async () => {
    await saveVideoData({ id: 1, mimeType: "video/webm", data: bytes(1) });
    await saveVideoData({ id: 2, mimeType: "video/webm", data: bytes(2) });
    await removeVideoData([1]);
    expect(await loadVideoData(1)).toBeNull();
    expect(await loadVideoData(2)).not.toBeNull();
  });

  it("removes nothing when no video ids are given", async () => {
    await saveVideoData({ id: 1, mimeType: "video/webm", data: bytes(1) });
    await removeVideoData([]);
    expect(await loadVideoData(1)).not.toBeNull();
  });

  it("clears the videos, their data and capture settings with all other data", async () => {
    await saveVideosState(sampleVideos());
    await saveVideoData({ id: 1, mimeType: "video/webm", data: bytes(1) });
    saveCaptureSettings({ ...loadCaptureSettings(), source: "camera" });
    await clearAllData();
    expect(initialVideosState()).toEqual(defaultVideosState());
    expect(await loadVideoData(1)).toBeNull();
    expect(loadCaptureSettings().source).toBe("screen");
    await initStorage();
    expect(initialVideosState()).toEqual(defaultVideosState());
  });

  it("includes the videos and their data in a backup", async () => {
    await saveVideosState(sampleVideos());
    await saveVideoData({ id: 1, mimeType: "video/webm", data: bytes(1, 2, 3) });
    const backup = await buildBackup();
    expect(backup.videos?.state).toEqual(sampleVideos());
    expect(backup.videos?.video).toEqual([
      { id: 1, mimeType: "video/webm", data: arrayBufferToBase64(bytes(1, 2, 3)) },
    ]);
  });

  it("leaves out videos whose data is missing from the backup data", async () => {
    await saveVideosState(sampleVideos());
    const backup = await buildBackup();
    expect(backup.videos?.state.clips).toHaveLength(1);
    expect(backup.videos?.video).toEqual([]);
  });

  it("restores the videos and their data from a backup", async () => {
    await saveVideosState(sampleVideos());
    await saveVideoData({ id: 1, mimeType: "video/webm", data: bytes(1, 2, 3) });
    const backup = await buildBackup();
    await clearAllData();
    await importBackup(backup);
    await initStorage();
    expect(initialVideosState()).toEqual(sampleVideos());
    const video = await loadVideoData(1);
    expect(Array.from(new Uint8Array(video!.data))).toEqual([1, 2, 3]);
  });

  it("removes the video data that the backup replaces", async () => {
    await saveVideosState(sampleVideos());
    await saveVideoData({ id: 1, mimeType: "video/webm", data: bytes(9) });
    await importBackup({
      app: defaultState(),
      tables: defaultTablesState(),
      wrap: false,
      videos: { state: createVideosState(), video: [] },
    });
    expect(initialVideosState().clips).toEqual([]);
    expect(await loadVideoData(1)).toBeNull();
  });

  it("keeps the current videos when a backup has no videos key", async () => {
    await saveVideosState(sampleVideos());
    await saveVideoData({ id: 1, mimeType: "video/webm", data: bytes(1) });
    await importBackup({ app: defaultState(), tables: defaultTablesState(), wrap: false });
    await initStorage();
    expect(initialVideosState()).toEqual(sampleVideos());
    expect(await loadVideoData(1)).not.toBeNull();
  });

  it("rejects backups with malformed videos", () => {
    const base = { app: defaultState(), tables: defaultTablesState(), wrap: false };
    expect(isValidBackup({ ...base, videos: "x" })).toBe(false);
    expect(isValidBackup({ ...base, videos: { state: {}, video: [] } })).toBe(false);
    expect(
      isValidBackup({ ...base, videos: { state: createVideosState(), video: "x" } }),
    ).toBe(false);
    expect(
      isValidBackup({
        ...base,
        videos: { state: createVideosState(), video: [{ id: 1, mimeType: "a" }] },
      }),
    ).toBe(false);
    expect(
      isValidBackup({ ...base, videos: { state: createVideosState(), video: [null] } }),
    ).toBe(false);
    expect(
      isValidBackup({ ...base, videos: { state: createVideosState(), video: [] } }),
    ).toBe(true);
  });

  it("includes the capture settings in a backup and restores them", async () => {
    saveCaptureSettings({ ...loadCaptureSettings(), source: "camera", microphone: false });
    const backup = await buildBackup();
    expect(backup.captureSettings).toMatchObject({ source: "camera", microphone: false });
    await clearAllData();
    expect(loadCaptureSettings().source).toBe("screen");
    await importBackup(backup);
    expect(loadCaptureSettings()).toMatchObject({ source: "camera", microphone: false });
  });

  it("normalizes capture settings from a backup", async () => {
    await importBackup({
      app: defaultState(),
      tables: defaultTablesState(),
      wrap: false,
      captureSettings: { source: "tablet", microphone: false },
    });
    expect(loadCaptureSettings()).toMatchObject({ source: "screen", microphone: false });
  });

  it("keeps the current capture settings when a backup has none", async () => {
    saveCaptureSettings({ ...loadCaptureSettings(), source: "camera" });
    await importBackup({ app: defaultState(), tables: defaultTablesState(), wrap: false });
    expect(loadCaptureSettings().source).toBe("camera");
  });

  it("rejects backups with malformed capture settings", () => {
    const base = { app: defaultState(), tables: defaultTablesState(), wrap: false };
    expect(isValidBackup({ ...base, captureSettings: "x" })).toBe(false);
    expect(isValidBackup({ ...base, captureSettings: null })).toBe(false);
    expect(isValidBackup({ ...base, captureSettings: {} })).toBe(true);
  });

  it("rejects backups with a malformed drawing key", () => {
    const bad = {
      app: defaultState(),
      tables: defaultTablesState(),
      wrap: false,
      drawing: {
        drawings: [{ id: 1, name: "x", counter: 1, shapes: [{ id: 1, kind: "star" }] }],
        activeId: 1,
        counter: 1,
      },
    };
    expect(isValidBackup(bad)).toBe(false);
  });

  it("persists text shapes with their text", async () => {
    const drawing = sampleDrawingState("pen");
    drawing.drawings[0].shapes = [
      {
        id: 1,
        kind: "text",
        color: "#fff",
        width: 4,
        points: [{ x: 5, y: 6 }],
        text: "hello\nworld",
      },
    ];
    await saveDrawingState(drawing);
    await initStorage();
    expect(initialDrawingState()).toEqual(drawing);
  });

  it("persists a custom text font size", async () => {
    const drawing = sampleDrawingState("pen");
    drawing.drawings[0].shapes = [
      {
        id: 1,
        kind: "text",
        color: "#fff",
        width: 4,
        fontSize: 64,
        points: [{ x: 0, y: 0 }],
        text: "big",
      },
    ];
    await saveDrawingState(drawing);
    await initStorage();
    expect(initialDrawingState().drawings[0].shapes[0].fontSize).toBe(64);
  });

  it("ignores a stored shape with a non numeric font size", async () => {
    await putRaw("drawing", {
      drawings: [
        {
          id: 1,
          name: "x",
          counter: 1,
          shapes: [
            {
              id: 1,
              kind: "text",
              color: "#fff",
              width: 4,
              fontSize: "big",
              text: "a",
              points: [{ x: 0, y: 0 }],
            },
          ],
        },
      ],
      activeId: 1,
      counter: 1,
    });
    await initStorage();
    expect(initialDrawingState()).toEqual(defaultDrawingState());
  });

  it("persists the newer shape kinds", async () => {
    const drawing = sampleDrawingState("pen");
    drawing.drawings[0].shapes = ["arrow", "diamond", "triangle"].map(
      (kind, index) => ({
        id: index + 1,
        kind: kind as "arrow" | "diamond" | "triangle",
        color: "#fff",
        width: 2,
        points: [
          { x: 0, y: 0 },
          { x: 10, y: 10 },
        ],
      }),
    );
    await saveDrawingState(drawing);
    await initStorage();
    expect(initialDrawingState()).toEqual(drawing);
  });

  it("ignores a stored text shape that has no text", async () => {
    await putRaw("drawing", {
      drawings: [
        {
          id: 1,
          name: "x",
          counter: 1,
          shapes: [
            { id: 1, kind: "text", color: "#fff", width: 4, points: [{ x: 0, y: 0 }] },
          ],
        },
      ],
      activeId: 1,
      counter: 1,
    });
    await initStorage();
    expect(initialDrawingState()).toEqual(defaultDrawingState());
  });

  it("rejects backups with a malformed images key", () => {
    const bad = {
      app: defaultState(),
      tables: defaultTablesState(),
      wrap: false,
      images: { images: [{ id: "x", dataUrl: 1 }], counter: 1 },
    };
    expect(isValidBackup(bad)).toBe(false);
  });
});

describe("kanban storage", () => {
  beforeEach(async () => {
    await clearAllData();
    await initStorage();
  });

  function sampleKanban() {
    const state = addBoard(createKanbanState(), "Work", 1);
    return addCard(state, 1, state.boards[0].columns[0].id, "Write spec", 2);
  }

  const base = () => ({ app: defaultState(), tables: defaultTablesState(), wrap: false });

  it("starts with no boards", () => {
    expect(initialKanbanState()).toEqual(defaultKanbanState());
    expect(initialKanbanState().boards).toEqual([]);
  });

  it("persists the boards and reloads them", async () => {
    await saveKanbanState(sampleKanban());
    expect(initialKanbanState()).toEqual(sampleKanban());
    await initStorage();
    expect(initialKanbanState()).toEqual(sampleKanban());
  });

  it("ignores a corrupt stored state", async () => {
    await putRaw("kanban", { boards: [{ id: "x" }] });
    await initStorage();
    expect(initialKanbanState()).toEqual(defaultKanbanState());
  });

  it("clears the boards with all other data", async () => {
    await saveKanbanState(sampleKanban());
    await clearAllData();
    expect(initialKanbanState()).toEqual(defaultKanbanState());
    await initStorage();
    expect(initialKanbanState()).toEqual(defaultKanbanState());
  });

  it("includes the boards in a backup", async () => {
    await saveKanbanState(sampleKanban());
    const backup = await buildBackup();
    expect(backup.kanban).toEqual(sampleKanban());
  });

  it("restores the boards from a backup", async () => {
    const backup = { ...base(), kanban: sampleKanban() };
    await importBackup(backup);
    await initStorage();
    expect(initialKanbanState()).toEqual(sampleKanban());
  });

  it("keeps the current boards when a backup has no kanban key", async () => {
    await saveKanbanState(sampleKanban());
    await importBackup(base());
    await initStorage();
    expect(initialKanbanState()).toEqual(sampleKanban());
  });

  it("imports a backup made before cards and lists had colors", async () => {
    const current = sampleKanban();
    const legacy = {
      ...current,
      boards: current.boards.map((board) => ({
        ...board,
        columns: board.columns.map((column) => {
          const legacyColumn: Record<string, unknown> = {
            ...column,
            cards: column.cards.map((card) => {
              const legacyCard: Record<string, unknown> = { ...card, labels: ["green"] };
              delete legacyCard.color;
              return legacyCard;
            }),
          };
          delete legacyColumn.color;
          return legacyColumn;
        }),
      })),
    };
    expect(isValidBackup({ ...base(), kanban: legacy })).toBe(true);
    await importBackup({ ...base(), kanban: legacy });
    await initStorage();
    const restored = initialKanbanState();
    expect(restored.boards[0].columns.map((column) => column.color)).toEqual([null, null, null]);
    expect(restored.boards[0].columns[0].cards[0].color).toBe("#3a8a5f");
    expect(restored.boards[0].columns[0].cards[0]).not.toHaveProperty("labels");
  });

  it("keeps colors of cards and lists through an export and import", async () => {
    let state = setColumnColor(sampleKanban(), 1, 2, "#3b77a8");
    state = updateCard(state, 1, 1, { color: "#123456" });
    await saveKanbanState(state);
    const backup = await buildBackup();
    await clearAllData();
    await initStorage();
    await importBackup(JSON.parse(JSON.stringify(backup)));
    await initStorage();
    expect(initialKanbanState()).toEqual(state);
  });

  it("rejects backups with malformed boards", () => {
    expect(isValidBackup({ ...base(), kanban: "x" })).toBe(false);
    expect(isValidBackup({ ...base(), kanban: { boards: [{ id: 1 }] } })).toBe(false);
    expect(isValidBackup({ ...base(), kanban: createKanbanState() })).toBe(true);
  });
});
