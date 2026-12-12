import { beforeEach, describe, expect, it } from "vitest";
import {
  GalleryExportError,
  dataUrlToBytes,
  exportGalleryFolder,
  exportImages,
  getImageExtension,
} from "../../lib/gallery-export";
import { addGalleryEntries, addGalleryFolder, createGalleryManifest } from "../../lib/gallery";
import { clearAllData, saveGallery } from "../../lib/storage";
import type { GalleryFolder, GalleryImage } from "../../lib/types";

const folder: GalleryFolder = { id: 1, name: "Trips/2026", createdAt: 1 };

function image(id: number, name: string, type = "image/png", bytes = [1, 2, 3]): GalleryImage {
  return {
    id,
    name,
    type,
    dataUrl: `data:${type};base64,${btoa(String.fromCharCode(...bytes))}`,
  };
}

async function zipEntries(blob: Blob): Promise<{ name: string; data: number[] }[]> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const view = new DataView(bytes.buffer);
  const entries: { name: string; data: number[] }[] = [];
  let offset = 0;
  while (offset + 30 <= bytes.length && view.getUint32(offset, true) === 0x04034b50) {
    const size = view.getUint32(offset + 18, true);
    const nameLength = view.getUint16(offset + 26, true);
    const extraLength = view.getUint16(offset + 28, true);
    const start = offset + 30 + nameLength + extraLength;
    entries.push({
      name: new TextDecoder().decode(bytes.slice(offset + 30, offset + 30 + nameLength)),
      data: Array.from(bytes.slice(start, start + size)),
    });
    offset = start + size;
  }
  return entries;
}

describe("getImageExtension", () => {
  it.each([
    ["image/png", "png"],
    ["image/jpeg", "jpg"],
    ["image/gif", "gif"],
    ["image/webp", "webp"],
    ["image/svg+xml", "svg"],
    ["IMAGE/PNG", "png"],
    ["image/avif", "avif"],
    ["", "png"],
    ["image/", "png"],
  ])("maps %s to %s", (type, extension) => {
    expect(getImageExtension(type)).toBe(extension);
  });
});

describe("dataUrlToBytes", () => {
  it("decodes a base64 data url", () => {
    expect(Array.from(dataUrlToBytes(image(1, "a").dataUrl))).toEqual([1, 2, 3]);
  });

  it("decodes a plain text data url", () => {
    expect(new TextDecoder().decode(dataUrlToBytes("data:image/svg+xml,%3Csvg%2F%3E"))).toBe("<svg/>");
  });

  it.each(["", "hello", "data:image/png;base64"])("rejects %j", (value) => {
    expect(() => dataUrlToBytes(value)).toThrow(GalleryExportError);
  });
});

describe("exportImages", () => {
  it("zips the images under a clean folder name", async () => {
    const file = exportImages(folder, [
      image(1, "shot.png", "image/png", [9]),
      image(2, "photo.jpeg", "image/jpeg", [8, 7]),
    ]);
    expect(file.fileName).toBe("Trips-2026.zip");
    expect(file.blob.type).toBe("application/zip");
    expect(await zipEntries(file.blob)).toEqual([
      { name: "shot.png", data: [9] },
      { name: "photo.jpg", data: [8, 7] },
    ]);
  });

  it("numbers images that share a name and names those without extension", async () => {
    const file = exportImages(folder, [
      image(1, "Pasted image 1"),
      image(2, "Pasted image 1"),
      image(3, "same.png"),
      image(4, "same.PNG"),
    ]);
    expect((await zipEntries(file.blob)).map((entry) => entry.name)).toEqual([
      "Pasted image 1.png",
      "Pasted image 1 (2).png",
      "same.png",
      "same (2).png",
    ]);
  });

  it("falls back to a generic name for an empty folder name", () => {
    expect(exportImages({ ...folder, name: "  " }, [image(1, "a.png")]).fileName).toBe("Images.zip");
  });

  it("fails for a folder without images", () => {
    expect(() => exportImages(folder, [])).toThrow(GalleryExportError);
  });
});

describe("exportGalleryFolder", () => {
  beforeEach(async () => {
    await clearAllData();
  });

  it("loads the images of the folder and zips them", async () => {
    const images = [image(1, "a.png", "image/png", [1]), image(2, "b.png", "image/png", [2])];
    await saveGallery(
      addGalleryEntries(addGalleryFolder(createGalleryManifest(), "Work", 1), 1, [1, 2]),
      images,
    );
    const file = await exportGalleryFolder({ id: 1, name: "Work", createdAt: 1 }, [1, 2]);
    expect(file.fileName).toBe("Work.zip");
    expect(await zipEntries(file.blob)).toEqual([
      { name: "a.png", data: [1] },
      { name: "b.png", data: [2] },
    ]);
  });

  it("fails when an image is missing from storage", async () => {
    await saveGallery(createGalleryManifest(), [image(1, "a.png")]);
    await expect(exportGalleryFolder(folder, [1, 99])).rejects.toBeInstanceOf(GalleryExportError);
  });
});
