import { readBlobAsArrayBuffer } from "./audio-encoding";
import { RecorderError, type RecordingResult } from "./audio-recorder";
import { usesCamera, type CaptureSettings } from "./capture-settings";
import { startFrameTicker } from "./frame-ticker";
import {
  isScreenCaptureSupported,
  isUserMediaSupported,
  mixAudioTracks,
  openCamera,
  openMicrophone,
  openScreen,
  stopStream,
} from "./media-capture";
import { computeOutputSize, drawComposite } from "./video-compositor";

const PREFERRED_MIME_TYPES = [
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm",
  "video/mp4",
];
const FALLBACK_MIME_TYPE = "video/webm";
const FRAME_RATE = 30;
const FRAME_INTERVAL_MS = 1000 / FRAME_RATE;
const MAX_OUTPUT_SIDE = 1920;
const VIDEO_BITS_PER_SECOND = 2_500_000;
const TIMESLICE_MS = 1000;

export type ActiveVideoRecording = {
  stop: () => Promise<RecordingResult>;
  cancel: () => void;
};

export type VideoRecordingHandlers = {
  onInterrupted: () => void;
};

type Cleanup = () => void;

type CaptureSources = {
  screen: MediaStream | null;
  camera: MediaStream | null;
  microphone: MediaStream | null;
};

type CompositeVideo = {
  track: MediaStreamTrack;
  close: Cleanup;
};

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
    sources.camera = await openCamera();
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

async function createCompositeVideo(
  screen: MediaStream,
  camera: MediaStream,
  settings: CaptureSettings,
): Promise<CompositeVideo> {
  const screenVideo = await createFrameVideo(screen);
  const cameraVideo = await createFrameVideo(camera);
  const size = computeOutputSize(
    screenVideo.videoWidth,
    screenVideo.videoHeight,
    MAX_OUTPUT_SIDE,
  );
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d");
  if (!context || typeof canvas.captureStream !== "function") {
    throw new RecorderError("unsupported");
  }
  const draw = () =>
    drawComposite(context, {
      canvasWidth: size.width,
      canvasHeight: size.height,
      screen: {
        element: screenVideo,
        width: screenVideo.videoWidth,
        height: screenVideo.videoHeight,
      },
      camera: {
        element: cameraVideo,
        width: cameraVideo.videoWidth,
        height: cameraVideo.videoHeight,
      },
      cameraPosition: settings.cameraPosition,
      cameraShape: settings.cameraShape,
      cameraSize: settings.cameraSize,
    });
  draw();
  const track = canvas.captureStream(FRAME_RATE).getVideoTracks()[0];
  if (!track) {
    throw new RecorderError("unavailable");
  }
  const stopTicker = startFrameTicker(draw, FRAME_INTERVAL_MS);
  return {
    track,
    close: () => {
      stopTicker();
      screenVideo.srcObject = null;
      cameraVideo.srcObject = null;
    },
  };
}

async function resolveVideoTrack(
  sources: CaptureSources,
  settings: CaptureSettings,
  cleanups: Cleanup[],
): Promise<MediaStreamTrack> {
  const { screen, camera } = sources;
  let track: MediaStreamTrack | undefined;
  if (screen && camera) {
    const composite = await createCompositeVideo(screen, camera, settings);
    cleanups.push(composite.close);
    track = composite.track;
  } else {
    track = (screen ?? camera)?.getVideoTracks()[0];
  }
  if (!track) {
    throw new RecorderError("unavailable");
  }
  return track;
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
): Promise<ActiveVideoRecording> {
  const screenMissing =
    settings.source === "screen" && !isScreenCaptureSupported();
  if (!isVideoRecordingSupported() || screenMissing) {
    throw new RecorderError("unsupported");
  }
  const streams: MediaStream[] = [];
  const cleanups: Cleanup[] = [];
  const release = () => {
    cleanups.splice(0).forEach((cleanup) => cleanup());
    streams.splice(0).forEach(stopStream);
  };
  let finished = false;
  let recorder: MediaRecorder;
  const mimeType = pickVideoMimeType();
  const chunks: Blob[] = [];

  try {
    const sources = await openSources(settings, streams);
    const videoTrack = await resolveVideoTrack(sources, settings, cleanups);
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
  } catch (error) {
    release();
    throw error instanceof RecorderError ? error : new RecorderError("unavailable");
  }

  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) {
      chunks.push(event.data);
    }
  };
  const startedAt = Date.now();
  recorder.start(TIMESLICE_MS);

  return {
    stop: () =>
      new Promise<RecordingResult>((resolve, reject) => {
        finished = true;
        recorder.onstop = () => {
          release();
          const type = recorder.mimeType || mimeType || FALLBACK_MIME_TYPE;
          readBlobAsArrayBuffer(new Blob(chunks, { type })).then(
            (data) =>
              resolve({
                data,
                mimeType: type,
                durationMs: Date.now() - startedAt,
              }),
            reject,
          );
        };
        recorder.onerror = () => {
          release();
          reject(new RecorderError("unavailable"));
        };
        if (recorder.state === "inactive") {
          release();
          reject(new RecorderError("unavailable"));
          return;
        }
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
