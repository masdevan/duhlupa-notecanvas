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

const HISTORY_KEY = "duhlupaView";

function readMarkers(): Record<string, unknown> {
  const markers = window.history.state?.[HISTORY_KEY];
  return markers && typeof markers === "object" ? markers : {};
}

function stateWith(key: string, id: number | null): Record<string, unknown> {
  const markers = { ...readMarkers() };
  if (id === null) {
    delete markers[key];
  } else {
    markers[key] = id;
  }
  return { ...window.history.state, [HISTORY_KEY]: markers };
}

export function readHistoryId(key: string): number | null {
  const value = readMarkers()[key];
  return typeof value === "number" && Number.isInteger(value) && value > 0
    ? value
    : null;
}

export function pushHistoryId(key: string, id: number) {
  window.history.pushState(stateWith(key, id), "");
}

export function replaceHistoryId(key: string, id: number | null) {
  window.history.replaceState(stateWith(key, id), "");
}
