import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startFrameTicker } from "../../lib/frame-ticker";

class FakeWorker {
  static instances: FakeWorker[] = [];
  static throwOnCreate = false;

  onmessage: (() => void) | null = null;
  onerror: (() => void) | null = null;
  messages: number[] = [];
  terminated = false;

  constructor(readonly url: string) {
    if (FakeWorker.throwOnCreate) {
      throw new Error("blocked");
    }
    FakeWorker.instances.push(this);
  }

  postMessage(value: number) {
    this.messages.push(value);
  }

  terminate() {
    this.terminated = true;
  }
}

describe("frame ticker", () => {
  const originalCreate = URL.createObjectURL;
  const originalRevoke = URL.revokeObjectURL;
  let revoke: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    FakeWorker.instances = [];
    FakeWorker.throwOnCreate = false;
    revoke = vi.fn();
    URL.createObjectURL = vi.fn(() => "blob:worker");
    URL.revokeObjectURL = revoke as unknown as typeof URL.revokeObjectURL;
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    URL.createObjectURL = originalCreate;
    URL.revokeObjectURL = originalRevoke;
  });

  it("ticks from a worker and releases it on stop", () => {
    vi.stubGlobal("Worker", FakeWorker);
    const onTick = vi.fn();
    const stop = startFrameTicker(onTick, 33);
    const worker = FakeWorker.instances[0];
    expect(worker.messages).toEqual([33]);
    worker.onmessage?.();
    worker.onmessage?.();
    expect(onTick).toHaveBeenCalledTimes(2);
    stop();
    expect(worker.terminated).toBe(true);
    expect(revoke).toHaveBeenCalledWith("blob:worker");
  });

  it("falls back to an interval without worker support", () => {
    vi.stubGlobal("Worker", undefined);
    const onTick = vi.fn();
    const stop = startFrameTicker(onTick, 50);
    vi.advanceTimersByTime(150);
    expect(onTick).toHaveBeenCalledTimes(3);
    stop();
    vi.advanceTimersByTime(150);
    expect(onTick).toHaveBeenCalledTimes(3);
  });

  it("falls back to an interval when the worker cannot be created", () => {
    FakeWorker.throwOnCreate = true;
    vi.stubGlobal("Worker", FakeWorker);
    const onTick = vi.fn();
    const stop = startFrameTicker(onTick, 50);
    vi.advanceTimersByTime(100);
    expect(onTick).toHaveBeenCalledTimes(2);
    expect(revoke).toHaveBeenCalledWith("blob:worker");
    stop();
  });

  it("switches to an interval when the worker fails later", () => {
    vi.stubGlobal("Worker", FakeWorker);
    const onTick = vi.fn();
    const stop = startFrameTicker(onTick, 40);
    const worker = FakeWorker.instances[0];
    worker.onerror?.();
    expect(worker.terminated).toBe(true);
    vi.advanceTimersByTime(80);
    expect(onTick).toHaveBeenCalledTimes(2);
    stop();
    vi.advanceTimersByTime(80);
    expect(onTick).toHaveBeenCalledTimes(2);
  });

  it("stops quietly when called twice", () => {
    vi.stubGlobal("Worker", FakeWorker);
    const stop = startFrameTicker(vi.fn(), 33);
    stop();
    expect(() => stop()).not.toThrow();
  });
});
