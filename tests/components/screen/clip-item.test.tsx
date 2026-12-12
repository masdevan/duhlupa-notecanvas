import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import ClipItem from "../../../components/screen/clip-item";
import type { VideoClip } from "../../../lib/types";

const clip: VideoClip = {
  id: 1,
  folderId: 1,
  name: "Demo",
  createdAt: new Date(2026, 11, 11, 9, 30).getTime(),
  durationMs: 65_000,
  mimeType: "video/webm",
  size: 2 * 1024 * 1024,
};

function renderItem(downloadDisabled = false) {
  const props = {
    onPlay: vi.fn(),
    onDownload: vi.fn(),
    onDelete: vi.fn(),
  };
  render(
    <ul>
      <ClipItem clip={clip} downloadDisabled={downloadDisabled} {...props} />
    </ul>,
  );
  return props;
}

describe("ClipItem", () => {
  it("shows the name, date, duration and size", () => {
    renderItem();
    expect(screen.getByText("Demo")).toBeInTheDocument();
    expect(screen.getByText(/11 Dec 2026, 09:30 · 1:05 · 2\.0 MB/)).toBeInTheDocument();
  });

  it("plays, downloads and deletes", () => {
    const props = renderItem();
    fireEvent.click(screen.getByLabelText("Play Demo"));
    fireEvent.click(screen.getByLabelText("Download Demo"));
    fireEvent.click(screen.getByLabelText("Delete Demo"));
    expect(props.onPlay).toHaveBeenCalledTimes(1);
    expect(props.onDownload).toHaveBeenCalledTimes(1);
    expect(props.onDelete).toHaveBeenCalledTimes(1);
  });

  it("disables only the download while a download is running", () => {
    const props = renderItem(true);
    expect(screen.getByLabelText("Download Demo")).toBeDisabled();
    fireEvent.click(screen.getByLabelText("Download Demo"));
    expect(props.onDownload).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Play Demo")).toBeEnabled();
    expect(screen.getByLabelText("Delete Demo")).toBeEnabled();
  });
});
