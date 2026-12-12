export const MAX_LOGO_SIDE = 512;
export const MAX_LOGO_FILE_BYTES = 8 * 1024 * 1024;

export class LogoError extends Error {}

function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string"
        ? resolve(reader.result)
        : reject(new LogoError("unreadable"));
    reader.onerror = () => reject(new LogoError("unreadable"));
    reader.readAsDataURL(file);
  });
}

export function loadLogoImage(source: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = source;
  });
}

export function computeLogoSize(
  width: number,
  height: number,
  maxSide: number = MAX_LOGO_SIDE,
): { width: number; height: number } {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export async function readLogoFile(file: File): Promise<string> {
  if (!file.type.startsWith("image/") || file.size > MAX_LOGO_FILE_BYTES) {
    throw new LogoError("invalid");
  }
  const image = await loadLogoImage(await readFileAsDataUrl(file));
  if (!image || image.naturalWidth <= 0 || image.naturalHeight <= 0) {
    throw new LogoError("unreadable");
  }
  const size = computeLogoSize(image.naturalWidth, image.naturalHeight);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new LogoError("unreadable");
  }
  context.drawImage(image, 0, 0, size.width, size.height);
  return canvas.toDataURL("image/png");
}
