import { makeUniqueFileNames, sanitizeFileName } from "./download";
import { loadGalleryImages } from "./storage";
import type { GalleryFolder, GalleryImage } from "./types";
import { createZip } from "./zip";

export type ExportedImages = {
  blob: Blob;
  fileName: string;
};

export class GalleryExportError extends Error {}

const EXTENSION_BY_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/svg+xml": "svg",
  "image/x-icon": "ico",
  "image/vnd.microsoft.icon": "ico",
};

export function getImageExtension(type: string): string {
  const known = EXTENSION_BY_TYPE[type.toLowerCase()];
  if (known) {
    return known;
  }
  const subtype = type.split("/")[1]?.split(/[+;]/)[0].toLowerCase() ?? "";
  return /^[a-z0-9]+$/.test(subtype) ? subtype : "png";
}

export function dataUrlToBytes(dataUrl: string): Uint8Array {
  const comma = dataUrl.indexOf(",");
  if (!dataUrl.startsWith("data:") || comma < 0) {
    throw new GalleryExportError("Image data is invalid");
  }
  const payload = dataUrl.slice(comma + 1);
  if (!dataUrl.slice(0, comma).toLowerCase().endsWith(";base64")) {
    return new TextEncoder().encode(decodeURIComponent(payload));
  }
  const binary = atob(payload);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function stripExtension(name: string): string {
  return name.replace(/\.[^./\\]+$/, "");
}

export function exportImages(
  folder: GalleryFolder,
  images: GalleryImage[],
): ExportedImages {
  if (images.length === 0) {
    throw new GalleryExportError("The folder has no images");
  }
  const fileNames = makeUniqueFileNames(
    images.map((image) => stripExtension(image.name)),
    images.map((image) => getImageExtension(image.type)),
  );
  return {
    blob: createZip(
      images.map((image, index) => ({
        name: fileNames[index],
        data: dataUrlToBytes(image.dataUrl),
      })),
    ),
    fileName: `${sanitizeFileName(folder.name, "Images")}.zip`,
  };
}

export async function exportGalleryFolder(
  folder: GalleryFolder,
  ids: number[],
): Promise<ExportedImages> {
  const images = await loadGalleryImages(ids);
  if (images.length !== ids.length) {
    throw new GalleryExportError("Some images are missing");
  }
  return exportImages(folder, images);
}
