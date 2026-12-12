import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import RecordControls from "../../../components/screen/record-controls";

function renderControls(overrides: Partial<Parameters<typeof RecordControls>[0]> = {}) {
  const props = {
    status: "idle" as const,
    elapsedMs: 0,
    summary: "Screen + camera + microphone",
    error: null as string | null,
    supported: true,
    onStart: vi.fn(),
    onStop: vi.fn(),
    onCancel: vi.fn(),
    ...overrides,
  };
  render(<RecordControls {...props} />);
  return props;
}

describe("RecordControls", () => {
  it("starts a recording from the idle state", () => {
    const props = renderControls();
    expect(screen.getByText(/Ready to record/)).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Start recording"));
    expect(props.onStart).toHaveBeenCalledTimes(1);
  });

  it("describes what will be recorded", () => {
    renderControls();
    expect(screen.getByText(/Screen \+ camera \+ microphone/)).toBeInTheDocument();
  });

  it("shows the elapsed time", () => {
    renderControls({ status: "recording", elapsedMs: 65_000 });
    expect(screen.getByLabelText("Elapsed time")).toHaveTextContent("1:05");
  });

  it("offers stop and cancel while recording", () => {
    const props = renderControls({ status: "recording" });
    expect(screen.getByText(/Recording\.\.\./)).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Stop recording"));
    fireEvent.click(screen.getByLabelText("Cancel recording"));
    expect(props.onStop).toHaveBeenCalledTimes(1);
    expect(props.onCancel).toHaveBeenCalledTimes(1);
    expect(props.onStart).not.toHaveBeenCalled();
  });

  it("hides cancel when not recording", () => {
    renderControls({ status: "saving" });
    expect(screen.queryByLabelText("Cancel recording")).not.toBeInTheDocument();
  });

  it.each(["starting", "saving"] as const)("disables the button while %s", (status) => {
    renderControls({ status });
    expect(screen.getByLabelText("Start recording")).toBeDisabled();
  });

  it("is disabled when recording is not supported", () => {
    renderControls({ supported: false });
    expect(screen.getByLabelText("Start recording")).toBeDisabled();
    expect(screen.getByText(/Not supported in this browser/)).toBeInTheDocument();
  });

  it("shows an error", () => {
    renderControls({ error: "Could not start" });
    expect(screen.getByRole("alert")).toHaveTextContent("Could not start");
  });
});
