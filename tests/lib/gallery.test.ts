import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  LEGACY_FOLDER_NAME,
  addGalleryEntries,
  addGalleryFolder,
  createGalleryManifest,
  getGalleryFolderIds,
  normalizeGalleryManifest,
  normalizeGalleryState,
  removeGalleryEntries,
  removeGalleryFolder,
} from "../../lib/gallery";
import type { GalleryState } from "../../lib/types";

function image(id: number, folderId?: number) {
  return { id, name: `${id}.png`, type: "image/png", dataUrl: `data:${id}`, folderId };
}

describe("gallery folders", () => {
  it("starts empty", () => {
    expect(createGalleryManifest()).toEqual({
      folders: [],
      entries: [],
      folderCounter: 0,
      counter: 0,
    });
  });

  it("adds folders with increasing ids and a clean name", () => {
    let manifest = addGalleryFolder(createGalleryManifest(), "  Trips  ", 5);
    manifest = addGalleryFolder(manifest, "Work", 6);
    expect(manifest.folders).toEqual([
      { id: 1, name: "Trips", createdAt: 5 },
      { id: 2, name: "Work", createdAt: 6 },
    ]);
    expect(manifest.folderCounter).toBe(2);
  });

  it("puts new entries first and raises the counter", () => {
    let manifest = addGalleryFolder(createGalleryManifest(), "A", 1);
    manifest = addGalleryEntries(manifest, 1, [1, 2]);
    manifest = addGalleryEntries(manifest, 1, [3]);
    expect(manifest.entries.map((entry) => entry.id)).toEqual([3, 1, 2]);
    expect(manifest.counter).toBe(3);
  });

  it("keeps the counter when it is already higher", () => {
    const manifest = addGalleryEntries(
      { ...createGalleryManifest(), counter: 10 },
      1,
      [2],
    );
    expect(manifest.counter).toBe(10);
  });

  it("lists the ids of a folder in order", () => {
    let manifest = addGalleryFolder(addGalleryFolder(createGalleryManifest(), "A", 1), "B", 2);
    manifest = addGalleryEntries(manifest, 1, [1, 2]);
    manifest = addGalleryEntries(manifest, 2, [3]);
    expect(getGalleryFolderIds(manifest, 1)).toEqual([1, 2]);
    expect(getGalleryFolderIds(manifest, 2)).toEqual([3]);
    expect(getGalleryFolderIds(manifest, 9)).toEqual([]);
  });

  it("removes entries by id", () => {
    const manifest = addGalleryEntries(
      addGalleryFolder(createGalleryManifest(), "A", 1),
      1,
      [1, 2, 3],
    );
    expect(removeGalleryEntries(manifest, [1, 3]).entries).toEqual([{ id: 2, folderId: 1 }]);
  });

  it("removes a folder together with its entries", () => {
    let manifest = addGalleryFolder(addGalleryFolder(createGalleryManifest(), "A", 1), "B", 2);
    manifest = addGalleryEntries(addGalleryEntries(manifest, 1, [1]), 2, [2]);
    const next = removeGalleryFolder(manifest, 1);
    expect(next.folders.map((folder) => folder.name)).toEqual(["B"]);
    expect(next.entries).toEqual([{ id: 2, folderId: 2 }]);
    expect(next.folderCounter).toBe(2);
  });
});

