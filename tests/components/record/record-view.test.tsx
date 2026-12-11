import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import RecordView from "../../../components/record/record-view";
import {
  RecorderError,
  isRecordingSupported,
  startRecording,
} from "../../../lib/audio-recorder";
import {
  addFolder,
  addRecording,
  createRecordingsState,
} from "../../../lib/recordings";
import {
  clearAllData,
  initStorage,
  initialRecordingsState,
  loadRecordingAudio,
  saveRecordingAudio,
  saveRecordingsState,
} from "../../../lib/storage";
import { downloadBlob } from "../../../lib/download";
import { exportFolder, exportRecording } from "../../../lib/recording-export";
import { FakeAudio, installFakeAudio } from "./helpers";

vi.mock("../../../lib/audio-recorder", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../../../lib/audio-recorder")>();
  return {
    ...actual,
    startRecording: vi.fn(),
    isRecordingSupported: vi.fn(() => true),
  };
});

vi.mock("../../../lib/download", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../../lib/download")>();
  return { ...actual, downloadBlob: vi.fn() };
});

vi.mock("../../../lib/recording-export", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../../../lib/recording-export")>();
  return { ...actual, exportRecording: vi.fn(), exportFolder: vi.fn() };
});

const downloadBlobMock = vi.mocked(downloadBlob);
const exportRecordingMock = vi.mocked(exportRecording);
const exportFolderMock = vi.mocked(exportFolder);
const startRecordingMock = vi.mocked(startRecording);
const supportedMock = vi.mocked(isRecordingSupported);

type Fake = ReturnType<typeof installFakeAudio>;

function audioBytes(...values: number[]): ArrayBuffer {
  return new Uint8Array(values).buffer;
}

function makeActiveRecording(durationMs = 2000, levels: number[] = []) {
  const stop = vi.fn(async () => ({
    data: audioBytes(7, 8, 9),
    mimeType: "audio/webm",
    durationMs,
  }));
  const cancel = vi.fn();
  const getLevels = vi.fn(() => levels);
  return { active: { stop, cancel, getLevels }, stop, cancel, getLevels };
}

async function seed() {
  let state = addFolder(createRecordingsState(), "Meetings", 1);
  state = addFolder(state, "Ideas", 2);
  state = addRecording(state, 1, {
    durationMs: 4000,
    mimeType: "audio/webm",
    size: 3,
    createdAt: new Date(2026, 11, 11, 9, 0).getTime(),
  });
  state = addRecording(state, 1, {
    durationMs: 6000,
    mimeType: "audio/webm",
    size: 3,
    createdAt: new Date(2026, 11, 11, 10, 0).getTime(),
  });
  await saveRecordingsState(state);
  await saveRecordingAudio({ id: 1, mimeType: "audio/webm", data: audioBytes(1, 2, 3) });
  await saveRecordingAudio({ id: 2, mimeType: "audio/webm", data: audioBytes(4, 5, 6) });
  await initStorage();
  return state;
}

async function renderView() {
  render(<RecordView />);
  await screen.findByRole("heading", { level: 2 });
}

async function openFolder(name: string) {
  fireEvent.click(await screen.findByLabelText(`Open folder ${name}`));
  await screen.findByLabelText("Back to folders");
}

async function startAndWait(active = makeActiveRecording()) {
  startRecordingMock.mockResolvedValueOnce(active.active);
  fireEvent.click(screen.getByLabelText("Start recording"));
  await screen.findByLabelText("Stop recording");
  return active;
}

