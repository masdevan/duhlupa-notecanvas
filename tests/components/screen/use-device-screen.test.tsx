import { afterEach, describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useDeviceScreen } from "../../../components/screen/use-device-screen";

const original = { width: window.screen.width, height: window.screen.height };

function setScreen(width: number, height: number) {
  Object.defineProperty(window.screen, "width", { value: width, configurable: true });
  Object.defineProperty(window.screen, "height", { value: height, configurable: true });
}

describe("useDeviceScreen", () => {
  afterEach(() => {
    setScreen(original.width, original.height);
  });

  it("reads the size of the screen", () => {
    setScreen(390, 844);
    const { result } = renderHook(() => useDeviceScreen());
    expect(result.current).toEqual({ width: 390, height: 844 });
  });

  it("updates when the screen is rotated", () => {
    setScreen(390, 844);
    const { result } = renderHook(() => useDeviceScreen());
    setScreen(844, 390);
    act(() => {
      window.dispatchEvent(new Event("orientationchange"));
    });
    expect(result.current).toEqual({ width: 844, height: 390 });
  });

  it("updates when the window is resized", () => {
    setScreen(1920, 1080);
    const { result } = renderHook(() => useDeviceScreen());
    setScreen(1280, 720);
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });
    expect(result.current).toEqual({ width: 1280, height: 720 });
  });

  it("keeps the same value when nothing changed", () => {
    setScreen(1920, 1080);
    const { result } = renderHook(() => useDeviceScreen());
    const first = result.current;
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });
    expect(result.current).toBe(first);
  });

  it("stops listening after unmount", () => {
    setScreen(1920, 1080);
    const { result, unmount } = renderHook(() => useDeviceScreen());
    unmount();
    setScreen(800, 600);
    window.dispatchEvent(new Event("resize"));
    expect(result.current).toEqual({ width: 1920, height: 1080 });
  });
});
