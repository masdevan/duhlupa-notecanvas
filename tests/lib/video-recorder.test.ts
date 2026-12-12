import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type Mock,
} from "vitest";
import { RecorderError } from "../../lib/audio-recorder";
import {
  DEFAULT_CAPTURE_SETTINGS,
  type CaptureSettings,
} from "../../lib/capture-settings";
import { startFrameTicker } from "../../lib/frame-ticker";
import {
  isScreenCaptureSupported,
  isUserMediaSupported,
  mixAudioTracks,
  openCamera,
  openMicrophone,
  openScreen,
} from "../../lib/media-capture";
import { drawComposite } from "../../lib/video-compositor";
import {
  isVideoRecordingSupported,
  pickVideoMimeType,
  startVideoRecording,
} from "../../lib/video-recorder";

vi.mock("../../lib/media-capture", () => ({
  isScreenCaptureSupported: vi.fn(),
  isUserMediaSupported: vi.fn(),
  openScreen: vi.fn(),
  openCamera: vi.fn(),
  openMicrophone: vi.fn(),
  mixAudioTracks: vi.fn(),
  stopStream: (stream: { getTracks: () => { stop: () => void }[] } | null) =>
    stream?.getTracks().forEach((track) => track.stop()),
}));

vi.mock("../../lib/frame-ticker", () => ({ startFrameTicker: vi.fn() }));

vi.mock("../../lib/video-compositor", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../lib/video-compositor")>();
  return { ...actual, drawComposite: vi.fn() };
});

type FakeTrack = {
  kind: string;
  stop: ReturnType<typeof vi.fn>;
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
  emit: (type: string) => void;
  listenerCount: () => number;
};

function createTrack(kind: string): FakeTrack {
  const listeners = new Set<() => void>();
  return {
    kind,
    stop: vi.fn(),
    addEventListener: (_type, listener) => listeners.add(listener),
    removeEventListener: (_type, listener) => listeners.delete(listener),
    emit: () => listeners.forEach((listener) => listener()),
    listenerCount: () => listeners.size,
  };
}

class FakeMediaStream {
  constructor(readonly tracks: FakeTrack[] = []) {}

  getTracks() {
    return this.tracks;
  }

  getVideoTracks() {
    return this.tracks.filter((track) => track.kind === "video");
  }

  getAudioTracks() {
    return this.tracks.filter((track) => track.kind === "audio");
  }
}

class FakeMediaRecorder {
  static supported: string[] = [];
  static instances: FakeMediaRecorder[] = [];
  static emitChunks: Blob[] = [new Blob([new Uint8Array([1, 2, 3])])];
  static throwOnCreate = false;

  static isTypeSupported(type: string) {
    return FakeMediaRecorder.supported.includes(type);
  }

  state = "inactive";
  mimeType: string;
  startArgs: unknown[] = [];
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: (() => void) | null = null;

  constructor(
    readonly stream: FakeMediaStream,
    readonly options: { mimeType?: string; videoBitsPerSecond?: number },
  ) {
    if (FakeMediaRecorder.throwOnCreate) {
      throw new Error("unsupported");
    }
    this.mimeType = options.mimeType ?? "";
    FakeMediaRecorder.instances.push(this);
  }

  start(...args: unknown[]) {
    this.startArgs = args;
    this.state = "recording";
  }

  stop() {
    this.state = "inactive";
    FakeMediaRecorder.emitChunks.forEach((data) => this.ondataavailable?.({ data }));
    this.onstop?.();
  }
}

type Sources = {
  screen: FakeMediaStream;
  camera: FakeMediaStream;
  microphone: FakeMediaStream;
};

function createSources(screenAudio = false): Sources {
  return {
    screen: new FakeMediaStream([
      createTrack("video"),
      ...(screenAudio ? [createTrack("audio")] : []),
    ]),
    camera: new FakeMediaStream([createTrack("video")]),
    microphone: new FakeMediaStream([createTrack("audio")]),
  };
}

function wireSources(sources: Sources) {
  vi.mocked(openScreen).mockResolvedValue(sources.screen as unknown as MediaStream);
  vi.mocked(openCamera).mockResolvedValue(sources.camera as unknown as MediaStream);
  vi.mocked(openMicrophone).mockResolvedValue(
    sources.microphone as unknown as MediaStream,
  );
}

function settings(patch: Partial<CaptureSettings> = {}): CaptureSettings {
  return { ...DEFAULT_CAPTURE_SETTINGS, ...patch };
}

const handlers = () => ({ onInterrupted: vi.fn() });

let compositeTrack: FakeTrack;
let captureStream: Mock<(fps: number) => unknown>;
let stopTicker: ReturnType<typeof vi.fn>;
let tick: (() => void) | null;
let hasContext: boolean;
let playFails: boolean;

