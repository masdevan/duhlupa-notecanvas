import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import LivePreview from "../../../components/screen/live-preview";

describe("LivePreview", () => {
  it("shows the preview canvas of the recording", () => {
    const canvas = document.createElement("canvas");
    render(<LivePreview canvas={canvas} />);
    expect(screen.getByLabelText("Live preview")).toContainElement(canvas);
  });

  it("keeps the shape of the recording at the same size as the idle preview", () => {
    const canvas = document.createElement("canvas");
    canvas.width = 480;
    canvas.height = 270;
    render(<LivePreview canvas={canvas} />);
    const host = screen.getByLabelText("Live preview");
    expect(parseFloat(host.style.aspectRatio)).toBeCloseTo(480 / 270);
    expect(host.style.maxWidth).toBe(`${60 * (480 / 270)}vh`);
    expect(host).toHaveClass("w-full");
  });

  it("follows a new canvas", () => {
    const first = document.createElement("canvas");
    const second = document.createElement("canvas");
    const { rerender } = render(<LivePreview canvas={first} />);
    rerender(<LivePreview canvas={second} />);
    expect(screen.getByLabelText("Live preview")).toContainElement(second);
    expect(first.isConnected).toBe(false);
  });

  it("takes the canvas away when it unmounts", () => {
    const canvas = document.createElement("canvas");
    const { unmount } = render(<LivePreview canvas={canvas} />);
    unmount();
    expect(canvas.isConnected).toBe(false);
  });
});
