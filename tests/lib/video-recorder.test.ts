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
import { loadLogoImage } from "../../lib/logo-image";
import { drawComposite } from "../../lib/video-compositor";
import {
  isVideoRecordingSupported,
  pickVideoMimeType,
  startVideoRecording,
  type ActiveVideoRecording,
  type VideoRecordingHandlers,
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

vi.mock("../../lib/logo-image", () => ({ loadLogoImage: vi.fn() }));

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

const PREVIEW_WIDTH = 480;

function frames() {
  return vi
    .mocked(drawComposite)
    .mock.calls.map(([, input]) => input)
    .filter((input) => input.canvasWidth > PREVIEW_WIDTH);
}

function previewFrames() {
  return vi
    .mocked(drawComposite)
    .mock.calls.map(([, input]) => input)
    .filter((input) => input.canvasWidth <= PREVIEW_WIDTH);
}

async function record(
  config: CaptureSettings,
  recordingHandlers: VideoRecordingHandlers,
): Promise<ActiveVideoRecording> {
  const active = await startVideoRecording(config, recordingHandlers);
  if (!active) {
    throw new Error("recording was cancelled");
  }
  return active;
}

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
    vi.mocked(loadLogoImage).mockReset();
    vi.mocked(loadLogoImage).mockResolvedValue({
      naturalWidth: 200,
      naturalHeight: 100,
    } as HTMLImageElement);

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

  it("prefers hardware friendly H.264 in MP4 over VP8 and VP9", () => {
    FakeMediaRecorder.supported = [
      "video/webm;codecs=vp9,opus",
      "video/webm;codecs=vp8,opus",
      "video/mp4;codecs=avc1.640028,mp4a.40.2",
    ];
    expect(pickVideoMimeType()).toBe("video/mp4;codecs=avc1.640028,mp4a.40.2");
    FakeMediaRecorder.supported = ["video/webm;codecs=h264,opus", "video/webm;codecs=vp9,opus"];
    expect(pickVideoMimeType()).toBe("video/webm;codecs=vp9,opus");
    FakeMediaRecorder.supported = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus"];
    expect(pickVideoMimeType()).toBe("video/webm;codecs=vp8,opus");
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
    expect(recorder.stream.tracks).toEqual([compositeTrack, sources.microphone.tracks[0]]);
    expect(recorder.options).toEqual({
      mimeType: "video/webm;codecs=vp9,opus",
      videoBitsPerSecond: 6_000_000,
    });
    expect(recorder.startArgs).toEqual([1000]);
  });

  it("records the screen without audio when the microphone is off", async () => {
    const sources = createSources();
    wireSources(sources);
    await startVideoRecording(settings({ camera: false, microphone: false }), handlers());
    expect(openMicrophone).not.toHaveBeenCalled();
    expect(FakeMediaRecorder.instances[0].stream.tracks).toEqual([compositeTrack]);
  });

  it("draws the screen alone at full HD when the camera is off", async () => {
    wireSources(createSources());
    await startVideoRecording(settings({ camera: false }), handlers());
    const input = vi.mocked(drawComposite).mock.calls[0][1];
    expect(input.camera).toBeNull();
    expect(input).toMatchObject({ canvasWidth: 1920, canvasHeight: 1080 });
  });

  it("scales a smaller screen up to full HD", async () => {
    vi.spyOn(HTMLVideoElement.prototype, "videoWidth", "get").mockReturnValue(1366);
    vi.spyOn(HTMLVideoElement.prototype, "videoHeight", "get").mockReturnValue(768);
    wireSources(createSources());
    await startVideoRecording(settings({ camera: false }), handlers());
    expect(vi.mocked(drawComposite).mock.calls[0][1]).toMatchObject({
      canvasWidth: 1920,
      canvasHeight: 1080,
    });
  });

  it("records a portrait canvas when portrait is chosen", async () => {
    vi.spyOn(HTMLVideoElement.prototype, "videoWidth", "get").mockReturnValue(1920);
    vi.spyOn(HTMLVideoElement.prototype, "videoHeight", "get").mockReturnValue(1080);
    wireSources(createSources());
    await startVideoRecording(settings({ camera: false, aspect: "portrait" }), handlers());
    expect(vi.mocked(drawComposite).mock.calls[0][1]).toMatchObject({
      canvasWidth: 1080,
      canvasHeight: 1920,
    });
  });

  it("keeps a tall screen tall in auto mode", async () => {
    vi.spyOn(HTMLVideoElement.prototype, "videoWidth", "get").mockReturnValue(400);
    vi.spyOn(HTMLVideoElement.prototype, "videoHeight", "get").mockReturnValue(800);
    wireSources(createSources());
    await startVideoRecording(settings({ camera: false }), handlers());
    expect(vi.mocked(drawComposite).mock.calls[0][1]).toMatchObject({
      canvasWidth: 960,
      canvasHeight: 1920,
    });
  });

  it("does not stretch the screen over the canvas", async () => {
    wireSources(createSources());
    await startVideoRecording(settings({ camera: false }), handlers());
    expect(vi.mocked(drawComposite).mock.calls[0][1].fillCanvas).toBe(false);
  });

  it("crops a camera only recording to the chosen ratio", async () => {
    wireSources(createSources());
    await startVideoRecording(settings({ source: "camera", aspect: "portrait" }), handlers());
    expect(startFrameTicker).toHaveBeenCalled();
    expect(FakeMediaRecorder.instances[0].stream.tracks[0]).toBe(compositeTrack);
    const input = vi.mocked(drawComposite).mock.calls[0][1];
    expect(input).toMatchObject({ canvasWidth: 1080, canvasHeight: 1920, fillCanvas: true });
    expect(input.camera).toBeNull();
  });

  it("asks for a portrait camera when a camera only video is portrait", async () => {
    wireSources(createSources());
    await startVideoRecording(settings({ source: "camera", aspect: "portrait" }), handlers());
    expect(openCamera).toHaveBeenCalledWith(true, true);
  });

  it("asks for a landscape camera when the video is landscape", async () => {
    wireSources(createSources());
    await startVideoRecording(settings({ source: "camera", aspect: "landscape" }), handlers());
    expect(openCamera).toHaveBeenCalledWith(true, false);
  });

  it("follows the shape of a phone screen in auto mode", async () => {
    const original = { width: window.screen.width, height: window.screen.height };
    Object.defineProperty(window.screen, "width", { value: 390, configurable: true });
    Object.defineProperty(window.screen, "height", { value: 844, configurable: true });
    wireSources(createSources());
    await startVideoRecording(settings({ source: "camera" }), handlers());
    expect(openCamera).toHaveBeenCalledWith(true, true);
    Object.defineProperty(window.screen, "width", { value: original.width, configurable: true });
    Object.defineProperty(window.screen, "height", { value: original.height, configurable: true });
  });

  it("pushes each frame by hand when the canvas track supports it", async () => {
    const requestFrame = vi.fn();
    Object.assign(compositeTrack, { requestFrame });
    wireSources(createSources());
    await startVideoRecording(settings({ camera: false }), handlers());
    expect(captureStream).toHaveBeenCalledTimes(1);
    expect(captureStream).toHaveBeenCalledWith(0);
    expect(requestFrame).toHaveBeenCalledTimes(1);
    tick?.();
    tick?.();
    expect(requestFrame).toHaveBeenCalledTimes(3);
    expect(frames()).toHaveLength(3);
  });

  it("falls back to a timed canvas stream without manual frames", async () => {
    wireSources(createSources());
    await startVideoRecording(settings({ camera: false }), handlers());
    expect(captureStream.mock.calls.map(([fps]) => fps)).toEqual([0, 30]);
    expect(compositeTrack.stop).toHaveBeenCalledTimes(1);
  });

  it("composites the camera onto the screen", async () => {
    const sources = createSources();
    wireSources(sources);
    await startVideoRecording(
      settings({
        cameraPlacement: { x: 0.3, y: 0.7 },
        cameraShape: "rounded",
        cameraSize: "large",
      }),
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
      cameraPlacement: { x: 0.3, y: 0.7 },
      logo: null,
      timer: null,
      cameraShape: "rounded",
      cameraSize: "large",
    });
    expect(input.screen).toMatchObject({ width: 1920, height: 1080 });
    expect(input.camera).toMatchObject({ width: 1920, height: 1080 });
    tick?.();
    expect(drawComposite).toHaveBeenCalledTimes(2);
    expect(startFrameTicker).toHaveBeenCalledWith(expect.any(Function), 1000 / 30);
  });

  it("draws the logo from the settings", async () => {
    wireSources(createSources());
    await startVideoRecording(
      settings({
        logo: "data:image/png;base64,AAAA",
        logoPlacement: { x: 0.9, y: 0.1 },
        logoSize: "large",
      }),
      handlers(),
    );
    expect(loadLogoImage).toHaveBeenCalledWith("data:image/png;base64,AAAA");
    expect(vi.mocked(drawComposite).mock.calls[0][1].logo).toMatchObject({
      width: 200,
      height: 100,
      placement: { x: 0.9, y: 0.1 },
      size: "large",
    });
  });

  it("still records when the logo cannot be loaded", async () => {
    wireSources(createSources());
    vi.mocked(loadLogoImage).mockResolvedValue(null);
    await expect(
      startVideoRecording(settings({ logo: "data:image/png;base64,AAAA" }), handlers()),
    ).resolves.toBeDefined();
    expect(vi.mocked(drawComposite).mock.calls[0][1].logo).toBeNull();
  });

  it("does not load a logo when there is none", async () => {
    wireSources(createSources());
    await startVideoRecording(settings(), handlers());
    expect(loadLogoImage).not.toHaveBeenCalled();
  });

  it("burns the elapsed time into the frames when the timer is on", async () => {
    vi.useFakeTimers();
    wireSources(createSources());
    const active = await record(settings({ timer: true }), handlers());
    expect(vi.mocked(drawComposite).mock.calls[0][1].timer?.text).toBe("0:00");
    vi.advanceTimersByTime(65_000);
    tick?.();
    const last = frames().at(-1);
    expect(last?.timer?.text).toBe("1:05");
    active.cancel();
    vi.useRealTimers();
  });

  it("hands out a small preview canvas with the same shape as the recording", async () => {
    wireSources(createSources());
    const active = await record(settings(), handlers());
    expect(active.previewCanvas.width).toBe(480);
    expect(active.previewCanvas.height).toBe(270);
  });

  it("keeps the preview small for a portrait recording", async () => {
    wireSources(createSources());
    const active = await record(settings({ aspect: "portrait" }), handlers());
    expect(active.previewCanvas.width).toBe(480);
    expect(active.previewCanvas.height).toBe(853);
  });

  it("draws the preview now and then without the screen", async () => {
    wireSources(createSources());
    await record(settings({ timer: true }), handlers());
    expect(previewFrames()).toHaveLength(0);
    tick?.();
    tick?.();
    expect(previewFrames()).toHaveLength(1);
    expect(frames()).toHaveLength(3);
    const preview = previewFrames()[0];
    expect(preview.screen).toBeNull();
    expect(preview.camera).not.toBeNull();
    expect(preview.timer).not.toBeNull();
    expect(preview).toMatchObject({ canvasWidth: 480, canvasHeight: 270 });
  });

  it("shows the camera itself in the preview of a camera only recording", async () => {
    wireSources(createSources());
    await record(settings({ source: "camera" }), handlers());
    tick?.();
    tick?.();
    const preview = previewFrames()[0];
    expect(preview.screen).not.toBeNull();
    expect(preview.fillCanvas).toBe(true);
  });

  it("follows live changes in the preview", async () => {
    wireSources(createSources());
    const active = await record(settings({ timer: true }), handlers());
    active.update({ cameraPlacement: { x: 1, y: 1 }, timerStyle: "outline" });
    tick?.();
    tick?.();
    const preview = previewFrames()[0];
    expect(preview.cameraPlacement).toEqual({ x: 1, y: 1 });
    expect(preview.timer?.style).toBe("outline");
  });

  it("moves the camera and logo and restyles the timer while recording", async () => {
    wireSources(createSources());
    const active = await record(
      settings({ timer: true, timerStyle: "pill", logo: "data:image/png;base64,AAAA" }),
      handlers(),
    );
    active.update({ cameraPlacement: { x: 1, y: 0 } });
    active.update({ logoPlacement: { x: 0, y: 1 }, timerStyle: "red" });
    tick?.();
    const last = frames().at(-1);
    expect(last?.cameraPlacement).toEqual({ x: 1, y: 0 });
    expect(last?.logo?.placement).toEqual({ x: 0, y: 1 });
    expect(last?.timer?.style).toBe("red");
  });

  it("keeps earlier live changes when another one is made", async () => {
    wireSources(createSources());
    const active = await record(settings({ timer: true }), handlers());
    active.update({ cameraPlacement: { x: 1, y: 1 } });
    active.update({ timerStyle: "outline" });
    tick?.();
    const last = frames().at(-1);
    expect(last?.cameraPlacement).toEqual({ x: 1, y: 1 });
    expect(last?.timer?.style).toBe("outline");
  });

  it("starts from the chosen settings until something is changed", async () => {
    wireSources(createSources());
    await record(settings({ cameraPlacement: { x: 0.3, y: 0.7 } }), handlers());
    tick?.();
    const last = frames().at(-1);
    expect(last?.cameraPlacement).toEqual({ x: 0.3, y: 0.7 });
  });

  it("passes the chosen timer look to every frame", async () => {
    wireSources(createSources());
    await startVideoRecording(
      settings({ timer: true, timerStyle: "red", timerSize: "large", timerOpacity: "50" }),
      handlers(),
    );
    expect(vi.mocked(drawComposite).mock.calls[0][1].timer).toMatchObject({
      style: "red",
      size: "large",
      opacity: "50",
    });
  });

  it("leaves the timer out when it is off", async () => {
    wireSources(createSources());
    await startVideoRecording(settings(), handlers());
    expect(vi.mocked(drawComposite).mock.calls[0][1].timer).toBeNull();
  });

  it("puts the logo and timer on a camera only recording", async () => {
    const sources = createSources();
    wireSources(sources);
    await startVideoRecording(
      settings({ source: "camera", timer: true }),
      handlers(),
    );
    expect(startFrameTicker).toHaveBeenCalled();
    expect(openScreen).not.toHaveBeenCalled();
    expect(FakeMediaRecorder.instances[0].stream.tracks[0]).toBe(compositeTrack);
    const input = vi.mocked(drawComposite).mock.calls[0][1];
    expect(input.camera).toBeNull();
    expect(input.screen?.element).toBeDefined();
  });

  it("starts recording only after the countdown finishes", async () => {
    wireSources(createSources());
    let finish: (proceed: boolean) => void = () => {};
    const pending = startVideoRecording(settings(), {
      onInterrupted: vi.fn(),
      beforeStart: () => new Promise<boolean>((resolve) => (finish = resolve)),
    });
    await vi.waitFor(() => expect(FakeMediaRecorder.instances).toHaveLength(1));
    expect(FakeMediaRecorder.instances[0].state).toBe("inactive");
    finish(true);
    const active = await pending;
    expect(active).not.toBeNull();
    expect(FakeMediaRecorder.instances[0].state).toBe("recording");
  });

  it("records straight away without a countdown handler", async () => {
    wireSources(createSources());
    const active = await record(settings(), handlers());
    expect(active).not.toBeNull();
    expect(FakeMediaRecorder.instances[0].state).toBe("recording");
  });

  it("gives up and releases every source when the countdown is cancelled", async () => {
    const sources = createSources();
    wireSources(sources);
    const result = await startVideoRecording(settings(), {
      onInterrupted: vi.fn(),
      beforeStart: async () => false,
    });
    expect(result).toBeNull();
    expect(FakeMediaRecorder.instances[0].state).toBe("inactive");
    expect(stopTicker).toHaveBeenCalled();
    sources.microphone.tracks.forEach((track) => expect(track.stop).toHaveBeenCalled());
  });

  it("records the camera only with the microphone", async () => {
    const sources = createSources();
    wireSources(sources);
    await startVideoRecording(settings({ source: "camera" }), handlers());
    expect(openScreen).not.toHaveBeenCalled();
    expect(openCamera).toHaveBeenCalledWith(true, false);
    expect(FakeMediaRecorder.instances[0].stream.tracks).toEqual([
      compositeTrack,
      sources.microphone.tracks[0],
    ]);
  });

  it("mirrors the camera when it is the whole picture, like the preview", async () => {
    wireSources(createSources());
    await startVideoRecording(settings({ source: "camera" }), handlers());
    const input = vi.mocked(drawComposite).mock.calls[0][1];
    expect(input).toMatchObject({ fillCanvas: true, mirrorScreen: true });
  });

  it("does not mirror a shared screen", async () => {
    wireSources(createSources());
    await startVideoRecording(settings(), handlers());
    expect(vi.mocked(drawComposite).mock.calls[0][1].mirrorScreen).toBe(false);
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
    const active = await record(
      settings({ camera: false, systemAudio: true }),
      handlers(),
    );
    expect(mixAudioTracks).toHaveBeenCalledWith([
      sources.microphone.tracks[0],
      sources.screen.tracks[1],
    ]);
    expect(FakeMediaRecorder.instances[0].stream.tracks).toEqual([compositeTrack, mixedTrack]);
    await active.stop();
    expect(closeMix).toHaveBeenCalled();
  });

  it("uses the microphone alone when mixing is unavailable", async () => {
    const sources = createSources(true);
    wireSources(sources);
    vi.mocked(mixAudioTracks).mockReturnValue(null);
    await startVideoRecording(settings({ camera: false, systemAudio: true }), handlers());
    expect(FakeMediaRecorder.instances[0].stream.tracks).toEqual([
      compositeTrack,
      sources.microphone.tracks[0],
    ]);
  });

  it("falls back to the recorder default when no type is supported", async () => {
    FakeMediaRecorder.supported = [];
    wireSources(createSources());
    await startVideoRecording(settings({ camera: false }), handlers());
    expect(FakeMediaRecorder.instances[0].options).toEqual({
      videoBitsPerSecond: 6_000_000,
    });
  });

  it("stops, releases every stream and returns the recording", async () => {
    vi.useFakeTimers();
    const sources = createSources();
    wireSources(sources);
    const active = await record(settings(), handlers());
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

  it("stops drawing frames before the recorder stops", async () => {
    wireSources(createSources());
    const active = await record(settings(), handlers());
    const recorder = FakeMediaRecorder.instances[0];
    const order: string[] = [];
    stopTicker.mockImplementation(() => order.push("ticker"));
    const originalStop = recorder.stop.bind(recorder);
    recorder.stop = () => {
      order.push("recorder");
      originalStop();
    };
    await active.stop();
    expect(order.slice(0, 2)).toEqual(["ticker", "recorder"]);
  });

  it("saves what was recorded when the recorder never reports it stopped", async () => {
    vi.useFakeTimers();
    wireSources(createSources());
    const active = await record(settings(), handlers());
    const recorder = FakeMediaRecorder.instances[0];
    recorder.stop = () => {
      recorder.state = "inactive";
      FakeMediaRecorder.emitChunks.forEach((data) => recorder.ondataavailable?.({ data }));
    };
    const stopped = active.stop();
    await vi.advanceTimersByTimeAsync(4000);
    const result = await stopped;
    expect(new Uint8Array(result.data)).toEqual(new Uint8Array([1, 2, 3]));
  });

  it("finishes only once when the recorder stops after the timeout", async () => {
    vi.useFakeTimers();
    const sources = createSources();
    wireSources(sources);
    const active = await record(settings(), handlers());
    const recorder = FakeMediaRecorder.instances[0];
    recorder.stop = () => {
      recorder.state = "inactive";
    };
    const stopped = active.stop();
    await vi.advanceTimersByTimeAsync(4000);
    await stopped;
    const calls = sources.screen.tracks[0].stop.mock.calls.length;
    recorder.onstop?.();
    expect(sources.screen.tracks[0].stop.mock.calls.length).toBe(calls);
  });

  it("uses the fallback type when the recorder reports none", async () => {
    FakeMediaRecorder.supported = [];
    wireSources(createSources());
    const active = await record(settings({ camera: false }), handlers());
    expect((await active.stop()).mimeType).toBe("video/webm");
  });

  it("rejects stopping a recorder that already stopped", async () => {
    const sources = createSources();
    wireSources(sources);
    const active = await record(settings({ camera: false }), handlers());
    FakeMediaRecorder.instances[0].state = "inactive";
    await expect(active.stop()).rejects.toMatchObject({ code: "unavailable" });
    sources.screen.tracks.forEach((track) => expect(track.stop).toHaveBeenCalled());
  });

  it("rejects when the recorder reports an error", async () => {
    const sources = createSources();
    wireSources(sources);
    const active = await record(settings({ camera: false }), handlers());
    const recorder = FakeMediaRecorder.instances[0];
    recorder.stop = () => recorder.onerror?.();
    await expect(active.stop()).rejects.toMatchObject({ code: "unavailable" });
    sources.microphone.tracks.forEach((track) => expect(track.stop).toHaveBeenCalled());
  });

  it("cancels without producing a recording", async () => {
    const sources = createSources();
    wireSources(sources);
    const active = await record(settings(), handlers());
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
    const active = await record(settings(), { onInterrupted });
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
    sources.camera = new FakeMediaStream([]);
    wireSources(sources);
    await expect(
      startVideoRecording(settings({ source: "camera" }), handlers()),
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
