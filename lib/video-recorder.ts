import { readBlobAsArrayBuffer } from "./audio-encoding";
import { RecorderError, type RecordingResult } from "./audio-recorder";
import { isPortraitOutput } from "./capture-aspect";
import { usesCamera, type CaptureSettings } from "./capture-settings";
import { startFrameTicker } from "./frame-ticker";
import { loadLogoImage } from "./logo-image";
import {
  isScreenCaptureSupported,
  isUserMediaSupported,
  mixAudioTracks,
  openCamera,
  openMicrophone,
  openScreen,
  stopStream,
} from "./media-capture";
import {
  computeCanvasSize,
  drawComposite,
} from "./video-compositor";
import { formatDuration } from "./recordings";

const PREFERRED_MIME_TYPES = [
  "video/mp4;codecs=avc1.640028,mp4a.40.2",
  "video/webm;codecs=vp8,opus",
  "video/webm;codecs=vp9,opus",
  "video/webm",
  "video/mp4",
];
const FALLBACK_MIME_TYPE = "video/webm";
const FRAME_RATE = 30;
const FRAME_INTERVAL_MS = 1000 / FRAME_RATE;
const PREVIEW_WIDTH = 480;
const PREVIEW_FRAME_STEP = 3;
const VIDEO_BITS_PER_SECOND = 6_000_000;
const TIMESLICE_MS = 1000;
const STOP_TIMEOUT_MS = 4000;

export type LiveOverlayPatch = Partial<
  Pick<CaptureSettings, "cameraPlacement" | "logoPlacement" | "timerStyle">
>;

export type ActiveVideoRecording = {
  stop: () => Promise<RecordingResult>;
  cancel: () => void;
  update: (patch: LiveOverlayPatch) => void;
  previewCanvas: HTMLCanvasElement;
};

type LiveState = {
  startedAt: number;
  patch: LiveOverlayPatch;
};

export type VideoRecordingHandlers = {
  onInterrupted: () => void;
  beforeStart?: () => Promise<boolean>;
};

type Cleanup = () => void;

type CaptureSources = {
  screen: MediaStream | null;
  camera: MediaStream | null;
  microphone: MediaStream | null;
};

type CanvasVideo = {
  track: MediaStreamTrack;
  preview: HTMLCanvasElement;
  stopDrawing: Cleanup;
  close: Cleanup;
};

type FrameTrack = MediaStreamTrack & { requestFrame?: () => void };

export function isVideoRecordingSupported(): boolean {
  return isUserMediaSupported() && typeof MediaRecorder !== "undefined";
}

export function pickVideoMimeType(): string | undefined {
  if (typeof MediaRecorder.isTypeSupported !== "function") {
    return undefined;
  }
  return PREFERRED_MIME_TYPES.find((type) => MediaRecorder.isTypeSupported(type));
}

async function openSources(
  settings: CaptureSettings,
  streams: MediaStream[],
): Promise<CaptureSources> {
  const sources: CaptureSources = { screen: null, camera: null, microphone: null };
  if (settings.source === "screen") {
    sources.screen = await openScreen(settings.systemAudio);
    streams.push(sources.screen);
  }
  if (usesCamera(settings)) {
    sources.camera = await openCamera(
      settings.source === "camera",
      isPortraitOutput(
        settings.aspect,
        typeof window === "undefined" ? null : window.screen,
      ),
    );
    streams.push(sources.camera);
  }
  if (settings.microphone) {
    sources.microphone = await openMicrophone();
    streams.push(sources.microphone);
  }
  return sources;
}

async function createFrameVideo(stream: MediaStream): Promise<HTMLVideoElement> {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;
  await video.play();
  return video;
}

function captureCanvasTrack(canvas: HTMLCanvasElement): {
  track: FrameTrack | undefined;
  push: () => void;
} {
  const manual: FrameTrack | undefined = canvas.captureStream(0).getVideoTracks()[0];
  if (manual && typeof manual.requestFrame === "function") {
    return { track: manual, push: () => manual.requestFrame?.() };
  }
  manual?.stop();
  return {
    track: canvas.captureStream(FRAME_RATE).getVideoTracks()[0],
    push: () => undefined,
  };
}

