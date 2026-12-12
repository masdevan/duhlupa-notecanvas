import { normalizeFolderName } from "./recordings";
import type {
  GalleryEntry,
  GalleryFolder,
  GalleryImage,
  GalleryManifest,
  GalleryState,
} from "./types";

export const LEGACY_FOLDER_NAME = "Default";

export function createGalleryManifest(): GalleryManifest {
  return { folders: [], entries: [], folderCounter: 0, counter: 0 };
}

export function addGalleryFolder(
  manifest: GalleryManifest,
  name: string,
  createdAt: number,
): GalleryManifest {
  const id = manifest.folderCounter + 1;
  const folder: GalleryFolder = {
    id,
    name: normalizeFolderName(name),
    createdAt,
  };
  return {
    ...manifest,
    folders: [...manifest.folders, folder],
    folderCounter: id,
  };
}

export function removeGalleryFolder(
  manifest: GalleryManifest,
  folderId: number,
): GalleryManifest {
  return {
    ...manifest,
    folders: manifest.folders.filter((folder) => folder.id !== folderId),
    entries: manifest.entries.filter((entry) => entry.folderId !== folderId),
  };
}

export function getGalleryFolderIds(
  manifest: GalleryManifest,
  folderId: number,
): number[] {
  return manifest.entries
    .filter((entry) => entry.folderId === folderId)
    .map((entry) => entry.id);
}

export function addGalleryEntries(
  manifest: GalleryManifest,
  folderId: number,
  ids: number[],
): GalleryManifest {
  return {
    ...manifest,
    entries: [...ids.map((id) => ({ id, folderId })), ...manifest.entries],
    counter: Math.max(manifest.counter, ...ids),
  };
}

export function removeGalleryEntries(
  manifest: GalleryManifest,
  ids: number[],
): GalleryManifest {
  const removed = new Set(ids);
  return {
    ...manifest,
    entries: manifest.entries.filter((entry) => !removed.has(entry.id)),
  };
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isValidFolder(value: unknown): value is GalleryFolder {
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

function isValidEntry(value: unknown): value is GalleryEntry {
  if (!value || typeof value !== "object") {
    return false;
  }
  const entry = value as Record<string, unknown>;
  return isNumber(entry.id) && isNumber(entry.folderId);
}

function isValidManifest(value: Record<string, unknown>): boolean {
  return (
    Array.isArray(value.folders) &&
    value.folders.every(isValidFolder) &&
    Array.isArray(value.entries) &&
    value.entries.every(isValidEntry) &&
    isNumber(value.folderCounter) &&
    isNumber(value.counter)
  );
}

function migrateLegacyManifest(ids: number[], counter: number): GalleryManifest {
  const empty = { ...createGalleryManifest(), counter };
  if (ids.length === 0) {
    return empty;
  }
  const withFolder = addGalleryFolder(empty, LEGACY_FOLDER_NAME, Date.now());
  return addGalleryEntries(withFolder, 1, ids);
}

export function normalizeGalleryManifest(
  value: unknown,
): GalleryManifest | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const record = value as Record<string, unknown>;
  if (isValidManifest(record)) {
    return record as unknown as GalleryManifest;
  }
  if (
    Array.isArray(record.ids) &&
    record.ids.every(isNumber) &&
    isNumber(record.counter)
  ) {
    return migrateLegacyManifest(record.ids, record.counter);
  }
  return null;
}

export function normalizeGalleryState(state: GalleryState): {
  manifest: GalleryManifest;
  images: GalleryImage[];
} {
  const folders = (state.folders ?? []).filter(isValidFolder);
  let manifest: GalleryManifest = {
    ...createGalleryManifest(),
    folders,
    folderCounter: Math.max(
      state.folderCounter ?? 0,
      ...folders.map((folder) => folder.id),
    ),
    counter: state.counter,
  };
  const known = new Set(folders.map((folder) => folder.id));
  let fallbackId: number | null = null;
  const entries: GalleryEntry[] = [];
  for (const image of state.images) {
    let folderId = image.folderId;
    if (folderId === undefined || !known.has(folderId)) {
      if (fallbackId === null) {
        const existing = manifest.folders.find(
          (folder) => folder.name === LEGACY_FOLDER_NAME,
        );
        if (!existing) {
          manifest = addGalleryFolder(manifest, LEGACY_FOLDER_NAME, Date.now());
        }
        fallbackId = existing?.id ?? manifest.folderCounter;
      }
      folderId = fallbackId;
    }
    entries.push({ id: image.id, folderId });
  }
  return {
    manifest: {
      ...manifest,
      entries,
      counter: Math.max(manifest.counter, ...entries.map((entry) => entry.id)),
    },
    images: state.images.map(({ id, name, type, dataUrl }) => ({
      id,
      name,
      type,
      dataUrl,
    })),
  };
}
