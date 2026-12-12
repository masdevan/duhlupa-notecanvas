import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import CaptureSettingsForm from "../../../components/screen/capture-settings-form";
import {
  DEFAULT_CAPTURE_SETTINGS,
  type CaptureSettings,
} from "../../../lib/capture-settings";

function renderForm(
  patch: Partial<CaptureSettings> = {},
  props: { screenSupported?: boolean; disabled?: boolean } = {},
) {
  const onChange = vi.fn();
  const settings = { ...DEFAULT_CAPTURE_SETTINGS, ...patch };
  render(
    <CaptureSettingsForm
      settings={settings}
      screenSupported={props.screenSupported ?? true}
      disabled={props.disabled ?? false}
      onChange={onChange}
    />,
  );
  return { onChange, settings };
}

function choose(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe("CaptureSettingsForm", () => {
  it("shows every control for screen recording with the camera on", () => {
    renderForm();
    expect(screen.getByLabelText("Source")).toHaveValue("screen");
    expect(screen.getByRole("switch", { name: "Camera" })).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Microphone" })).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "System audio" })).toBeInTheDocument();
    expect(screen.getByLabelText("Position")).toHaveValue("bottom-left");
    expect(screen.getByLabelText("Shape")).toHaveValue("circle");
    expect(screen.getByLabelText("Size")).toHaveValue("medium");
  });

  it("hides the camera options when the camera is off", () => {
    renderForm({ camera: false });
    expect(screen.queryByLabelText("Position")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Shape")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Size")).not.toBeInTheDocument();
  });

  it("offers only the microphone for camera only recording", () => {
    renderForm({ source: "camera" });
    expect(screen.getByRole("switch", { name: "Microphone" })).toBeInTheDocument();
    expect(screen.queryByRole("switch", { name: "Camera" })).not.toBeInTheDocument();
    expect(screen.queryByRole("switch", { name: "System audio" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Position")).not.toBeInTheDocument();
  });

  it("hides the screen source when screen capture is unsupported", () => {
    renderForm({ source: "camera" }, { screenSupported: false });
    const options = within(screen.getByLabelText("Source")).getAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual(["Camera only"]);
  });

  it("changes the source", () => {
    const { onChange, settings } = renderForm();
    choose("Source", "camera");
    expect(onChange).toHaveBeenCalledWith({ ...settings, source: "camera" });
  });

  it("toggles the camera, microphone and system audio", () => {
    const { onChange, settings } = renderForm();
    fireEvent.click(screen.getByRole("switch", { name: "Camera" }));
    expect(onChange).toHaveBeenLastCalledWith({ ...settings, camera: false });
    fireEvent.click(screen.getByRole("switch", { name: "Microphone" }));
    expect(onChange).toHaveBeenLastCalledWith({ ...settings, microphone: false });
    fireEvent.click(screen.getByRole("switch", { name: "System audio" }));
    expect(onChange).toHaveBeenLastCalledWith({ ...settings, systemAudio: true });
  });

  it("changes the camera position, shape and size", () => {
    const { onChange, settings } = renderForm();
    choose("Position", "top-right");
    expect(onChange).toHaveBeenLastCalledWith({ ...settings, cameraPosition: "top-right" });
    choose("Shape", "rounded");
    expect(onChange).toHaveBeenLastCalledWith({ ...settings, cameraShape: "rounded" });
    choose("Size", "large");
    expect(onChange).toHaveBeenLastCalledWith({ ...settings, cameraSize: "large" });
  });

  it("disables every control when disabled", () => {
    renderForm({}, { disabled: true });
    ["Source", "Position", "Shape", "Size"].forEach((label) =>
      expect(screen.getByLabelText(label)).toBeDisabled(),
    );
    screen.getAllByRole("switch").forEach((toggle) => expect(toggle).toBeDisabled());
  });
});
