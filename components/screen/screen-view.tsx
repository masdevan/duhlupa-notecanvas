"use client";

import { useEffect, useRef, useState } from "react";
import ConfirmDialog from "../confirm-dialog";
import { useHistoryId } from "../use-history-id";
import FolderList from "../record/folder-list";
import FolderNameModal from "../record/folder-name-modal";
import CapturePanel from "./capture-panel";
import ClipList from "./clip-list";
import ClipPlayerModal from "./clip-player-modal";
import CountdownOverlay from "./countdown-overlay";
import type { CaptureStatus } from "./record-controls";
import ScreenHeader from "./screen-header";
import { useCountdown } from "./use-countdown";
import { RecorderError, type RecorderErrorCode } from "../../lib/audio-recorder";
import {
  DEFAULT_CAPTURE_SETTINGS,
  getCountdownSeconds,
  loadCaptureSettings,
  saveCaptureSettings,
  type CaptureSettings,
} from "../../lib/capture-settings";
import { downloadBlob } from "../../lib/download";
import { isScreenCaptureSupported } from "../../lib/media-capture";
import {
  defaultVideosState,
  initStorage,
  initialVideosState,
  removeVideoData,
  saveVideoData,
  saveVideosState,
} from "../../lib/storage";
import type { VideoClip, VideosState } from "../../lib/types";
import { exportVideo, exportVideoFolder } from "../../lib/video-export";
import {
  isVideoRecordingSupported,
  startVideoRecording,
  type ActiveVideoRecording,
  type LiveOverlayPatch,
} from "../../lib/video-recorder";
import {
  addVideoClip,
  addVideoFolder,
  getVideoFolderClipIds,
  getVideoFolderClips,
  removeVideoClip,
  removeVideoFolder,
} from "../../lib/videos";

const TIMER_INTERVAL_MS = 200;
const SAVE_ERROR = "Could not save the video.";
const DOWNLOAD_ERROR = "Could not prepare the download.";
const ERROR_MESSAGES: Record<RecorderErrorCode, string> = {
  unsupported: "Recording is not supported in this browser.",
  denied:
    "Access was denied. Allow screen, camera and microphone access, then try again.",
  unavailable: "Could not start the recording. Check your camera and microphone.",
};

