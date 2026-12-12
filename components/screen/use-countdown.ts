import { useCallback, useEffect, useRef, useState } from "react";

const TICK_MS = 1000;

export type Countdown = {
  left: number | null;
  run: (seconds: number) => Promise<boolean>;
  cancel: () => boolean;
};

export function useCountdown(): Countdown {
  const [left, setLeft] = useState<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const settleRef = useRef<((completed: boolean) => void) | null>(null);

  const finish = useCallback((completed: boolean) => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const settle = settleRef.current;
    settleRef.current = null;
    setLeft(null);
    settle?.(completed);
    return settle !== null;
  }, []);

  const run = useCallback(
    (seconds: number) =>
      new Promise<boolean>((resolve) => {
        if (seconds <= 0) {
          resolve(true);
          return;
        }
        settleRef.current = resolve;
        const tick = (remaining: number) => {
          if (remaining === 0) {
            finish(true);
            return;
          }
          setLeft(remaining);
          timerRef.current = window.setTimeout(
            () => tick(remaining - 1),
            TICK_MS,
          );
        };
        tick(seconds);
      }),
    [finish],
  );

  const cancel = useCallback(() => finish(false), [finish]);

  useEffect(
    () => () => {
      cancel();
    },
    [cancel],
  );

  return { left, run, cancel };
}