describe("normalizeGalleryManifest", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1234);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns a valid manifest as it is", () => {
    const manifest = addGalleryEntries(
      addGalleryFolder(createGalleryManifest(), "A", 1),
      1,
      [1],
    );
    expect(normalizeGalleryManifest(manifest)).toEqual(manifest);
  });

  it("moves the images of an old manifest into a Default folder", () => {
    expect(normalizeGalleryManifest({ ids: [4, 2], counter: 6 })).toEqual({
      folders: [{ id: 1, name: LEGACY_FOLDER_NAME, createdAt: 1234 }],
      entries: [
        { id: 4, folderId: 1 },
        { id: 2, folderId: 1 },
      ],
      folderCounter: 1,
      counter: 6,
    });
  });

  it("does not invent a folder for an empty old manifest", () => {
    expect(normalizeGalleryManifest({ ids: [], counter: 3 })).toEqual({
      folders: [],
      entries: [],
      folderCounter: 0,
      counter: 3,
    });
  });

  it.each([
    null,
    "text",
    42,
    {},
    { ids: ["a"], counter: 1 },
    { ids: [1] },
    { folders: [{ id: 1 }], entries: [], folderCounter: 1, counter: 0 },
    { folders: [], entries: [{ id: 1 }], folderCounter: 0, counter: 1 },
    { folders: [], entries: [], folderCounter: "1", counter: 0 },
  ])("rejects %j", (value) => {
    expect(normalizeGalleryManifest(value)).toBeNull();
  });
});

describe("normalizeGalleryState", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(99);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("puts images of an old backup into a Default folder", () => {
    const { manifest, images } = normalizeGalleryState({
      images: [image(1), image(2)],
      counter: 2,
    });
    expect(manifest.folders).toEqual([
      { id: 1, name: LEGACY_FOLDER_NAME, createdAt: 99 },
    ]);
    expect(manifest.entries).toEqual([
      { id: 1, folderId: 1 },
      { id: 2, folderId: 1 },
    ]);
    expect(images.map((item) => Object.keys(item).sort())).toEqual([
      ["dataUrl", "id", "name", "type"],
      ["dataUrl", "id", "name", "type"],
    ]);
  });

  it("keeps the folders and the folder of every image", () => {
    const state: GalleryState = {
      images: [image(1, 2), image(2, 1)],
      counter: 2,
      folders: [
        { id: 1, name: "Trips", createdAt: 1 },
        { id: 2, name: "Work", createdAt: 2 },
      ],
      folderCounter: 2,
    };
    const { manifest } = normalizeGalleryState(state);
    expect(manifest.folders).toEqual(state.folders);
    expect(manifest.entries).toEqual([
      { id: 1, folderId: 2 },
      { id: 2, folderId: 1 },
    ]);
    expect(manifest.folderCounter).toBe(2);
  });

  it("sends an image with an unknown folder to the Default folder", () => {
    const { manifest } = normalizeGalleryState({
      images: [image(1, 7), image(2, 1)],
      counter: 2,
      folders: [{ id: 1, name: "Trips", createdAt: 1 }],
      folderCounter: 1,
    });
    expect(manifest.folders.map((folder) => folder.name)).toEqual(["Trips", "Default"]);
    expect(manifest.entries).toEqual([
      { id: 1, folderId: 2 },
      { id: 2, folderId: 1 },
    ]);
  });

  it("reuses an existing Default folder for images without a folder", () => {
    const { manifest } = normalizeGalleryState({
      images: [image(1)],
      counter: 1,
      folders: [{ id: 3, name: "Default", createdAt: 1 }],
      folderCounter: 3,
    });
    expect(manifest.folders).toHaveLength(1);
    expect(manifest.entries).toEqual([{ id: 1, folderId: 3 }]);
  });

  it("raises the counters above every id", () => {
    const { manifest } = normalizeGalleryState({
      images: [image(8, 5)],
      counter: 2,
      folders: [{ id: 5, name: "A", createdAt: 1 }],
    });
    expect(manifest.counter).toBe(8);
    expect(manifest.folderCounter).toBe(5);
  });

  it("ignores broken folders", () => {
    const { manifest } = normalizeGalleryState({
      images: [],
      counter: 0,
      folders: [{ id: "x" } as never, { id: 1, name: "A", createdAt: 1 }],
    });
    expect(manifest.folders).toEqual([{ id: 1, name: "A", createdAt: 1 }]);
  });

  it("handles an empty state", () => {
    const { manifest, images } = normalizeGalleryState({ images: [], counter: 0 });
    expect(manifest).toEqual(createGalleryManifest());
    expect(images).toEqual([]);
  });
});