export default function ScreenView() {
  const [state, setState] = useState<VideosState>(defaultVideosState);
  const [settings, setSettings] = useState<CaptureSettings>(
    DEFAULT_CAPTURE_SETTINGS,
  );
  const [ready, setReady] = useState(false);
  const [creating, setCreating] = useState(false);
  const { id: folderId, setId: setFolderId, restore } = useHistoryId("screen-folder", true);
  const [nameModalOpen, setNameModalOpen] = useState(false);
  const [pendingFolderId, setPendingFolderId] = useState<number | null>(null);
  const [status, setStatus] = useState<CaptureStatus>("idle");
  const [elapsedMs, setElapsedMs] = useState(0);
  const [livePatch, setLivePatch] = useState<LiveOverlayPatch>({});
  const [previewCanvas, setPreviewCanvas] = useState<HTMLCanvasElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const { id: playingClipId, setId: setPlayingClipId } = useHistoryId("screen-player");
  const [pendingClipId, setPendingClipId] = useState<number | null>(null);
  const activeRecordingRef = useRef<ActiveVideoRecording | null>(null);
  const stopRecordRef = useRef<() => void>(() => {});
  const countdown = useCountdown();

  const folder = state.folders.find((entry) => entry.id === folderId) ?? null;
  const pendingFolder =
    state.folders.find((entry) => entry.id === pendingFolderId) ?? null;
  const clips = folder ? getVideoFolderClips(state, folder.id) : [];
  const playingClip =
    state.clips.find((clip) => clip.id === playingClipId) ?? null;
  const pendingClip =
    state.clips.find((clip) => clip.id === pendingClipId) ?? null;
  const supported = ready && isVideoRecordingSupported();
  const screenSupported = ready && isScreenCaptureSupported();
  const activeSettings: CaptureSettings =
    screenSupported || settings.source === "camera"
      ? settings
      : { ...settings, source: "camera" };
  const panelSettings: CaptureSettings =
    status === "recording" ? { ...activeSettings, ...livePatch } : activeSettings;

  useEffect(() => {
    initStorage().then(() => {
      const loaded = initialVideosState();
      setState(loaded);
      setSettings(loadCaptureSettings());
      restore((id) => loaded.folders.some((entry) => entry.id === id));
      setReady(true);
    });
  }, [restore]);

  useEffect(() => {
    function reload() {
      setPlayingClipId(null);
      setPendingClipId(null);
      setSettings(loadCaptureSettings());
      initStorage().then(() => setState(initialVideosState()));
    }
    window.addEventListener("duhlupa-data-changed", reload);
    return () => window.removeEventListener("duhlupa-data-changed", reload);
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setPlayingClipId(null);
        setPendingClipId(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (status !== "recording") {
      return;
    }
    const startedAt = Date.now();
    const timer = window.setInterval(
      () => setElapsedMs(Date.now() - startedAt),
      TIMER_INTERVAL_MS,
    );
    return () => window.clearInterval(timer);
  }, [status]);

  useEffect(() => {
    return () => {
      activeRecordingRef.current?.cancel();
      activeRecordingRef.current = null;
    };
  }, []);

  function commit(next: VideosState) {
    setState(next);
    saveVideosState(next);
  }

  function changeSettings(next: CaptureSettings) {
    setSettings(next);
    saveCaptureSettings(next);
  }

  async function startRecord() {
    setError(null);
    setElapsedMs(0);
    setStatus("starting");
    try {
      const active = await startVideoRecording(activeSettings, {
        onInterrupted: () => {
          if (!countdown.cancel()) {
            stopRecordRef.current();
          }
        },
        beforeStart: () => countdown.run(getCountdownSeconds(activeSettings)),
      });
      if (!active) {
        setStatus("idle");
        return;
      }
      activeRecordingRef.current = active;
      setLivePatch({});
      setPreviewCanvas(active.previewCanvas);
      setStatus("recording");
    } catch (failure) {
      const code = failure instanceof RecorderError ? failure.code : "unavailable";
      setError(ERROR_MESSAGES[code]);
      setStatus("idle");
    }
  }

  function changeLive(patch: LiveOverlayPatch) {
    setLivePatch((current) => ({ ...current, ...patch }));
    activeRecordingRef.current?.update(patch);
  }

  async function stopRecord() {
    const active = activeRecordingRef.current;
    if (!active || !folder) {
      return;
    }
    activeRecordingRef.current = null;
    setPreviewCanvas(null);
    setStatus("saving");
    try {
      const result = await active.stop();
      const next = addVideoClip(state, folder.id, {
        durationMs: result.durationMs,
        mimeType: result.mimeType,
        size: result.data.byteLength,
        createdAt: Date.now(),
      });
      await saveVideoData({
        id: next.counter,
        mimeType: result.mimeType,
        data: result.data,
      });
      commit(next);
      setCreating(false);
    } catch {
      setError(SAVE_ERROR);
    } finally {
      setStatus("idle");
    }
  }

  useEffect(() => {
    stopRecordRef.current = () => {
      void stopRecord();
    };
  });

  function createFolder(name: string) {
    const next = addVideoFolder(state, name, Date.now());
    commit(next);
    setFolderId(next.folderCounter);
    setNameModalOpen(false);
  }

  function leaveFolder() {
    setPlayingClipId(null);
    setDownloadError(null);
    setFolderId(null);
  }

  function confirmDeleteFolder() {
    if (!pendingFolder) {
      return;
    }
    const clipIds = getVideoFolderClipIds(state, pendingFolder.id);
    commit(removeVideoFolder(state, pendingFolder.id));
    removeVideoData(clipIds);
    setPendingFolderId(null);
    setFolderId(null);
  }

  function describeFolderDeletion(): string {
    if (!pendingFolder) {
      return "";
    }
    const count = getVideoFolderClipIds(state, pendingFolder.id).length;
    const noun = count === 1 ? "video" : "videos";
    return `Delete "${pendingFolder.name}" and its ${count} ${noun}?`;
  }

  function openCreate() {
    setError(null);
    setElapsedMs(0);
    setCreating(true);
  }

  function closeCreate() {
    setError(null);
    setCreating(false);
  }

  async function runDownload(
    task: () => Promise<{ blob: Blob; fileName: string }>,
  ) {
    if (downloading) {
      return;
    }
    setDownloadError(null);
    setDownloading(true);
    try {
      const file = await task();
      downloadBlob(file.blob, file.fileName);
    } catch {
      setDownloadError(DOWNLOAD_ERROR);
    } finally {
      setDownloading(false);
    }
  }

  function downloadClip(clip: VideoClip) {
    return runDownload(() => exportVideo(clip));
  }

  function downloadFolder(folderId: number) {
    const target = state.folders.find((item) => item.id === folderId);
    if (!target) {
      return;
    }
    return runDownload(() =>
      exportVideoFolder(target, getVideoFolderClips(state, folderId)),
    );
  }

  function confirmDeleteClip() {
    if (!pendingClip) {
      return;
    }
    commit(removeVideoClip(state, pendingClip.id));
    removeVideoData([pendingClip.id]);
    setPendingClipId(null);
  }

  if (!ready) {
    return <div className="min-h-0 flex-1 bg-surface" />;
  }

  return (
    <>
      <ScreenHeader
        folderName={folder?.name ?? null}
        creating={creating}
        locked={status !== "idle"}
        onBack={creating ? closeCreate : leaveFolder}
        onNewFolder={() => setNameModalOpen(true)}
        onCreate={openCreate}
      />
      {downloadError && (
        <p
          role="alert"
          className="shrink-0 border-b border-edge bg-red-500/10 px-3 py-2 font-mono text-xs text-red-400"
        >
          {downloadError}
        </p>
      )}
      <div className="editor-scroll flex min-h-0 flex-1 flex-col overflow-y-auto bg-card pb-16">
        {creating ? (
          <CapturePanel
            settings={panelSettings}
            status={status}
            elapsedMs={elapsedMs}
            error={error}
            supported={supported}
            screenSupported={screenSupported}
            previewCanvas={previewCanvas}
            onLiveChange={changeLive}
            onSettingsChange={changeSettings}
            onStart={startRecord}
            onStop={stopRecord}
          />
        ) : folder ? (
          <ClipList
            clips={clips}
            downloadDisabled={downloading}
            onPlay={(clip) => setPlayingClipId(clip.id)}
            onDownload={downloadClip}
            onDelete={(clip) => setPendingClipId(clip.id)}
          />
        ) : (
          <FolderList
            folders={state.folders}
            recordings={state.clips}
            noun="video"
            downloadBusy={downloading}
            onDownload={downloadFolder}
            onOpen={(id) => {
              setDownloadError(null);
              setFolderId(id);
            }}
            onDelete={setPendingFolderId}
            onCreate={() => setNameModalOpen(true)}
          />
        )}
      </div>
      {countdown.left !== null && (
        <CountdownOverlay value={countdown.left} onCancel={countdown.cancel} />
      )}
      {nameModalOpen && (
        <FolderNameModal
          onSubmit={createFolder}
          onCancel={() => setNameModalOpen(false)}
        />
      )}
      {pendingFolder && (
        <ConfirmDialog
          message={describeFolderDeletion()}
          confirmLabel="Delete"
          cancelLabel="Cancel"
          danger
          onConfirm={confirmDeleteFolder}
          onCancel={() => setPendingFolderId(null)}
        />
      )}
      {playingClip && (
        <ClipPlayerModal
          clip={playingClip}
          onClose={() => setPlayingClipId(null)}
        />
      )}
      {pendingClip && (
        <ConfirmDialog
          message={`Delete "${pendingClip.name}"?`}
          confirmLabel="Delete"
          cancelLabel="Cancel"
          danger
          onConfirm={confirmDeleteClip}
          onCancel={() => setPendingClipId(null)}
        />
      )}
    </>
  );
}
