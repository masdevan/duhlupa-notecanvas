import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useAudioPlayer } from "../../../components/record/use-audio-player";
import { clearAllData, saveRecordingAudio } from "../../../lib/storage";
import type { Recording } from "../../../lib/types";
import { FakeAudio, installFakeAudio } from "./helpers";

type Fake = ReturnType<typeof installFakeAudio>;

function recording(id: number): Recording {
  return {
    id,
    folderId: 1,
    name: `R${id}`,
    createdAt: id,
    durationMs: 4000,
    mimeType: "audio/webm",
    size: 3,
  };
}

async function storeAudio(id: number) {
  await saveRecordingAudio({
    id,
    mimeType: "audio/webm",
    data: new Uint8Array([1, 2, 3]).buffer,
  });
}

describe("useAudioPlayer", () => {
  let fake: Fake;

  beforeEach(async () => {
    await clearAllData();
    fake = installFakeAudio();
  });

  afterEach(() => {
    fake.restore();
  });

  it("starts idle", () => {
    const { result } = renderHook(() => useAudioPlayer());
    expect(result.current).toMatchObject({
      activeId: null,
      playing: false,
      currentMs: 0,
      failedId: null,
    });
    expect(FakeAudio.instances).toHaveLength(0);
  });

  it("plays a recording from the stored audio", async () => {
    await storeAudio(1);
    const { result } = renderHook(() => useAudioPlayer());
    await act(async () => {
      await result.current.toggle(recording(1));
    });
    expect(result.current.activeId).toBe(1);
    expect(result.current.playing).toBe(true);
    expect(fake.createObjectURL).toHaveBeenCalledTimes(1);
    const blob = fake.createObjectURL.mock.calls[0][0] as unknown as Blob;
    expect(blob.type).toBe("audio/webm");
    expect(blob.size).toBe(3);
    expect(FakeAudio.instances[0].src).toBe("blob:audio-1");
  });

  it("pauses and resumes the same recording", async () => {
    await storeAudio(1);
    const { result } = renderHook(() => useAudioPlayer());
    await act(async () => {
      await result.current.toggle(recording(1));
    });
    await act(async () => {
      await result.current.toggle(recording(1));
    });
    expect(result.current.playing).toBe(false);
    expect(result.current.activeId).toBe(1);
    await act(async () => {
      await result.current.toggle(recording(1));
    });
    expect(result.current.playing).toBe(true);
    expect(fake.createObjectURL).toHaveBeenCalledTimes(1);
  });

  it("reuses a single audio element", async () => {
    await storeAudio(1);
    await storeAudio(2);
    const { result } = renderHook(() => useAudioPlayer());
    await act(async () => {
      await result.current.toggle(recording(1));
    });
    await act(async () => {
      await result.current.toggle(recording(2));
    });
    expect(FakeAudio.instances).toHaveLength(1);
  });

  it("releases the previous recording when another one starts", async () => {
    await storeAudio(1);
    await storeAudio(2);
    const { result } = renderHook(() => useAudioPlayer());
    await act(async () => {
      await result.current.toggle(recording(1));
    });
    await act(async () => {
      await result.current.toggle(recording(2));
    });
    expect(fake.revokeObjectURL).toHaveBeenCalledWith("blob:audio-1");
    expect(result.current.activeId).toBe(2);
    expect(result.current.playing).toBe(true);
    expect(FakeAudio.instances[0].src).toBe("blob:audio-2");
  });

  it("reports a recording whose audio is missing", async () => {
    const { result } = renderHook(() => useAudioPlayer());
    await act(async () => {
      await result.current.toggle(recording(5));
    });
    expect(result.current.failedId).toBe(5);
    expect(result.current.activeId).toBeNull();
    expect(result.current.playing).toBe(false);
    expect(fake.createObjectURL).not.toHaveBeenCalled();
  });

  it("reports a recording the browser refuses to play", async () => {
    await storeAudio(1);
    FakeAudio.rejectPlay = true;
    const { result } = renderHook(() => useAudioPlayer());
    await act(async () => {
      await result.current.toggle(recording(1));
    });
    expect(result.current.failedId).toBe(1);
    expect(result.current.playing).toBe(false);
  });

  it("reports a failure when resuming is refused", async () => {
    await storeAudio(1);
    const { result } = renderHook(() => useAudioPlayer());
    await act(async () => {
      await result.current.toggle(recording(1));
    });
    await act(async () => {
      await result.current.toggle(recording(1));
    });
    FakeAudio.rejectPlay = true;
    await act(async () => {
      await result.current.toggle(recording(1));
    });
    expect(result.current.failedId).toBe(1);
  });

  it("clears an earlier failure when another recording plays", async () => {
    await storeAudio(2);
    const { result } = renderHook(() => useAudioPlayer());
    await act(async () => {
      await result.current.toggle(recording(1));
    });
    expect(result.current.failedId).toBe(1);
    await act(async () => {
      await result.current.toggle(recording(2));
    });
    expect(result.current.failedId).toBeNull();
    expect(result.current.activeId).toBe(2);
  });

  it("follows the playback position", async () => {
    await storeAudio(1);
    const { result } = renderHook(() => useAudioPlayer());
    await act(async () => {
      await result.current.toggle(recording(1));
    });
    act(() => FakeAudio.instances[0].emitTime(1.5));
    expect(result.current.currentMs).toBe(1500);
  });

  it("resets the position when the recording ends", async () => {
    await storeAudio(1);
    const { result } = renderHook(() => useAudioPlayer());
    await act(async () => {
      await result.current.toggle(recording(1));
    });
    act(() => FakeAudio.instances[0].emitTime(3));
    act(() => FakeAudio.instances[0].end());
    expect(result.current.playing).toBe(false);
    expect(result.current.currentMs).toBe(0);
    expect(result.current.activeId).toBe(1);
  });

  it("restarts from the beginning when a different recording is chosen", async () => {
    await storeAudio(1);
    await storeAudio(2);
    const { result } = renderHook(() => useAudioPlayer());
    await act(async () => {
      await result.current.toggle(recording(1));
    });
    act(() => FakeAudio.instances[0].emitTime(2));
    await act(async () => {
      await result.current.toggle(recording(2));
    });
    expect(result.current.currentMs).toBe(0);
  });

  it("stops playback and releases the audio", async () => {
    await storeAudio(1);
    const { result } = renderHook(() => useAudioPlayer());
    await act(async () => {
      await result.current.toggle(recording(1));
    });
    act(() => result.current.stop());
    expect(result.current).toMatchObject({
      activeId: null,
      playing: false,
      currentMs: 0,
    });
    expect(fake.revokeObjectURL).toHaveBeenCalledWith("blob:audio-1");
    expect(FakeAudio.instances[0].paused).toBe(true);
    expect(FakeAudio.instances[0].src).toBe("");
  });

  it("can stop when nothing was played", () => {
    const { result } = renderHook(() => useAudioPlayer());
    expect(() => act(() => result.current.stop())).not.toThrow();
    expect(fake.revokeObjectURL).not.toHaveBeenCalled();
  });

  it("releases the audio when it is unmounted", async () => {
    await storeAudio(1);
    const { result, unmount } = renderHook(() => useAudioPlayer());
    await act(async () => {
      await result.current.toggle(recording(1));
    });
    unmount();
    expect(fake.revokeObjectURL).toHaveBeenCalledWith("blob:audio-1");
    expect(FakeAudio.instances[0].paused).toBe(true);
  });
});
