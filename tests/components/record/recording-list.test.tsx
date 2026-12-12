import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import RecordingList from "../../../components/record/recording-list";
import type { Recording } from "../../../lib/types";

function recording(id: number): Recording {
  return {
    id,
    folderId: 1,
    name: `Take ${id}`,
    createdAt: id,
    durationMs: 10_000,
    mimeType: "audio/webm",
    size: 100,
  };
}

const IDLE_PLAYER = { activeId: null, playing: false, currentMs: 0, failedId: null };

function renderList(
  recordings: Recording[],
  player: Parameters<typeof RecordingList>[0]["player"] = IDLE_PLAYER,
  downloadDisabled = false,
) {
  const props = { onToggle: vi.fn(), onDownload: vi.fn(), onDelete: vi.fn() };
  render(
    <RecordingList
      recordings={recordings}
      player={player}
      downloadDisabled={downloadDisabled}
      {...props}
    />,
  );
  return props;
}

describe("RecordingList", () => {
  it("shows an empty message without recordings", () => {
    renderList([]);
    expect(screen.getByText("No recordings yet")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("lists the recordings in the given order", () => {
    renderList([recording(3), recording(1), recording(2)]);
    const names = screen
      .getAllByRole("listitem")
      .map((item) => item.querySelector("p")?.textContent);
    expect(names).toEqual(["Take 3", "Take 1", "Take 2"]);
  });

  it("leaves room under the list for the settings button", () => {
    renderList([recording(1)]);
    expect(screen.getByRole("list").parentElement).toHaveClass("pb-16");
  });

  it("plays and deletes the clicked recording", () => {
    const props = renderList([recording(1), recording(2)]);
    fireEvent.click(screen.getByLabelText("Play Take 2"));
    fireEvent.click(screen.getByLabelText("Delete Take 1"));
    expect(props.onToggle).toHaveBeenCalledWith(recording(2));
    expect(props.onDelete).toHaveBeenCalledWith(recording(1));
  });

  it("marks only the active recording as playing", () => {
    renderList([recording(1), recording(2)], {
      activeId: 2,
      playing: true,
      currentMs: 2500,
      failedId: null,
    });
    expect(screen.getByLabelText("Pause Take 2")).toBeInTheDocument();
    expect(screen.getByLabelText("Play Take 1")).toBeInTheDocument();
    const bars = screen.getAllByRole("progressbar");
    expect(bars[0]).toHaveAttribute("aria-valuenow", "0");
    expect(bars[1]).toHaveAttribute("aria-valuenow", "25");
  });

  it("keeps a paused recording marked as active", () => {
    renderList([recording(1)], {
      activeId: 1,
      playing: false,
      currentMs: 5000,
      failedId: null,
    });
    expect(screen.getByLabelText("Play Take 1")).toBeInTheDocument();
    expect(screen.getByText(/0:05 \/ 0:10/)).toBeInTheDocument();
  });

  it("downloads the clicked recording", () => {
    const props = renderList([recording(1), recording(2)]);
    fireEvent.click(screen.getByLabelText("Download Take 2"));
    expect(props.onDownload).toHaveBeenCalledWith(recording(2));
  });

  it("disables every download while a download is running", () => {
    renderList([recording(1), recording(2)], IDLE_PLAYER, true);
    expect(screen.getByLabelText("Download Take 1")).toBeDisabled();
    expect(screen.getByLabelText("Download Take 2")).toBeDisabled();
  });

  it("separates the recordings so each one is its own card", () => {
    renderList([recording(1), recording(2)]);
    expect(screen.getByRole("list")).toHaveClass("space-y-2");
    for (const item of screen.getAllByRole("listitem")) {
      expect(item).toHaveClass("border", "rounded-sm");
    }
  });

  it("shows the failure only on the recording that failed", () => {
    renderList([recording(1), recording(2)], {
      activeId: null,
      playing: false,
      currentMs: 0,
      failedId: 2,
    });
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });
});
