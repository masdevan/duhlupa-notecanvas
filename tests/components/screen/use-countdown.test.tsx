import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useCountdown } from "../../../components/screen/use-countdown";

describe("useCountdown", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("is idle until it runs", () => {
    const { result } = renderHook(() => useCountdown());
    expect(result.current.left).toBeNull();
  });

  it("completes at once without a countdown", async () => {
    const { result } = renderHook(() => useCountdown());
    let completed = false;
    await act(async () => {
      completed = await result.current.run(0);
    });
    expect(completed).toBe(true);
    expect(result.current.left).toBeNull();
  });

  it("counts down every second and completes", async () => {
    const { result } = renderHook(() => useCountdown());
    const done = vi.fn();
    act(() => {
      void result.current.run(3).then(done);
    });
    expect(result.current.left).toBe(3);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.left).toBe(2);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.left).toBe(1);
    expect(done).not.toHaveBeenCalled();
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(done).toHaveBeenCalledWith(true);
    expect(result.current.left).toBeNull();
  });

  it("stops and reports it when cancelled", async () => {
    const { result } = renderHook(() => useCountdown());
    const done = vi.fn();
    act(() => {
      void result.current.run(5).then(done);
    });
    let cancelled = false;
    await act(async () => {
      cancelled = result.current.cancel();
    });
    expect(cancelled).toBe(true);
    expect(done).toHaveBeenCalledWith(false);
    expect(result.current.left).toBeNull();
    await act(async () => {
      vi.advanceTimersByTime(10_000);
    });
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("has nothing to cancel when it is not running", () => {
    const { result } = renderHook(() => useCountdown());
    let cancelled = true;
    act(() => {
      cancelled = result.current.cancel();
    });
    expect(cancelled).toBe(false);
  });

  it("cancels a running countdown when the component goes away", async () => {
    const { result, unmount } = renderHook(() => useCountdown());
    const done = vi.fn();
    act(() => {
      void result.current.run(5).then(done);
    });
    await act(async () => {
      unmount();
    });
    expect(done).toHaveBeenCalledWith(false);
  });
});
