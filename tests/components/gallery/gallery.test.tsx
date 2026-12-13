import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import {
  addImages,
  emptyFolderManifest,
  fileInput,
  imageFile,
  PNG,
  renderGallery,
  renderSeededGallery,
} from "./helpers";
import { render } from "@testing-library/react";
import { downloadBlob } from "../../../lib/download";
import { exportGalleryFolder } from "../../../lib/gallery-export";
import Gallery from "../../../components/gallery/gallery";
import { addGalleryEntries, addGalleryFolder } from "../../../lib/gallery";
import {
  clearAllData,
  initStorage,
  initialGalleryManifest,
  loadGalleryImages,
  saveGallery,
} from "../../../lib/storage";

vi.mock("../../../lib/download", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../../lib/download")>();
  return { ...actual, downloadBlob: vi.fn() };
});

vi.mock("../../../lib/gallery-export", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../../lib/gallery-export")>();
  return { ...actual, exportGalleryFolder: vi.fn() };
});

const downloadBlobMock = vi.mocked(downloadBlob);
const exportFolderMock = vi.mocked(exportGalleryFolder);

describe("Gallery", () => {
  beforeEach(async () => {
    await clearAllData();
    downloadBlobMock.mockReset();
    exportFolderMock.mockReset();
  });

  it("shows the empty state and both add buttons", async () => {
    await renderGallery();
    expect(screen.getAllByText("Add images")).toHaveLength(2);
    expect(screen.queryByLabelText("Delete all images")).not.toBeInTheDocument();
    expect(screen.getByText("or paste with Ctrl+V")).toBeInTheDocument();
  });

  it("adds an image from the file input", async () => {
    await renderGallery();
    await addImages(imageFile());
    expect(screen.getByAltText("shot.png")).toBeInTheDocument();
  });

  it("ignores files that are not images", async () => {
    await renderGallery();
    const text = new File(["hello"], "note.txt", { type: "text/plain" });
    fireEvent.change(fileInput(), { target: { files: [text] } });
    expect(screen.getByText("No images yet")).toBeInTheDocument();
  });

  it("adds an image pasted from the clipboard", async () => {
    await renderGallery();
    const event = new Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(event, "clipboardData", {
      value: { files: [imageFile("pasted.png")] },
    });
    fireEvent(window, event);
    expect(await screen.findByAltText("pasted.png")).toBeInTheDocument();
  });

  it("deletes an image after confirming", async () => {
    await renderGallery();
    await addImages(imageFile());
    fireEvent.click(await screen.findByLabelText("Delete shot.png"));
    expect(await screen.findByText("Delete this image?")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Delete"));
    expect(await screen.findByText("No images yet")).toBeInTheDocument();
  });

  it("keeps the image when the delete dialog is cancelled", async () => {
    await renderGallery();
    await addImages(imageFile());
    fireEvent.click(await screen.findByLabelText("Delete shot.png"));
    fireEvent.click(await screen.findByText("Cancel"));
    expect(screen.getByAltText("shot.png")).toBeInTheDocument();
  });

  it("persists images to indexeddb", async () => {
    await renderGallery();
    await addImages(imageFile());
    await initStorage();
    const ids = initialGalleryManifest().entries.map((entry) => entry.id);
    expect(ids).toHaveLength(1);
    const stored = await loadGalleryImages(ids);
    expect(stored[0].dataUrl).toBe(PNG);
  });

  it("puts newly added images above the existing ones", async () => {
    await renderGallery();
    await addImages(imageFile("one.png"), imageFile("two.png"));
    await addImages(imageFile("new.png"));
    const order = screen
      .getAllByRole("img")
      .map((element) => element.getAttribute("alt"));
    expect(order).toEqual(["new.png", "one.png", "two.png"]);
  });

  it("scrolls back to the top after adding images", async () => {
    const { container } = await renderGallery();
    const scroller = container.querySelector(
      ".editor-scroll",
    ) as HTMLDivElement;
    scroller.scrollTop = 120;
    await addImages(imageFile());
    expect(scroller.scrollTop).toBe(0);
  });

  it("shows how many images are loaded out of the total", async () => {
    await renderSeededGallery(5);
    expect(screen.getByText("Showing 0 of 5")).toBeInTheDocument();
    expect(screen.getByText("Load more")).toBeInTheDocument();
  });

  it("loads images in pages as the gallery already has them", async () => {
    const count = await renderSeededGallery(5);
    fireEvent.click(screen.getByText("Load more"));
    await screen.findByAltText("seed-4.png");
    expect(screen.getAllByRole("img")).toHaveLength(count);
    expect(screen.queryByText(/Showing/)).not.toBeInTheDocument();
    expect(screen.queryByText("Load more")).not.toBeInTheDocument();
  });

  it("adds a batch of images at once without paging", async () => {
    await renderGallery();
    fireEvent.change(fileInput(), {
      target: {
        files: Array.from({ length: 12 }, (_, index) =>
          imageFile(`batch-${index}.png`),
        ),
      },
    });
    await screen.findByAltText("batch-11.png");
    expect(screen.getAllByRole("img")).toHaveLength(12);
  });

  describe("folders", () => {
    async function renderFolders(manifest = emptyFolderManifest(), images = [] as { id: number; name: string; type: string; dataUrl: string }[]) {
      await saveGallery(manifest, images);
      render(<Gallery />);
      await screen.findByRole("heading", { level: 2 });
    }

    it("starts on an empty folder list", async () => {
      render(<Gallery />);
      expect(await screen.findByText("No folders yet")).toBeInTheDocument();
      expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Images");
    });

    it("creates a folder and opens it", async () => {
      render(<Gallery />);
      await screen.findByText("No folders yet");
      fireEvent.click(screen.getAllByRole("button", { name: "New folder" })[0]);
      const dialog = screen.getByRole("dialog", { name: "New folder" });
      fireEvent.change(dialog.querySelector("input")!, { target: { value: "Holiday" } });
      fireEvent.click(screen.getByRole("button", { name: "Create" }));
      expect(await screen.findByText("No images yet")).toBeInTheDocument();
      expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Holiday");
      expect(initialGalleryManifest().folders.map((folder) => folder.name)).toEqual(["Holiday"]);
    });

    it("lists folders with how many images they hold", async () => {
      const manifest = addGalleryEntries(
        addGalleryFolder(emptyFolderManifest(), "Empty", 2),
        1,
        [1, 2],
      );
      await renderFolders(manifest, [1, 2].map((id) => ({ id, name: `i${id}.png`, type: "image/png", dataUrl: PNG })));
      expect(screen.getByLabelText("Open folder Default")).toHaveTextContent("2 images");
      expect(screen.getByLabelText("Open folder Empty")).toHaveTextContent("0 images");
      expect(screen.getByLabelText("Download folder Default")).toBeEnabled();
      expect(screen.getByLabelText("Download folder Empty")).toBeDisabled();
    });

    it("stays in the open folder after a refresh", async () => {
      const manifest = addGalleryEntries(
        addGalleryEntries(addGalleryFolder(emptyFolderManifest(), "Other", 2), 1, [1]),
        2,
        [2],
      );
      await renderFolders(
        manifest,
        [1, 2].map((id) => ({ id, name: `i${id}.png`, type: "image/png", dataUrl: PNG })),
      );
      fireEvent.click(screen.getByLabelText("Open folder Other"));
      expect(await screen.findByLabelText("Back to folders")).toBeInTheDocument();
      cleanup();
      render(<Gallery />);
      expect(await screen.findByLabelText("Back to folders")).toBeInTheDocument();
      expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Other");
      fireEvent.click(screen.getByLabelText("Back to folders"));
      cleanup();
      render(<Gallery />);
      expect(await screen.findByLabelText("Open folder Other")).toBeInTheDocument();
    });

    it("only shows the images of the open folder", async () => {
      const manifest = addGalleryEntries(
        addGalleryEntries(addGalleryFolder(emptyFolderManifest(), "Other", 2), 1, [1]),
        2,
        [2],
      );
      await renderFolders(
        manifest,
        [1, 2].map((id) => ({ id, name: `i${id}.png`, type: "image/png", dataUrl: PNG })),
      );
      fireEvent.click(screen.getByLabelText("Open folder Other"));
      fireEvent.click(await screen.findByText("Load more"));
      expect(await screen.findByAltText("i2.png")).toBeInTheDocument();
      expect(screen.queryByAltText("i1.png")).not.toBeInTheDocument();
    });

    it("adds images to the open folder", async () => {
      await renderFolders(addGalleryFolder(emptyFolderManifest(), "Other", 2));
      fireEvent.click(screen.getByLabelText("Open folder Other"));
      await addImages(imageFile());
      expect(initialGalleryManifest().entries).toEqual([{ id: 1, folderId: 2 }]);
    });

    it("goes back to the folders", async () => {
      await renderGallery();
      fireEvent.click(screen.getByLabelText("Back to folders"));
      expect(screen.getByLabelText("Open folder Default")).toBeInTheDocument();
      expect(screen.queryByText("No images yet")).not.toBeInTheDocument();
    });

    it("ignores pasted images on the folder list", async () => {
      await renderFolders();
      const event = new Event("paste", { bubbles: true, cancelable: true });
      Object.defineProperty(event, "clipboardData", {
        value: { files: [imageFile("pasted.png")] },
      });
      fireEvent(window, event);
      expect(event.defaultPrevented).toBe(false);
      expect(initialGalleryManifest().entries).toEqual([]);
    });

    it("asks before deleting a folder and removes it with its images", async () => {
      await renderGallery();
      await addImages(imageFile("one.png"), imageFile("two.png"));
      fireEvent.click(screen.getByLabelText("Back to folders"));
      fireEvent.click(screen.getByLabelText("Delete folder Default"));
      expect(screen.getByText('Delete "Default" and its 2 images?')).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Delete" }));
      expect(await screen.findByText("No folders yet")).toBeInTheDocument();
      await initStorage();
      expect(initialGalleryManifest().entries).toEqual([]);
      expect(await loadGalleryImages([1, 2])).toEqual([]);
    });

    it("keeps the folder when its deletion is cancelled", async () => {
      await renderFolders();
      fireEvent.click(screen.getByLabelText("Delete folder Default"));
      fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
      expect(screen.getByLabelText("Open folder Default")).toBeInTheDocument();
    });

    async function renderFolderWithImages() {
      const images = [1, 2].map((id) => ({ id, name: `i${id}.png`, type: "image/png", dataUrl: PNG }));
      await renderFolders(addGalleryEntries(emptyFolderManifest(), 1, [1, 2]), images);
    }

    it("downloads a folder as a zip", async () => {
      await renderFolderWithImages();
      const file = { blob: new Blob(["zip"]), fileName: "Default.zip" };
      exportFolderMock.mockResolvedValueOnce(file);
      fireEvent.click(screen.getByLabelText("Download folder Default"));
      await waitFor(() => expect(downloadBlobMock).toHaveBeenCalledWith(file.blob, "Default.zip"));
      expect(exportFolderMock.mock.calls[0][0].name).toBe("Default");
      expect(exportFolderMock.mock.calls[0][1]).toEqual([1, 2]);
    });

    it("cannot download an empty folder", async () => {
      await renderFolders();
      expect(screen.getByLabelText("Download folder Default")).toBeDisabled();
    });

    it("reports a failed download and clears the message on the next try", async () => {
      await renderFolderWithImages();
      exportFolderMock.mockRejectedValueOnce(new Error("missing"));
      fireEvent.click(screen.getByLabelText("Download folder Default"));
      expect(await screen.findByRole("alert")).toHaveTextContent("Could not prepare the download.");
      exportFolderMock.mockResolvedValueOnce({ blob: new Blob(["z"]), fileName: "Default.zip" });
      fireEvent.click(screen.getByLabelText("Download folder Default"));
      await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
    });

    it("ignores a second download while one is running", async () => {
      await renderFolderWithImages();
      let finish: (value: { blob: Blob; fileName: string }) => void = () => {};
      exportFolderMock.mockReturnValueOnce(
        new Promise((resolve) => {
          finish = resolve;
        }),
      );
      fireEvent.click(screen.getByLabelText("Download folder Default"));
      await waitFor(() => expect(screen.getByLabelText("Download folder Default")).toBeDisabled());
      fireEvent.click(screen.getByLabelText("Download folder Default"));
      expect(exportFolderMock).toHaveBeenCalledTimes(1);
      await act(async () => finish({ blob: new Blob(["z"]), fileName: "Default.zip" }));
      await waitFor(() => expect(screen.getByLabelText("Download folder Default")).toBeEnabled());
    });

    it("has no delete folder button inside an open folder", async () => {
      await renderGallery();
      expect(screen.queryByLabelText(/Delete folder/)).not.toBeInTheDocument();
    });

    it("reloads when the data changes elsewhere", async () => {
      render(<Gallery />);
      await screen.findByText("No folders yet");
      await saveGallery(emptyFolderManifest());
      window.dispatchEvent(new Event("duhlupa-data-changed"));
      expect(await screen.findByLabelText("Open folder Default")).toBeInTheDocument();
    });
  });
});
