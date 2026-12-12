import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import ScreenView from "../../../components/screen/screen-view";
import { RecorderError } from "../../../lib/audio-recorder";
import {
  DEFAULT_CAPTURE_SETTINGS,
  loadCaptureSettings,
  saveCaptureSettings,
} from "../../../lib/capture-settings";
import { downloadBlob } from "../../../lib/download";
import { isScreenCaptureSupported, openCamera } from "../../../lib/media-capture";
import {
  clearAllData,
  initStorage,
  initialVideosState,
  loadVideoData,
  saveVideoData,
  saveVideosState,
} from "../../../lib/storage";
import { exportVideo } from "../../../lib/video-export";
import {
  isVideoRecordingSupported,
  startVideoRecording,
} from "../../../lib/video-recorder";
import { addVideoClip, createVideosState } from "../../../lib/videos";

vi.mock("../../../lib/video-recorder", () => ({
  isVideoRecordingSupported: vi.fn(),
  startVideoRecording: vi.fn(),
}));

vi.mock("../../../lib/media-capture", () => ({
  isScreenCaptureSupported: vi.fn(),
  openCamera: vi.fn(),
  stopStream: vi.fn(),
}));

vi.mock("../../../lib/download", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../../lib/download")>();
  return { ...actual, downloadBlob: vi.fn() };
});

vi.mock("../../../lib/video-export", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../../lib/video-export")>();
  return { ...actual, exportVideo: vi.fn() };
});

const startMock = vi.mocked(startVideoRecording);
const supportedMock = vi.mocked(isVideoRecordingSupported);
const screenSupportedMock = vi.mocked(isScreenCaptureSupported);
const openCameraMock = vi.mocked(openCamera);
const downloadBlobMock = vi.mocked(downloadBlob);
const exportVideoMock = vi.mocked(exportVideo);

function bytes(...values: number[]): ArrayBuffer {
  return new Uint8Array(values).buffer;
}

function makeActive(durationMs = 5000) {
  const stop = vi.fn(async () => ({
    data: bytes(7, 8, 9),
    mimeType: "video/webm",
    durationMs,
  }));
  const cancel = vi.fn();
  return { active: { stop, cancel }, stop, cancel };
}

async function seed() {
  let state = addVideoClip(createVideosState(), {
    durationMs: 4000,
    mimeType: "video/webm",
    size: 3,
    createdAt: new Date(2026, 11, 11, 9, 0).getTime(),
  });
  state = addVideoClip(state, {
    durationMs: 6000,
    mimeType: "video/webm",
    size: 3,
    createdAt: new Date(2026, 11, 11, 10, 0).getTime(),
  });
  await saveVideosState(state);
  await saveVideoData({ id: 1, mimeType: "video/webm", data: bytes(1, 2, 3) });
  await saveVideoData({ id: 2, mimeType: "video/webm", data: bytes(4, 5, 6) });
  await initStorage();
  return state;
}

async function renderView() {
  render(<ScreenView />);
  await screen.findByRole("heading", { level: 2 });
}

async function renderCreate() {
  await renderView();
  fireEvent.click(screen.getByRole("button", { name: "New recording" }));
  await screen.findByLabelText("Source");
}

async function startAndWait(active = makeActive()) {
  startMock.mockResolvedValueOnce(active.active);
  fireEvent.click(screen.getByLabelText("Start recording"));
  await screen.findByLabelText("Stop recording");
  return active;
}

