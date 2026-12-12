import { RecorderError } from "./audio-recorder";

const DENIED_ERROR_NAMES = [
  "NotAllowedError",
  "SecurityError",
  "PermissionDeniedError",
];
const CAMERA_IDEAL_WIDTH = 1280;
const CAMERA_IDEAL_HEIGHT = 720;
const SCREEN_FRAME_RATE = 30;

type AudioContextConstructor = typeof AudioContext;

export type AudioMix = {
  track: MediaStreamTrack;
  close: () => void;
};

function toRecorderError(error: unknown): RecorderError {
  const name = error instanceof Error ? error.name : "";
  return new RecorderError(
    DENIED_ERROR_NAMES.includes(name) ? "denied" : "unavailable",
  );
}

export function isScreenCaptureSupported(): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.mediaDevices?.getDisplayMedia === "function"
  );
}

export function isUserMediaSupported(): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.mediaDevices?.getUserMedia === "function"
  );
}

export function stopStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((track) => track.stop());
}

export async function openScreen(systemAudio: boolean): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: { ideal: SCREEN_FRAME_RATE } },
      audio: systemAudio,
    });
  } catch (error) {
    throw toRecorderError(error);
  }
}

export async function openCamera(): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia({
      video: {
        width: { ideal: CAMERA_IDEAL_WIDTH },
        height: { ideal: CAMERA_IDEAL_HEIGHT },
        facingMode: "user",
      },
    });
  } catch (error) {
    throw toRecorderError(error);
  }
}

export async function openMicrophone(): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true },
    });
  } catch (error) {
    throw toRecorderError(error);
  }
}

function getAudioContextClass(): AudioContextConstructor | undefined {
  if (typeof window === "undefined") {
    return undefined;
  }
  return (
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: AudioContextConstructor })
      .webkitAudioContext
  );
}

export function mixAudioTracks(tracks: MediaStreamTrack[]): AudioMix | null {
  const ContextClass = getAudioContextClass();
  if (!ContextClass || tracks.length === 0) {
    return null;
  }
  try {
    const context = new ContextClass();
    const destination = context.createMediaStreamDestination();
    const sources = tracks.map((track) =>
      context.createMediaStreamSource(new MediaStream([track])),
    );
    sources.forEach((source) => source.connect(destination));
    void context.resume?.();
    const mixed = destination.stream.getAudioTracks()[0];
    if (!mixed) {
      void context.close?.();
      return null;
    }
    return {
      track: mixed,
      close: () => {
        sources.forEach((source) => source.disconnect());
        void context.close?.();
      },
    };
  } catch {
    return null;
  }
}
