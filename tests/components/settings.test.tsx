import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import Settings from "../../components/settings";
import {
  clearAllData,
  defaultState,
  defaultTablesState,
  initStorage,
  initialDrawingState,
  loadRecordingAudio,
  initialRecordingsState,
  saveDrawingState,
  saveRecordingAudio,
  saveRecordingsState,
} from "../../lib/storage";
import { addFolder, addRecording, createRecordingsState } from "../../lib/recordings";
import { loadCustomColors, saveCustomColors } from "../../lib/draw-colors";
import type { DrawingState } from "../../lib/types";

const SAMPLE_DRAWING: DrawingState = {
  drawings: [
    {
      id: 1,
      name: "Backed up",
      counter: 2,
      shapes: [
        {
          id: 1,
          kind: "rectangle",
          color: "#f87171",
          width: 4,
          points: [
            { x: 10, y: 20 },
            { x: 110, y: 80 },
          ],
        },
        {
          id: 2,
          kind: "text",
          color: "#4ade80",
          width: 4,
          fontSize: 40,
          points: [{ x: 50, y: 60 }],
          text: "hello",
        },
      ],
    },
    { id: 2, name: "Second", counter: 0, shapes: [] },
  ],
  activeId: 2,
  counter: 2,
};

describe("Settings", () => {
  beforeEach(async () => {
    await clearAllData();
  });

  it("opens the settings modal", async () => {
    render(<Settings />);
    fireEvent.click(await screen.findByLabelText("Settings"));
    expect(await screen.findByText("Settings")).toBeInTheDocument();
    expect(screen.getByText("Accent color")).toBeInTheDocument();
  });

  it("persists the font choice", async () => {
    render(<Settings />);
    fireEvent.click(await screen.findByLabelText("Settings"));
    await screen.findByText("Accent color");
    fireEvent.change(screen.getAllByRole("combobox")[0], {
      target: { value: "sans" },
    });
    fireEvent.click(screen.getByText("Save"));
    const settings = JSON.parse(localStorage.getItem("duhlupa-settings")!);
    expect(settings.fontFamily).toBe("sans");
  });

  it("exports data", async () => {
    const createObjectURL = vi.fn(() => "blob:url");
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL,
      revokeObjectURL: vi.fn(),
    });
    render(<Settings />);
    fireEvent.click(await screen.findByLabelText("Settings"));
    fireEvent.click(await screen.findByText("Export data"));
    await waitFor(() => expect(createObjectURL).toHaveBeenCalledTimes(1));
    vi.unstubAllGlobals();
  });

  it("includes every drawing tab in the exported backup", async () => {
    await saveDrawingState(SAMPLE_DRAWING);
    await initStorage();
    let exported: Blob | null = null;
    const createObjectURL = vi.fn((blob: Blob) => {
      exported = blob;
      return "blob:url";
    });
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL,
      revokeObjectURL: vi.fn(),
    });
    render(<Settings />);
    fireEvent.click(await screen.findByLabelText("Settings"));
    fireEvent.click(await screen.findByText("Export data"));
    await waitFor(() => expect(createObjectURL).toHaveBeenCalledTimes(1));
    vi.unstubAllGlobals();
    const backup = JSON.parse(await (exported as unknown as Blob).text());
    expect(backup.drawing).toEqual(SAMPLE_DRAWING);
  });

  it("includes the custom draw colors in the exported backup", async () => {
    saveCustomColors(["#123456", "#abcdef"]);
    let exported: Blob | null = null;
    const createObjectURL = vi.fn((blob: Blob) => {
      exported = blob;
      return "blob:url";
    });
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL,
      revokeObjectURL: vi.fn(),
    });
    render(<Settings />);
    fireEvent.click(await screen.findByLabelText("Settings"));
    fireEvent.click(await screen.findByText("Export data"));
    await waitFor(() => expect(createObjectURL).toHaveBeenCalledTimes(1));
    vi.unstubAllGlobals();
    const backup = JSON.parse(await (exported as unknown as Blob).text());
    expect(backup.drawColors).toEqual(["#123456", "#abcdef"]);
  });

  it("restores the custom draw colors from an imported backup", async () => {
    const backup = {
      app: defaultState(),
      tables: defaultTablesState(),
      wrap: false,
      drawColors: ["#336699"],
    };
    const reloaded = vi.fn();
    window.addEventListener("duhlupa-data-changed", reloaded);
    render(<Settings />);
    fireEvent.click(await screen.findByLabelText("Settings"));
    await screen.findByText("Accent color");
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File([JSON.stringify(backup)], "colors.json", {
      type: "application/json",
    });
    fireEvent.change(input, { target: { files: [file] } });
    await waitFor(() => expect(reloaded).toHaveBeenCalled());
    window.removeEventListener("duhlupa-data-changed", reloaded);
    expect(loadCustomColors()).toEqual(["#336699"]);
  });

  it("wipes the custom draw colors with clear all data", async () => {
    saveCustomColors(["#123456"]);
    render(<Settings />);
    fireEvent.click(await screen.findByLabelText("Settings"));
    fireEvent.click(await screen.findByText("Clear all data"));
    fireEvent.click(await screen.findByText("Clear"));
    await waitFor(() => expect(loadCustomColors()).toEqual([]));
  });

  it("includes the recordings with their audio in the exported backup", async () => {
    let state = addFolder(createRecordingsState(), "Meetings", 1);
    state = addRecording(state, 1, {
      durationMs: 1000,
      mimeType: "audio/webm",
      size: 3,
      createdAt: 5,
    });
    await saveRecordingsState(state);
    await saveRecordingAudio({
      id: 1,
      mimeType: "audio/webm",
      data: new Uint8Array([1, 2, 3]).buffer,
    });
    let exported: Blob | null = null;
    const createObjectURL = vi.fn((blob: Blob) => {
      exported = blob;
      return "blob:url";
    });
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL,
      revokeObjectURL: vi.fn(),
    });
    render(<Settings />);
    fireEvent.click(await screen.findByLabelText("Settings"));
    fireEvent.click(await screen.findByText("Export data"));
    await waitFor(() => expect(createObjectURL).toHaveBeenCalledTimes(1));
    vi.unstubAllGlobals();
    const backup = JSON.parse(await (exported as unknown as Blob).text());
    expect(backup.recordings.state).toEqual(state);
    expect(backup.recordings.audio).toEqual([
      { id: 1, mimeType: "audio/webm", data: "AQID" },
    ]);
  });

  it("restores the recordings and their audio from an imported backup", async () => {
    let state = addFolder(createRecordingsState(), "Restored", 1);
    state = addRecording(state, 1, {
      durationMs: 1000,
      mimeType: "audio/webm",
      size: 3,
      createdAt: 5,
    });
    const backup = {
      app: defaultState(),
      tables: defaultTablesState(),
      wrap: false,
      recordings: {
        state,
        audio: [{ id: 1, mimeType: "audio/webm", data: "AQID" }],
      },
    };
    const reloaded = vi.fn();
    window.addEventListener("duhlupa-data-changed", reloaded);
    render(<Settings />);
    fireEvent.click(await screen.findByLabelText("Settings"));
    await screen.findByText("Accent color");
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File([JSON.stringify(backup)], "recordings.json", {
      type: "application/json",
    });
    fireEvent.change(input, { target: { files: [file] } });
    await waitFor(() => expect(reloaded).toHaveBeenCalled());
    window.removeEventListener("duhlupa-data-changed", reloaded);
    await initStorage();
    expect(initialRecordingsState()).toEqual(state);
    const audio = await loadRecordingAudio(1);
    expect(Array.from(new Uint8Array(audio!.data))).toEqual([1, 2, 3]);
  });

  it("wipes the recordings with clear all data", async () => {
    await saveRecordingsState(addFolder(createRecordingsState(), "Gone", 1));
    await saveRecordingAudio({
      id: 1,
      mimeType: "audio/webm",
      data: new Uint8Array([1]).buffer,
    });
    render(<Settings />);
    fireEvent.click(await screen.findByLabelText("Settings"));
    fireEvent.click(await screen.findByText("Clear all data"));
    fireEvent.click(await screen.findByText("Clear"));
    await waitFor(() => expect(initialRecordingsState().folders).toEqual([]));
    expect(await loadRecordingAudio(1)).toBeNull();
  });

  it("restores the drawing from an imported backup and tells the views to reload", async () => {
    const backup = {
      app: defaultState(),
      tables: defaultTablesState(),
      wrap: false,
      drawing: SAMPLE_DRAWING,
    };
    const reloaded = vi.fn();
    window.addEventListener("duhlupa-data-changed", reloaded);
    render(<Settings />);
    fireEvent.click(await screen.findByLabelText("Settings"));
    await screen.findByText("Accent color");
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File([JSON.stringify(backup)], "backup.json", {
      type: "application/json",
    });
    fireEvent.change(input, { target: { files: [file] } });
    await waitFor(() => expect(reloaded).toHaveBeenCalled());
    window.removeEventListener("duhlupa-data-changed", reloaded);
    await initStorage();
    expect(initialDrawingState()).toEqual(SAMPLE_DRAWING);
  });

  it("rejects an imported backup whose drawing is malformed", async () => {
    const backup = {
      app: defaultState(),
      tables: defaultTablesState(),
      wrap: false,
      drawing: { drawings: [{ id: 1, name: "x", counter: 1, shapes: [{ id: 1, kind: "star" }] }], activeId: 1, counter: 1 },
    };
    const reloaded = vi.fn();
    window.addEventListener("duhlupa-data-changed", reloaded);
    render(<Settings />);
    fireEvent.click(await screen.findByLabelText("Settings"));
    await screen.findByText("Accent color");
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File([JSON.stringify(backup)], "bad.json", {
      type: "application/json",
    });
    fireEvent.change(input, { target: { files: [file] } });
    await new Promise((resolve) => setTimeout(resolve, 50));
    window.removeEventListener("duhlupa-data-changed", reloaded);
    expect(reloaded).not.toHaveBeenCalled();
    await initStorage();
    expect(initialDrawingState().drawings[0].name).not.toBe("x");
  });
});