describe("ScreenView", () => {
  const originalCreate = URL.createObjectURL;
  const originalRevoke = URL.revokeObjectURL;

  beforeEach(async () => {
    localStorage.clear();
    await clearAllData();
    startMock.mockReset();
    supportedMock.mockReset();
    supportedMock.mockReturnValue(true);
    screenSupportedMock.mockReset();
    screenSupportedMock.mockReturnValue(true);
    openCameraMock.mockReset();
    openCameraMock.mockResolvedValue({ id: "camera" } as unknown as MediaStream);
    downloadBlobMock.mockReset();
    exportVideoMock.mockReset();
    URL.createObjectURL = vi.fn(() => "blob:video");
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    URL.createObjectURL = originalCreate;
    URL.revokeObjectURL = originalRevoke;
    vi.useRealTimers();
  });

  it("opens on the video list with the empty state and a create button", async () => {
    await renderView();
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Videos");
    expect(screen.getByText("No videos yet")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New recording" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Start recording")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Source")).not.toBeInTheDocument();
  });

  it("opens the recorder from the create button and returns with back", async () => {
    await renderCreate();
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("New recording");
    expect(screen.getByLabelText("Start recording")).toBeEnabled();
    expect(screen.getByRole("switch", { name: "Camera" })).toHaveAttribute("aria-checked", "true");
    expect(screen.queryByText("No videos yet")).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Back to videos"));
    expect(screen.getByText("No videos yet")).toBeInTheDocument();
  });

  it("clears a start error when leaving the recorder", async () => {
    startMock.mockRejectedValueOnce(new RecorderError("denied"));
    await renderCreate();
    fireEvent.click(screen.getByLabelText("Start recording"));
    await screen.findByRole("alert");
    fireEvent.click(screen.getByLabelText("Back to videos"));
    fireEvent.click(screen.getByRole("button", { name: "New recording" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("locks the back button while recording", async () => {
    await renderCreate();
    await startAndWait();
    expect(screen.getByLabelText("Back to videos")).toBeDisabled();
  });

  it("lists saved videos newest first", async () => {
    await seed();
    await renderView();
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("Video 2026-12-11 10:00");
    expect(items[1]).toHaveTextContent("Video 2026-12-11 09:00");
  });

  it("restores the saved capture settings", async () => {
    saveCaptureSettings({ ...DEFAULT_CAPTURE_SETTINGS, source: "camera", microphone: false });
    await renderCreate();
    expect(screen.getByLabelText("Source")).toHaveValue("camera");
    expect(screen.getByRole("switch", { name: "Microphone" })).toHaveAttribute("aria-checked", "false");
  });

  it("saves changed settings", async () => {
    await renderCreate();
    fireEvent.click(screen.getByRole("switch", { name: "Microphone" }));
    expect(loadCaptureSettings().microphone).toBe(false);
    fireEvent.change(screen.getByLabelText("Position"), { target: { value: "bottom-right" } });
    expect(loadCaptureSettings().cameraPosition).toBe("bottom-right");
  });

  it("falls back to the camera when screen capture is unsupported", async () => {
    screenSupportedMock.mockReturnValue(false);
    await renderCreate();
    expect(within(screen.getByLabelText("Source")).queryByRole("option", { name: "Screen" })).not.toBeInTheDocument();
    expect(screen.getByLabelText("Source")).toHaveValue("camera");
    startMock.mockResolvedValueOnce(makeActive().active);
    fireEvent.click(screen.getByLabelText("Start recording"));
    await screen.findByLabelText("Stop recording");
    expect(startMock.mock.calls[0][0].source).toBe("camera");
  });

  it("disables recording when it is unsupported", async () => {
    supportedMock.mockReturnValue(false);
    await renderCreate();
    expect(screen.getByLabelText("Start recording")).toBeDisabled();
  });

  it("records with the chosen settings and saves the video", async () => {
    await renderCreate();
    fireEvent.click(screen.getByRole("switch", { name: "System audio" }));
    const { stop } = await startAndWait();
    expect(startMock.mock.calls[0][0]).toMatchObject({
      source: "screen",
      camera: true,
      microphone: true,
      systemAudio: true,
    });
    expect(screen.queryByLabelText("Source")).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Stop recording"));
    expect(await screen.findByText("Videos")).toBeInTheDocument();
    expect(stop).toHaveBeenCalledTimes(1);
    const items = await screen.findAllByRole("listitem");
    expect(items).toHaveLength(1);
    expect(items[0]).toHaveTextContent("0:05");
    const clip = initialVideosState().clips[0];
    expect(clip).toMatchObject({ id: 1, durationMs: 5000, mimeType: "video/webm", size: 3 });
    const stored = await loadVideoData(1);
    expect(Array.from(new Uint8Array(stored!.data))).toEqual([7, 8, 9]);
  });

  it("shows the elapsed time while recording", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
    await renderCreate();
    await startAndWait();
    act(() => {
      vi.advanceTimersByTime(3200);
    });
    expect(screen.getByLabelText("Elapsed time")).toHaveTextContent("0:03");
  });

  it.each([
    [new RecorderError("denied"), /Access was denied/],
    [new RecorderError("unsupported"), /not supported in this browser/],
    [new RecorderError("unavailable"), /Could not start the recording/],
    [new Error("boom"), /Could not start the recording/],
  ])("reports a start failure: %s", async (failure, message) => {
    startMock.mockRejectedValueOnce(failure);
    await renderCreate();
    fireEvent.click(screen.getByLabelText("Start recording"));
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.getByLabelText("Start recording")).toBeEnabled();
  });

  it("reports a failure to save the video", async () => {
    await renderCreate();
    const active = makeActive();
    active.stop.mockRejectedValueOnce(new Error("no space"));
    await startAndWait(active);
    fireEvent.click(screen.getByLabelText("Stop recording"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not save the video.");
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });

  it("cancels a recording without saving", async () => {
    await renderCreate();
    const { cancel, stop } = await startAndWait();
    fireEvent.click(screen.getByLabelText("Cancel recording"));
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(stop).not.toHaveBeenCalled();
    expect(await screen.findByLabelText("Start recording")).toBeEnabled();
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });

  it("saves the recording when the shared screen ends", async () => {
    await renderCreate();
    const active = makeActive();
    startMock.mockResolvedValueOnce(active.active);
    fireEvent.click(screen.getByLabelText("Start recording"));
    await screen.findByLabelText("Stop recording");
    await act(async () => {
      startMock.mock.calls[0][1].onInterrupted();
    });
    await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(1));
    expect(active.stop).toHaveBeenCalledTimes(1);
  });

  it("does not stop twice when the screen ends while saving", async () => {
    await renderCreate();
    const active = makeActive();
    startMock.mockResolvedValueOnce(active.active);
    fireEvent.click(screen.getByLabelText("Start recording"));
    await screen.findByLabelText("Stop recording");
    fireEvent.click(screen.getByLabelText("Stop recording"));
    await act(async () => {
      startMock.mock.calls[0][1].onInterrupted();
    });
    await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(1));
    expect(active.stop).toHaveBeenCalledTimes(1);
  });

  it("cancels an active recording when the view unmounts", async () => {
    const { unmount } = render(<ScreenView />);
    await screen.findByRole("heading", { level: 2 });
    fireEvent.click(screen.getByRole("button", { name: "New recording" }));
    const { cancel } = await startAndWait();
    unmount();
    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it("plays a video in a dialog and closes it with escape", async () => {
    await seed();
    await renderView();
    fireEvent.click(screen.getByLabelText("Play Video 2026-12-11 10:00"));
    expect(await screen.findByRole("dialog", { name: "Video 2026-12-11 10:00" })).toBeInTheDocument();
    await screen.findByLabelText("Video player");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("closes the player from its close button", async () => {
    await seed();
    await renderView();
    fireEvent.click(screen.getByLabelText("Play Video 2026-12-11 10:00"));
    fireEvent.click(await screen.findByLabelText("Close player"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("downloads a video", async () => {
    await seed();
    await renderView();
    const file = { blob: new Blob(["x"]), fileName: "Video.webm" };
    exportVideoMock.mockResolvedValueOnce(file);
    fireEvent.click(screen.getByLabelText("Download Video 2026-12-11 10:00"));
    await waitFor(() => expect(downloadBlobMock).toHaveBeenCalledWith(file.blob, "Video.webm"));
    expect(exportVideoMock.mock.calls[0][0].id).toBe(2);
  });

  it("reports a failed download and clears the error on the next success", async () => {
    await seed();
    await renderView();
    exportVideoMock.mockRejectedValueOnce(new Error("missing"));
    fireEvent.click(screen.getByLabelText("Download Video 2026-12-11 10:00"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not prepare the download.");
    exportVideoMock.mockResolvedValueOnce({ blob: new Blob(["x"]), fileName: "a.webm" });
    fireEvent.click(screen.getByLabelText("Download Video 2026-12-11 10:00"));
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  });

  it("ignores a second download while one is running", async () => {
    await seed();
    await renderView();
    let finish: (value: { blob: Blob; fileName: string }) => void = () => {};
    exportVideoMock.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    fireEvent.click(screen.getByLabelText("Download Video 2026-12-11 10:00"));
    await waitFor(() => expect(screen.getByLabelText("Download Video 2026-12-11 09:00")).toBeDisabled());
    fireEvent.click(screen.getByLabelText("Download Video 2026-12-11 09:00"));
    expect(exportVideoMock).toHaveBeenCalledTimes(1);
    await act(async () => finish({ blob: new Blob(["x"]), fileName: "a.webm" }));
    await waitFor(() => expect(screen.getByLabelText("Download Video 2026-12-11 09:00")).toBeEnabled());
  });

  it("asks before deleting a video and removes it with its data", async () => {
    await seed();
    await renderView();
    fireEvent.click(screen.getByLabelText("Delete Video 2026-12-11 10:00"));
    expect(screen.getByText('Delete "Video 2026-12-11 10:00"?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(1));
    expect(initialVideosState().clips.map((clip) => clip.id)).toEqual([1]);
    await waitFor(async () => expect(await loadVideoData(2)).toBeNull());
    expect(await loadVideoData(1)).not.toBeNull();
  });

  it("keeps the video when the deletion is cancelled", async () => {
    await seed();
    await renderView();
    fireEvent.click(screen.getByLabelText("Delete Video 2026-12-11 10:00"));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.queryByText(/^Delete "/)).not.toBeInTheDocument();
  });

  it("closes the deletion prompt with escape", async () => {
    await seed();
    await renderView();
    fireEvent.click(screen.getByLabelText("Delete Video 2026-12-11 10:00"));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByText(/^Delete "/)).not.toBeInTheDocument();
  });

  it("reloads when the data changes elsewhere", async () => {
    await renderView();
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
    await seed();
    saveCaptureSettings({ ...DEFAULT_CAPTURE_SETTINGS, source: "camera" });
    act(() => {
      window.dispatchEvent(new Event("duhlupa-data-changed"));
    });
    await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(2));
    fireEvent.click(screen.getByRole("button", { name: "New recording" }));
    expect(screen.getByLabelText("Source")).toHaveValue("camera");
  });

  it("closes open dialogs when the data changes elsewhere", async () => {
    await seed();
    await renderView();
    fireEvent.click(screen.getByLabelText("Delete Video 2026-12-11 10:00"));
    act(() => {
      window.dispatchEvent(new Event("duhlupa-data-changed"));
    });
    expect(within(document.body).queryByText(/^Delete "/)).not.toBeInTheDocument();
  });
});
