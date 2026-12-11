import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { CANVAS_BOUNDS } from "../../../lib/drawing-bounds";
import DrawMinimap from "../../../components/draw/draw-minimap";

const viewport = { offset: { x: 0, y: 0 }, width: 400, height: 300 };

describe("DrawMinimap", () => {
  it("renders an accessible minimap", () => {
    render(<DrawMinimap shapes={[]} viewport={viewport} onNavigate={vi.fn()} />);
    expect(screen.getByLabelText("Minimap")).toBeInTheDocument();
  });

  it("sits at the bottom right, above the zoom controls", () => {
    render(<DrawMinimap shapes={[]} viewport={viewport} onNavigate={vi.fn()} />);
    const minimap = screen.getByLabelText("Minimap");
    expect(minimap).toHaveClass("right-10", "bottom-16", "md:bottom-14");
    expect(minimap).not.toHaveClass("left-10");
  });

  it("navigates to the world point under the pointer", () => {
    const onNavigate = vi.fn();
    render(
      <DrawMinimap shapes={[]} viewport={viewport} onNavigate={onNavigate} />,
    );
    fireEvent.pointerDown(screen.getByLabelText("Minimap"), {
      pointerId: 1,
      clientX: 64,
      clientY: 40,
    });
    const [center] = onNavigate.mock.calls[0];
    expect(center.x).toBeCloseTo((CANVAS_BOUNDS.minX + CANVAS_BOUNDS.maxX) / 2);
    expect(center.y).toBeCloseTo((CANVAS_BOUNDS.minY + CANVAS_BOUNDS.maxY) / 2);
  });

  it("keeps navigating while dragging and stops after release", () => {
    const onNavigate = vi.fn();
    render(
      <DrawMinimap shapes={[]} viewport={viewport} onNavigate={onNavigate} />,
    );
    const minimap = screen.getByLabelText("Minimap");
    fireEvent.pointerDown(minimap, { pointerId: 1, clientX: 64, clientY: 44 });
    fireEvent.pointerMove(minimap, { pointerId: 1, clientX: 80, clientY: 50 });
    expect(onNavigate).toHaveBeenCalledTimes(2);
    fireEvent.pointerUp(minimap, { pointerId: 1 });
    fireEvent.pointerMove(minimap, { pointerId: 1, clientX: 90, clientY: 60 });
    expect(onNavigate).toHaveBeenCalledTimes(2);
  });

  it("resizes its bitmap when the pixel ratio changes between draws", () => {
    const { rerender } = render(
      <DrawMinimap shapes={[]} viewport={viewport} onNavigate={vi.fn()} />,
    );
    const minimap = screen.getByLabelText("Minimap") as HTMLCanvasElement;
    const before = minimap.width;
    Object.defineProperty(window, "devicePixelRatio", {
      value: 2,
      configurable: true,
    });
    rerender(
      <DrawMinimap
        shapes={[]}
        viewport={{ ...viewport }}
        onNavigate={vi.fn()}
      />,
    );
    expect(minimap.width).toBe(256);
    expect(minimap.width).not.toBe(before);
    Object.defineProperty(window, "devicePixelRatio", {
      value: 1,
      configurable: true,
    });
  });
});
