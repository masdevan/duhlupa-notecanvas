"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import ConfirmDialog from "../confirm-dialog";
import { useHistoryId } from "../use-history-id";
import FolderList from "../record/folder-list";
import FolderNameModal from "../record/folder-name-modal";
import GalleryGrid from "./gallery-grid";
import GalleryToolbar from "./gallery-toolbar";
import ImageViewer from "./image-viewer";
import { useImagePages } from "./use-image-pages";
import { downloadBlob } from "../../lib/download";
import { exportGalleryFolder } from "../../lib/gallery-export";
import {
  addGalleryEntries,
  addGalleryFolder,
  getGalleryFolderIds,
  removeGalleryEntries,
  removeGalleryFolder,
} from "../../lib/gallery";
import {
  initStorage,
  initialGalleryManifest,
  saveGallery,
} from "../../lib/storage";
import type { GalleryImage, GalleryManifest } from "../../lib/types";

const DOWNLOAD_ERROR = "Could not prepare the download.";

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}

export default function Gallery() {
  const [manifest, setManifest] = useState<GalleryManifest>(
    initialGalleryManifest,
  );
  const [ready, setReady] = useState(false);
  const { id: folderId, setId: setFolderId, restore } = useHistoryId("gallery-folder", true);
  const [nameModalOpen, setNameModalOpen] = useState(false);
  const [pendingFolderId, setPendingFolderId] = useState<number | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const { id: previewId, setId: setPreviewId } = useHistoryId("gallery-viewer");
  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const folder = manifest.folders.find((item) => item.id === folderId) ?? null;
  const pendingFolder =
    manifest.folders.find((item) => item.id === pendingFolderId) ?? null;
  const ids = useMemo(
    () => (folder ? getGalleryFolderIds(manifest, folder.id) : []),
    [manifest, folder],
  );
  const pages = useImagePages(ids);
  const { reset, grow, scrollRef } = pages;
  const preview = pages.images.find((image) => image.id === previewId) ?? null;

  useEffect(() => {
    initStorage().then(() => {
      const loaded = initialGalleryManifest();
      setManifest(loaded);
      restore((id) => loaded.folders.some((entry) => entry.id === id));
      setReady(true);
    });
  }, [restore]);

  useEffect(() => {
    function handleReload() {
      initStorage().then(() => {
        setManifest(initialGalleryManifest());
        setPendingDeleteId(null);
        setPendingFolderId(null);
        setNameModalOpen(false);
        setPreviewId(null);
        reset();
      });
    }
    window.addEventListener("duhlupa-data-changed", handleReload);
    return () =>
      window.removeEventListener("duhlupa-data-changed", handleReload);
  }, [reset]);

  async function addFiles(files: File[]) {
    const accepted = files.filter((file) => file.type.startsWith("image/"));
    if (!folder || accepted.length === 0) {
      return;
    }
    const current = initialGalleryManifest();
    const loaded = await Promise.all(
      accepted.map(async (file, index): Promise<GalleryImage> => ({
        id: current.counter + index + 1,
        name: file.name || `Pasted image ${current.counter + index + 1}`,
        type: file.type,
        dataUrl: await readAsDataUrl(file),
      })),
    );
    const next = addGalleryEntries(
      current,
      folder.id,
      loaded.map((image) => image.id),
    );
    await saveGallery(next, loaded);
    setManifest(next);
    grow(loaded.length);
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }

  useEffect(() => {
    function onPaste(event: ClipboardEvent) {
      const files = Array.from(event.clipboardData?.files ?? []).filter((file) =>
        file.type.startsWith("image/"),
      );
      if (folder && files.length > 0) {
        event.preventDefault();
        addFiles(files);
      }
    }
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [folder?.id]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setPendingDeleteId(null);
        setPendingFolderId(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function openFolder(id: number) {
    setDownloadError(null);
    reset();
    setFolderId(id);
  }

  function leaveFolder() {
    setDownloadError(null);
    setPreviewId(null);
    setFolderId(null);
  }

  async function createFolder(name: string) {
    const next = addGalleryFolder(initialGalleryManifest(), name, Date.now());
    setNameModalOpen(false);
    await saveGallery(next);
    setManifest(next);
    openFolder(next.folderCounter);
  }

  async function removeImage(id: number) {
    const next = removeGalleryEntries(initialGalleryManifest(), [id]);
    await saveGallery(next, [], [id]);
    setManifest(next);
    setPendingDeleteId(null);
    setPreviewId(null);
  }

  async function removeFolder(id: number) {
    const current = initialGalleryManifest();
    const next = removeGalleryFolder(current, id);
    await saveGallery(next, [], getGalleryFolderIds(current, id));
    setManifest(next);
    setPendingFolderId(null);
    setFolderId((open) => (open === id ? null : open));
  }

  async function downloadFolder(id: number) {
    const target = manifest.folders.find((item) => item.id === id);
    if (!target || downloading) {
      return;
    }
    setDownloadError(null);
    setDownloading(true);
    try {
      const file = await exportGalleryFolder(
        target,
        getGalleryFolderIds(manifest, id),
      );
      downloadBlob(file.blob, file.fileName);
    } catch {
      setDownloadError(DOWNLOAD_ERROR);
    } finally {
      setDownloading(false);
    }
  }

  function handleFilePick(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    addFiles(files);
  }

  function describeFolderDeletion(): string {
    if (!pendingFolder) {
      return "";
    }
    const count = getGalleryFolderIds(manifest, pendingFolder.id).length;
    const noun = count === 1 ? "image" : "images";
    return `Delete "${pendingFolder.name}" and its ${count} ${noun}?`;
  }

  if (!ready) {
    return <main className="h-dvh bg-surface" />;
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-card">
      <GalleryToolbar
        folderName={folder?.name ?? null}
        onBack={leaveFolder}
        onNewFolder={() => setNameModalOpen(true)}
        onPick={() => fileInputRef.current?.click()}
      />
      {downloadError && (
        <p
          role="alert"
          className="shrink-0 border-b border-edge bg-red-500/10 px-3 py-2 font-mono text-xs text-red-400"
        >
          {downloadError}
        </p>
      )}
      {folder ? (
        <>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleFilePick}
            className="hidden"
          />
          <div
            ref={scrollRef}
            className="editor-scroll min-h-0 flex-1 overflow-y-auto"
          >
            <GalleryGrid
              images={pages.images}
              total={pages.total}
              pageSize={pages.pageSize}
              gridRef={pages.gridRef}
              sentinelRef={pages.sentinelRef}
              onOpen={setPreviewId}
              onDelete={setPendingDeleteId}
              onLoadMore={pages.loadMore}
              onPick={() => fileInputRef.current?.click()}
            />
          </div>
        </>
      ) : (
        <FolderList
          folders={manifest.folders}
          recordings={manifest.entries}
          noun="image"
          downloadBusy={downloading}
          onDownload={downloadFolder}
          onOpen={openFolder}
          onDelete={setPendingFolderId}
          onCreate={() => setNameModalOpen(true)}
        />
      )}

      {preview && (
        <ImageViewer image={preview} onClose={() => setPreviewId(null)} />
      )}

      {nameModalOpen && (
        <FolderNameModal
          onSubmit={createFolder}
          onCancel={() => setNameModalOpen(false)}
        />
      )}

      {pendingDeleteId !== null && (
        <ConfirmDialog
          message="Delete this image?"
          confirmLabel="Delete"
          cancelLabel="Cancel"
          danger
          onConfirm={() => removeImage(pendingDeleteId)}
          onCancel={() => setPendingDeleteId(null)}
        />
      )}

      {pendingFolder && (
        <ConfirmDialog
          message={describeFolderDeletion()}
          confirmLabel="Delete"
          cancelLabel="Cancel"
          danger
          onConfirm={() => removeFolder(pendingFolder.id)}
          onCancel={() => setPendingFolderId(null)}
        />
      )}
    </div>
  );
}
