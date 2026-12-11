import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import RecorderPanel from "../../../components/record/recorder-panel";

function renderPanel(overrides: Partial<Parameters<typeof RecorderPanel>[0]> = {}) {
  const props = {
    status: "idle" as const,
    elapsedMs: 0,
    levels: [] as number[],
    error: null as string | null,
    supported: true,
    onStart: vi.fn(),
    onStop: vi.fn(),
    onCancel: vi.fn(),
    ...overrides,
  };
  render(<RecorderPanel {...props} />);
  return props;
}

describe("RecorderPanel", () => {
  it("starts a recording from the idle state", () => {
    const props = renderPanel();
    expect(screen.getByText("Tap to record")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Start recording"));
    expect(props.onStart).toHaveBeenCalledTimes(1);
  });

  it("shows the elapsed time", () => {
    renderPanel({ status: "recording", elapsedMs: 65_000 });
    expect(screen.getByLabelText("Elapsed time")).toHaveTextContent("1:05");
  });

  it("offers stop and cancel while recording", () => {
    const props = renderPanel({ status: "recording", elapsedMs: 3000 });
    expect(screen.getByText("Recording...")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Stop recording"));
    fireEvent.click(screen.getByLabelText("Cancel recording"));
    expect(props.onStop).toHaveBeenCalledTimes(1);
    expect(props.onCancel).toHaveBeenCalledTimes(1);
    expect(props.onStart).not.toHaveBeenCalled();
  });

  it("shows a live waveform only while recording", () => {
    renderPanel({ status: "recording", levels: [0.2, 0.4] });
    const wave = screen.getByRole("img", { name: "Live input level" });
    expect(wave.children).toHaveLength(48);
  });

  it("does not show the live waveform when idle", () => {
    renderPanel({ levels: [0.2] });
    expect(screen.queryByLabelText("Live input level")).not.toBeInTheDocument();
  });

  it("does not show the live waveform while saving", () => {
    renderPanel({ status: "saving", levels: [0.2] });
    expect(screen.queryByLabelText("Live input level")).not.toBeInTheDocument();
  });

  it("shows the most recent input at the end of the live waveform", () => {
    renderPanel({ status: "recording", levels: [0.01, 0.01, 0.3] });
    const bars = Array.from(
      screen.getByLabelText("Live input level").children,
    ) as HTMLElement[];
    expect(parseInt(bars[47].style.height)).toBeGreaterThan(
      parseInt(bars[46].style.height),
    );
  });

  it("shows a flat live waveform before any sound arrives", () => {
    renderPanel({ status: "recording", levels: [] });
    const heights = Array.from(
      screen.getByLabelText("Live input level").children,
    ).map((bar) => (bar as HTMLElement).style.height);
    expect(new Set(heights).size).toBe(1);
  });

  it("hides cancel when not recording", () => {
    renderPanel();
    expect(screen.queryByLabelText("Cancel recording")).not.toBeInTheDocument();
  });

  it("disables the button while starting", () => {
    renderPanel({ status: "starting" });
    expect(screen.getByLabelText("Start recording")).toBeDisabled();
    expect(screen.getByText("Starting...")).toBeInTheDocument();
  });

  it("disables the button while saving", () => {
    renderPanel({ status: "saving" });
    expect(screen.getByLabelText("Start recording")).toBeDisabled();
    expect(screen.getByText("Saving...")).toBeInTheDocument();
  });

  it("explains when recording is not supported", () => {
    const props = renderPanel({ supported: false });
    expect(
      screen.getByText("Not supported in this browser"),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Start recording")).toBeDisabled();
    fireEvent.click(screen.getByLabelText("Start recording"));
    expect(props.onStart).not.toHaveBeenCalled();
  });

  it("shows an error as an alert", () => {
    renderPanel({ error: "Microphone access was denied." });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Microphone access was denied.",
    );
  });

  it("shows no alert without an error", () => {
    renderPanel();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("uses a finger sized record button", () => {
    renderPanel();
    expect(screen.getByLabelText("Start recording")).toHaveClass("h-14", "w-14");
  });

  it("shrinks the record button and timer for a precise pointer", () => {
    renderPanel();
    expect(screen.getByLabelText("Start recording")).toHaveClass(
      "[@media(pointer:fine)]:h-10",
      "[@media(pointer:fine)]:w-10",
    );
    expect(screen.getByLabelText("Elapsed time")).toHaveClass("[@media(pointer:fine)]:text-lg");
  });
});