async function createCanvasVideo(
  base: MediaStream,
  camera: MediaStream | null,
  settings: CaptureSettings,
  live: LiveState,
  fillCanvas: boolean,
): Promise<CanvasVideo> {
  const screenVideo = await createFrameVideo(base);
  const cameraVideo = camera ? await createFrameVideo(camera) : null;
  const logoImage = settings.logo ? await loadLogoImage(settings.logo) : null;
  const size = computeCanvasSize(
    screenVideo.videoWidth,
    screenVideo.videoHeight,
    settings.aspect,
  );
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d");
  if (!context || typeof canvas.captureStream !== "function") {
    throw new RecorderError("unsupported");
  }
  const preview = document.createElement("canvas");
  preview.width = Math.min(PREVIEW_WIDTH, size.width);
  preview.height = Math.round((preview.width * size.height) / size.width);
  const previewContext = preview.getContext("2d");
  const draw = (
    target: CanvasRenderingContext2D,
    width: number,
    height: number,
    withScreen: boolean,
  ) => {
    const current = { ...settings, ...live.patch };
    drawComposite(target, {
      canvasWidth: width,
      canvasHeight: height,
      screen: withScreen
        ? {
            element: screenVideo,
            width: screenVideo.videoWidth,
            height: screenVideo.videoHeight,
          }
        : null,
      camera: cameraVideo
        ? {
            element: cameraVideo,
            width: cameraVideo.videoWidth,
            height: cameraVideo.videoHeight,
          }
        : null,
      fillCanvas,
      mirrorScreen: fillCanvas,
      cameraPlacement: current.cameraPlacement,
      cameraShape: settings.cameraShape,
      cameraSize: settings.cameraSize,
      logo: logoImage
        ? {
            element: logoImage,
            width: logoImage.naturalWidth,
            height: logoImage.naturalHeight,
            placement: current.logoPlacement,
            size: settings.logoSize,
          }
        : null,
      timer: settings.timer
        ? {
            text: formatDuration(
              live.startedAt > 0 ? Date.now() - live.startedAt : 0,
            ),
            style: current.timerStyle,
            size: settings.timerSize,
            opacity: settings.timerOpacity,
          }
        : null,
    });
  };
  const { track, push } = captureCanvasTrack(canvas);
  if (!track) {
    throw new RecorderError("unavailable");
  }
  let frame = 0;
  const render = () => {
    draw(context, size.width, size.height, true);
    push();
    frame += 1;
    if (previewContext && frame % PREVIEW_FRAME_STEP === 0) {
      draw(previewContext, preview.width, preview.height, fillCanvas);
    }
  };
  render();
  const stopDrawing = startFrameTicker(render, FRAME_INTERVAL_MS);
  return {
    track,
    preview,
    stopDrawing,
    close: () => {
      stopDrawing();
      screenVideo.srcObject = null;
      if (cameraVideo) {
        cameraVideo.srcObject = null;
      }
    },
  };
}

async function resolveVideoTrack(
  sources: CaptureSources,
  settings: CaptureSettings,
  cleanups: Cleanup[],
  drawingStops: Cleanup[],
  live: LiveState,
): Promise<{ track: MediaStreamTrack; preview: HTMLCanvasElement }> {
  const { screen, camera } = sources;
  const base = screen ?? camera;
  let canvasVideo: CanvasVideo | undefined;
  if (base) {
    if (base.getVideoTracks().length === 0) {
      throw new RecorderError("unavailable");
    }
    canvasVideo = await createCanvasVideo(
      base,
      screen ? camera : null,
      settings,
      live,
      screen === null,
    );
    cleanups.push(canvasVideo.close);
    drawingStops.push(canvasVideo.stopDrawing);
  }
  if (!canvasVideo) {
    throw new RecorderError("unavailable");
  }
  return { track: canvasVideo.track, preview: canvasVideo.preview };
}

function resolveAudioTrack(
  sources: CaptureSources,
  cleanups: Cleanup[],
): MediaStreamTrack | null {
  const tracks = [
    ...(sources.microphone?.getAudioTracks() ?? []),
    ...(sources.screen?.getAudioTracks() ?? []),
  ];
  if (tracks.length <= 1) {
    return tracks[0] ?? null;
  }
  const mix = mixAudioTracks(tracks);
  if (!mix) {
    return tracks[0];
  }
  cleanups.push(mix.close);
  return mix.track;
}

