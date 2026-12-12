import { vi } from "vitest";

export class FakeAudio {
  static instances: FakeAudio[] = [];
  static rejectPlay = false;

  src = "";
  paused = true;
  currentTime = 0;
  onplay: (() => void) | null = null;
  onpause: (() => void) | null = null;
  ontimeupdate: (() => void) | null = null;
  onended: (() => void) | null = null;

  constructor() {
    FakeAudio.instances.push(this);
  }

  play() {
    if (FakeAudio.rejectPlay) {
      return Promise.reject(new Error("blocked"));
    }
    this.paused = false;
    this.onplay?.();
    return Promise.resolve();
  }

  pause() {
    if (this.paused) {
      return;
    }
    this.paused = true;
    this.onpause?.();
  }

  removeAttribute(name: string) {
    if (name === "src") {
      this.src = "";
    }
  }

  emitTime(seconds: number) {
    this.currentTime = seconds;
    this.ontimeupdate?.();
  }

  end() {
    this.paused = true;
    this.onended?.();
  }
}

export function installFakeAudio() {
  FakeAudio.instances = [];
  FakeAudio.rejectPlay = false;
  vi.stubGlobal("Audio", FakeAudio);
  const originalCreate = URL.createObjectURL;
  const originalRevoke = URL.revokeObjectURL;
  let counter = 0;
  const createObjectURL = vi.fn<(obj: Blob | MediaSource) => string>(
    () => `blob:audio-${(counter += 1)}`,
  );
  const revokeObjectURL = vi.fn<(url: string) => void>();
  URL.createObjectURL = createObjectURL;
  URL.revokeObjectURL = revokeObjectURL;
  return {
    createObjectURL,
    revokeObjectURL,
    restore() {
      vi.unstubAllGlobals();
      URL.createObjectURL = originalCreate;
      URL.revokeObjectURL = originalRevoke;
    },
  };
}
