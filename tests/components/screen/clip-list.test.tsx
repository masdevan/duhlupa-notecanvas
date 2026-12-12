import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import ClipList from "../../../components/screen/clip-list";
import type { VideoClip } from "../../../lib/types";

function makeClip(id: number, name: string): VideoClip {
  return { id, folderId: 1, name, createdAt: id, durationMs: 1000, mimeType: "video/webm", size: 10 };
}

function renderList(clips: VideoClip[], downloadDisabled = false) {
  const props = { onPlay: vi.fn(), onDownload: vi.fn(), onDelete: vi.fn() };
  render(<ClipList clips={clips} downloadDisabled={downloadDisabled} {...props} />);
  return props;
}

describe("ClipList", () => {
  it("shows an empty state", () => {
    renderList([]);
    expect(screen.getByText("No videos yet")).toBeInTheDocument();
  });

  it("lists the clips in the given order", () => {
    renderList([makeClip(2, "Second"), makeClip(1, "First")]);
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("Second");
    expect(items[1]).toHaveTextContent("First");
  });

  it("passes the chosen clip to the handlers", () => {
    const first = makeClip(1, "First");
    const second = makeClip(2, "Second");
    const props = renderList([first, second]);
    fireEvent.click(screen.getByLabelText("Play Second"));
    fireEvent.click(screen.getByLabelText("Download First"));
    fireEvent.click(screen.getByLabelText("Delete Second"));
    expect(props.onPlay).toHaveBeenCalledWith(second);
    expect(props.onDownload).toHaveBeenCalledWith(first);
    expect(props.onDelete).toHaveBeenCalledWith(second);
  });

  it("disables downloads while one is running", () => {
    renderList([makeClip(1, "First")], true);
    expect(screen.getByLabelText("Download First")).toBeDisabled();
  });
});
