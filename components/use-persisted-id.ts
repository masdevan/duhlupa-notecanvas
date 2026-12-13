import { useCallback, useEffect, useRef, useState } from "react";
import { readViewId, writeViewId } from "../lib/view-state";

export function usePersistedId(key: string) {
  const [id, setId] = useState<number | null>(null);
  const restored = useRef(false);

  const restore = useCallback(
    (exists: (candidate: number) => boolean) => {
      const stored = readViewId(key);
      if (stored !== null && exists(stored)) {
        setId(stored);
      } else {
        writeViewId(key, null);
      }
      restored.current = true;
    },
    [key],
  );

  useEffect(() => {
    if (restored.current) {
      writeViewId(key, id);
    }
  }, [key, id]);

  return { id, setId, restore };
}
