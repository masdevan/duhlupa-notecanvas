import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import CapturePreview from "../../../components/screen/capture-preview";
import {
  DEFAULT_CAPTURE_SETTINGS,
  type CaptureSettings,
} from "../../../lib/capture-settings";

const stream = { id: "camera" } as unknown as MediaStream;

function renderPreview(
  patch: Partial<CaptureSettings> = {},
  props: { stream?: MediaStream | null; cameraFailed?: boolean } = {},
) {
  render(
    <CapturePreview
      settings={{ ...DEFAULT_CAPTURE_SETTINGS, ...patch }}
      stream={props.stream === undefined ? null : props.stream}
      cameraFailed={props.cameraFailed ?? false}
    />,
  );
}

describe("CapturePreview", () => {
  it("shows a screen placeholder for screen recording", () => {
    renderPreview();
    expect(screen.getByText("Your screen")).toBeInTheDocument();
    expect(screen.queryByLabelText("Camera preview")).not.toBeInTheDocument();
  });

  it("shows a camera placeholder for camera only recording without a stream", () => {
    renderPreview({ source: "camera" });
    expect(screen.getByText("Your camera")).toBeInTheDocument();
  });

  it("places the camera bubble over the screen", () => {
    renderPreview({ cameraPosition: "top-right", cameraShape: "circle" }, { stream });
    const video = screen.getByLabelText("Camera preview") as HTMLVideoElement;
    expect(video.srcObject).toBe(stream);
    expect(video.style.top).not.toBe("");
    expect(video.style.right).not.toBe("");
    expect(video.style.bottom).toBe("");
    expect(video.style.borderRadius).toBe("9999px");
    expect(screen.getByText("Your screen")).toBeInTheDocument();
  });

  it("anchors the bubble to the bottom left corner", () => {
    renderPreview({ cameraPosition: "bottom-left" }, { stream });
    const video = screen.getByLabelText("Camera preview") as HTMLVideoElement;
    expect(video.style.bottom).not.toBe("");
    expect(video.style.left).not.toBe("");
    expect(video.style.top).toBe("");
  });

  it("rounds the bubble corners for the rounded shape", () => {
    renderPreview({ cameraShape: "rounded" }, { stream });
    const video = screen.getByLabelText("Camera preview") as HTMLVideoElement;
    expect(video.style.borderRadius).toBe("22%");
  });

  it("sizes the bubble by the chosen size", () => {
    renderPreview({ cameraSize: "large" }, { stream });
    const video = screen.getByLabelText("Camera preview") as HTMLVideoElement;
    expect(video.style.height).toBe("36%");
  });

  it("hides the bubble when the camera is off", () => {
    renderPreview({ camera: false }, { stream });
    expect(screen.queryByLabelText("Camera preview")).not.toBeInTheDocument();
  });

  it("fills the preview with the camera for camera only recording", () => {
    renderPreview({ source: "camera" }, { stream });
    const video = screen.getByLabelText("Camera preview") as HTMLVideoElement;
    expect(video.srcObject).toBe(stream);
    expect(video.className).toContain("h-full");
    expect(screen.queryByText("Your camera")).not.toBeInTheDocument();
    expect(screen.queryByText("Your screen")).not.toBeInTheDocument();
  });

  it("warns when the camera is not available", () => {
    renderPreview({}, { cameraFailed: true });
    expect(screen.getByRole("alert")).toHaveTextContent("Camera is not available");
  });
});
