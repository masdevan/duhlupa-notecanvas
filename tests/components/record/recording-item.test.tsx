import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import RecordingItem from "../../../components/record/recording-item";
import type { Recording } from "../../../lib/types";

const RECORDING: Recording = {
  id: 1,
  folderId: 1,
  name: "Standup",
  createdAt: new Date(2026, 11, 11, 9, 5).getTime(),
  durationMs: 65_000,
  mimeType: "audio/webm",
  size: 2048,
};

function renderItem(overrides: Partial<Parameters<typeof RecordingItem>[0]> = {}) {
  const props = {
    recording: RECORDING,
    active: false,
    playing: false,
    currentMs: 0,
    failed: false,
    downloadDisabled: false,
    onToggle: vi.fn(),
    onDownload: vi.fn(),
    onDelete: vi.fn(),
    ...overrides,
  };
  render(
    <ul>
      <RecordingItem {...props} />
    </ul>,
  );
  return props;
}

describe("RecordingItem", () => {
  it("shows the name, date, duration and size", () => {
    renderItem();
    expect(screen.getByText("Standup")).toBeInTheDocument();
    expect(screen.getByText(/11 Dec 2026, 09:05/)).toBeInTheDocument();
    expect(screen.getByText(/1:05/)).toBeInTheDocument();
    expect(screen.getByText(/2\.0 KB/)).toBeInTheDocument();
  });

  it("offers play when it is not playing", () => {
    const props = renderItem();
    fireEvent.click(screen.getByLabelText("Play Standup"));
    expect(props.onToggle).toHaveBeenCalledTimes(1);
  });

  it("offers pause while it is playing", () => {
    renderItem({ active: true, playing: true, currentMs: 1000 });
    expect(screen.getByLabelText("Pause Standup")).toBeInTheDocument();
    expect(screen.queryByLabelText("Play Standup")).not.toBeInTheDocument();
  });

  it("offers play again while it is paused", () => {
    renderItem({ active: true, playing: false, currentMs: 1000 });
    expect(screen.getByLabelText("Play Standup")).toBeInTheDocument();
  });

  it("shows the position next to the duration while it is the active one", () => {
    renderItem({ active: true, playing: true, currentMs: 5000 });
    expect(screen.getByText(/0:05 \/ 1:05/)).toBeInTheDocument();
  });

  it("does not show a position when it is not active", () => {
    renderItem();
    expect(screen.queryByText(/ \/ /)).not.toBeInTheDocument();
  });

  it("fills the progress bar in proportion to the position", () => {
    renderItem({ active: true, playing: true, currentMs: 32_500 });
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "50");
  });

  it("keeps the progress bar empty when it is not active", () => {
    renderItem({ currentMs: 30_000 });
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  });

  it("never fills the progress bar past the end", () => {
    renderItem({ active: true, playing: true, currentMs: 999_999 });
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");
  });

  it("does not break on a recording with no duration", () => {
    renderItem({
      recording: { ...RECORDING, durationMs: 0 },
      active: true,
      currentMs: 500,
    });
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");
  });

  it("is drawn as a card that stands out from the page", () => {
    renderItem();
    const row = screen.getByText("Standup").closest("li")!;
    expect(row).toHaveClass("border-foreground/15", "bg-foreground/[0.05]", "rounded-sm");
  });

  it("shows a plain progress line instead of a waveform", () => {
    renderItem({ active: true, playing: true, currentMs: RECORDING.durationMs / 4 });
    const track = screen.getByRole("progressbar");
    expect(track.children).toHaveLength(1);
    expect((track.firstElementChild as HTMLElement).style.width).toBe("25%");
    expect(track.firstElementChild).toHaveClass("bg-accent");
  });

  it("offers a download of the recording", () => {
    const props = renderItem();
    fireEvent.click(screen.getByLabelText("Download Standup"));
    expect(props.onDownload).toHaveBeenCalledTimes(1);
  });

  it("disables the download while another download is running", () => {
    const props = renderItem({ downloadDisabled: true });
    const button = screen.getByLabelText("Download Standup");
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(props.onDownload).not.toHaveBeenCalled();
  });

  it("shows an alert when the audio is not available", () => {
    renderItem({ failed: true });
    expect(screen.getByRole("alert")).toHaveTextContent("Audio is not available");
  });

  it("shows no alert normally", () => {
    renderItem();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("asks to delete the recording", () => {
    const props = renderItem();
    fireEvent.click(screen.getByLabelText("Delete Standup"));
    expect(props.onDelete).toHaveBeenCalledTimes(1);
    expect(props.onToggle).not.toHaveBeenCalled();
  });

  it("uses finger sized buttons", () => {
    renderItem();
    expect(screen.getByLabelText("Play Standup")).toHaveClass("h-10", "w-10");
    expect(screen.getByLabelText("Delete Standup")).toHaveClass("h-10", "w-10");
    expect(screen.getByLabelText("Download Standup")).toHaveClass("h-10", "w-10");
  });

  it("shrinks the buttons for a precise pointer", () => {
    renderItem();
    for (const label of ["Play Standup", "Download Standup", "Delete Standup"]) {
      expect(screen.getByLabelText(label)).toHaveClass(
        "[@media(pointer:fine)]:h-8",
        "[@media(pointer:fine)]:w-8",
      );
    }
  });
});
