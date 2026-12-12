const INVALID_FILE_NAME_CHARS = /[\\/:*?"<>|\u0000-\u001f]/g;
const MAX_BASE_NAME_LENGTH = 100;
const REVOKE_DELAY_MS = 1000;

export function sanitizeFileName(name: string, fallback = "file"): string {
  const cleaned = name
    .replace(INVALID_FILE_NAME_CHARS, "-")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\.+/, "")
    .slice(0, MAX_BASE_NAME_LENGTH)
    .replace(/[. ]+$/, "")
    .trim();
  return cleaned || fallback;
}

export function makeUniqueFileNames(
  baseNames: string[],
  extension: string | string[],
): string[] {
  const used = new Map<string, number>();
  return baseNames.map((baseName, index) => {
    const ext = typeof extension === "string" ? extension : extension[index];
    const safe = sanitizeFileName(baseName);
    const key = safe.toLowerCase();
    const count = (used.get(key) ?? 0) + 1;
    used.set(key, count);
    return count === 1 ? `${safe}.${ext}` : `${safe} (${count}).${ext}`;
  });
}

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
}
