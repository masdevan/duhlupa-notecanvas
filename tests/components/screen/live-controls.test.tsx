import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import LiveControls from "../../../components/screen/live-controls";
import {
  DEFAULT_CAPTURE_SETTINGS,
  PRESET_PLACEMENTS,
  type CaptureSettings,
} from "../../../lib/capture-settings";

function renderControls(patch: Partial<CaptureSettings> = {}) {
  const settings = { ...DEFAULT_CAPTURE_SETTINGS, ...patch };
  const onChange = vi.fn();
  const view = render(<LiveControls settings={settings} onChange={onChange} />);
  return { onChange, view };
}

function choose(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe("LiveControls", () => {
  it("offers the camera position for a screen recording with a camera", () => {
    renderControls();
    expect(screen.getByLabelText("Camera position")).toHaveValue("bottom-left");
    expect(screen.queryByLabelText("Logo position")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Timer style")).not.toBeInTheDocument();
  });

  it("moves the camera to the chosen corner", () => {
    const { onChange } = renderControls();
    choose("Camera position", "top-right");
    expect(onChange).toHaveBeenCalledWith({ cameraPlacement: PRESET_PLACEMENTS["top-right"] });
  });

  it("shows a custom position and keeps it when chosen again", () => {
    const { onChange } = renderControls({ cameraPlacement: { x: 0.4, y: 0.6 } });
    expect(screen.getByLabelText("Camera position")).toHaveValue("custom");
    choose("Camera position", "custom");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("offers the logo position only when there is a logo", () => {
    const { onChange } = renderControls({ logo: "data:image/png;base64,AAAA" });
    expect(screen.getByLabelText("Logo position")).toHaveValue("top-right");
    choose("Logo position", "bottom-left");
    expect(onChange).toHaveBeenCalledWith({ logoPlacement: PRESET_PLACEMENTS["bottom-left"] });
  });

  it("offers the timer style only when the timer is on", () => {
    const { onChange } = renderControls({ timer: true, timerStyle: "red" });
    expect(screen.getByLabelText("Timer style")).toHaveValue("red");
    choose("Timer style", "outline");
    expect(onChange).toHaveBeenCalledWith({ timerStyle: "outline" });
  });

  it("has no camera position for a camera only recording", () => {
    renderControls({ source: "camera", timer: true });
    expect(screen.queryByLabelText("Camera position")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Timer style")).toBeInTheDocument();
  });

  it("has no camera position when the camera bubble is off", () => {
    renderControls({ camera: false, timer: true });
    expect(screen.queryByLabelText("Camera position")).not.toBeInTheDocument();
  });

  it("shows nothing when there is nothing to move or change", () => {
    const { view } = renderControls({ camera: false });
    expect(view.container).toBeEmptyDOMElement();
  });
});
