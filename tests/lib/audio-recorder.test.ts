import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  RecorderError,
  isRecordingSupported,
  pickMimeType,
  startRecording,
} from "../../lib/audio-recorder";

type FakeStream = { getTracks: () => { stop: () => void }[] };

class FakeMediaRecorder {
  static supported: string[] = [];
  static instances: FakeMediaRecorder[] = [];
  static emitChunks: Blob[] = [new Blob([new Uint8Array([1, 2])])];

  static isTypeSupported(type: string) {
    return FakeMediaRecorder.supported.includes(type);
  }

  state = "inactive";
  mimeType: string;
  options: { mimeType?: string } | undefined;
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: (() => void) | null = null;

  constructor(_stream: FakeStream, options?: { mimeType?: string }) {
    this.options = options;
    this.mimeType = options?.mimeType ?? "";
    FakeMediaRecorder.instances.push(this);
  }

  start() {
    this.state = "recording";
  }

  stop() {
    this.state = "inactive";
    FakeMediaRecorder.emitChunks.forEach((data) => this.ondataavailable?.({ data }));
    this.onstop?.();
  }
}

class FakeAudioContext {
  static instances: FakeAudioContext[] = [];
  static samples: number[] = [128];
  static throwOnCreate = false;
  static reads = 0;

  closed = false;
  resumed = false;
  source = { connect: vi.fn(), disconnect: vi.fn() };
  analyser = {
    fftSize: 0,
    getByteTimeDomainData: (target: Uint8Array) => {
      const value =
        FakeAudioContext.samples[FakeAudioContext.reads % FakeAudioContext.samples.length];
      FakeAudioContext.reads += 1;
      target.fill(value);
    },
  };

  constructor() {
    if (FakeAudioContext.throwOnCreate) {
      throw new Error("no audio");
    }
    FakeAudioContext.instances.push(this);
  }

  createMediaStreamSource() {
    return this.source;
  }