describe("video recorder", () => {
  beforeEach(() => {
    FakeMediaRecorder.supported = ["video/webm;codecs=vp9,opus", "video/webm"];
    FakeMediaRecorder.instances = [];
    FakeMediaRecorder.emitChunks = [new Blob([new Uint8Array([1, 2, 3])])];
    FakeMediaRecorder.throwOnCreate = false;
    vi.stubGlobal("MediaRecorder", FakeMediaRecorder);
    vi.stubGlobal("MediaStream", FakeMediaStream);

    vi.mocked(isUserMediaSupported).mockReturnValue(true);
    vi.mocked(isScreenCaptureSupported).mockReturnValue(true);
    vi.mocked(openScreen).mockReset();
    vi.mocked(openCamera).mockReset();
    vi.mocked(openMicrophone).mockReset();
    vi.mocked(mixAudioTracks).mockReset();
    vi.mocked(drawComposite).mockReset();
    vi.mocked(startFrameTicker).mockReset();

    compositeTrack = createTrack("video");
    captureStream = vi.fn<(fps: number) => unknown>(
      () => new FakeMediaStream([compositeTrack]),
    );
    stopTicker = vi.fn();
    tick = null;
    hasContext = true;
    playFails = false;
    vi.mocked(startFrameTicker).mockImplementation((onTick) => {
      tick = onTick;
      return stopTicker as unknown as () => void;
    });

    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() =>
      playFails ? Promise.reject(new Error("blocked")) : Promise.resolve(),
    );
    vi.spyOn(HTMLVideoElement.prototype, "videoWidth", "get").mockReturnValue(1920);
    vi.spyOn(HTMLVideoElement.prototype, "videoHeight", "get").mockReturnValue(1080);
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(((
      type: string,
    ) => (type === "2d" && hasContext ? {} : null)) as never);
    Object.defineProperty(HTMLCanvasElement.prototype, "captureStream", {
      value: (fps: number) => captureStream(fps),
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("is supported with user media and a media recorder", () => {
    expect(isVideoRecordingSupported()).toBe(true);
    vi.mocked(isUserMediaSupported).mockReturnValue(false);
    expect(isVideoRecordingSupported()).toBe(false);
    vi.mocked(isUserMediaSupported).mockReturnValue(true);
    vi.stubGlobal("MediaRecorder", undefined);
    expect(isVideoRecordingSupported()).toBe(false);
  });

  it("picks the most preferred supported video type", () => {
    expect(pickVideoMimeType()).toBe("video/webm;codecs=vp9,opus");
    FakeMediaRecorder.supported = ["video/mp4"];
    expect(pickVideoMimeType()).toBe("video/mp4");
    FakeMediaRecorder.supported = [];
    expect(pickVideoMimeType()).toBeUndefined();
    vi.stubGlobal("MediaRecorder", class {});
    expect(pickVideoMimeType()).toBeUndefined();
  });

  it("refuses to start without recording support", async () => {
    vi.mocked(isUserMediaSupported).mockReturnValue(false);
    await expect(startVideoRecording(settings(), handlers())).rejects.toMatchObject({
      code: "unsupported",
    });
    expect(openScreen).not.toHaveBeenCalled();
  });

  it("refuses screen recording without screen capture", async () => {
    vi.mocked(isScreenCaptureSupported).mockReturnValue(false);
    await expect(startVideoRecording(settings(), handlers())).rejects.toMatchObject({
      code: "unsupported",
    });
  });

  it("allows camera only without screen capture", async () => {
    vi.mocked(isScreenCaptureSupported).mockReturnValue(false);
    const sources = createSources();
    wireSources(sources);
    await expect(
      startVideoRecording(settings({ source: "camera" }), handlers()),
    ).resolves.toBeDefined();
    expect(openScreen).not.toHaveBeenCalled();
  });

  it("records the screen with the microphone directly", async () => {
    const sources = createSources();
    wireSources(sources);
    await startVideoRecording(settings({ camera: false }), handlers());
    const recorder = FakeMediaRecorder.instances[0];
    expect(openCamera).not.toHaveBeenCalled();
    expect(captureStream).not.toHaveBeenCalled();
    expect(recorder.stream.tracks).toEqual([
      sources.screen.tracks[0],
      sources.microphone.tracks[0],
    ]);
    expect(recorder.options).toEqual({
      mimeType: "video/webm;codecs=vp9,opus",
      videoBitsPerSecond: 2_500_000,
    });
    expect(recorder.startArgs).toEqual([1000]);
  });

  it("records the screen without audio when the microphone is off", async () => {
    const sources = createSources();
    wireSources(sources);
    await startVideoRecording(settings({ camera: false, microphone: false }), handlers());
    expect(openMicrophone).not.toHaveBeenCalled();
    expect(FakeMediaRecorder.instances[0].stream.tracks).toEqual([
      sources.screen.tracks[0],
    ]);
  });

  it("composites the camera onto the screen", async () => {
    const sources = createSources();
    wireSources(sources);
    await startVideoRecording(
      settings({ cameraPosition: "top-right", cameraShape: "rounded", cameraSize: "large" }),
      handlers(),
    );
    const recorder = FakeMediaRecorder.instances[0];
    expect(captureStream).toHaveBeenCalledWith(30);
    expect(recorder.stream.tracks).toEqual([compositeTrack, sources.microphone.tracks[0]]);
    expect(drawComposite).toHaveBeenCalledTimes(1);
    const input = vi.mocked(drawComposite).mock.calls[0][1];
    expect(input).toMatchObject({
      canvasWidth: 1920,
      canvasHeight: 1080,
      cameraPosition: "top-right",
      cameraShape: "rounded",
      cameraSize: "large",
    });
    expect(input.screen).toMatchObject({ width: 1920, height: 1080 });
    expect(input.camera).toMatchObject({ width: 1920, height: 1080 });
    tick?.();
    expect(drawComposite).toHaveBeenCalledTimes(2);
    expect(startFrameTicker).toHaveBeenCalledWith(expect.any(Function), 1000 / 30);
  });

  it("records the camera only with the microphone", async () => {
    const sources = createSources();
    wireSources(sources);
    await startVideoRecording(settings({ source: "camera" }), handlers());
    expect(openScreen).not.toHaveBeenCalled();
    expect(startFrameTicker).not.toHaveBeenCalled();
    expect(FakeMediaRecorder.instances[0].stream.tracks).toEqual([
      sources.camera.tracks[0],
      sources.microphone.tracks[0],
    ]);
  });

  it("opens the screen with system audio when requested", async () => {
    wireSources(createSources(true));
    await startVideoRecording(
      settings({ camera: false, microphone: false, systemAudio: true }),
      handlers(),
    );
    expect(openScreen).toHaveBeenCalledWith(true);
  });

  it("mixes the microphone with system audio", async () => {
    const sources = createSources(true);
    wireSources(sources);
    const mixedTrack = createTrack("audio");
    const closeMix = vi.fn();
    vi.mocked(mixAudioTracks).mockReturnValue({
      track: mixedTrack as unknown as MediaStreamTrack,
      close: closeMix,
    });
    const active = await startVideoRecording(
      settings({ camera: false, systemAudio: true }),
      handlers(),
    );
    expect(mixAudioTracks).toHaveBeenCalledWith([
      sources.microphone.tracks[0],
      sources.screen.tracks[1],
    ]);
    expect(FakeMediaRecorder.instances[0].stream.tracks).toEqual([
      sources.screen.tracks[0],
      mixedTrack,
    ]);
    await active.stop();
    expect(closeMix).toHaveBeenCalled();
  });

  it("uses the microphone alone when mixing is unavailable", async () => {
    const sources = createSources(true);
    wireSources(sources);
    vi.mocked(mixAudioTracks).mockReturnValue(null);
    await startVideoRecording(settings({ camera: false, systemAudio: true }), handlers());
    expect(FakeMediaRecorder.instances[0].stream.tracks).toEqual([
      sources.screen.tracks[0],
      sources.microphone.tracks[0],
    ]);
  });

  it("falls back to the recorder default when no type is supported", async () => {
    FakeMediaRecorder.supported = [];
    wireSources(createSources());
    await startVideoRecording(settings({ camera: false }), handlers());
    expect(FakeMediaRecorder.instances[0].options).toEqual({
      videoBitsPerSecond: 2_500_000,
    });
  });

  it("stops, releases every stream and returns the recording", async () => {
    vi.useFakeTimers();
    const sources = createSources();
    wireSources(sources);
    const active = await startVideoRecording(settings(), handlers());
    vi.advanceTimersByTime(4000);
    const result = await active.stop();
    expect(result.mimeType).toBe("video/webm;codecs=vp9,opus");
    expect(result.durationMs).toBe(4000);
    expect(new Uint8Array(result.data)).toEqual(new Uint8Array([1, 2, 3]));
    [sources.screen, sources.camera, sources.microphone].forEach((stream) =>
      stream.tracks.forEach((track) => expect(track.stop).toHaveBeenCalled()),
    );
    expect(stopTicker).toHaveBeenCalled();
  });

  it("uses the fallback type when the recorder reports none", async () => {
    FakeMediaRecorder.supported = [];
    wireSources(createSources());
    const active = await startVideoRecording(settings({ camera: false }), handlers());
    expect((await active.stop()).mimeType).toBe("video/webm");
  });

  it("rejects stopping a recorder that already stopped", async () => {
    const sources = createSources();
    wireSources(sources);
    const active = await startVideoRecording(settings({ camera: false }), handlers());
    FakeMediaRecorder.instances[0].state = "inactive";
    await expect(active.stop()).rejects.toMatchObject({ code: "unavailable" });
    sources.screen.tracks.forEach((track) => expect(track.stop).toHaveBeenCalled());
  });

  it("rejects when the recorder reports an error", async () => {
    const sources = createSources();
    wireSources(sources);
    const active = await startVideoRecording(settings({ camera: false }), handlers());
    const recorder = FakeMediaRecorder.instances[0];
    recorder.stop = () => recorder.onerror?.();
    await expect(active.stop()).rejects.toMatchObject({ code: "unavailable" });
    sources.microphone.tracks.forEach((track) => expect(track.stop).toHaveBeenCalled());
  });

  it("cancels without producing a recording", async () => {
    const sources = createSources();
    wireSources(sources);
    const active = await startVideoRecording(settings(), handlers());
    const recorder = FakeMediaRecorder.instances[0];
    active.cancel();
    expect(recorder.state).toBe("inactive");
    expect(recorder.onstop).toBeNull();
    expect(stopTicker).toHaveBeenCalled();
    sources.camera.tracks.forEach((track) => expect(track.stop).toHaveBeenCalled());
    expect(() => active.cancel()).not.toThrow();
  });

  it("reports when the shared screen ends", async () => {
    const sources = createSources();
    wireSources(sources);
    const onInterrupted = vi.fn();
    await startVideoRecording(settings(), { onInterrupted });
    sources.screen.tracks[0].emit("ended");
    expect(onInterrupted).toHaveBeenCalledTimes(1);
    sources.camera.tracks[0].emit("ended");
    expect(onInterrupted).toHaveBeenCalledTimes(2);
  });

  it("ignores ended tracks after stopping", async () => {
    const sources = createSources();
    wireSources(sources);
    const onInterrupted = vi.fn();
    const active = await startVideoRecording(settings(), { onInterrupted });
    await active.stop();
    sources.screen.tracks[0].emit("ended");
    expect(onInterrupted).not.toHaveBeenCalled();
    expect(sources.screen.tracks[0].listenerCount()).toBe(0);
  });

  it("rethrows permission errors and releases opened streams", async () => {
    const sources = createSources();
    wireSources(sources);
    vi.mocked(openCamera).mockRejectedValue(new RecorderError("denied"));
    await expect(startVideoRecording(settings(), handlers())).rejects.toMatchObject({
      code: "denied",
    });
    sources.screen.tracks.forEach((track) => expect(track.stop).toHaveBeenCalled());
    expect(openMicrophone).not.toHaveBeenCalled();
    expect(FakeMediaRecorder.instances).toHaveLength(0);
  });

  it("turns unexpected failures into unavailable errors", async () => {
    const sources = createSources();
    wireSources(sources);
    playFails = true;
    await expect(startVideoRecording(settings(), handlers())).rejects.toMatchObject({
      code: "unavailable",
    });
    sources.camera.tracks.forEach((track) => expect(track.stop).toHaveBeenCalled());
  });

  it("reports unsupported when canvas capture is unavailable", async () => {
    wireSources(createSources());
    hasContext = false;
    await expect(startVideoRecording(settings(), handlers())).rejects.toMatchObject({
      code: "unsupported",
    });
  });

  it("reports unavailable when the canvas stream has no track", async () => {
    wireSources(createSources());
    captureStream.mockReturnValue(new FakeMediaStream([]));
    await expect(startVideoRecording(settings(), handlers())).rejects.toMatchObject({
      code: "unavailable",
    });
  });

  it("reports unavailable when a source has no video track", async () => {
    const sources = createSources();
    sources.screen = new FakeMediaStream([]);
    wireSources(sources);
    await expect(
      startVideoRecording(settings({ camera: false }), handlers()),
    ).rejects.toMatchObject({ code: "unavailable" });
  });

  it("releases streams when the recorder cannot be created", async () => {
    const sources = createSources();
    wireSources(sources);
    FakeMediaRecorder.throwOnCreate = true;
    await expect(startVideoRecording(settings(), handlers())).rejects.toMatchObject({
      code: "unavailable",
    });
    expect(stopTicker).toHaveBeenCalled();
    sources.microphone.tracks.forEach((track) => expect(track.stop).toHaveBeenCalled());
  });
});
