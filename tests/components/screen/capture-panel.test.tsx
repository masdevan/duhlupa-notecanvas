import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import CapturePanel from "../../../components/screen/capture-panel";
import {
  DEFAULT_CAPTURE_SETTINGS,
  type CaptureSettings,
} from "../../../lib/capture-settings";
import { openCamera } from "../../../lib/media-capture";

vi.mock("../../../lib/media-capture", () => ({
  openCamera: vi.fn(),
  stopStream: vi.fn(),
}));

const openCameraMock = vi.mocked(openCamera);

function renderPanel(
  overrides: Partial<Parameters<typeof CapturePanel>[0]> = {},
  patch: Partial<CaptureSettings> = {},
) {
  const props = {
    settings: { ...DEFAULT_CAPTURE_SETTINGS, ...patch },
    status: "idle" as const,
    elapsedMs: 0,
    error: null as string | null,
    supported: true,
    screenSupported: true,
    previewCanvas: null as HTMLCanvasElement | null,
    onLiveChange: vi.fn(),
    onSettingsChange: vi.fn(),
    onStart: vi.fn(),
    onStop: vi.fn(),
    ...overrides,
  };
  render(<CapturePanel {...props} />);
  return props;
}

describe("CapturePanel", () => {
  beforeEach(() => {
    openCameraMock.mockReset();
    openCameraMock.mockResolvedValue({ id: "camera" } as unknown as MediaStream);
  });

  it("shows the settings, preview and controls when idle", async () => {
    renderPanel();
    expect(screen.getByLabelText("Source")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Recording preview" })).toBeInTheDocument();
    expect(screen.getByLabelText("Start recording")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText("Camera preview")).toBeInTheDocument());
  });

  it("summarizes the capture in the controls", () => {
    renderPanel({}, { microphone: false });
    expect(screen.getByText(/Screen \+ camera \+ no microphone/)).toBeInTheDocument();
  });

  it("forwards settings changes and recording actions", () => {
    const props = renderPanel();
    fireEvent.change(screen.getByLabelText("Source"), { target: { value: "camera" } });
    expect(props.onSettingsChange).toHaveBeenCalledWith({
      ...DEFAULT_CAPTURE_SETTINGS,
      source: "camera",
    });
    fireEvent.click(screen.getByLabelText("Start recording"));
    expect(props.onStart).toHaveBeenCalledTimes(1);
  });

  it("saves a new bubble position when it is moved in the preview", async () => {
    const props = renderPanel();
    const bubble = await screen.findByRole("button", { name: "Camera bubble" });
    fireEvent.keyDown(bubble, { key: "ArrowRight" });
    expect(props.onSettingsChange).toHaveBeenCalledWith({
      ...DEFAULT_CAPTURE_SETTINGS,
      cameraPlacement: { x: 0.04, y: 1 },
    });
  });

  it("saves a new logo position when it is moved in the preview", async () => {
    const props = renderPanel({}, { logo: "data:image/png;base64,AAAA" });
    const logo = await screen.findByRole("button", { name: "Logo" });
    fireEvent.keyDown(logo, { key: "ArrowLeft" });
    expect(props.onSettingsChange).toHaveBeenCalledWith(
      expect.objectContaining({ logoPlacement: { x: 0.96, y: 0 } }),
    );
  });

  it("does not open the camera when it is not used", () => {
    renderPanel({}, { camera: false });
    expect(openCameraMock).not.toHaveBeenCalled();
  });

  it("does not open the camera when recording is unsupported", () => {
    renderPanel({ supported: false });
    expect(openCameraMock).not.toHaveBeenCalled();
  });

  it("hides the settings and releases the camera while recording", () => {
    const props = renderPanel({ status: "recording", elapsedMs: 3000 });
    expect(screen.queryByLabelText("Source")).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Recording preview" })).not.toBeInTheDocument();
    expect(openCameraMock).not.toHaveBeenCalled();
    fireEvent.click(screen.getByLabelText("Stop recording"));
    expect(props.onStop).toHaveBeenCalledTimes(1);
    expect(screen.queryByLabelText("Cancel recording")).not.toBeInTheDocument();
  });

  it("shows the live preview, stop and then the live controls while recording", () => {
    const canvas = document.createElement("canvas");
    const props = renderPanel({ status: "recording", previewCanvas: canvas });
    const preview = screen.getByLabelText("Live preview");
    const controls = screen.getByLabelText("Camera position");
    const stop = screen.getByLabelText("Stop recording");
    expect(preview).toContainElement(canvas);
    expect(preview.compareDocumentPosition(stop) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(stop.compareDocumentPosition(controls) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.change(controls, { target: { value: "top-left" } });
    expect(props.onLiveChange).toHaveBeenCalledWith({ cameraPlacement: { x: 0, y: 0 } });
  });

  it("shows no live preview without a canvas", () => {
    renderPanel({ status: "recording" });
    expect(screen.queryByLabelText("Live preview")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Camera position")).toBeInTheDocument();
  });

  it.each(["idle", "starting", "saving"] as const)(
    "shows no live preview or live controls while %s",
    (status) => {
      renderPanel({ status, previewCanvas: document.createElement("canvas") });
      expect(screen.queryByLabelText("Live preview")).not.toBeInTheDocument();
      expect(screen.queryByLabelText("Camera position")).not.toBeInTheDocument();
    },
  );

  it("shows an error", () => {
    renderPanel({ error: "Something failed" });
    expect(screen.getByRole("alert")).toHaveTextContent("Something failed");
  });

  it("warns when the preview camera fails", async () => {
    openCameraMock.mockRejectedValue(new Error("denied"));
    renderPanel();
    expect(await screen.findByText("Camera is not available")).toBeInTheDocument();
  });
});
