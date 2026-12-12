import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isScreenCaptureSupported,
  isUserMediaSupported,
  mixAudioTracks,
  openCamera,
  openMicrophone,
  openScreen,
  stopStream,
} from "../../lib/media-capture";

type MediaDevicesStub = {
  getDisplayMedia?: (constraints: unknown) => Promise<unknown>;
  getUserMedia?: (constraints: unknown) => Promise<unknown>;
};

function setMediaDevices(value: MediaDevicesStub | undefined) {
  Object.defineProperty(navigator, "mediaDevices", {
    value,
    configurable: true,
  });
}

function failure(name: string) {
  const error = new Error(name);
  error.name = name;
  return error;
}

class FakeMediaStream {
  constructor(readonly tracks: unknown[] = []) {}

  getAudioTracks() {
    return this.tracks;
  }
}

class FakeAudioContext {
  static instances: FakeAudioContext[] = [];
  static emptyDestination = false;
  static throwOnCreate = false;

  closed = false;
  resumed = false;
  sources: { connect: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn> }[] = [];
  mixedTrack = { id: "mixed" };

  constructor() {
    if (FakeAudioContext.throwOnCreate) {
      throw new Error("no audio");
    }
    FakeAudioContext.instances.push(this);
  }

  createMediaStreamDestination() {
    return {
      stream: {
        getAudioTracks: () => (FakeAudioContext.emptyDestination ? [] : [this.mixedTrack]),
      },
    };
  }

  createMediaStreamSource() {
    const source = { connect: vi.fn(), disconnect: vi.fn() };
    this.sources.push(source);
    return source;
  }

  resume() {
    this.resumed = true;
    return Promise.resolve();
  }

  close() {
    this.closed = true;
    return Promise.resolve();
  }
}