describe("RecordView", () => {
  let fake: Fake;

  beforeEach(async () => {
    await clearAllData();
    fake = installFakeAudio();
    startRecordingMock.mockReset();
    supportedMock.mockReset();
    supportedMock.mockReturnValue(true);
  });

  afterEach(() => {
    fake.restore();
    vi.useRealTimers();
  });

  it("starts with an empty state", async () => {
    await renderView();
    expect(screen.getByText("Recordings")).toBeInTheDocument();
    expect(screen.getByText("No folders yet")).toBeInTheDocument();
  });

  it("creates a folder and opens it", async () => {
    await renderView();
    fireEvent.click(screen.getAllByRole("button", { name: "New folder" })[0]);
    fireEvent.change(screen.getByPlaceholderText("Folder name..."), {
      target: { value: "Calls" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    expect(await screen.findByLabelText("Back to folders")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Calls");
    expect(screen.getByText("No recordings yet")).toBeInTheDocument();
    await initStorage();
    expect(initialRecordingsState().folders.map((folder) => folder.name)).toEqual([
      "Calls",
    ]);
  });

  it("uses a default name for a folder created without one", async () => {
    await renderView();
    fireEvent.click(screen.getAllByRole("button", { name: "New folder" })[0]);
    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    await screen.findByLabelText("Back to folders");
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("New folder");
  });

  it("closes the new folder dialog with Escape and cancel", async () => {
    await renderView();
    fireEvent.click(screen.getAllByRole("button", { name: "New folder" })[0]);
    expect(screen.getByRole("dialog", { name: "New folder" })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "New folder" })[0]);
    fireEvent.click(screen.getByText("Cancel"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("No folders yet")).toBeInTheDocument();
  });

  it("lists the saved folders with their counts", async () => {
    await seed();
    await renderView();
    expect(await screen.findByLabelText("Open folder Meetings")).toHaveTextContent(
      "2 recordings",
    );
    expect(screen.getByLabelText("Open folder Ideas")).toHaveTextContent(
      "0 recordings",
    );
  });

  it("opens a folder and lists its recordings newest first", async () => {
    await seed();
    await renderView();
    await openFolder("Meetings");
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("10:00");
    expect(items[1]).toHaveTextContent("09:00");
  });

  it("goes back to the folder list", async () => {
    await seed();
    await renderView();
    await openFolder("Meetings");
    fireEvent.click(screen.getByLabelText("Back to folders"));
    expect(await screen.findByLabelText("Open folder Ideas")).toBeInTheDocument();
    expect(screen.getByText("Recordings")).toBeInTheDocument();
  });

  it("records, stops and saves a recording", async () => {
    await seed();
    await renderView();
    await openFolder("Ideas");
    const active = await startAndWait();
    expect(screen.getByText("Recording...")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Stop recording"));
    await waitFor(() =>
      expect(screen.getAllByRole("listitem")).toHaveLength(1),
    );
    expect(active.stop).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Tap to record")).toBeInTheDocument();
    await initStorage();
    const saved = initialRecordingsState().recordings.find(
      (recording) => recording.folderId === 2,
    );
    expect(saved).toMatchObject({ durationMs: 2000, mimeType: "audio/webm", size: 3 });
    const audio = await loadRecordingAudio(saved!.id);
    expect(Array.from(new Uint8Array(audio!.data))).toEqual([7, 8, 9]);
  });

  it("shows the live input level while recording", async () => {
    await seed();
    await renderView();
    await openFolder("Ideas");
    expect(screen.queryByLabelText("Live input level")).not.toBeInTheDocument();
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
    const active = makeActiveRecording(2000, [0.4, 0.4, 0.4]);
    startRecordingMock.mockResolvedValueOnce(active.active);
    fireEvent.click(screen.getByLabelText("Start recording"));
    await act(async () => {
      await Promise.resolve();
    });
    await act(async () => {
      vi.advanceTimersByTime(250);
    });
    const live = screen.getByLabelText("Live input level");
    expect(live.children).toHaveLength(48);
    expect(active.getLevels).toHaveBeenCalled();
    const last = live.lastElementChild as HTMLElement;
    expect(parseInt(last.style.height)).toBeGreaterThan(50);
  });

  it("hides the live input level once recording stops", async () => {
    await seed();
    await renderView();
    await openFolder("Ideas");
    await startAndWait();
    expect(screen.getByLabelText("Live input level")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Stop recording"));
    await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(1));
    expect(screen.queryByLabelText("Live input level")).not.toBeInTheDocument();
  });

  it("keeps the new recording in the folder where it was made", async () => {
    await seed();
    await renderView();
    await openFolder("Ideas");
    await startAndWait();
    fireEvent.click(screen.getByLabelText("Stop recording"));
    await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(1));
    fireEvent.click(screen.getByLabelText("Back to folders"));
    expect(await screen.findByLabelText("Open folder Ideas")).toHaveTextContent(
      "1 recording",
    );
    expect(screen.getByLabelText("Open folder Meetings")).toHaveTextContent(
      "2 recordings",
    );
  });

  it("shows the elapsed time while recording", async () => {
    await seed();
    await renderView();
    await openFolder("Ideas");
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
    startRecordingMock.mockResolvedValueOnce(makeActiveRecording().active);
    fireEvent.click(screen.getByLabelText("Start recording"));
    await act(async () => {
      await Promise.resolve();
    });
    await act(async () => {
      vi.advanceTimersByTime(3500);
    });
    expect(screen.getByLabelText("Elapsed time")).toHaveTextContent("0:03");
  });

  it("locks leaving the folder while recording", async () => {
    await seed();
    await renderView();
    await openFolder("Ideas");
    await startAndWait();
    expect(screen.getByLabelText("Back to folders")).toBeDisabled();
    expect(screen.getByLabelText("Delete folder")).toBeDisabled();
  });

  it("discards a cancelled recording", async () => {
    await seed();
    await renderView();
    await openFolder("Ideas");
    const active = await startAndWait();
    fireEvent.click(screen.getByLabelText("Cancel recording"));
    expect(active.cancel).toHaveBeenCalledTimes(1);
    expect(active.stop).not.toHaveBeenCalled();
    expect(screen.getByText("Tap to record")).toBeInTheDocument();
    expect(screen.getByText("No recordings yet")).toBeInTheDocument();
    await initStorage();
    expect(initialRecordingsState().recordings).toHaveLength(2);
  });

  it("releases the microphone when the page is left while recording", async () => {
    await seed();
    const { unmount } = render(<RecordView />);
    await openFolder("Ideas");
    const active = await startAndWait();
    unmount();
    expect(active.cancel).toHaveBeenCalledTimes(1);
  });

  it("explains a denied microphone", async () => {
    await seed();
    await renderView();
    await openFolder("Ideas");
    startRecordingMock.mockRejectedValueOnce(new RecorderError("denied"));
    fireEvent.click(screen.getByLabelText("Start recording"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Microphone access was denied",
    );
    expect(screen.getByText("Tap to record")).toBeInTheDocument();
  });

  it("explains an unavailable microphone", async () => {
    await seed();
    await renderView();
    await openFolder("Ideas");
    startRecordingMock.mockRejectedValueOnce(new RecorderError("unavailable"));
    fireEvent.click(screen.getByLabelText("Start recording"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not use the microphone.",
    );
  });

  it("explains an unexpected failure to start", async () => {
    await seed();
    await renderView();
    await openFolder("Ideas");
    startRecordingMock.mockRejectedValueOnce(new Error("boom"));
    fireEvent.click(screen.getByLabelText("Start recording"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not use the microphone.",
    );
  });

  it("clears an old error when recording starts again", async () => {
    await seed();
    await renderView();
    await openFolder("Ideas");
    startRecordingMock.mockRejectedValueOnce(new RecorderError("denied"));
    fireEvent.click(screen.getByLabelText("Start recording"));
    await screen.findByRole("alert");
    await startAndWait();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("disables recording when the browser cannot record", async () => {
    supportedMock.mockReturnValue(false);
    await seed();
    await renderView();
    await openFolder("Ideas");
    expect(screen.getByLabelText("Start recording")).toBeDisabled();
    expect(screen.getByText("Not supported in this browser")).toBeInTheDocument();
  });

  it("reports a recording that could not be saved", async () => {
    await seed();
    await renderView();
    await openFolder("Ideas");
    const failing = makeActiveRecording();
    failing.stop.mockRejectedValueOnce(new Error("disk"));
    await startAndWait(failing);
    fireEvent.click(screen.getByLabelText("Stop recording"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not save the recording.",
    );
    expect(screen.getByText("Tap to record")).toBeInTheDocument();
    expect(screen.getByText("No recordings yet")).toBeInTheDocument();
  });

  it("plays a recording and stops it when leaving the folder", async () => {
    await seed();
    await renderView();
    await openFolder("Meetings");
    fireEvent.click(screen.getAllByLabelText(/^Play Recording/)[0]);
    await waitFor(() => expect(FakeAudio.instances[0]?.paused).toBe(false));
    expect(await screen.findAllByLabelText(/^Pause Recording/)).toHaveLength(1);
    fireEvent.click(screen.getByLabelText("Back to folders"));
    await waitFor(() => expect(FakeAudio.instances[0].paused).toBe(true));
  });

  it("pauses the playing recording when recording starts", async () => {
    await seed();
    await renderView();
    await openFolder("Meetings");
    fireEvent.click(screen.getAllByLabelText(/^Play Recording/)[0]);
    await waitFor(() => expect(FakeAudio.instances[0]?.paused).toBe(false));
    await startAndWait();
    expect(FakeAudio.instances[0].paused).toBe(true);
  });

  describe("downloads", () => {
    const FILE = { blob: new Blob(["x"]), fileName: "file.wav" };
    const LATEST = "Recording 2026-12-11 10:00";

    beforeEach(() => {
      downloadBlobMock.mockReset();
      exportRecordingMock.mockReset();
      exportFolderMock.mockReset();
      exportRecordingMock.mockResolvedValue(FILE);
      exportFolderMock.mockResolvedValue({ blob: new Blob(["z"]), fileName: "Meetings.zip" });
    });

    it("downloads a single recording", async () => {
      await seed();
      await renderView();
      await openFolder("Meetings");
      fireEvent.click(screen.getByLabelText(`Download ${LATEST}`));
      await waitFor(() => expect(downloadBlobMock).toHaveBeenCalledWith(FILE.blob, "file.wav"));
      expect(exportRecordingMock).toHaveBeenCalledTimes(1);
      expect(exportRecordingMock.mock.calls[0][0]).toMatchObject({ id: 2, name: LATEST });
    });

    it("downloads the open folder from the header", async () => {
      await seed();
      await renderView();
      await openFolder("Meetings");
      fireEvent.click(screen.getByLabelText("Download folder"));
      await waitFor(() => expect(downloadBlobMock).toHaveBeenCalledTimes(1));
      expect(downloadBlobMock.mock.calls[0][1]).toBe("Meetings.zip");
      const [folder, recordings] = exportFolderMock.mock.calls[0];
      expect(folder).toMatchObject({ id: 1, name: "Meetings" });
      expect(recordings.map((recording) => recording.id)).toEqual([2, 1]);
    });

    it("downloads a folder straight from the folder list", async () => {
      await seed();
      await renderView();
      fireEvent.click(await screen.findByLabelText("Download folder Meetings"));
      await waitFor(() => expect(downloadBlobMock).toHaveBeenCalledTimes(1));
      expect(exportFolderMock.mock.calls[0][0]).toMatchObject({ id: 1 });
    });

    it("cannot download a folder without recordings", async () => {
      await seed();
      await renderView();
      expect(await screen.findByLabelText("Download folder Ideas")).toBeDisabled();
      await openFolder("Ideas");
      expect(screen.getByLabelText("Download folder")).toBeDisabled();
    });

    it("disables every download while one is being prepared", async () => {
      await seed();
      await renderView();
      await openFolder("Meetings");
      let finish: (file: typeof FILE) => void = () => {};
      exportRecordingMock.mockReturnValueOnce(
        new Promise((resolve) => {
          finish = resolve;
        }),
      );
      fireEvent.click(screen.getByLabelText(`Download ${LATEST}`));
      await waitFor(() => expect(screen.getByLabelText("Download folder")).toBeDisabled());
      expect(screen.getByLabelText(`Download ${LATEST}`)).toBeDisabled();
      fireEvent.click(screen.getByLabelText("Download Recording 2026-12-11 09:00"));
      expect(exportRecordingMock).toHaveBeenCalledTimes(1);
      await act(async () => {
        finish(FILE);
      });
      await waitFor(() => expect(screen.getByLabelText("Download folder")).toBeEnabled());
      expect(downloadBlobMock).toHaveBeenCalledTimes(1);
    });

    it("explains a download that failed and allows trying again", async () => {
      await seed();
      await renderView();
      await openFolder("Meetings");
      exportRecordingMock.mockRejectedValueOnce(new Error("broken"));
      fireEvent.click(screen.getByLabelText(`Download ${LATEST}`));
      expect(await screen.findByRole("alert")).toHaveTextContent("Could not prepare the download.");
      expect(downloadBlobMock).not.toHaveBeenCalled();
      expect(screen.getByLabelText(`Download ${LATEST}`)).toBeEnabled();
      fireEvent.click(screen.getByLabelText(`Download ${LATEST}`));
      await waitFor(() => expect(downloadBlobMock).toHaveBeenCalledTimes(1));
      expect(screen.queryByText("Could not prepare the download.")).not.toBeInTheDocument();
    });

    it("shows a failed folder download on the folder list", async () => {
      await seed();
      await renderView();
      exportFolderMock.mockRejectedValueOnce(new Error("broken"));
      fireEvent.click(await screen.findByLabelText("Download folder Meetings"));
      expect(await screen.findByRole("alert")).toHaveTextContent("Could not prepare the download.");
    });

    it("forgets a download error when moving to another screen", async () => {
      await seed();
      await renderView();
      await openFolder("Meetings");
      exportRecordingMock.mockRejectedValueOnce(new Error("broken"));
      fireEvent.click(screen.getByLabelText(`Download ${LATEST}`));
      await screen.findByRole("alert");
      fireEvent.click(screen.getByLabelText("Back to folders"));
      expect(screen.queryByText("Could not prepare the download.")).not.toBeInTheDocument();
    });
  });

  it("deletes a recording after confirmation", async () => {
    await seed();
    await renderView();
    await openFolder("Meetings");
    const [newest] = screen.getAllByLabelText(/^Delete Recording/);
    fireEvent.click(newest);
    expect(screen.getByText(/^Delete "Recording .*"\?$/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(1));
    await initStorage();
    expect(initialRecordingsState().recordings.map((entry) => entry.id)).toEqual([1]);
    expect(await loadRecordingAudio(2)).toBeNull();
    expect(await loadRecordingAudio(1)).not.toBeNull();
  });

  it("keeps a recording when the deletion is cancelled", async () => {
    await seed();
    await renderView();
    await openFolder("Meetings");
    fireEvent.click(screen.getAllByLabelText(/^Delete Recording/)[0]);
    fireEvent.click(screen.getByText("Cancel"));
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    fireEvent.click(screen.getAllByLabelText(/^Delete Recording/)[0]);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByText("Cancel")).not.toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });

  it("stops playing a recording that gets deleted", async () => {
    await seed();
    await renderView();
    await openFolder("Meetings");
    fireEvent.click(screen.getAllByLabelText(/^Play Recording/)[0]);
    await waitFor(() => expect(FakeAudio.instances[0]?.paused).toBe(false));
    const playing = screen.getByLabelText(/^Pause Recording/).closest("li")!;
    fireEvent.click(within(playing).getByLabelText(/^Delete Recording/));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(FakeAudio.instances[0].paused).toBe(true));
  });

  it("deletes a folder with its recordings after confirmation", async () => {
    await seed();
    await renderView();
    await openFolder("Meetings");
    fireEvent.click(screen.getByLabelText("Delete folder"));
    expect(
      screen.getByText('Delete "Meetings" and its 2 recordings?'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("Recordings")).toBeInTheDocument();
    expect(screen.queryByLabelText("Open folder Meetings")).not.toBeInTheDocument();
    await initStorage();
    expect(initialRecordingsState().folders.map((folder) => folder.name)).toEqual([
      "Ideas",
    ]);
    expect(initialRecordingsState().recordings).toEqual([]);
    expect(await loadRecordingAudio(1)).toBeNull();
    expect(await loadRecordingAudio(2)).toBeNull();
  });

  it("deletes a folder straight from the folder list", async () => {
    await seed();
    await renderView();
    fireEvent.click(await screen.findByLabelText("Delete folder Ideas"));
    expect(screen.getByText('Delete "Ideas" and its 0 recordings?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() =>
      expect(screen.queryByLabelText("Open folder Ideas")).not.toBeInTheDocument(),
    );
    expect(screen.getByLabelText("Open folder Meetings")).toBeInTheDocument();
  });

  it("uses the singular for a folder with one recording", async () => {
    await seed();
    await renderView();
    await openFolder("Meetings");
    fireEvent.click(screen.getAllByLabelText(/^Delete Recording/)[0]);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(1));
    fireEvent.click(screen.getByLabelText("Delete folder"));
    expect(screen.getByText('Delete "Meetings" and its 1 recording?')).toBeInTheDocument();
  });

  it("keeps a folder when the deletion is cancelled", async () => {
    await seed();
    await renderView();
    await openFolder("Meetings");
    fireEvent.click(screen.getByLabelText("Delete folder"));
    fireEvent.click(screen.getByText("Cancel"));
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });

  it("reloads when the data was changed elsewhere", async () => {
    await seed();
    await renderView();
    await screen.findByLabelText("Open folder Meetings");
    let state = addFolder(createRecordingsState(), "Imported", 5);
    state = { ...state, folderCounter: 5 };
    await saveRecordingsState(state);
    await act(async () => {
      window.dispatchEvent(new Event("duhlupa-data-changed"));
    });
    expect(await screen.findByLabelText("Open folder Imported")).toBeInTheDocument();
    expect(screen.queryByLabelText("Open folder Meetings")).not.toBeInTheDocument();
  });

  it("leaves a folder that disappeared after a reload", async () => {
    await seed();
    await renderView();
    await openFolder("Meetings");
    await saveRecordingsState(createRecordingsState());
    await act(async () => {
      window.dispatchEvent(new Event("duhlupa-data-changed"));
    });
    expect(await screen.findByText("No folders yet")).toBeInTheDocument();
  });

  it("stays in a folder that still exists after a reload", async () => {
    await seed();
    await renderView();
    await openFolder("Meetings");
    await act(async () => {
      window.dispatchEvent(new Event("duhlupa-data-changed"));
    });
    await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(2));
    expect(screen.getByLabelText("Back to folders")).toBeInTheDocument();
  });

  it("closes open dialogs when the data was changed elsewhere", async () => {
    await seed();
    await renderView();
    await openFolder("Meetings");
    fireEvent.click(screen.getByLabelText("Delete folder"));
    expect(screen.getByText("Cancel")).toBeInTheDocument();
    await act(async () => {
      window.dispatchEvent(new Event("duhlupa-data-changed"));
    });
    expect(screen.queryByText("Cancel")).not.toBeInTheDocument();
  });

  it("shows nothing but a placeholder until the storage is ready", () => {
    const { container } = render(<RecordView />);
    expect(container.firstElementChild).toHaveClass("bg-surface");
  });
});
