import type { DrawingShape } from "./types";

const HISTORY_LIMIT = 100;

export type DrawingHistory = {
  past: DrawingShape[][];
  present: DrawingShape[];
  future: DrawingShape[][];
};

export function createHistory(present: DrawingShape[]): DrawingHistory {
  return { past: [], present, future: [] };
}

export function commitHistory(
  history: DrawingHistory,
  next: DrawingShape[],
): DrawingHistory {
  return {
    past: [...history.past, history.present].slice(-HISTORY_LIMIT),
    present: next,
    future: [],
  };
}

export function undoHistory(history: DrawingHistory): DrawingHistory {
  if (history.past.length === 0) {
    return history;
  }
  return {
    past: history.past.slice(0, -1),
    present: history.past[history.past.length - 1],
    future: [history.present, ...history.future],
  };
}

export function redoHistory(history: DrawingHistory): DrawingHistory {
  if (history.future.length === 0) {
    return history;
  }
  return {
    past: [...history.past, history.present],
    present: history.future[0],
    future: history.future.slice(1),
  };
}