describe("media capture", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    setMediaDevices(undefined);
    FakeAudioContext.instances = [];
    FakeAudioContext.emptyDestination = false;
    FakeAudioContext.throwOnCreate = false;
  });

  it("detects screen capture and user media support", () => {
    setMediaDevices(undefined);
    expect(isScreenCaptureSupported()).toBe(false);
    expect(isUserMediaSupported()).toBe(false);
    setMediaDevices({ getUserMedia: async () => ({}) });
    expect(isScreenCaptureSupported()).toBe(false);
    expect(isUserMediaSupported()).toBe(true);
    setMediaDevices({ getDisplayMedia: async () => ({}) });
    expect(isScreenCaptureSupported()).toBe(true);
  });

  it("stops every track of a stream", () => {
    const first = { stop: vi.fn() };
    const second = { stop: vi.fn() };
    stopStream({ getTracks: () => [first, second] } as unknown as MediaStream);
    expect(first.stop).toHaveBeenCalled();
    expect(second.stop).toHaveBeenCalled();
    expect(() => stopStream(null)).not.toThrow();
  });

  it("opens the screen with or without system audio", async () => {
    const getDisplayMedia = vi.fn(async () => "screen");
    setMediaDevices({ getDisplayMedia });
    await expect(openScreen(true)).resolves.toBe("screen");
    expect(getDisplayMedia).toHaveBeenCalledWith({
      video: {
        frameRate: { ideal: 30 },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
      },
      audio: true,
    });
    await openScreen(false);
    expect(getDisplayMedia).toHaveBeenLastCalledWith(
      expect.objectContaining({ audio: false }),
    );
  });

  it("opens the camera facing the user", async () => {
    const getUserMedia = vi.fn(async () => "camera");
    setMediaDevices({ getUserMedia });
    await expect(openCamera()).resolves.toBe("camera");
    expect(getUserMedia).toHaveBeenCalledWith({
      video: {
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 30 },
        facingMode: "user",
      },
    });
  });

  it("asks for a portrait camera when the video is portrait", async () => {
    const getUserMedia = vi.fn(async () => "camera");
    setMediaDevices({ getUserMedia });
    await openCamera(true, true);
    expect(getUserMedia).toHaveBeenCalledWith({
      video: {
        width: { ideal: 1080 },
        height: { ideal: 1920 },
        frameRate: { ideal: 30 },
        facingMode: "user",
      },
    });
  });

  it("keeps the small camera landscape even for a portrait video", async () => {
    const getUserMedia = vi.fn(async () => "camera");
    setMediaDevices({ getUserMedia });
    await openCamera(false, true);
    expect(getUserMedia).toHaveBeenCalledWith({
      video: {
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 30 },
        facingMode: "user",
      },
    });
  });

  it("asks for a full HD camera when the camera is the whole video", async () => {
    const getUserMedia = vi.fn(async () => "camera");
    setMediaDevices({ getUserMedia });
    await openCamera(true);
    expect(getUserMedia).toHaveBeenCalledWith({
      video: {
        width: { ideal: 1920 },
        height: { ideal: 1080 },
        frameRate: { ideal: 30 },
        facingMode: "user",
      },
    });
  });

  it("opens the microphone with voice processing", async () => {
    const getUserMedia = vi.fn(async () => "microphone");
    setMediaDevices({ getUserMedia });
    await expect(openMicrophone()).resolves.toBe("microphone");
    expect(getUserMedia).toHaveBeenCalledWith({
      audio: { echoCancellation: true, noiseSuppression: true },
    });
  });

  it.each([
    ["NotAllowedError", "denied"],
    ["SecurityError", "denied"],
    ["PermissionDeniedError", "denied"],
    ["NotFoundError", "unavailable"],
  ])("maps %s to %s", async (name, code) => {
    setMediaDevices({
      getDisplayMedia: async () => Promise.reject(failure(name)),
      getUserMedia: async () => Promise.reject(failure(name)),
    });
    await expect(openScreen(false)).rejects.toMatchObject({ code });
    await expect(openCamera()).rejects.toMatchObject({ code });
    await expect(openMicrophone()).rejects.toMatchObject({ code });
  });

  it("treats non error rejections as unavailable", async () => {
    setMediaDevices({ getUserMedia: async () => Promise.reject("nope") });
    await expect(openCamera()).rejects.toMatchObject({ code: "unavailable" });
  });

  it("mixes several tracks into one", () => {
    vi.stubGlobal("AudioContext", FakeAudioContext);
    vi.stubGlobal("MediaStream", FakeMediaStream);
    const mix = mixAudioTracks([
      { id: "a" } as unknown as MediaStreamTrack,
      { id: "b" } as unknown as MediaStreamTrack,
    ]);
    const context = FakeAudioContext.instances[0];
    expect(mix?.track).toBe(context.mixedTrack);
    expect(context.sources).toHaveLength(2);
    context.sources.forEach((source) => expect(source.connect).toHaveBeenCalled());
    expect(context.resumed).toBe(true);
    mix?.close();
    expect(context.closed).toBe(true);
    context.sources.forEach((source) => expect(source.disconnect).toHaveBeenCalled());
  });

  it("returns nothing to mix without tracks", () => {
    vi.stubGlobal("AudioContext", FakeAudioContext);
    expect(mixAudioTracks([])).toBeNull();
  });

  it("returns nothing when audio contexts are missing", () => {
    vi.stubGlobal("AudioContext", undefined);
    expect(
      mixAudioTracks([{ id: "a" } as unknown as MediaStreamTrack]),
    ).toBeNull();
  });

  it("returns nothing when the audio context fails", () => {
    vi.stubGlobal("AudioContext", FakeAudioContext);
    vi.stubGlobal("MediaStream", FakeMediaStream);
    FakeAudioContext.throwOnCreate = true;
    expect(
      mixAudioTracks([{ id: "a" } as unknown as MediaStreamTrack]),
    ).toBeNull();
  });

  it("closes the context when the destination has no track", () => {
    vi.stubGlobal("AudioContext", FakeAudioContext);
    vi.stubGlobal("MediaStream", FakeMediaStream);
    FakeAudioContext.emptyDestination = true;
    expect(
      mixAudioTracks([{ id: "a" } as unknown as MediaStreamTrack]),
    ).toBeNull();
    expect(FakeAudioContext.instances[0].closed).toBe(true);
  });
});