function watchInterruptions(
  sources: CaptureSources,
  onInterrupted: () => void,
): Cleanup {
  const tracks = [sources.screen, sources.camera]
    .map((stream) => stream?.getVideoTracks()[0])
    .filter((track): track is MediaStreamTrack => track !== undefined);
  tracks.forEach((track) => track.addEventListener("ended", onInterrupted));
  return () =>
    tracks.forEach((track) => track.removeEventListener("ended", onInterrupted));
}

export async function startVideoRecording(
  settings: CaptureSettings,
  handlers: VideoRecordingHandlers,
): Promise<ActiveVideoRecording | null> {
  const screenMissing =
    settings.source === "screen" && !isScreenCaptureSupported();
  if (!isVideoRecordingSupported() || screenMissing) {
    throw new RecorderError("unsupported");
  }
  const streams: MediaStream[] = [];
  const cleanups: Cleanup[] = [];
  const drawingStops: Cleanup[] = [];
  const release = () => {
    cleanups.splice(0).forEach((cleanup) => cleanup());
    streams.splice(0).forEach(stopStream);
  };
  const live: LiveState = { startedAt: 0, patch: {} };
  let finished = false;
  let previewCanvas: HTMLCanvasElement;
  let recorder: MediaRecorder;
  const mimeType = pickVideoMimeType();
  const chunks: Blob[] = [];

  try {
    const sources = await openSources(settings, streams);
    const video = await resolveVideoTrack(
      sources,
      settings,
      cleanups,
      drawingStops,
      live,
    );
    const videoTrack = video.track;
    previewCanvas = video.preview;
    const audioTrack = resolveAudioTrack(sources, cleanups);
    const output = new MediaStream(
      audioTrack ? [videoTrack, audioTrack] : [videoTrack],
    );
    recorder = new MediaRecorder(output, {
      ...(mimeType ? { mimeType } : {}),
      videoBitsPerSecond: VIDEO_BITS_PER_SECOND,
    });
    cleanups.push(
      watchInterruptions(sources, () => {
        if (!finished) {
          handlers.onInterrupted();
        }
      }),
    );
    if (handlers.beforeStart && !(await handlers.beforeStart())) {
      release();
      return null;
    }
  } catch (error) {
    release();
    throw error instanceof RecorderError ? error : new RecorderError("unavailable");
  }

  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) {
      chunks.push(event.data);
    }
  };
  live.startedAt = Date.now();
  recorder.start(TIMESLICE_MS);

  return {
    previewCanvas,
    update: (patch) => {
      live.patch = { ...live.patch, ...patch };
    },
    stop: () =>
      new Promise<RecordingResult>((resolve, reject) => {
        finished = true;
        let settled = false;
        const finalize = () => {
          if (settled) {
            return;
          }
          settled = true;
          window.clearTimeout(timeout);
          release();
          const type = recorder.mimeType || mimeType || FALLBACK_MIME_TYPE;
          readBlobAsArrayBuffer(new Blob(chunks, { type })).then(
            (data) =>
              resolve({
                data,
                mimeType: type,
                durationMs: Date.now() - live.startedAt,
              }),
            reject,
          );
        };
        const timeout = window.setTimeout(finalize, STOP_TIMEOUT_MS);
        recorder.onstop = finalize;
        recorder.onerror = () => {
          if (settled) {
            return;
          }
          settled = true;
          window.clearTimeout(timeout);
          release();
          reject(new RecorderError("unavailable"));
        };
        if (recorder.state === "inactive") {
          settled = true;
          window.clearTimeout(timeout);
          release();
          reject(new RecorderError("unavailable"));
          return;
        }
        drawingStops.splice(0).forEach((stopDrawing) => stopDrawing());
        recorder.stop();
      }),
    cancel: () => {
      finished = true;
      recorder.onstop = null;
      recorder.onerror = null;
      if (recorder.state !== "inactive") {
        recorder.stop();
      }
      release();
    },
  };
}
