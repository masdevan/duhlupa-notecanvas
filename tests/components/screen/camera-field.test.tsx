import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import CameraField from "../../../components/screen/camera-field";
import {
  DEFAULT_CAPTURE_SETTINGS,
  PRESET_PLACEMENTS,
  type CaptureSettings,
} from "../../../lib/capture-settings";

const POSITIONS = [
  { value: "top-left", label: "Top left" },
  { value: "bottom-right", label: "Bottom right" },
  { value: "custom", label: "Custom" },
] as const;
const SIZES = [
  { value: "small", label: "Small" },
  { value: "large", label: "Large" },
] as const;

function renderField(patch: Partial<CaptureSettings> = {}, disabled = false) {
  const settings = { ...DEFAULT_CAPTURE_SETTINGS, camera: true, ...patch };
  const onChange = vi.fn();
  render(
    <CameraField
      settings={settings}
      positionOptions={POSITIONS}
      sizeOptions={SIZES}
      disabled={disabled}
      onChange={onChange}
    />,
  );
  return { settings, onChange };
}

describe("CameraField", () => {
  it("shows only the labelled toggle while the camera is off", () => {
    renderField({ camera: false });
    expect(screen.getByText("Show")).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Camera" })).toHaveAttribute("aria-checked", "false");
    expect(screen.queryByLabelText("Position")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Shape")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Size")).not.toBeInTheDocument();
  });

  it("turns the camera on and off", () => {
    const { onChange, settings } = renderField({ camera: false });
    fireEvent.click(screen.getByRole("switch", { name: "Camera" }));
    expect(onChange).toHaveBeenLastCalledWith({ ...settings, camera: true });
  });

  it("places the options after the toggle", () => {
    renderField();
    const labels = Array.from(document.querySelectorAll("span.mb-1")).map(
      (element) => element.textContent,
    );
    expect(labels).toEqual(["Show", "Position", "Shape", "Size"]);
  });

  it("changes position, shape and size", () => {
    const { onChange, settings } = renderField();
    fireEvent.change(screen.getByLabelText("Position"), { target: { value: "top-left" } });
    expect(onChange).toHaveBeenLastCalledWith({
      ...settings,
      cameraPlacement: PRESET_PLACEMENTS["top-left"],
    });
    fireEvent.change(screen.getByLabelText("Shape"), { target: { value: "rounded" } });
    expect(onChange).toHaveBeenLastCalledWith({ ...settings, cameraShape: "rounded" });
    fireEvent.change(screen.getByLabelText("Size"), { target: { value: "large" } });
    expect(onChange).toHaveBeenLastCalledWith({ ...settings, cameraSize: "large" });
  });

  it("keeps a custom placement when custom is chosen", () => {
    const { onChange } = renderField({ cameraPlacement: { x: 0.31, y: 0.42 } });
    expect(screen.getByLabelText("Position")).toHaveValue("custom");
    fireEvent.change(screen.getByLabelText("Position"), { target: { value: "custom" } });
    expect(onChange).not.toHaveBeenCalled();
  });

  it("disables the controls when disabled", () => {
    renderField({}, true);
    expect(screen.getByRole("switch", { name: "Camera" })).toBeDisabled();
    expect(screen.getByLabelText("Position")).toBeDisabled();
    expect(screen.getByLabelText("Shape")).toBeDisabled();
    expect(screen.getByLabelText("Size")).toBeDisabled();
  });
});
