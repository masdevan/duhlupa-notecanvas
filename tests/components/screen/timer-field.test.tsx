import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import TimerField from "../../../components/screen/timer-field";
import {
  DEFAULT_CAPTURE_SETTINGS,
  type CaptureSettings,
} from "../../../lib/capture-settings";

function renderField(patch: Partial<CaptureSettings> = {}, disabled = false) {
  const settings = { ...DEFAULT_CAPTURE_SETTINGS, timer: true, ...patch };
  const onChange = vi.fn();
  render(<TimerField settings={settings} disabled={disabled} onChange={onChange} />);
  return { settings, onChange };
}

function choose(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe("TimerField", () => {
  it("shows only the toggle while the timer is off", () => {
    renderField({ timer: false });
    expect(screen.getByRole("switch", { name: "Timer" })).toHaveAttribute("aria-checked", "false");
    expect(screen.queryByLabelText("Timer style")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Timer size")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Timer opacity")).not.toBeInTheDocument();
  });

  it("labels the toggle like the other fields", () => {
    renderField({ timer: false });
    expect(screen.getByText("Show")).toBeInTheDocument();
  });

  it("turns the timer on and off", () => {
    const { onChange, settings } = renderField({ timer: false });
    fireEvent.click(screen.getByRole("switch", { name: "Timer" }));
    expect(onChange).toHaveBeenLastCalledWith({ ...settings, timer: true });
  });

  it("shows the current look", () => {
    renderField({ timerStyle: "red", timerSize: "large", timerOpacity: "50" });
    expect(screen.getByLabelText("Timer style")).toHaveValue("red");
    expect(screen.getByLabelText("Timer size")).toHaveValue("large");
    expect(screen.getByLabelText("Timer opacity")).toHaveValue("50");
  });

  it("changes the style, size and opacity", () => {
    const { onChange, settings } = renderField();
    choose("Timer style", "outline");
    expect(onChange).toHaveBeenLastCalledWith({ ...settings, timerStyle: "outline" });
    choose("Timer size", "small");
    expect(onChange).toHaveBeenLastCalledWith({ ...settings, timerSize: "small" });
    choose("Timer opacity", "25");
    expect(onChange).toHaveBeenLastCalledWith({ ...settings, timerOpacity: "25" });
  });

  it("offers every style and opacity", () => {
    renderField();
    const labels = (name: string) =>
      Array.from((screen.getByLabelText(name) as HTMLSelectElement).options).map(
        (option) => option.value,
      );
    expect(labels("Timer style")).toEqual(["pill", "square", "red", "outline", "text"]);
    expect(labels("Timer opacity")).toEqual(["100", "75", "50", "25"]);
  });

  it("disables the controls when disabled", () => {
    renderField({}, true);
    expect(screen.getByLabelText("Timer style")).toBeDisabled();
    expect(screen.getByLabelText("Timer size")).toBeDisabled();
    expect(screen.getByLabelText("Timer opacity")).toBeDisabled();
    expect(screen.getByRole("switch", { name: "Timer" })).toBeDisabled();
  });
});
