"use client";

import { useEffect, useRef, useState } from "react";
import ConfirmDialog from "../confirm-dialog";
import CapturePanel from "./capture-panel";
import ClipList from "./clip-list";
import ClipPlayerModal from "./clip-player-modal";
import type { CaptureStatus } from "./record-controls";
import ScreenHeader from "./screen-header";
import { RecorderError, type RecorderErrorCode } from "../../lib/audio-recorder";
import {
  DEFAULT_CAPTURE_SETTINGS,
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
import { exportVideo } from "../../lib/video-export";
import {
  isVideoRecordingSupported,
  startVideoRecording,
  type ActiveVideoRecording,
} from "../../lib/video-recorder";
import {
  addVideoClip,
  getSortedClips,
  removeVideoClip,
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
  const [status, setStatus] = useState<CaptureStatus>("idle");
  const [elapsedMs, setElapsedMs] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [playingClipId, setPlayingClipId] = useState<number | null>(null);
  const [pendingClipId, setPendingClipId] = useState<number | null>(null);
  const activeRecordingRef = useRef<ActiveVideoRecording | null>(null);
  const stopRecordRef = useRef<() => void>(() => {});

  const clips = getSortedClips(state);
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

  useEffect(() => {
    initStorage().then(() => {
      setState(initialVideosState());
      setSettings(loadCaptureSettings());
      setReady(true);
    });
  }, []);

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
      activeRecordingRef.current = await startVideoRecording(activeSettings, {
        onInterrupted: () => stopRecordRef.current(),
      });
      setStatus("recording");
    } catch (failure) {
      const code = failure instanceof RecorderError ? failure.code : "unavailable";
      setError(ERROR_MESSAGES[code]);
      setStatus("idle");
    }
  }

  async function stopRecord() {
    const active = activeRecordingRef.current;
    if (!active) {
      return;
    }
    activeRecordingRef.current = null;
    setStatus("saving");
    try {
      const result = await active.stop();
      const next = addVideoClip(state, {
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

  function openCreate() {
    setError(null);
    setElapsedMs(0);
    setCreating(true);
  }

  function closeCreate() {
    setError(null);
    setCreating(false);
  }

  function cancelRecord() {
    activeRecordingRef.current?.cancel();
    activeRecordingRef.current = null;
    setStatus("idle");
  }

  async function downloadClip(clip: VideoClip) {
    if (downloading) {
      return;
    }
    setDownloadError(null);
    setDownloading(true);
    try {
      const file = await exportVideo(clip);
      downloadBlob(file.blob, file.fileName);
    } catch {
      setDownloadError(DOWNLOAD_ERROR);
    } finally {
      setDownloading(false);
    }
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
        creating={creating}
        locked={status !== "idle"}
        onCreate={openCreate}
        onBack={closeCreate}
      />
      {downloadError && (
        <p
          role="alert"
          className="shrink-0 border-b border-edge bg-red-500/10 px-3 py-2 font-mono text-xs text-red-400"
        >
          {downloadError}
        </p>
      )}
      <div className="editor-scroll flex min-h-0 flex-1 flex-col overflow-y-auto bg-card">
        {creating ? (
          <CapturePanel
            settings={activeSettings}
            status={status}
            elapsedMs={elapsedMs}
            error={error}
            supported={supported}
            screenSupported={screenSupported}
            onSettingsChange={changeSettings}
            onStart={startRecord}
            onStop={stopRecord}
            onCancel={cancelRecord}
          />
        ) : (
          <ClipList
            clips={clips}
            downloadDisabled={downloading}
            onPlay={(clip) => setPlayingClipId(clip.id)}
            onDownload={downloadClip}
            onDelete={(clip) => setPendingClipId(clip.id)}
          />
        )}
      </div>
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
