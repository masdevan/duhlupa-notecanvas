"use client";

import { useEffect, useRef, useState } from "react";
import ConfirmDialog from "../confirm-dialog";
import { usePersistedId } from "../use-persisted-id";
import FolderList from "./folder-list";
import FolderNameModal from "./folder-name-modal";
import RecorderPanel, { type RecorderStatus } from "./recorder-panel";
import RecordHeader from "./record-header";
import RecordingList from "./recording-list";
import { useAudioPlayer } from "./use-audio-player";
import {
  RecorderError,
  isRecordingSupported,
  startRecording,
  type ActiveRecording,
  type RecorderErrorCode,
} from "../../lib/audio-recorder";
import { downloadBlob } from "../../lib/download";
import { exportFolder, exportRecording, type ExportedFile } from "../../lib/recording-export";
import { LIVE_BAR_COUNT } from "../../lib/waveform";
import {
  addFolder,
  addRecording,
  getFolderRecordingIds,
  getFolderRecordings,
  removeFolder,
  removeRecording,
} from "../../lib/recordings";
import {
  defaultRecordingsState,
  initStorage,
  initialRecordingsState,
  removeRecordingAudio,
  saveRecordingAudio,
  saveRecordingsState,
} from "../../lib/storage";
import type { Recording, RecordingFolder, RecordingsState } from "../../lib/types";

const TIMER_INTERVAL_MS = 100;
const SAVE_ERROR = "Could not save the recording.";
const DOWNLOAD_ERROR = "Could not prepare the download.";
const ERROR_MESSAGES: Record<RecorderErrorCode, string> = {
  unsupported: "Recording is not supported in this browser.",
  denied: "Microphone access was denied. Allow it in your browser settings.",
  unavailable: "Could not use the microphone.",
};

