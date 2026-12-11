const STORAGE_KEY = "duhlupa-draw-colors";
const MAX_CUSTOM_COLORS = 7;
const HEX_PATTERN = /^#[0-9a-f]{6}$/i;

export function isHexColor(value: unknown): value is string {
  return typeof value === "string" && HEX_PATTERN.test(value);
}

export function addCustomColor(
  colors: string[],
  color: string,
  presets: readonly string[],
): string[] {
  const normalized = color.toLowerCase();
  if (!isHexColor(normalized) || presets.includes(normalized)) {
    return colors;
  }
  return [normalized, ...colors.filter((entry) => entry !== normalized)].slice(
    0,
    MAX_CUSTOM_COLORS,
  );
}

export function normalizeCustomColors(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .filter(isHexColor)
    .map((color) => color.toLowerCase())
    .slice(0, MAX_CUSTOM_COLORS);
}

export function loadCustomColors(): string[] {
  try {
    return normalizeCustomColors(
      JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]"),
    );
  } catch {
    return [];
  }
}

export function clearCustomColors() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {}
}

export function saveCustomColors(colors: string[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(colors));
  } catch {}
}
