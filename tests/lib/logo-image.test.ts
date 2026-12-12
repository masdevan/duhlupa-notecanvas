import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  LogoError,
  MAX_LOGO_FILE_BYTES,
  MAX_LOGO_SIDE,
  computeLogoSize,
  loadLogoImage,
  readLogoFile,
} from "../../lib/logo-image";

let imageSize = { width: 100, height: 50 };
let imageFails = false;

class FakeImage {
  naturalWidth = 0;
  naturalHeight = 0;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;

  set src(_value: string) {
    queueMicrotask(() => {
      if (imageFails) {
        this.onerror?.();
        return;
      }
      this.naturalWidth = imageSize.width;
      this.naturalHeight = imageSize.height;
      this.onload?.();
    });
  }
}

function pngFile(size = 10, type = "image/png") {
  return new File([new Uint8Array(size)], "logo.png", { type });
}

describe("logo image", () => {
  const drawImage = vi.fn();
  let context: { drawImage: typeof drawImage } | null;

  beforeEach(() => {
    imageSize = { width: 100, height: 50 };
    imageFails = false;
    drawImage.mockReset();
    context = { drawImage };
    vi.stubGlobal("Image", FakeImage);
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
      (() => context) as never,
    );
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(
      "data:image/png;base64,SMALL",
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("keeps small logos and scales large ones down by the longest side", () => {
    expect(computeLogoSize(100, 50)).toEqual({ width: 100, height: 50 });
    expect(computeLogoSize(2048, 1024)).toEqual({ width: MAX_LOGO_SIDE, height: 256 });
    expect(computeLogoSize(500, 2000)).toEqual({ width: 128, height: MAX_LOGO_SIDE });
    expect(computeLogoSize(4000, 1)).toEqual({ width: MAX_LOGO_SIDE, height: 1 });
  });

  it("loads an image from a source", async () => {
    const image = await loadLogoImage("data:image/png;base64,AAAA");
    expect(image).toMatchObject({ naturalWidth: 100, naturalHeight: 50 });
  });

  it("resolves null when the image cannot be loaded", async () => {
    imageFails = true;
    await expect(loadLogoImage("broken")).resolves.toBeNull();
  });

  it("turns an image file into a small png data url", async () => {
    imageSize = { width: 2048, height: 1024 };
    await expect(readLogoFile(pngFile())).resolves.toBe("data:image/png;base64,SMALL");
    expect(drawImage).toHaveBeenCalledWith(expect.any(FakeImage), 0, 0, 512, 256);
  });

  it("rejects files that are not images", async () => {
    await expect(readLogoFile(pngFile(10, "text/plain"))).rejects.toBeInstanceOf(LogoError);
    expect(drawImage).not.toHaveBeenCalled();
  });

  it("rejects files that are too large", async () => {
    await expect(readLogoFile(pngFile(MAX_LOGO_FILE_BYTES + 1))).rejects.toBeInstanceOf(
      LogoError,
    );
  });

  it("rejects images that cannot be decoded", async () => {
    imageFails = true;
    await expect(readLogoFile(pngFile())).rejects.toBeInstanceOf(LogoError);
  });

  it("rejects images without a size", async () => {
    imageSize = { width: 0, height: 0 };
    await expect(readLogoFile(pngFile())).rejects.toBeInstanceOf(LogoError);
  });

  it("rejects when the canvas is not available", async () => {
    context = null;
    await expect(readLogoFile(pngFile())).rejects.toBeInstanceOf(LogoError);
  });

  it("rejects when the file cannot be read", async () => {
    vi.spyOn(FileReader.prototype, "readAsDataURL").mockImplementation(function (
      this: FileReader,
    ) {
      queueMicrotask(() => this.onerror?.(new ProgressEvent("error") as never));
    });
    await expect(readLogoFile(pngFile())).rejects.toBeInstanceOf(LogoError);
  });

  it("rejects when the file result is not text", async () => {
    vi.spyOn(FileReader.prototype, "readAsDataURL").mockImplementation(function (
      this: FileReader,
    ) {
      Object.defineProperty(this, "result", { value: new ArrayBuffer(1) });
      queueMicrotask(() => this.onload?.(new ProgressEvent("load") as never));
    });
    await expect(readLogoFile(pngFile())).rejects.toBeInstanceOf(LogoError);
  });
});
