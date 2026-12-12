import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import CaptureSettingsForm from "../../../components/screen/capture-settings-form";
import { readLogoFile } from "../../../lib/logo-image";
import {
  DEFAULT_CAPTURE_SETTINGS,
  PRESET_PLACEMENTS,
  type CaptureSettings,
} from "../../../lib/capture-settings";

vi.mock("../../../lib/logo-image", () => ({ readLogoFile: vi.fn() }));

const LOGO = "data:image/png;base64,AAAA";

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
  beforeEach(() => {
    vi.mocked(readLogoFile).mockReset();
  });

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
    expect(onChange).toHaveBeenLastCalledWith({
      ...settings,
      cameraPlacement: PRESET_PLACEMENTS["top-right"],
    });
    choose("Shape", "rounded");
    expect(onChange).toHaveBeenLastCalledWith({ ...settings, cameraShape: "rounded" });
    choose("Size", "large");
    expect(onChange).toHaveBeenLastCalledWith({ ...settings, cameraSize: "large" });
  });

  it("shows a dragged camera position as custom", () => {
    renderForm({ cameraPlacement: { x: 0.4, y: 0.6 } });
    expect(screen.getByLabelText("Position")).toHaveValue("custom");
  });

  it("keeps a custom camera position when custom is picked", () => {
    const { onChange } = renderForm({ cameraPlacement: { x: 0.4, y: 0.6 } });
    choose("Position", "custom");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("toggles the timer", () => {
    const { onChange, settings } = renderForm();
    const toggle = screen.getByRole("switch", { name: "Timer" });
    expect(toggle).toHaveAttribute("aria-checked", "false");
    fireEvent.click(toggle);
    expect(onChange).toHaveBeenLastCalledWith({ ...settings, timer: true });
  });

  it("offers the timer for camera only recording too", () => {
    renderForm({ source: "camera" });
    expect(screen.getByRole("switch", { name: "Timer" })).toBeInTheDocument();
  });

  it("offers adding a logo and hides the logo options until there is one", () => {
    renderForm();
    expect(screen.getByRole("button", { name: "Add logo" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Logo position")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Logo size")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Remove logo" })).not.toBeInTheDocument();
  });

  it("opens the file picker from the logo button", () => {
    renderForm();
    const input = screen.getByLabelText("Logo file") as HTMLInputElement;
    const click = vi.spyOn(input, "click");
    fireEvent.click(screen.getByRole("button", { name: "Add logo" }));
    expect(click).toHaveBeenCalledTimes(1);
    expect(input.accept).toBe("image/*");
  });

  it("stores the chosen logo", async () => {
    vi.mocked(readLogoFile).mockResolvedValue(LOGO);
    const { onChange, settings } = renderForm();
    const file = new File(["x"], "logo.png", { type: "image/png" });
    fireEvent.change(screen.getByLabelText("Logo file"), { target: { files: [file] } });
    await waitFor(() =>
      expect(onChange).toHaveBeenCalledWith({ ...settings, logo: LOGO }),
    );
    expect(readLogoFile).toHaveBeenCalledWith(file);
  });

  it("ignores an empty file selection", () => {
    renderForm();
    fireEvent.change(screen.getByLabelText("Logo file"), { target: { files: [] } });
    expect(readLogoFile).not.toHaveBeenCalled();
  });

  it("reports an image that cannot be used and clears the message on success", async () => {
    vi.mocked(readLogoFile).mockRejectedValueOnce(new Error("bad"));
    const { onChange } = renderForm();
    const file = new File(["x"], "logo.txt", { type: "text/plain" });
    fireEvent.change(screen.getByLabelText("Logo file"), { target: { files: [file] } });
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not use that image.");
    expect(onChange).not.toHaveBeenCalled();
    vi.mocked(readLogoFile).mockResolvedValueOnce(LOGO);
    fireEvent.change(screen.getByLabelText("Logo file"), { target: { files: [file] } });
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("changes the logo position and size and removes the logo", () => {
    const { onChange, settings } = renderForm({ logo: LOGO });
    expect(screen.getByRole("button", { name: "Change logo" })).toBeInTheDocument();
    expect(screen.getByLabelText("Logo position")).toHaveValue("top-right");
    choose("Logo position", "bottom-left");
    expect(onChange).toHaveBeenLastCalledWith({
      ...settings,
      logoPlacement: PRESET_PLACEMENTS["bottom-left"],
    });
    choose("Logo size", "small");
    expect(onChange).toHaveBeenLastCalledWith({ ...settings, logoSize: "small" });
    fireEvent.click(screen.getByRole("button", { name: "Remove logo" }));
    expect(onChange).toHaveBeenLastCalledWith({ ...settings, logo: null });
  });

  it("shows a dragged logo position as custom and keeps it when custom is picked", () => {
    const { onChange } = renderForm({ logo: LOGO, logoPlacement: { x: 0.3, y: 0.3 } });
    expect(screen.getByLabelText("Logo position")).toHaveValue("custom");
    choose("Logo position", "custom");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("disables the logo controls when disabled", () => {
    renderForm({ logo: LOGO }, { disabled: true });
    expect(screen.getByRole("button", { name: "Change logo" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Remove logo" })).toBeDisabled();
    expect(screen.getByLabelText("Logo position")).toBeDisabled();
    expect(screen.getByLabelText("Logo size")).toBeDisabled();
  });

  it("shows the timer look controls only while the timer is on", () => {
    renderForm();
    expect(screen.queryByLabelText("Timer style")).not.toBeInTheDocument();
    cleanup();
    renderForm({ timer: true });
    expect(screen.getByLabelText("Timer style")).toBeInTheDocument();
    expect(screen.getByLabelText("Timer size")).toBeInTheDocument();
    expect(screen.getByLabelText("Timer opacity")).toBeInTheDocument();
  });

  it("changes the timer look", () => {
    const { onChange, settings } = renderForm({ timer: true });
    choose("Timer style", "text");
    expect(onChange).toHaveBeenLastCalledWith({ ...settings, timerStyle: "text" });
    choose("Timer opacity", "75");
    expect(onChange).toHaveBeenLastCalledWith({ ...settings, timerOpacity: "75" });
  });

  it("offers a tiny logo size", () => {
    const { onChange, settings } = renderForm({ logo: LOGO });
    const values = Array.from(
      (screen.getByLabelText("Logo size") as HTMLSelectElement).options,
    ).map((option) => option.value);
    expect(values).toEqual(["tiny", "small", "medium", "large"]);
    choose("Logo size", "tiny");
    expect(onChange).toHaveBeenLastCalledWith({ ...settings, logoSize: "tiny" });
  });

  it("changes the ratio", () => {
    const { onChange, settings } = renderForm();
    expect(screen.getByLabelText("Ratio")).toHaveValue("auto");
    const values = Array.from((screen.getByLabelText("Ratio") as HTMLSelectElement).options).map(
      (option) => option.value,
    );
    expect(values).toEqual(["auto", "landscape", "portrait"]);
    choose("Ratio", "portrait");
    expect(onChange).toHaveBeenLastCalledWith({ ...settings, aspect: "portrait" });
  });

  it("offers the ratio for camera only recording too", () => {
    renderForm({ source: "camera" });
    expect(screen.getByLabelText("Ratio")).toBeInTheDocument();
  });

  it("disables every control when disabled", () => {
    renderForm({}, { disabled: true });
    ["Source", "Position", "Shape", "Size"].forEach((label) =>
      expect(screen.getByLabelText(label)).toBeDisabled(),
    );
    screen.getAllByRole("switch").forEach((toggle) => expect(toggle).toBeDisabled());
  });

  it("offers every countdown choice with five seconds selected by default", () => {
    renderForm();
    const select = screen.getByLabelText("Countdown") as HTMLSelectElement;
    expect(select).toHaveValue("5");
    expect(Array.from(select.options).map((option) => [option.value, option.textContent])).toEqual([
      ["0", "No countdown"],
      ["3", "3 seconds"],
      ["5", "5 seconds"],
      ["10", "10 seconds"],
      ["15", "15 seconds"],
      ["30", "30 seconds"],
    ]);
  });

  it("changes the countdown", () => {
    const { onChange, settings } = renderForm();
    choose("Countdown", "10");
    expect(onChange).toHaveBeenLastCalledWith({ ...settings, countdown: "10" });
  });

  it("shows the countdown for a camera only recording too", () => {
    renderForm({ source: "camera" });
    expect(screen.getByLabelText("Countdown")).toBeInTheDocument();
  });
});
