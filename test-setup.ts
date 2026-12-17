import "fake-indexeddb/auto";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";

type ObserverCallback = (entries: { isIntersecting: boolean }[]) => void;

class IntersectionObserverStub {
  callback: ObserverCallback;

  constructor(callback: ObserverCallback) {
    this.callback = callback;
    const registry = (globalThis as Record<string, unknown>)
      .__intersectionObservers as IntersectionObserverStub[];
    registry.push(this);
  }

  observe() {}
  unobserve() {}
  disconnect() {}
}

(globalThis as Record<string, unknown>).__intersectionObservers = [];

(globalThis as Record<string, unknown>).IntersectionObserver =
  IntersectionObserverStub;

(globalThis as Record<string, unknown>).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
  value: () => null,
});

const originalBack = window.history.back.bind(window.history);
let pendingTraversals: Promise<void>[] = [];

window.history.back = () => {
  pendingTraversals.push(
    new Promise<void>((resolve) => {
      window.addEventListener("popstate", () => resolve(), { once: true });
      setTimeout(resolve, 100);
    }),
  );
  originalBack();
};

afterEach(async () => {
  cleanup();
  await Promise.all(pendingTraversals);
  pendingTraversals = [];
  sessionStorage.clear();
  window.history.replaceState(null, "");
  (globalThis as Record<string, unknown>).__intersectionObservers = [];
});
