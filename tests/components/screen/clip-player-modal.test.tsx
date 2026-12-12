import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import ClipPlayerModal from "../../../components/screen/clip-player-modal";
import { clearAllData, saveVideoData } from "../../../lib/storage";
import type { VideoClip } from "../../../lib/types";

const clip: VideoClip = {
  id: 1,
  folderId: 1,
  name: "Demo",
  createdAt: 1,
  durationMs: 4000,
  mimeType: "video/webm",
  size: 3,
};

describe("ClipPlayerModal", () => {
  const originalCreate = URL.createObjectURL;
  const originalRevoke = URL.revokeObjectURL;
  let revoke: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    await clearAllData();
    revoke = vi.fn();
    URL.createObjectURL = vi.fn(() => "blob:video-1");
    URL.revokeObjectURL = revoke as unknown as typeof URL.revokeObjectURL;
  });

  afterEach(() => {
    URL.createObjectURL = originalCreate;
    URL.revokeObjectURL = originalRevoke;
  });

  it("shows a loading state and then the video", async () => {
    await saveVideoData({ id: 1, mimeType: "video/webm", data: new Uint8Array([1]).buffer });
    render(<ClipPlayerModal clip={clip} onClose={vi.fn()} />);
    expect(screen.getByRole("dialog", { name: "Demo" })).toBeInTheDocument();
    expect(screen.getByText("Loading...")).toBeInTheDocument();
    const video = await screen.findByLabelText("Video player");
    expect(video).toHaveAttribute("src", "blob:video-1");
    expect(video).toHaveAttribute("controls");
    expect(screen.queryByText("Loading...")).not.toBeInTheDocument();
  });

  it("reveals an unknown duration when the metadata loads", async () => {
    await saveVideoData({ id: 1, mimeType: "video/webm", data: new Uint8Array([1]).buffer });
    render(<ClipPlayerModal clip={clip} onClose={vi.fn()} />);
    const video = (await screen.findByLabelText("Video player")) as HTMLVideoElement;
    Object.defineProperty(video, "duration", { value: Infinity, configurable: true });
    let currentTime = 0;
    Object.defineProperty(video, "currentTime", {
      get: () => currentTime,
      set: (value: number) => {
        currentTime = value;
      },
      configurable: true,
    });
    fireEvent.loadedMetadata(video);
    expect(currentTime).toBe(Number.MAX_SAFE_INTEGER);
    fireEvent.timeUpdate(video);
    expect(currentTime).toBe(0);
  });

  it("explains when the video is not available", async () => {
    render(<ClipPlayerModal clip={clip} onClose={vi.fn()} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Video is not available");
    expect(screen.queryByLabelText("Video player")).not.toBeInTheDocument();
  });

  it("closes from the close button and the backdrop but not from the panel", async () => {
    await saveVideoData({ id: 1, mimeType: "video/webm", data: new Uint8Array([1]).buffer });
    const onClose = vi.fn();
    const { container } = render(<ClipPlayerModal clip={clip} onClose={onClose} />);
    await screen.findByLabelText("Video player");
    fireEvent.click(screen.getByRole("dialog"));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByLabelText("Close player"));
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(container.firstElementChild as Element);
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("releases the video url when it closes", async () => {
    await saveVideoData({ id: 1, mimeType: "video/webm", data: new Uint8Array([1]).buffer });
    const { unmount } = render(<ClipPlayerModal clip={clip} onClose={vi.fn()} />);
    await screen.findByLabelText("Video player");
    unmount();
    expect(revoke).toHaveBeenCalledWith("blob:video-1");
  });
});