  createAnalyser() {
    return this.analyser;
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

function createStream() {
  const track = { stop: vi.fn() };
  const stream: FakeStream = { getTracks: () => [track] };
  return { stream, track };
}

function setMediaDevices(getUserMedia: (() => Promise<FakeStream>) | undefined) {
  Object.defineProperty(navigator, "mediaDevices", {
    value: getUserMedia ? { getUserMedia } : undefined,
    configurable: true,
  });
}

describe("audio recorder", () => {
  beforeEach(() => {
    FakeMediaRecorder.supported = ["audio/webm;codecs=opus", "audio/webm"];
    FakeMediaRecorder.instances = [];
    FakeMediaRecorder.emitChunks = [new Blob([new Uint8Array([1, 2])])];
    vi.stubGlobal("MediaRecorder", FakeMediaRecorder);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    setMediaDevices(undefined);
    vi.useRealTimers();
  });

  it("is supported when both the microphone and recorder exist", () => {
    setMediaDevices(async () => createStream().stream);
    expect(isRecordingSupported()).toBe(true);
  });

  it("is not supported without a microphone api", () => {
    setMediaDevices(undefined);
    expect(isRecordingSupported()).toBe(false);
  });

  it("is not supported without a media recorder", () => {
    setMediaDevices(async () => createStream().stream);
    vi.stubGlobal("MediaRecorder", undefined);
    expect(isRecordingSupported()).toBe(false);
  });

  it("picks the most preferred supported type", () => {
    expect(pickMimeType()).toBe("audio/webm;codecs=opus");
    FakeMediaRecorder.supported = ["audio/mp4"];
    expect(pickMimeType()).toBe("audio/mp4");
  });

  it("returns nothing when no type is supported", () => {
    FakeMediaRecorder.supported = [];
    expect(pickMimeType()).toBeUndefined();
  });

  it("returns nothing when the support check is missing", () => {
    vi.stubGlobal("MediaRecorder", class {});
    expect(pickMimeType()).toBeUndefined();
  });

  it("refuses to start when recording is unsupported", async () => {
    setMediaDevices(undefined);
    await expect(startRecording()).rejects.toMatchObject({ code: "unsupported" });
  });

  it("reports a denied microphone", async () => {
    setMediaDevices(() =>
      Promise.reject(Object.assign(new Error("no"), { name: "NotAllowedError" })),
    );
    const failure = await startRecording().catch((error) => error);
    expect(failure).toBeInstanceOf(RecorderError);
    expect(failure.code).toBe("denied");
  });

  it("reports any other microphone failure as unavailable", async () => {
    setMediaDevices(() =>
      Promise.reject(Object.assign(new Error("no"), { name: "NotFoundError" })),
    );
    await expect(startRecording()).rejects.toMatchObject({ code: "unavailable" });
  });

  it("treats a non error rejection as unavailable", async () => {
    setMediaDevices(() => Promise.reject("boom"));
    await expect(startRecording()).rejects.toMatchObject({ code: "unavailable" });
  });

  it("releases the microphone when the recorder cannot be created", async () => {
    const { stream, track } = createStream();
    setMediaDevices(async () => stream);
    vi.stubGlobal(
      "MediaRecorder",
      class {
        static isTypeSupported() {
          return true;
        }
        constructor() {
          throw new Error("bad");
        }
      },
    );
    await expect(startRecording()).rejects.toMatchObject({ code: "unavailable" });
    expect(track.stop).toHaveBeenCalled();
  });

  it("records with the preferred type and returns the audio", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(10_000);
    const { stream, track } = createStream();
    setMediaDevices(async () => stream);
    const active = await startRecording();
    expect(FakeMediaRecorder.instances[0].options).toEqual({
      mimeType: "audio/webm;codecs=opus",
    });
    expect(FakeMediaRecorder.instances[0].state).toBe("recording");
    vi.setSystemTime(12_500);
    const result = await active.stop();
    expect(result.mimeType).toBe("audio/webm;codecs=opus");
    expect(result.durationMs).toBe(2500);
    expect(Array.from(new Uint8Array(result.data))).toEqual([1, 2]);
    expect(track.stop).toHaveBeenCalledTimes(1);
  });

  it("starts without a type when none is supported", async () => {
    FakeMediaRecorder.supported = [];
    setMediaDevices(async () => createStream().stream);
    const active = await startRecording();
    expect(FakeMediaRecorder.instances[0].options).toBeUndefined();
    const result = await active.stop();
    expect(result.mimeType).toBe("audio/webm");
  });

  it("joins every chunk and ignores empty ones", async () => {
    FakeMediaRecorder.emitChunks = [
      new Blob([new Uint8Array([1, 2])]),
      new Blob([]),
      new Blob([new Uint8Array([3])]),
    ];
    setMediaDevices(async () => createStream().stream);
    const active = await startRecording();
    const result = await active.stop();
    expect(Array.from(new Uint8Array(result.data))).toEqual([1, 2, 3]);
  });

  it("rejects when the recorder already stopped", async () => {
    const { stream, track } = createStream();
    setMediaDevices(async () => stream);
    const active = await startRecording();
    FakeMediaRecorder.instances[0].state = "inactive";
    await expect(active.stop()).rejects.toMatchObject({ code: "unavailable" });
    expect(track.stop).toHaveBeenCalled();
  });

  it("rejects when the recorder reports an error", async () => {
    const { stream, track } = createStream();
    setMediaDevices(async () => stream);
    const active = await startRecording();
    const recorder = FakeMediaRecorder.instances[0];
    recorder.stop = () => recorder.onerror?.();
    await expect(active.stop()).rejects.toMatchObject({ code: "unavailable" });
    expect(track.stop).toHaveBeenCalled();
  });

  it("cancels without producing a result and releases the microphone", async () => {
    const { stream, track } = createStream();
    setMediaDevices(async () => stream);
    const active = await startRecording();
    const recorder = FakeMediaRecorder.instances[0];
    const stopHandler = vi.fn();
    recorder.onstop = stopHandler;
    active.cancel();
    expect(recorder.state).toBe("inactive");
    expect(stopHandler).not.toHaveBeenCalled();
    expect(track.stop).toHaveBeenCalledTimes(1);
  });

  describe("level metering", () => {
    beforeEach(() => {
      FakeAudioContext.instances = [];
      FakeAudioContext.samples = [128, 192];
      FakeAudioContext.throwOnCreate = false;
      FakeAudioContext.reads = 0;
      vi.stubGlobal("AudioContext", FakeAudioContext);
      vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
      setMediaDevices(async () => createStream().stream);
    });

    it("listens to the microphone without playing it back", async () => {
      await startRecording();
      const context = FakeAudioContext.instances[0];
      expect(context.source.connect).toHaveBeenCalledWith(context.analyser);
      expect(context.analyser.fftSize).toBe(512);
      expect(context.resumed).toBe(true);
    });

    it("samples the input level regularly", async () => {
      const active = await startRecording();
      expect(active.getLevels()).toEqual([]);
      vi.advanceTimersByTime(800);
      const levels = active.getLevels();
      expect(levels).toHaveLength(10);
      expect(levels[0]).toBe(0);
      expect(levels[1]).toBeCloseTo(0.5);
    });

    it("returns a copy of the levels", async () => {
      const active = await startRecording();
      vi.advanceTimersByTime(240);
      active.getLevels().push(9);
      expect(active.getLevels()).toHaveLength(3);
    });

    it("stops sampling and closes the audio context when the recording stops", async () => {
      const active = await startRecording();
      vi.advanceTimersByTime(400);
      await active.stop();
      const context = FakeAudioContext.instances[0];
      expect(context.closed).toBe(true);
      expect(context.source.disconnect).toHaveBeenCalled();
      const count = active.getLevels().length;
      vi.advanceTimersByTime(800);
      expect(active.getLevels()).toHaveLength(count);
    });

    it("stops sampling and closes the audio context when cancelled", async () => {
      const active = await startRecording();
      vi.advanceTimersByTime(400);
      active.cancel();
      expect(FakeAudioContext.instances[0].closed).toBe(true);
      const count = active.getLevels().length;
      vi.advanceTimersByTime(800);
      expect(active.getLevels()).toHaveLength(count);
    });

    it("stops sampling when the recorder fails", async () => {
      const active = await startRecording();
      FakeMediaRecorder.instances[0].state = "inactive";
      await expect(active.stop()).rejects.toMatchObject({ code: "unavailable" });
      expect(FakeAudioContext.instances[0].closed).toBe(true);
    });

    it("falls back to the prefixed audio context", async () => {
      vi.stubGlobal("AudioContext", undefined);
      vi.stubGlobal("webkitAudioContext", FakeAudioContext);
      const active = await startRecording();
      vi.advanceTimersByTime(160);
      expect(active.getLevels()).toHaveLength(2);
    });

    it("still records when the level meter cannot be created", async () => {
      FakeAudioContext.throwOnCreate = true;
      const active = await startRecording();
      vi.advanceTimersByTime(800);
      expect(active.getLevels()).toEqual([]);
      const result = await active.stop();
      expect(result.data.byteLength).toBeGreaterThan(0);
    });

    it("still records without any audio context support", async () => {
      vi.stubGlobal("AudioContext", undefined);
      const active = await startRecording();
      vi.advanceTimersByTime(800);
      expect(active.getLevels()).toEqual([]);
      const result = await active.stop();
      expect(result.data.byteLength).toBeGreaterThan(0);
    });

  });

  it("can cancel a recorder that already stopped", async () => {
    const { stream, track } = createStream();
    setMediaDevices(async () => stream);
    const active = await startRecording();
    FakeMediaRecorder.instances[0].state = "inactive";
    expect(() => active.cancel()).not.toThrow();
    expect(track.stop).toHaveBeenCalled();
  });
});
