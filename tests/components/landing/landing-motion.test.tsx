import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
    }),
  });
});

import { render } from "@testing-library/react";
import { ScrollTrigger } from "../../../components/landing/motion/register";
import LandingPage from "../../../app/landing/page";

function stubMedia(matches: Record<string, boolean>) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: matches[query] ?? false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
}

const MOTION = "(prefers-reduced-motion: no-preference)";
const WIDE = "(min-width: 768px)";

describe("landing motion", () => {
  beforeEach(() => {
    vi.spyOn(ScrollTrigger, "refresh").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("leaves everything still when the visitor prefers reduced motion", () => {
    stubMedia({ [MOTION]: false, [WIDE]: true });
    const { container } = render(<LandingPage />);
    const word = container.querySelector("[data-hero-word]") as HTMLElement;
    expect(word.style.transform).toBe("");
    expect(ScrollTrigger.getAll()).toHaveLength(0);
  });

  it("starts the hero and the scroll triggers on a wide screen", () => {
    stubMedia({ [MOTION]: true, [WIDE]: true });
    const { container, unmount } = render(<LandingPage />);
    const word = container.querySelector("[data-hero-word]") as HTMLElement;
    expect(word.style.transform).not.toBe("");
    expect(ScrollTrigger.getAll().length).toBeGreaterThan(5);
    unmount();
    expect(ScrollTrigger.getAll()).toHaveLength(0);
  });

  it("skips the horizontal pin on a narrow screen", () => {
    stubMedia({ [MOTION]: true, [WIDE]: false });
    render(<LandingPage />);
    const pinned = ScrollTrigger.getAll().filter((trigger) => trigger.pin);
    expect(pinned).toHaveLength(0);
    expect(ScrollTrigger.getAll().length).toBeGreaterThan(5);
  });
});
