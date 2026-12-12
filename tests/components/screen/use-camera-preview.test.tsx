import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useCameraPreview } from "../../../components/screen/use-camera-preview";
import { openCamera, stopStream } from "../../../lib/media-capture";

vi.mock("../../../lib/media-capture", () => ({
  openCamera: vi.fn(),
  stopStream: vi.fn(),
}));

const openCameraMock = vi.mocked(openCamera);
const stopStreamMock = vi.mocked(stopStream);

function fakeStream(id: string) {
  return { id } as unknown as MediaStream;
}

describe("useCameraPreview", () => {
  beforeEach(() => {
    openCameraMock.mockReset();
    stopStreamMock.mockReset();
  });

  it("does not open the camera while disabled", () => {
    const { result } = renderHook(() => useCameraPreview(false));
    expect(openCameraMock).not.toHaveBeenCalled();
    expect(result.current).toEqual({ stream: null, failed: false });
  });

  it("opens the camera when enabled and exposes the stream", async () => {
    const stream = fakeStream("a");
    openCameraMock.mockResolvedValue(stream);
    const { result } = renderHook(() => useCameraPreview(true));
    await waitFor(() => expect(result.current.stream).toBe(stream));
    expect(result.current.failed).toBe(false);
  });

  it("reports a failure when the camera cannot be opened", async () => {
    openCameraMock.mockRejectedValue(new Error("denied"));
    const { result } = renderHook(() => useCameraPreview(true));
    await waitFor(() => expect(result.current.failed).toBe(true));
    expect(result.current.stream).toBeNull();
  });

  it("releases the camera when disabled again", async () => {
    const stream = fakeStream("a");
    openCameraMock.mockResolvedValue(stream);
    const { result, rerender } = renderHook(
      ({ enabled }) => useCameraPreview(enabled),
      { initialProps: { enabled: true } },
    );
    await waitFor(() => expect(result.current.stream).toBe(stream));
    rerender({ enabled: false });
    expect(stopStreamMock).toHaveBeenCalledWith(stream);
    expect(result.current).toEqual({ stream: null, failed: false });
  });

  it("releases the camera on unmount", async () => {
    const stream = fakeStream("a");
    openCameraMock.mockResolvedValue(stream);
    const { result, unmount } = renderHook(() => useCameraPreview(true));
    await waitFor(() => expect(result.current.stream).toBe(stream));
    unmount();
    expect(stopStreamMock).toHaveBeenCalledWith(stream);
  });

  it("stops a stream that arrives after it was disabled", async () => {
    let resolveCamera: (stream: MediaStream) => void = () => {};
    openCameraMock.mockReturnValue(
      new Promise<MediaStream>((resolve) => {
        resolveCamera = resolve;
      }),
    );
    const { result, rerender } = renderHook(
      ({ enabled }) => useCameraPreview(enabled),
      { initialProps: { enabled: true } },
    );
    rerender({ enabled: false });
    const late = fakeStream("late");
    await act(async () => resolveCamera(late));
    expect(stopStreamMock).toHaveBeenCalledWith(late);
    expect(result.current.stream).toBeNull();
  });

  it("ignores a failure that arrives after it was disabled", async () => {
    let rejectCamera: (error: Error) => void = () => {};
    openCameraMock.mockReturnValue(
      new Promise<MediaStream>((_resolve, reject) => {
        rejectCamera = reject;
      }),
    );
    const { result, rerender } = renderHook(
      ({ enabled }) => useCameraPreview(enabled),
      { initialProps: { enabled: true } },
    );
    rerender({ enabled: false });
    await act(async () => rejectCamera(new Error("late")));
    expect(result.current.failed).toBe(false);
  });

  it("opens a fresh stream when enabled again", async () => {
    const first = fakeStream("first");
    const second = fakeStream("second");
    openCameraMock.mockResolvedValueOnce(first).mockResolvedValueOnce(second);
    const { result, rerender } = renderHook(
      ({ enabled }) => useCameraPreview(enabled),
      { initialProps: { enabled: true } },
    );
    await waitFor(() => expect(result.current.stream).toBe(first));
    rerender({ enabled: false });
    rerender({ enabled: true });
    await waitFor(() => expect(result.current.stream).toBe(second));
  });
});
