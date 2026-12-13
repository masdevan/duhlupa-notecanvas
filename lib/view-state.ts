const KEY_PREFIX = "duhlupa-view:";

export function readViewId(key: string): number | null {
  try {
    const value = Number(sessionStorage.getItem(KEY_PREFIX + key));
    return Number.isInteger(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

export function writeViewId(key: string, id: number | null) {
  try {
    if (id === null) {
      sessionStorage.removeItem(KEY_PREFIX + key);
    } else {
      sessionStorage.setItem(KEY_PREFIX + key, String(id));
    }
  } catch {
    return;
  }
}
