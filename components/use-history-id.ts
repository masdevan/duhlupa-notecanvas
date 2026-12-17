import { useCallback, useEffect, useRef, useState } from "react";
import {
  pushHistoryId,
  readHistoryId,
  readViewId,
  replaceHistoryId,
  writeViewId,
} from "../lib/view-state";

type IdUpdate = number | null | ((current: number | null) => number | null);

export function useHistoryId(key: string, persist = false) {
  const [id, setIdState] = useState<number | null>(null);
  const currentId = useRef<number | null>(null);
  const ready = useRef(false);

  const show = useCallback((next: number | null) => {
    currentId.current = next;
    setIdState(next);
  }, []);

  const setId = useCallback(
    (update: IdUpdate) => {
      const current = currentId.current;
      const next = typeof update === "function" ? update(current) : update;
      if (next === current) {
        return;
      }
      show(next);
      if (next === null) {
        if (readHistoryId(key) !== null) {
          window.history.back();
        }
      } else if (current === null) {
        pushHistoryId(key, next);
      } else {
        replaceHistoryId(key, next);
      }
    },
    [key, show],
  );

  const restore = useCallback(
    (exists: (candidate: number) => boolean) => {
      const fromHistory = readHistoryId(key);
      const stored = readViewId(key);
      if (fromHistory !== null && exists(fromHistory)) {
        show(fromHistory);
      } else {
        if (fromHistory !== null) {
          replaceHistoryId(key, null);
        }
        if (stored !== null && exists(stored)) {
          pushHistoryId(key, stored);
          show(stored);
        } else {
          writeViewId(key, null);
        }
      }
      ready.current = true;
    },
    [key, show],
  );

  useEffect(() => {
    if (!persist) {
      if (readHistoryId(key) !== null) {
        replaceHistoryId(key, null);
      }
      ready.current = true;
    }
  }, [key, persist]);

  useEffect(() => {
    function onPopState() {
      if (ready.current) {
        show(readHistoryId(key));
      }
    }
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [key, show]);

  useEffect(() => {
    if (persist && ready.current) {
      writeViewId(key, id);
    }
  }, [key, persist, id]);

  return { id, setId, restore };
}
