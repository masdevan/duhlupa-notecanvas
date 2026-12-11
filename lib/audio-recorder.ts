import { readBlobAsArrayBuffer } from "./audio-encoding";
import { levelFromSamples } from "./waveform";

const PREFERRED_MIME_TYPES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/mp4",
  "audio/ogg;codecs=opus",
];
const FALLBACK_MIME_TYPE = "audio/webm";
const LEVEL_INTERVAL_MS = 80;
const ANALYSER_FFT_SIZE = 512;
const DENIED_ERROR_NAMES = [
  "NotAllowedError",
  "SecurityError",
  "PermissionDeniedError",
];

export type RecorderErrorCode = "unsupported" | "denied" | "unavailable";

export class RecorderError extends Error {
  readonly code: RecorderErrorCode;

  constructor(code: RecorderErrorCode) {
    super(code);
    this.code = code;
  }
}

export type RecordingResult = {
  data: ArrayBuffer;
  mimeType: string;
  durationMs: number;
};

export type ActiveRecording = {
  stop: () => Promise<RecordingResult>;
  cancel: () => void;
  getLevels: () => number[];
};

type LevelMeter = {
  read: () => number;
  close: () => void;
};

export function isRecordingSupported(): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.mediaDevices?.getUserMedia === "function" &&
    typeof MediaRecorder !== "undefined"
  );
}

export function pickMimeType(): string | undefined {
  if (typeof MediaRecorder.isTypeSupported !== "function") {
    return undefined;
  }
  return PREFERRED_MIME_TYPES.find((type) => MediaRecorder.isTypeSupported(type));
}

type AudioContextConstructor = typeof AudioContext;

function createLevelMeter(stream: MediaStream): LevelMeter | null {
  const ContextClass: AudioContextConstructor | undefined =
    typeof window === "undefined"
      ? undefined
      : (window.AudioContext ??
        (window as unknown as { webkitAudioContext?: AudioContextConstructor })
          .webkitAudioContext);
  if (!ContextClass) {
    return null;
  }
  try {
    const context = new ContextClass();
    const source = context.createMediaStreamSource(stream);
    const analyser = context.createAnalyser();
    analyser.fftSize = ANALYSER_FFT_SIZE;
    source.connect(analyser);
    void context.resume?.();
    const samples = new Uint8Array(analyser.fftSize);
    return {
      read: () => {
        analyser.getByteTimeDomainData(samples);
        return levelFromSamples(samples);
      },
      close: () => {
        source.disconnect();
        void context.close?.();
      },
    };
  } catch {
    return null;
  }
}

async function openMicrophone(): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    throw new RecorderError(
      DENIED_ERROR_NAMES.includes(name) ? "denied" : "unavailable",
    );
  }
}

export async function startRecording(): Promise<ActiveRecording> {
  if (!isRecordingSupported()) {
    throw new RecorderError("unsupported");
  }
  const stream = await openMicrophone();
  const releaseMicrophone = () =>
    stream.getTracks().forEach((track) => track.stop());
  const mimeType = pickMimeType();
  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
  } catch {
    releaseMicrophone();
    throw new RecorderError("unavailable");
  }
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) {
      chunks.push(event.data);
    }
  };
  const levels: number[] = [];
  const meter = createLevelMeter(stream);
  const levelTimer = meter
    ? window.setInterval(() => levels.push(meter.read()), LEVEL_INTERVAL_MS)
    : null;
  const stopMetering = () => {
    if (levelTimer !== null) {
      window.clearInterval(levelTimer);
    }
    meter?.close();
  };
  const startedAt = Date.now();
  recorder.start();

  return {
    stop: () =>
      new Promise<RecordingResult>((resolve, reject) => {
        recorder.onstop = () => {
          stopMetering();
          releaseMicrophone();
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
          stopMetering();
          releaseMicrophone();
          reject(new RecorderError("unavailable"));
        };
        if (recorder.state === "inactive") {
          stopMetering();
          releaseMicrophone();
          reject(new RecorderError("unavailable"));
          return;
        }
        recorder.stop();
      }),
    cancel: () => {
      recorder.onstop = null;
      recorder.onerror = null;
      if (recorder.state !== "inactive") {
        recorder.stop();
      }
      stopMetering();
      releaseMicrophone();
    },
    getLevels: () => [...levels],
  };
}