export default function RecordView() {
  const [state, setState] = useState<RecordingsState>(defaultRecordingsState);
  const [ready, setReady] = useState(false);
  const { id: folderId, setId: setFolderId, restore } = usePersistedId("record-folder");
  const [nameModalOpen, setNameModalOpen] = useState(false);
  const [pendingFolderId, setPendingFolderId] = useState<number | null>(null);
  const [pendingRecordingId, setPendingRecordingId] = useState<number | null>(
    null,
  );
  const [status, setStatus] = useState<RecorderStatus>("idle");
  const [elapsedMs, setElapsedMs] = useState(0);
  const [liveLevels, setLiveLevels] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const activeRecordingRef = useRef<ActiveRecording | null>(null);
  const player = useAudioPlayer();
  const { stop: stopPlayback } = player;

  const folder = state.folders.find((entry) => entry.id === folderId) ?? null;
  const folderHasRecordings =
    folder !== null && getFolderRecordingIds(state, folder.id).length > 0;
  const pendingFolder =
    state.folders.find((entry) => entry.id === pendingFolderId) ?? null;
  const pendingRecording =
    state.recordings.find((entry) => entry.id === pendingRecordingId) ?? null;

  useEffect(() => {
    initStorage().then(() => {
      const loaded = initialRecordingsState();
      setState(loaded);
      restore((id) => loaded.folders.some((entry) => entry.id === id));
      setReady(true);
    });
  }, [restore]);

  useEffect(() => {
    function reload() {
      setNameModalOpen(false);
      setPendingFolderId(null);
      setPendingRecordingId(null);
      stopPlayback();
      initStorage().then(() => {
        const next = initialRecordingsState();
        setState(next);
        setFolderId((current) =>
          next.folders.some((entry) => entry.id === current) ? current : null,
        );
      });
    }
    window.addEventListener("duhlupa-data-changed", reload);
    return () => window.removeEventListener("duhlupa-data-changed", reload);
  }, [stopPlayback, setFolderId]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setNameModalOpen(false);
        setPendingFolderId(null);
        setPendingRecordingId(null);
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
    const timer = window.setInterval(() => {
      setElapsedMs(Date.now() - startedAt);
      setLiveLevels(
        activeRecordingRef.current?.getLevels().slice(-LIVE_BAR_COUNT) ?? [],
      );
    }, TIMER_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [status]);

  useEffect(() => {
    return () => {
      activeRecordingRef.current?.cancel();
      activeRecordingRef.current = null;
    };
  }, []);

  function commit(next: RecordingsState) {
    setState(next);
    saveRecordingsState(next);
  }

  async function startRecord() {
    setError(null);
    setElapsedMs(0);
    setLiveLevels([]);
    stopPlayback();
    setStatus("starting");
    try {
      activeRecordingRef.current = await startRecording();
      setStatus("recording");
    } catch (failure) {
      const code = failure instanceof RecorderError ? failure.code : "unavailable";
      setError(ERROR_MESSAGES[code]);
      setStatus("idle");
    }
  }

  async function stopRecord() {
    const active = activeRecordingRef.current;
    if (!active || folderId === null) {
      return;
    }
    setStatus("saving");
    try {
      const result = await active.stop();
      const next = addRecording(state, folderId, {
        durationMs: result.durationMs,
        mimeType: result.mimeType,
        size: result.data.byteLength,
        createdAt: Date.now(),
      });
      await saveRecordingAudio({
        id: next.recordingCounter,
        mimeType: result.mimeType,
        data: result.data,
      });
      commit(next);
    } catch {
      setError(SAVE_ERROR);
    } finally {
      activeRecordingRef.current = null;
      setStatus("idle");
    }
  }

  function cancelRecord() {
    activeRecordingRef.current?.cancel();
    activeRecordingRef.current = null;
    setStatus("idle");
  }

  async function runDownload(task: () => Promise<ExportedFile>) {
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

  function downloadFolder(target: RecordingFolder) {
    const folderRecordings = getFolderRecordings(state, target.id);
    return runDownload(() => exportFolder(target, folderRecordings));
  }

  function createFolder(name: string) {
    const next = addFolder(state, name, Date.now());
    commit(next);
    setFolderId(next.folderCounter);
    setNameModalOpen(false);
  }

  function openFolder(id: number) {
    setError(null);
    setDownloadError(null);
    setFolderId(id);
  }

  function leaveFolder() {
    stopPlayback();
    setError(null);
    setDownloadError(null);
    setFolderId(null);
  }

  function confirmDeleteFolder() {
    if (!pendingFolder) {
      return;
    }
    const recordingIds = getFolderRecordingIds(state, pendingFolder.id);
    commit(removeFolder(state, pendingFolder.id));
    removeRecordingAudio(recordingIds);
    stopPlayback();
    setPendingFolderId(null);
    setFolderId(null);
  }

  function confirmDeleteRecording() {
    if (!pendingRecording) {
      return;
    }
    commit(removeRecording(state, pendingRecording.id));
    removeRecordingAudio([pendingRecording.id]);
    if (player.activeId === pendingRecording.id) {
      stopPlayback();
    }
    setPendingRecordingId(null);
  }

  function describeFolderDeletion(): string {
    if (!pendingFolder) {
      return "";
    }
    const count = getFolderRecordingIds(state, pendingFolder.id).length;
    const noun = count === 1 ? "recording" : "recordings";
    return `Delete "${pendingFolder.name}" and its ${count} ${noun}?`;
  }

  if (!ready) {
    return <div className="min-h-0 flex-1 bg-surface" />;
  }

  return (
    <>
      <RecordHeader
        folderName={folder?.name ?? null}
        locked={status !== "idle"}
        downloadDisabled={downloading || !folderHasRecordings}
        onBack={leaveFolder}
        onNewFolder={() => setNameModalOpen(true)}
        onDownloadFolder={() => folder && downloadFolder(folder)}
        onDeleteFolder={() => folder && setPendingFolderId(folder.id)}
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
          <RecorderPanel
            status={status}
            elapsedMs={elapsedMs}
            levels={liveLevels}
            error={error}
            supported={isRecordingSupported()}
            onStart={startRecord}
            onStop={stopRecord}
            onCancel={cancelRecord}
          />
          <RecordingList
            recordings={getFolderRecordings(state, folder.id)}
            player={player}
            downloadDisabled={downloading}
            onToggle={(recording: Recording) => player.toggle(recording)}
            onDownload={(recording: Recording) =>
              runDownload(() => exportRecording(recording))
            }
            onDelete={(recording: Recording) =>
              setPendingRecordingId(recording.id)
            }
          />
        </>
      ) : (
        <FolderList
          folders={state.folders}
          recordings={state.recordings}
          downloadBusy={downloading}
          onOpen={openFolder}
          onDownload={(id: number) => {
            const target = state.folders.find((entry) => entry.id === id);
            if (target) {
              downloadFolder(target);
            }
          }}
          onDelete={setPendingFolderId}
          onCreate={() => setNameModalOpen(true)}
        />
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
      {pendingRecording && (
        <ConfirmDialog
          message={`Delete "${pendingRecording.name}"?`}
          confirmLabel="Delete"
          cancelLabel="Cancel"
          danger
          onConfirm={confirmDeleteRecording}
          onCancel={() => setPendingRecordingId(null)}
        />
      )}
    </>
  );
}
